import axios from 'axios';
import axiosRetry, { exponentialDelay, isNetworkOrIdempotentRequestError } from 'axios-retry';
import { getAccessToken, setAccessToken, limparSessao } from '../utils/auth';

// Em build de produção (Docker/nginx), VITE_API_URL é definida em tempo de BUILD (o Vite embute essa
// variável no JS estático — não dá para trocá-la depois, em runtime, como se faria com uma env comum
// de um processo Node). Sem ela definida, cai no endereço do gateway em desenvolvimento local.
export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:4000',
  timeout: 20000, // rotas de PDF/Excel (recibos, memória de cálculo) são as mais lentas do sistema
  withCredentials: true, // necessário para o cookie httpOnly do refresh token viajar com a requisição
});

// Um "código de rastreio" curto por requisição — não é um UUID formal (evita depender de
// crypto.randomUUID(), que exige contexto seguro/HTTPS), só precisa ser único o bastante para o
// usuário reportar e isso ser localizável nos logs do gateway (ver RequestIdMiddleware lá).
function gerarIdDeRastreio() {
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

api.interceptors.request.use((config) => {
  const token = getAccessToken();

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  config.headers['X-Request-Id'] = gerarIdDeRastreio();
  // O gateway usa isso pra decidir se devolve o refresh token no CORPO da resposta de login/refresh
  // (só pro desktop) — ver a nota longa em auth.controller.ts sobre por que o cookie httpOnly normal
  // não funciona dentro do Electron (file:// é sempre "cross-site" pro Chromium).
  if (window.gesimoDesktop) {
    config.headers['X-Gesimo-Client'] = 'desktop';
  }
  return config;
});

// Troca o refresh token por um novo access token (com rotação: o gateway sempre devolve um refresh
// token novo também). Usada tanto no bootstrap do app (App.jsx/ProtectedRoute, para sobreviver a um
// reload de página) quanto no interceptor de resposta abaixo (quando o access token expira no meio
// do uso). Sem sessão de 15 dias ativa, rejeita.
//
// Web/Docker: o refresh token nunca passa por aqui — vive só no cookie httpOnly, que o navegador
// anexa sozinho. Desktop: o cookie não funciona (ver acima), então o próprio Electron guarda o valor
// (fora do alcance deste JS, criptografado via safeStorage — ver electron/sessao.js) e o devolve pra
// esta chamada específica; a resposta inclui um refresh token novo, que persistimos de volta.
// "tentarNovamente=false" é usado pela checagem silenciosa de abertura do app (ver App.jsx): sem
// isso, um erro de rede ali (ex. Tailscale ainda sem conectividade pro servidor, comum logo após
// ligar o PC) herda o retry global do axios abaixo — 3 tentativas com backoff, até 20s cada — e a
// tela em branco que cobre essa checagem (ver App.jsx) chega a ficar 60-90s travada antes de cair
// no login, parecendo que "Manter-se conectado" não funcionou quando na verdade a chamada nem
// conseguiu alcançar o servidor a tempo. Essa checagem é só de abertura — falhar rápido e cair no
// login é o comportamento certo; o refresh usado DURANTE o uso normal (interceptor abaixo) continua
// com o retry cheio, onde ele realmente ajuda a não derrubar uma sessão em andamento.
async function trocarRefreshPorNovoAccessToken({ tentarNovamente = true } = {}) {
  const configDeRetentativa = tentarNovamente ? {} : { 'axios-retry': { retries: 0 }, timeout: 5000 };

  if (window.gesimoDesktop) {
    const refreshTokenSalvo = await window.gesimoSessao.lerRefreshToken();
    if (!refreshTokenSalvo) {
      window.gesimoSessao.registrarDiagnostico('renovarSessao(): lerRefreshToken() voltou vazio — sem sessão salva');
      const semSessao = new Error('Nenhuma sessão de longa duração salva.');
      semSessao.sessaoEncerrada = true;
      throw semSessao;
    }

    // DIAGNÓSTICO TEMPORÁRIO — achado real: ler()/salvar() do token já se provaram OK num teste
    // real, mas "manter conectado" mesmo assim caiu no login ao reabrir — o próximo suspeito é esta
    // chamada em si, que roda rápido demais no boot do app pra pegar o DevTools a tempo (nem o
    // Console nem a aba Network mostravam nada). Loga o resultado real no atualizacoes.log, que não
    // depende de o DevTools já estar aberto.
    try {
      const { data } = await api.post('/auth/refresh', { refresh_token: refreshTokenSalvo }, configDeRetentativa);
      setAccessToken(data.access_token);
      if (data.refresh_token) await window.gesimoSessao.salvarRefreshToken(data.refresh_token);
      window.gesimoSessao.registrarDiagnostico('renovarSessao(): POST /auth/refresh OK — access_token renovado');
      return data.access_token;
    } catch (erro) {
      window.gesimoSessao.registrarDiagnostico(
        `renovarSessao(): POST /auth/refresh FALHOU — status: ${erro?.response?.status ?? '(sem resposta)'}, ` +
          `código: ${erro?.code ?? '-'}, mensagem: ${erro?.message}, backend: ${erro?.response?.data?.message ?? '-'}`,
      );
      // Recusa definitiva (o servidor não reconhece, venceu ou foi revogado): o token guardado nunca
      // mais vai servir. Apagá-lo evita reenviá-lo a cada rota aberta, e a próxima tentativa cai direto
      // em "sem sessão salva", sem rede. Erro de rede/5xx NÃO apaga: o token pode estar perfeito.
      if (sessaoFoiEncerrada(erro)) await window.gesimoSessao.limparRefreshToken();
      throw erro;
    }
  }

  const { data } = await api.post('/auth/refresh', undefined, configDeRetentativa);
  setAccessToken(data.access_token);
  return data.access_token;
}

// O refresh token é de USO ÚNICO (o auth-api o revoga a cada troca e devolve outro). Se duas partes
// do app renovam ao mesmo tempo — ex.: a rota que acabou de abrir (ProtectedRoute) e requisições
// que voltaram 401 na mesma janela de tempo — as duas leem o mesmo token; a primeira vence e a
// segunda recebe 401 de um token já revogado. Antes, esse 401 era tratado como "sessão perdida":
// limpava a sessão e recarregava a página, e o carregamento seguinte (renovação silenciosa de
// abertura + Login, que manda quem tem sessão para /dashboard) jogava o usuário no Dashboard em
// vez de na página que ele clicou. Por isso toda renovação simultânea compartilha UMA só chamada.
let renovacaoEmAndamento = null;

export function renovarSessao(opcoes) {
  if (!renovacaoEmAndamento) {
    renovacaoEmAndamento = trocarRefreshPorNovoAccessToken(opcoes).finally(() => {
      renovacaoEmAndamento = null;
    });
  }
  return renovacaoEmAndamento;
}

// Só é o fim da sessão quando o servidor RECUSA o refresh token (401/403: expirou, foi revogado ou
// nunca existiu) ou quando não há nenhum guardado. Erro de rede, timeout ou 5xx na renovação (ex.:
// notebook voltando de suspensão com a VPN ainda reconectando) NÃO diz nada sobre a sessão: o
// usuário continua logado e a próxima tentativa pode funcionar.
export function sessaoFoiEncerrada(erroDaRenovacao) {
  const status = erroDaRenovacao?.response?.status;
  return erroDaRenovacao?.sessaoEncerrada === true || status === 401 || status === 403;
}

// Revoga a sessão de 15 dias no auth-api e limpa o estado local. Nunca lança: mesmo que o backend
// esteja fora do ar, o usuário sempre consegue "sair" do ponto de vista do navegador.
export async function encerrarSessao() {
  try {
    if (window.gesimoDesktop) {
      const refreshTokenSalvo = await window.gesimoSessao.lerRefreshToken();
      await api.post('/auth/logout', refreshTokenSalvo ? { refresh_token: refreshTokenSalvo } : undefined);
    } else {
      await api.post('/auth/logout');
    }
  } catch (erro) {
    console.warn('[API] falha ao revogar a sessão no servidor durante logout', erro?.message);
  } finally {
    if (window.gesimoDesktop) await window.gesimoSessao.limparRefreshToken();
    limparSessao();
  }
}

// Só loga (nunca altera/engole o erro) — todo try/catch e mensagemDeErro() já existentes no resto do
// front continuam recebendo o mesmo objeto de erro de sempre. A única exceção é um 401 por access
// token expirado: ali tentamos renovar a sessão sozinhos e refazer a requisição original, de forma
// transparente para quem chamou.
api.interceptors.response.use(
  (resposta) => resposta,
  async (erro) => {
    const idRastreio = erro?.response?.headers?.['x-request-id'] || erro?.config?.headers?.['X-Request-Id'];
    console.error('[API] requisição falhou', {
      idRastreio,
      metodo: erro?.config?.method?.toUpperCase(),
      url: erro?.config?.url,
      status: erro?.response?.status,
      mensagemBackend: erro?.response?.data?.message,
      erro: erro?.message,
    });

    const requisicaoOriginal = erro?.config;
    const foiUm401 = erro?.response?.status === 401;
    const naoFoiATentativaDeRenovacao = requisicaoOriginal?.url !== '/auth/refresh';
    const aindaNaoTentouRenovarEssaRequisicao = requisicaoOriginal && !requisicaoOriginal._tentouRenovarSessao;

    if (foiUm401 && naoFoiATentativaDeRenovacao && aindaNaoTentouRenovarEssaRequisicao) {
      requisicaoOriginal._tentouRenovarSessao = true;
      try {
        const novoToken = await renovarSessao();
        requisicaoOriginal.headers.Authorization = `Bearer ${novoToken}`;
        return api(requisicaoOriginal);
      } catch (erroDaRenovacao) {
        // Falha transitória (rede/5xx): mantém a sessão e o usuário na tela em que está; só esta
        // requisição falha, e ele pode tentar de novo.
        if (!sessaoFoiEncerrada(erroDaRenovacao)) return Promise.reject(erro);

        // Sessão de 15 dias também expirou/foi revogada — não há como renovar; encerra de vez.
        window.gesimoSessao?.registrarDiagnostico(
          `interceptor: sessão encerrada ao renovar após 401 em ${requisicaoOriginal?.method?.toUpperCase()} ${requisicaoOriginal?.url} — voltando ao login`,
        );
        limparSessao();
        // Dentro do Electron (HashRouter, ver App.jsx) o app roda via file:// — "href = '/'" sairia
        // do documento carregado e tentaria abrir a raiz do disco (mesma classe de tela em branco
        // do bug do base path do Vite). Só muda o hash, que é o que o HashRouter escuta pra navegar
        // de volta ao login, sem navegar pra fora do arquivo carregado.
        if (window.gesimoDesktop) {
          window.location.hash = '/';
        } else {
          window.location.href = '/';
        }
        return Promise.reject(erro);
      }
    }

    return Promise.reject(erro);
  },
);

// Backoff exponencial com jitter (padrão de mercado) e só reforça erro de rede ou 5xx em métodos
// idempotentes — nunca reenvia um POST que já pode ter mutado dado no servidor.
axiosRetry(api, {
  retries: 3,
  retryDelay: exponentialDelay,
  retryCondition: isNetworkOrIdempotentRequestError,
  shouldResetTimeout: true,
  onRetry: (numeroTentativa, erro, config) => {
    console.warn(`[API] tentativa ${numeroTentativa} de nova conexão para ${config.url}`, erro?.message);
  },
});

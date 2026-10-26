import axios from 'axios';
import axiosRetry, { exponentialDelay, isNetworkOrIdempotentRequestError } from 'axios-retry';

export const api = axios.create({
  baseURL: 'http://localhost:4000',
  timeout: 20000, // rotas de PDF/Excel (recibos, memória de cálculo) são as mais lentas do sistema
});

// Um "código de rastreio" curto por requisição — não é um UUID formal (evita depender de
// crypto.randomUUID(), que exige contexto seguro/HTTPS), só precisa ser único o bastante para o
// usuário reportar e isso ser localizável nos logs do gateway (ver RequestIdMiddleware lá).
function gerarIdDeRastreio() {
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

api.interceptors.request.use((config) => {
  // Pegando a chave exata!
  const token = localStorage.getItem('@gesimo:token');

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  config.headers['X-Request-Id'] = gerarIdDeRastreio();
  return config;
});

// Só loga (nunca altera/engole o erro) — todo try/catch e mensagemDeErro() já existentes no resto do
// front continuam recebendo o mesmo objeto de erro de sempre.
api.interceptors.response.use(
  (resposta) => resposta,
  (erro) => {
    const idRastreio = erro?.response?.headers?.['x-request-id'] || erro?.config?.headers?.['X-Request-Id'];
    console.error('[API] requisição falhou', {
      idRastreio,
      metodo: erro?.config?.method?.toUpperCase(),
      url: erro?.config?.url,
      status: erro?.response?.status,
      mensagemBackend: erro?.response?.data?.message,
      erro: erro?.message,
    });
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

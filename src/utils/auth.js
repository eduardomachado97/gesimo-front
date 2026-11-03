// Lê o corpo (payload) de um JWT. Trata base64url e UTF-8 (nomes com acento, como "João").
export const parseJwt = (token) => {
  try {
    const base64 = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const bytes = Uint8Array.from(atob(base64), (caractere) => caractere.charCodeAt(0));
    return JSON.parse(new TextDecoder().decode(bytes));
  } catch (e) {
    return null;
  }
};

// O access token vive só nesta variável de módulo — nunca em localStorage/sessionStorage. Assim, um
// XSS que leia o armazenamento do navegador não encontra nenhuma sessão ali para roubar; só uma
// execução de JS em tempo real dentro da própria página teria acesso a isto, o que já seria um
// comprometimento bem mais grave. O preço é que essa variável se perde a cada reload da página —
// é para isso que existe a renovação automática via /auth/refresh (cookie httpOnly), chamada no
// bootstrap do App.jsx e no interceptor de resposta do axios (services/api.js).
let accessTokenEmMemoria = null;

export const getAccessToken = () => accessTokenEmMemoria;

// Define o access token atual e sincroniza nome/papel exibidos na UI a partir do seu payload.
export const setAccessToken = (token) => {
  accessTokenEmMemoria = token;
  sincronizarSessao(token);
};

// Limpa a sessão só do lado do navegador (memória + dados de UI). Não revoga nada no servidor — isso
// é feito à parte, chamando POST /auth/logout antes de limparSessao() (ver encerrarSessao em services/api.js).
export const limparSessao = () => {
  accessTokenEmMemoria = null;
  localStorage.removeItem('@gesimo:nome');
  localStorage.removeItem('@gesimo:role');
};

// Papel do usuário logado. Serve só para esconder telas/botões: a autorização real é feita pelo servidor.
export const getRole = () => localStorage.getItem('@gesimo:role');

export const isAdmin = () => getRole() === 'ADMIN';

// Copia nome/papel do payload do token para o localStorage, de onde o resto do front os lê para
// exibição. Recebe o token por parâmetro (em vez de ler do localStorage, como antes) porque o token
// em si não mora mais lá — mora só em memória.
export const sincronizarSessao = (token = accessTokenEmMemoria) => {
  const dados = token ? parseJwt(token) : null;
  if (!dados) return;

  if (dados.nome) localStorage.setItem('@gesimo:nome', dados.nome);
  if (dados.role) localStorage.setItem('@gesimo:role', dados.role);
};

export const isTokenValid = (token) => {
  if (!token) return false;
  const decoded = parseJwt(token);
  if (!decoded || !decoded.exp) return false;
  return decoded.exp * 1000 > Date.now();
};

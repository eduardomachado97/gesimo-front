// Mensagens de fallback por status HTTP, usadas só quando o backend não manda uma "message" própria
// (ex.: erro não tratado, 502/503/504 vindos do próprio gateway/infra, sem nunca chegar ao Nest).
const MENSAGENS_POR_STATUS = {
  400: "Requisição inválida. Revise os dados e tente novamente.",
  401: "Sua sessão expirou. Faça login novamente.",
  403: "Você não tem permissão para realizar esta ação.",
  404: "Registro não encontrado.",
  409: "Conflito: este registro já existe ou está em uso.",
  422: "Dados inválidos. Revise os campos e tente novamente.",
  500: "Erro interno do servidor.",
  502: "O servidor está temporariamente indisponível. Tente novamente em instantes.",
  503: "Serviço temporariamente indisponível. Tente novamente em instantes.",
  504: "O servidor demorou demais para responder. Tente novamente.",
};

// Código de rastreio da requisição (ver o interceptor em services/api.js) — vem do header de resposta
// do gateway quando a requisição chegou lá; se nem isso aconteceu (erro de rede puro), usa o id que o
// próprio front gerou ao montar a requisição.
function idDeRastreio(erro) {
  return erro?.response?.headers?.["x-request-id"] || erro?.config?.headers?.["X-Request-Id"] || null;
}

function comCodigo(mensagem, erro) {
  const id = idDeRastreio(erro);
  return id ? `${mensagem} (código: ${id})` : mensagem;
}

// Extrai uma mensagem de erro assertiva e rastreável: distingue timeout, falha de rede (sem resposta
// nenhuma do servidor), a mensagem que o backend mandou (400 de validação, 404, 409... — o NestJS manda
// "message" como texto ou como lista de textos; a lista vira um texto com uma mensagem por linha), e,
// na falta de tudo isso, um fallback por status HTTP — sempre com o código de rastreio anexado, para o
// usuário poder reportar e isso ser localizável nos logs (ver RequestIdMiddleware no gateway).
export function mensagemDeErro(erro, padrao) {
  if (erro?.code === "ECONNABORTED") {
    return comCodigo("A operação demorou demais e foi cancelada. Verifique sua conexão e tente novamente.", erro);
  }

  if (!erro?.response && erro?.request) {
    return comCodigo("Não foi possível conectar ao servidor. Verifique sua conexão com a internet e tente novamente.", erro);
  }

  const mensagemBackend = erro?.response?.data?.message;
  if (Array.isArray(mensagemBackend)) return comCodigo(mensagemBackend.join("\n"), erro);
  if (mensagemBackend) return comCodigo(mensagemBackend, erro);

  const status = erro?.response?.status;
  return comCodigo(MENSAGENS_POR_STATUS[status] || padrao, erro);
}

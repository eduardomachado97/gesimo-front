// "Atualizar" a página sem recarregar o documento. Um reload de verdade perde o access token (vive só em
// memória) e, sem "Manter-se conectado", derrubaria a sessão no login. Em vez disso, o App remonta a
// rota atual (os dados são buscados de novo) mantendo token, rota e filtros da URL.
const NOME_DO_EVENTO = "gesimo:atualizar-pagina";

export function atualizarPaginaAtual() {
  window.dispatchEvent(new Event(NOME_DO_EVENTO));
}

// Escuta o pedido de atualização (botão ou F5 / Ctrl+R). Devolve a função que remove os ouvintes.
export function aoPedirAtualizacao(aoAtualizar) {
  const aoApertarTecla = (evento) => {
    const ehF5 = evento.key === "F5";
    const ehCtrlR = (evento.ctrlKey || evento.metaKey) && evento.key.toLowerCase() === "r";
    if (!ehF5 && !ehCtrlR) return;

    evento.preventDefault();
    aoAtualizar();
  };

  window.addEventListener(NOME_DO_EVENTO, aoAtualizar);
  window.addEventListener("keydown", aoApertarTecla);

  return () => {
    window.removeEventListener(NOME_DO_EVENTO, aoAtualizar);
    window.removeEventListener("keydown", aoApertarTecla);
  };
}

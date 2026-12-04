// Dentro do Electron, alert()/confirm()/prompt() abrem uma caixa de diálogo NATIVA do sistema. Achado
// real (reportado no cliente instalado): depois que um desses diálogos fecha, o conteúdo da janela
// fica sem foco de teclado — os campos dos formulários deixam de aceitar clique e digitação, e só
// reiniciar o programa resolvia. É um problema conhecido do Electron (o foco não volta sozinho ao
// conteúdo da página depois do diálogo modal).
//
// Em vez de tocar nos ~90 pontos que chamam esses diálogos, embrulhamos os três uma única vez: a
// chamada original continua bloqueando e devolvendo o mesmo resultado, e logo em seguida pedimos ao
// processo principal para devolver o foco à janela (ver "janela:restaurar-foco" em electron/main.js).
// No navegador comum (sem window.gesimoJanela) nada muda.
const DIALOGOS_NATIVOS = ["alert", "confirm", "prompt"];

export function protegerDialogosNativos() {
  if (!window.gesimoJanela?.restaurarFoco) return;

  for (const nome of DIALOGOS_NATIVOS) {
    const original = window[nome].bind(window);

    window[nome] = (...argumentos) => {
      try {
        return original(...argumentos);
      } finally {
        // O diálogo já fechou quando a chamada acima retorna. Falha do IPC não pode quebrar o fluxo
        // de quem chamou o diálogo, por isso o erro é só ignorado.
        window.gesimoJanela.restaurarFoco().catch(() => {});
      }
    };
  }
}

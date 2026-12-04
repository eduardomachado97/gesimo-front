import { useEffect, useRef, useState } from "react";
import { HelpCircle, Minus, RotateCw, Square, Copy, X } from "lucide-react";
import { atualizarPaginaAtual } from "../../utils/atualizarPagina";
import AvisoAtualizacao from "../AvisoAtualizacao";

const NOME_JANELA = "Estilo Imóveis - GesImo";

// Titlebar própria, nas cores da Estilo — substitui a moldura padrão do Windows (main.js cria a
// janela com frame: false) e o menu nativo File/Edit/View/Window que vinha com ela, sem nenhuma
// função real além do que a própria Ajuda (abaixo) já cobre. Só renderiza dentro do executável
// Electron (window.gesimoDesktop, mesma guarda usada em AvisoAtualizacao/Backup) — no navegador
// comum (Docker/nuvem) o componente nem monta, e a página fica exatamente como antes.
export default function BarraDeTitulo() {
  const [maximizada, setMaximizada] = useState(() => window.gesimoJanela?.estaMaximizadaInicialmente ?? false);
  const [ajudaAberta, setAjudaAberta] = useState(false);
  const ajudaRef = useRef(null);

  useEffect(() => {
    if (!window.gesimoJanela) return;
    // Cobre também maximizar pela borda/Win+Seta, não só o botão abaixo — a janela continua
    // respondendo a isso nativamente mesmo sem moldura (ver main.js).
    window.gesimoJanela.onMaximizadoMudou((novoValor) => setMaximizada(novoValor));
  }, []);

  useEffect(() => {
    function handleClickFora(evento) {
      if (ajudaRef.current && !ajudaRef.current.contains(evento.target)) {
        setAjudaAberta(false);
      }
    }
    document.addEventListener("mousedown", handleClickFora);
    return () => document.removeEventListener("mousedown", handleClickFora);
  }, []);

  if (!window.gesimoDesktop) return null;

  const nomeApp = window.gesimoModo === "servidor" ? "GesImo Servidor" : "GesImo Cliente";

  return (
    <div
      className="regiao-arrastavel relative flex h-9 shrink-0 select-none items-center bg-brand-1000 text-white"
      onDoubleClick={() => window.gesimoJanela.maximizarOuRestaurar()}
    >
      <div className="pointer-events-none absolute left-1/2 flex -translate-x-1/2 items-center gap-2">
        {window.gesimoIcone && <img src={window.gesimoIcone} alt="" className="h-4 w-4" />}
        <span className="text-xs font-medium tracking-wide text-brand-50">{NOME_JANELA}</span>
      </div>

      <div className="regiao-nao-arrastavel ml-auto flex h-full items-center">
        <AvisoAtualizacao />

        <button
          onClick={atualizarPaginaAtual}
          title="Atualizar página (F5)"
          aria-label="Atualizar página"
          className="rounded-lg p-2 text-brand-100 transition-colors hover:bg-brand-800"
        >
          <RotateCw size={15} />
        </button>

        <div className="relative" ref={ajudaRef}>
          <button
            onClick={() => setAjudaAberta((aberto) => !aberto)}
            title="Ajuda"
            aria-label="Ajuda"
            className="rounded-lg p-2 text-brand-100 transition-colors hover:bg-brand-800"
          >
            <HelpCircle size={15} />
          </button>

          {ajudaAberta && (
            <div className="absolute right-0 top-full z-[100] mt-2 w-64 rounded-xl border border-gray-100 bg-white py-1 text-sm text-gray-700 shadow-2xl ring-1 ring-black/10">
              <div className="border-b border-gray-100 px-4 py-2.5 text-xs text-gray-400">
                {nomeApp} — Versão {window.gesimoVersao}
              </div>
              <button
                onClick={() => {
                  setAjudaAberta(false);
                  window.gesimoAjuda.testarConexaoAtualizacao();
                }}
                className="w-full px-4 py-2.5 text-left transition-colors hover:bg-gray-50"
              >
                Testar conexão de atualização
              </button>
              {window.gesimoModo === "servidor" && (
                <button
                  onClick={() => {
                    setAjudaAberta(false);
                    window.gesimoAjuda.abrirStatusEManutencao();
                  }}
                  className="w-full px-4 py-2.5 text-left transition-colors hover:bg-gray-50"
                >
                  Status e manutenção
                </button>
              )}
            </div>
          )}
        </div>

        <button
          onClick={() => window.gesimoJanela.minimizar()}
          title="Minimizar"
          aria-label="Minimizar"
          className="flex h-full w-11 items-center justify-center transition-colors hover:bg-brand-800"
        >
          <Minus size={15} />
        </button>

        <button
          onClick={() => window.gesimoJanela.maximizarOuRestaurar()}
          title={maximizada ? "Restaurar" : "Maximizar"}
          aria-label={maximizada ? "Restaurar" : "Maximizar"}
          className="flex h-full w-11 items-center justify-center transition-colors hover:bg-brand-800"
        >
          {maximizada ? <Copy size={13} /> : <Square size={13} />}
        </button>

        {/* Destaque de cor só no fechar (dentro da paleta — brand-600, o mesmo tom de "ação
            primária" já usado em botões como "Baixar agora"), pra diferenciar de minimizar/
            maximizar sem sair do visual da marca. */}
        <button
          onClick={() => window.gesimoJanela.fechar()}
          title="Fechar"
          aria-label="Fechar"
          className="flex h-full w-11 items-center justify-center transition-colors hover:bg-brand-600"
        >
          <X size={15} />
        </button>
      </div>
    </div>
  );
}

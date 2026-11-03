import { useEffect, useRef, useState } from "react";
import { Download, RefreshCw, CheckCircle2, AlertCircle } from "lucide-react";

const TEXTO_POR_FASE = {
  verificando: () => "Verificando atualizações...",
  atualizada: () => "Você já está na versão mais recente.",
  disponivel: (estado) => `Atualização disponível (versão ${estado.versao}).`,
  baixando: () => "Baixando atualização...",
  pronta: () => "Atualização pronta para instalar.",
  erro: (estado) => (estado.mensagemErro ? `Erro ao verificar: ${estado.mensagemErro}` : "Erro ao verificar atualizações."),
};

const TEMPO_SOME_SOZINHO_MS = 6000;

// Widget fixo no canto inferior direito, só dentro do executável Electron (window.gesimoAtualizacoes,
// exposto pelo preload.js — em nada mais, como o Docker/nuvem, o componente nem renderiza). O botão de
// verificar fica sempre disponível aqui; o texto/ação muda conforme o estado que main.js manda por IPC
// (ver electron/atualizacoes.js). Nada de diálogo automático: quem decide baixar/instalar é o usuário,
// no momento que for mais conveniente — "atualizada"/"erro" são só informativos e somem sozinhos.
export default function AvisoAtualizacao() {
  const [estado, setEstado] = useState({ fase: "ociosa" });
  const timeoutRef = useRef(null);

  useEffect(() => {
    if (!window.gesimoAtualizacoes) return;

    window.gesimoAtualizacoes.onEstado((novoEstado) => {
      clearTimeout(timeoutRef.current);
      setEstado(novoEstado);

      if (novoEstado.fase === "atualizada" || novoEstado.fase === "erro") {
        timeoutRef.current = setTimeout(() => setEstado({ fase: "ociosa" }), TEMPO_SOME_SOZINHO_MS);
      }
    });

    return () => clearTimeout(timeoutRef.current);
  }, []);

  if (!window.gesimoAtualizacoes) return null;

  const verificando = estado.fase === "verificando";
  const baixando = estado.fase === "baixando";
  const gerarTexto = TEXTO_POR_FASE[estado.fase];
  const texto = gerarTexto ? gerarTexto(estado) : null;

  const acao =
    estado.fase === "disponivel"
      ? { label: "Baixar agora", onClick: () => window.gesimoAtualizacoes.baixar() }
      : estado.fase === "pronta"
        ? { label: "Reiniciar e instalar", onClick: () => window.gesimoAtualizacoes.instalar() }
        : null;

  const Icone = estado.fase === "erro" ? AlertCircle : estado.fase === "pronta" || estado.fase === "atualizada" ? CheckCircle2 : Download;
  const corIcone =
    estado.fase === "erro" ? "text-red-500" : estado.fase === "pronta" || estado.fase === "atualizada" ? "text-emerald-500" : "text-brand-500";

  return (
    <div className="fixed bottom-4 right-4 z-50 flex items-center gap-3 bg-white border border-gray-200 shadow-lg rounded-xl px-4 py-2.5 text-sm text-gray-700">
      {texto && (
        <div className="flex items-center gap-2">
          <Icone size={16} className={`${corIcone} shrink-0`} />
          <span>{texto}</span>
        </div>
      )}

      {acao && (
        <button
          onClick={acao.onClick}
          className="text-xs font-medium bg-brand-600 hover:bg-brand-700 text-white px-3 py-1.5 rounded-lg transition-colors"
        >
          {acao.label}
        </button>
      )}

      <button
        onClick={() => window.gesimoAtualizacoes.verificarAgora()}
        disabled={verificando || baixando}
        title="Verificar se há uma versão nova"
        aria-label="Verificar atualizações"
        className="text-gray-400 hover:text-gray-700 p-1.5 rounded-lg hover:bg-gray-100 disabled:opacity-50 disabled:hover:bg-transparent transition-colors"
      >
        <RefreshCw size={14} className={verificando ? "animate-spin" : ""} />
      </button>
    </div>
  );
}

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

// Ícone fixo na titlebar (ver components/BarraDeTitulo), só dentro do executável Electron
// (window.gesimoAtualizacoes, exposto pelo preload.js — em nada mais, como o Docker/nuvem, o
// componente nem renderiza). O botão de verificar fica sempre disponível aqui; o balão abaixo dele
// aparece com o texto/ação conforme o estado que main.js manda por IPC (ver electron/atualizacoes.js)
// — mesma condição de antes (só aparece quando há algo a dizer), só que pra baixo em vez de expandir
// pro lado, já que agora vive no topo da janela. Nada de diálogo automático: quem decide
// baixar/instalar é o usuário, no momento que for mais conveniente — "atualizada"/"erro" são só
// informativos e somem sozinhos.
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
  const balaoAberto = estado.fase !== "ociosa";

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
    <div className="relative">
      <button
        onClick={() => window.gesimoAtualizacoes.verificarAgora()}
        disabled={verificando || baixando}
        title="Verificar se há uma versão nova"
        aria-label="Verificar atualizações"
        className="p-2 rounded-lg text-brand-100 hover:bg-brand-800 disabled:opacity-50 disabled:hover:bg-transparent transition-colors"
      >
        <RefreshCw size={15} className={verificando ? "animate-spin" : ""} />
      </button>

      {balaoAberto && (
        <div className="absolute right-0 top-full mt-2 w-72 bg-white rounded-xl shadow-2xl ring-1 ring-black/10 z-[100] p-3 text-sm text-gray-700">
          {texto && (
            <div className="flex items-center gap-2">
              <Icone size={16} className={`${corIcone} shrink-0`} />
              <span>{texto}</span>
            </div>
          )}

          {acao && (
            <button
              onClick={acao.onClick}
              className="mt-2 w-full text-xs font-medium bg-brand-600 hover:bg-brand-700 text-white px-3 py-1.5 rounded-lg transition-colors"
            >
              {acao.label}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

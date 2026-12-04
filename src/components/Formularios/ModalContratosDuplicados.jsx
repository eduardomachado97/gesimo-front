import { useState } from "react";
import { AlertTriangle, FileText } from "lucide-react";
import Button from "../Button";
import { unificarContratosDoGrupo } from "../../services/grupos";
import { enderecoDoImovel } from "../../utils/posse";
import { formatarMoeda } from "../../utils/formatacao";
import { mensagemDeErro } from "../../utils/erros";

const plural = (quantidade, singular, pluralDaPalavra) => `${quantidade} ${quantidade === 1 ? singular : pluralDaPalavra}`;

// Tudo o que ficaria para trás se o contrato fosse o excluído: o usuário escolhe qual contrato fica sabendo disso.
const descreverOQueFicaParaTras = (contrato) => {
  const itens = [];
  if (contrato.temPdf) itens.push("o PDF do contrato");
  if (contrato.aditivosAtivos > 0) itens.push(plural(contrato.aditivosAtivos, "aditivo", "aditivos"));
  if (contrato.locatariosAdicionais > 0) itens.push(plural(contrato.locatariosAdicionais, "co-locatário", "co-locatários"));
  if (contrato.despesasPagas > 0) itens.push(plural(contrato.despesasPagas, "despesa já paga", "despesas já pagas"));
  return itens;
};

// Contrato "que fica" sugerido: o que tem o PDF anexado (é o que não se quer perder); sem PDF, o mais antigo.
const contratoSugeridoParaFicar = (conjunto) => (conjunto.contratos.find((contrato) => contrato.temPdf) ?? conjunto.contratos[0]).id;

function ConjuntoDeContratos({ grupo, conjunto, onUnificado }) {
  const [idQueFica, setIdQueFica] = useState(() => contratoSugeridoParaFicar(conjunto));
  const [unificando, setUnificando] = useState(false);
  const [erro, setErro] = useState(null);

  const imovelPorId = new Map(grupo.imoveis.map((imovel) => [imovel.id, imovel]));
  const enderecoDe = (idImovel) => (imovelPorId.has(idImovel) ? enderecoDoImovel(imovelPorId.get(idImovel)) : `Imóvel #${idImovel}`);

  const contratoQueFica = conjunto.contratos.find((contrato) => contrato.id === idQueFica);
  const duplicados = conjunto.contratos.filter((contrato) => contrato.id !== idQueFica);

  const unificar = async () => {
    const mensagem = `Unificar ${conjunto.contratos.length} contratos num só? O contrato escolhido passa a valer ${formatarMoeda(contratoQueFica.valorAluguel)} pelas ${conjunto.contratos.length} lojas e os outros são excluídos.`;
    if (!window.confirm(mensagem)) return;

    setErro(null);
    setUnificando(true);
    try {
      await unificarContratosDoGrupo(grupo.id, {
        idContratoQueFica: idQueFica,
        idsContratosDuplicados: duplicados.map((contrato) => contrato.id),
      });
      onUnificado();
    } catch (falha) {
      console.error("Erro ao unificar os contratos:", falha);
      setErro(mensagemDeErro(falha, "Não foi possível unificar os contratos."));
      setUnificando(false);
    }
  };

  return (
    <div className="border border-gray-200 rounded-xl p-4 space-y-3">
      <p className="text-sm font-medium text-gray-900">
        {conjunto.contratos.length} lojas com um contrato cada, do mesmo locador e locatário e com o mesmo valor
      </p>

      <fieldset className="space-y-2" disabled={unificando}>
        <legend className="text-xs text-gray-500 mb-1">Qual contrato deve ficar?</legend>
        {conjunto.contratos.map((contrato) => {
          const escolhido = contrato.id === idQueFica;
          const etiquetas = descreverOQueFicaParaTras(contrato);

          return (
            <label
              key={contrato.id}
              className={`flex items-start gap-3 p-3 rounded-lg border cursor-pointer text-sm ${escolhido ? "border-brand-500 bg-brand-50" : "border-gray-200 hover:bg-gray-50"}`}
            >
              <input
                type="radio"
                className="mt-1"
                name={`contrato-que-fica-${conjunto.contratos[0].id}`}
                checked={escolhido}
                onChange={() => setIdQueFica(contrato.id)}
              />
              <span className="min-w-0">
                <span className="block font-medium text-gray-900">
                  {formatarMoeda(contrato.valorAluguel)} — {contrato.nome || `Contrato #${contrato.id}`}
                </span>
                <span className="block text-gray-600">{enderecoDe(contrato.idImovel)}</span>
                {etiquetas.length > 0 && (
                  <span className="mt-1 flex items-center gap-1 text-xs text-gray-500">
                    <FileText size={12} /> Tem {etiquetas.join(", ")}
                  </span>
                )}
              </span>
            </label>
          );
        })}
      </fieldset>

      <div className="text-sm text-gray-700 space-y-2">
        <p>
          Depois de unificar: <strong>{formatarMoeda(contratoQueFica.valorAluguel)} pelas {conjunto.contratos.length} lojas</strong>, num contrato só.
        </p>

        {duplicados.map((contrato) => {
          const aoFicarParaTras = descreverOQueFicaParaTras(contrato);
          if (aoFicarParaTras.length === 0) return null;

          return (
            <p key={contrato.id} className="flex items-start gap-2 text-amber-800">
              <AlertTriangle size={16} className="shrink-0 mt-0.5" />
              <span>
                O contrato {contrato.nome || `#${contrato.id}`} será excluído e leva {aoFicarParaTras.join(", ")}: deixam de aparecer no
                histórico da loja e nos relatórios (um ADMIN pode reativar o contrato).
              </span>
            </p>
          );
        })}
      </div>

      {erro && (
        <div role="alert" className="flex items-start gap-2 p-3 rounded-xl border border-red-200 bg-red-50 text-sm text-red-800">
          <AlertTriangle size={16} className="shrink-0 mt-0.5" />
          <p>{erro}</p>
        </div>
      )}

      <div className="flex justify-end">
        <Button variant="primary" type="button" onClick={unificar} disabled={unificando}>
          {unificando ? "Unificando..." : "Unificar estes contratos"}
        </Button>
      </div>
    </div>
  );
}

// Aviso de contratos que parecem duplicados: lojas do grupo com um contrato cada, do mesmo locador e locatário e
// com o mesmo valor. Quem cadastrou uma loja de cada vez pode ter lançado o MESMO contrato em cada uma; somados,
// o aluguel sairia em dobro na memória do grupo. Aqui o usuário confere e, se for o caso, unifica num clique.
// "Manter separados" registra que são contratos de verdade distintos (o aviso deixa de abrir sozinho);
// "Fechar" só fecha, e o aviso volta na próxima visita.
export default function ModalContratosDuplicados({ grupo, onClose, onManterSeparados, onUnificado }) {
  return (
    <div className="space-y-5">
      <p className="text-sm text-gray-700">
        Encontramos lojas deste grupo com <strong>contratos separados do mesmo locatário</strong>. Se for o mesmo contrato cadastrado em
        cada loja, a memória de cálculo vai somar o aluguel mais de uma vez. Unifique-os para que o aluguel conste uma vez só,
        &quot;pelas lojas&quot;. Se forem contratos realmente diferentes, escolha &quot;Manter separados&quot;.
      </p>

      {grupo.contratosPossivelmenteDuplicados.map((conjunto) => (
        <ConjuntoDeContratos key={conjunto.contratos.map((contrato) => contrato.id).join("-")} grupo={grupo} conjunto={conjunto} onUnificado={onUnificado} />
      ))}

      <div className="pt-2 flex justify-end gap-3 border-t">
        <Button variant="secondary" type="button" onClick={onClose}>Fechar</Button>
        <Button variant="outline" type="button" onClick={onManterSeparados}>Manter separados</Button>
      </div>
    </div>
  );
}

import { useState } from "react";
import Button from "../Button";
import { criarAditivo, atualizarAditivo } from "../../services/contratos";
import { mensagemDeErro } from "../../utils/posse";

// Cadastra ou edita um aditivo (PDF + vigência). Com "aditivo" informado vira edição: os campos
// vêm preenchidos e o PDF só é trocado se um arquivo novo for escolhido. Valor, partes e comissão
// continuam no contrato; o aditivo só altera o contrato se for marcado como prorrogação.
export default function FormularioAditivo({ contrato, aditivo = null, onClose, onSuccess }) {
  const modoEdicao = Boolean(aditivo);

  const [arquivo, setArquivo] = useState(null);
  const [dataInicio, setDataInicio] = useState(aditivo?.dataInicio?.slice(0, 10) ?? "");
  const [dataFim, setDataFim] = useState(aditivo?.dataFim?.slice(0, 10) ?? "");
  const [prorrogacao, setProrrogacao] = useState(Boolean(aditivo?.prorrogacao));
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErro(null);

    if (!modoEdicao && !arquivo) {
      setErro("Anexe o PDF do aditivo.");
      return;
    }
    if (dataFim < dataInicio) {
      setErro("A data de fim não pode ser anterior à data de início.");
      return;
    }

    const dados = { dataInicio, dataFim, prorrogacao, arquivo };

    setEnviando(true);
    try {
      if (modoEdicao) {
        await atualizarAditivo(contrato.id, aditivo.id, dados);
      } else {
        await criarAditivo(contrato.id, dados);
      }
      onSuccess();
    } catch (erroDaRequisicao) {
      console.error("Erro ao salvar o aditivo:", erroDaRequisicao);
      setErro(mensagemDeErro(erroDaRequisicao, "Erro ao salvar o aditivo. Tente novamente."));
    } finally {
      setEnviando(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="p-6 space-y-4">
      <div className="rounded-lg bg-gray-50 border border-gray-100 p-3 text-sm">
        <p className="font-medium text-gray-900">{contrato.nome || `Contrato #${contrato.id}`}</p>
      </div>

      <div>
        <label className="block text-sm text-gray-700 mb-1">
          {modoEdicao ? "Substituir o PDF (opcional)" : "PDF do aditivo"}
        </label>
        <input
          type="file"
          accept=".pdf"
          onChange={(e) => setArquivo(e.target.files?.[0] || null)}
          className="w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-brand-50 file:text-brand-700 hover:file:bg-brand-100"
        />
        {modoEdicao && (
          <p className="text-xs text-gray-500 mt-1">Sem escolher um arquivo, o PDF já enviado é mantido.</p>
        )}
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-sm text-gray-700 mb-1">Início da vigência</label>
          <input
            type="date"
            value={dataInicio}
            onChange={(e) => setDataInicio(e.target.value)}
            required
            className="w-full p-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-brand-500 outline-none"
          />
        </div>
        <div>
          <label className="block text-sm text-gray-700 mb-1">Fim da vigência</label>
          <input
            type="date"
            value={dataFim}
            onChange={(e) => setDataFim(e.target.value)}
            min={dataInicio || undefined}
            required
            className="w-full p-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-brand-500 outline-none"
          />
        </div>
      </div>

      <label className="flex items-start gap-2 text-sm text-gray-700 cursor-pointer">
        <input
          type="checkbox"
          checked={prorrogacao}
          onChange={(e) => setProrrogacao(e.target.checked)}
          className="mt-0.5 h-4 w-4 rounded border-gray-300 text-brand-600 focus:ring-brand-500"
        />
        <span>Aditivo de prorrogação (marcar essa opção prorroga a vigência do contrato anexado)</span>
      </label>

      {erro && <p className="text-sm text-red-700">{erro}</p>}

      <div className="pt-4 flex justify-end gap-3">
        <Button variant="secondary" type="button" onClick={onClose} disabled={enviando}>
          Cancelar
        </Button>
        <Button variant="primary" type="submit" disabled={enviando}>
          {enviando ? "Salvando..." : modoEdicao ? "Salvar alterações" : "Salvar aditivo"}
        </Button>
      </div>
    </form>
  );
}

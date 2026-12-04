import { useState } from "react";
import { AlertTriangle } from "lucide-react";
import Button from "../Button";
import { encerrarContratosDoGrupo, excluirGrupo } from "../../services/grupos";
import { hojeIso } from "../../utils/formatacao";
import { mensagemDeErro } from "../../utils/erros";

// Duas ações perigosas do grupo, no mesmo formato de confirmação:
//  - "encerrar": rescinde todos os contratos ativos dos imóveis do grupo de uma vez (eles ficam disponíveis);
//  - "apagar": desfaz o grupo (os imóveis continuam existindo), com a opção de também encerrar os contratos.
// Os contratos são independentes do grupo: apagar o grupo, por padrão, não encosta em nenhum deles.
export default function ModalEncerrarOuApagarGrupo({ modo, grupo, onClose, onSuccess }) {
  const apagando = modo === "apagar";
  const [encerrarContratos, setEncerrarContratos] = useState(!apagando);
  const [dataRescisao, setDataRescisao] = useState(hojeIso());
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState(null);

  const temContratos = grupo.contratosAtivos.length > 0;
  const vaiEncerrar = apagando ? encerrarContratos && temContratos : true;

  const confirmar = async () => {
    setErro(null);
    setSalvando(true);
    try {
      if (apagando) {
        await excluirGrupo(grupo.id, { encerrarContratos: encerrarContratos && temContratos, dataRescisao: vaiEncerrar ? dataRescisao : undefined });
      } else {
        await encerrarContratosDoGrupo(grupo.id, dataRescisao);
      }
      onSuccess();
    } catch (falha) {
      console.error("Erro na operação do grupo:", falha);
      setErro(mensagemDeErro(falha, "Não foi possível concluir a operação."));
    } finally {
      setSalvando(false);
    }
  };

  return (
    <div className="space-y-5">
      {apagando ? (
        <p className="text-sm text-gray-700">
          Apagar o grupo <strong>&quot;{grupo.nome}&quot;</strong>? Só o grupo é apagado: os imóveis continuam cadastrados, apenas
          deixam de ser agrupados. As memórias de cálculo já geradas para o grupo continuam como estão.
        </p>
      ) : (
        <p className="text-sm text-gray-700">
          Encerrar <strong>todos os contratos ativos</strong> dos imóveis do grupo <strong>&quot;{grupo.nome}&quot;</strong>? Cada contrato é
          rescindido (um contrato compartilhado é encerrado inteiro) e os imóveis ficam disponíveis.
        </p>
      )}

      {apagando && temContratos && (
        <label className="flex items-start gap-2 text-sm text-gray-700 cursor-pointer">
          <input type="checkbox" className="mt-1" checked={encerrarContratos} onChange={(e) => setEncerrarContratos(e.target.checked)} />
          <span>
            Também encerrar os {grupo.contratosAtivos.length} contrato(s) ativo(s) e deixar todos os imóveis disponíveis.
            <span className="block text-xs text-gray-500">Desmarcado: os contratos continuam valendo, só deixam de estar agrupados.</span>
          </span>
        </label>
      )}

      {vaiEncerrar && (
        <div>
          <label htmlFor="grupo-data-rescisao" className="block text-sm text-gray-700 mb-1">Data de encerramento dos contratos</label>
          <input
            id="grupo-data-rescisao"
            type="date"
            value={dataRescisao}
            onChange={(e) => setDataRescisao(e.target.value)}
            className="p-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-brand-500 outline-none"
          />
        </div>
      )}

      {!apagando && !temContratos && (
        <p className="text-sm text-gray-500 italic">Nenhum imóvel deste grupo tem contrato ativo.</p>
      )}

      {erro && (
        <div role="alert" className="flex items-start gap-2 p-3 rounded-xl border border-red-200 bg-red-50 text-sm text-red-800">
          <AlertTriangle size={16} className="shrink-0 mt-0.5" />
          <p>{erro}</p>
        </div>
      )}

      <div className="pt-2 flex justify-end gap-3 border-t">
        <Button variant="secondary" type="button" onClick={onClose} disabled={salvando}>Cancelar</Button>
        <Button
          variant="primary"
          type="button"
          onClick={confirmar}
          disabled={salvando || (!apagando && !temContratos)}
          className="bg-red-600 hover:bg-red-700 text-white border-none"
        >
          {salvando ? "Aguarde..." : apagando ? "Apagar grupo" : "Encerrar contratos"}
        </Button>
      </div>
    </div>
  );
}

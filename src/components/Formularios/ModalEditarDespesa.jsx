import { useState } from "react";
import Button from "../Button";
import CampoDecimal from "../CampoDecimal";
import { atualizarDespesa } from "../../services/despesas";
import { mensagemDeErro } from "../../utils/erros";
import { numeroParaCampo, paraNumero } from "../../utils/formatacao";
import { TIPOS_DESPESA } from "../../utils/memoriaCalculo";
import SeletorProprietario from "../SeletorProprietario";
import { campoDeProprietario } from "../../utils/proprietarioDaDespesa";

const classeCampo =
  "w-full p-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-brand-500 outline-none bg-white disabled:bg-gray-50 disabled:text-gray-400";

// Correção de uma despesa já lançada (ex.: um erro de digitação na descrição). Numa despesa PAGA o
// backend trava valor, tipo e vencimento (o caixa já foi movimentado com eles): aqui esses campos já
// aparecem desabilitados. O proprietário responsável (imóvel com vários donos) pode ser trocado mesmo numa despesa
// paga: muda só de quem ela é abatida.
export default function ModalEditarDespesa({ despesa, imovelId, onClose, onSuccess }) {
  const paga = despesa.status === "PAGA";

  const [formData, setFormData] = useState({
    descricao: despesa.descricao || "",
    tipo: despesa.tipo,
    valor: numeroParaCampo(despesa.valor),
    dataVencimento: (despesa.dataVencimento || "").slice(0, 10),
    competencia: (despesa.competencia || despesa.dataVencimento || "").slice(0, 7),
  });
  const [idLocadorDestino, setIdLocadorDestino] = useState(despesa.idLocadorDestino ?? "");
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState(null);

  const atualizarCampo = (campo, valor) => setFormData((atual) => ({ ...atual, [campo]: valor }));

  const salvar = async (e) => {
    e.preventDefault();
    setErro(null);

    const descricao = formData.descricao.trim();
    const valor = paraNumero(formData.valor);
    if (!descricao) return setErro("Informe a descrição da despesa.");
    if (!paga && !(valor > 0)) return setErro("Informe um valor maior que zero.");

    // Despesa paga: só o que o backend aceita mudar. Os campos travados nem são enviados.
    const destino = campoDeProprietario(formData.tipo, idLocadorDestino);
    const alteracoes = paga
      ? { descricao, competencia: `${formData.competencia}-01`, ...destino }
      : {
          ...destino,
          descricao,
          tipo: formData.tipo,
          valor,
          dataVencimento: formData.dataVencimento,
          competencia: `${formData.competencia}-01`,
        };

    setSalvando(true);
    try {
      await atualizarDespesa(despesa.id, alteracoes);
      onSuccess();
    } catch (erroRequisicao) {
      console.error("Erro ao corrigir a despesa:", erroRequisicao);
      setErro(mensagemDeErro(erroRequisicao, "Erro ao corrigir a despesa."));
    } finally {
      setSalvando(false);
    }
  };

  return (
    <form onSubmit={salvar} className="p-6 space-y-4">
      {paga && (
        <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
          Esta despesa já foi paga: só a descrição, o mês de referência e o proprietário responsável podem ser corrigidos.
        </p>
      )}

      <div>
        <label htmlFor="editar-despesa-descricao" className="block text-sm text-gray-700 mb-1">Descrição</label>
        <input
          id="editar-despesa-descricao"
          type="text"
          value={formData.descricao}
          onChange={(e) => atualizarCampo("descricao", e.target.value)}
          maxLength={255}
          required
          className={classeCampo}
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor="editar-despesa-tipo" className="block text-sm text-gray-700 mb-1">Tipo</label>
          <select
            id="editar-despesa-tipo"
            value={formData.tipo}
            onChange={(e) => atualizarCampo("tipo", e.target.value)}
            disabled={paga}
            className={classeCampo}
          >
            {TIPOS_DESPESA.map((tipo) => (
              <option key={tipo.value} value={tipo.value}>{tipo.label}</option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="editar-despesa-valor" className="block text-sm text-gray-700 mb-1">Valor</label>
          <CampoDecimal
            id="editar-despesa-valor"
            prefixo="R$"
            value={formData.valor}
            onChange={(valor) => atualizarCampo("valor", valor)}
            disabled={paga}
          />
        </div>

        <div>
          <label htmlFor="editar-despesa-vencimento" className="block text-sm text-gray-700 mb-1">Vencimento</label>
          <input
            id="editar-despesa-vencimento"
            type="date"
            value={formData.dataVencimento}
            onChange={(e) => atualizarCampo("dataVencimento", e.target.value)}
            disabled={paga}
            required
            className={classeCampo}
          />
        </div>

        <div>
          <label htmlFor="editar-despesa-competencia" className="block text-sm text-gray-700 mb-1">Mês de referência</label>
          <input
            id="editar-despesa-competencia"
            type="month"
            value={formData.competencia}
            onChange={(e) => atualizarCampo("competencia", e.target.value)}
            required
            className={classeCampo}
          />
        </div>
      </div>

      <SeletorProprietario tipo={formData.tipo} idLocadorDestino={idLocadorDestino} idImovel={despesa.idImovel ?? imovelId} onChange={setIdLocadorDestino} />

      {erro && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {erro}
        </div>
      )}

      <div className="pt-4 flex justify-end gap-3 border-t">
        <Button variant="secondary" type="button" onClick={onClose} disabled={salvando}>
          Cancelar
        </Button>
        <Button variant="primary" type="submit" disabled={salvando}>
          {salvando ? "Salvando..." : "Salvar"}
        </Button>
      </div>
    </form>
  );
}

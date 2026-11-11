import { useState } from "react";
import Button from "../Button";
import { atualizarCompetenciaDespesa } from "../../services/despesas";
import { mensagemDeErro } from "../../utils/erros";

// Correção pontual do mês de referência de uma despesa já lançada — achado real: despesas lançadas
// antes do campo "competência" existir (ou com o mês errado por engano) ficavam sem nenhuma forma de
// correção pela tela, já que uma despesa PAGA não pode ser excluída e relançada. Nunca bloqueia pelo
// status — é exatamente o caso de uma despesa já PAGA o mais comum de precisar disso.
export default function ModalEditarCompetencia({ despesa, onClose, onSuccess }) {
  const competenciaAtual = (despesa.competencia || despesa.dataVencimento).slice(0, 7);
  const [competencia, setCompetencia] = useState(competenciaAtual);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState(null);

  const salvar = async (e) => {
    e.preventDefault();
    setErro(null);
    setSalvando(true);
    try {
      await atualizarCompetenciaDespesa(despesa.id, `${competencia}-01`);
      onSuccess();
    } catch (erroRequisicao) {
      console.error("Erro ao corrigir o mês de referência:", erroRequisicao);
      setErro(mensagemDeErro(erroRequisicao, "Erro ao corrigir o mês de referência."));
    } finally {
      setSalvando(false);
    }
  };

  return (
    <form onSubmit={salvar} className="p-6 space-y-4">
      <p className="text-sm text-gray-500">
        Corrige o mês a que esta despesa se refere (ex.: aluguel usado em novembro, pago com vencimento
        em dezembro) — usado pelos recibos de aluguel para encontrar a despesa certa. Não altera o
        vencimento nem reabre a baixa financeira.
      </p>

      <div>
        <label htmlFor="editar-competencia-mes" className="block text-sm text-gray-700 mb-1">
          Mês de referência
        </label>
        <input
          id="editar-competencia-mes"
          type="month"
          value={competencia}
          onChange={(e) => setCompetencia(e.target.value)}
          required
          className="w-full p-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-brand-500 outline-none bg-white"
        />
      </div>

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

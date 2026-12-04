import ListaDeDespesasAbatidas from "../ListaDeDespesasAbatidas";
import { formatarMoeda } from "../../utils/formatacao";
import { liquidoDaSelecao } from "../../utils/prestacaoContas";

function Linha({ marcado, onAlternar, titulo, detalhe, valor }) {
  return (
    <label className="flex items-start gap-3 py-2 cursor-pointer text-sm">
      <input type="checkbox" className="mt-1" checked={marcado} onChange={onAlternar} />
      <span className="flex-1 min-w-0">
        <span className="block text-gray-900">{titulo}</span>
        {detalhe && <span className="block text-xs text-gray-500">{detalhe}</span>}
      </span>
      <span className={`font-medium ${valor < 0 ? "text-red-700" : "text-gray-900"}`}>{valor === null ? "Pendente" : formatarMoeda(valor)}</span>
    </label>
  );
}

// O que vai entrar na Prestação de Contas: o crédito (aluguel), os débitos (comissão e despesas) e o repasse
export default function SelecaoPrestacaoContas({ previa, selecao, onChange }) {
  const { aluguel, itensDisponiveis = [] } = previa;
  const liquido = liquidoDaSelecao(previa, selecao);

  const alternarDespesa = (idDespesa) =>
    onChange({
      ...selecao,
      idsDespesas: selecao.idsDespesas.includes(idDespesa)
        ? selecao.idsDespesas.filter((id) => id !== idDespesa)
        : [...selecao.idsDespesas, idDespesa],
    });

  return (
    <div className="border border-gray-200 rounded-xl p-3 divide-y divide-gray-100">
      <Linha
        marcado={selecao.incluirAluguel}
        onAlternar={() => onChange({ ...selecao, incluirAluguel: !selecao.incluirAluguel })}
        titulo="Aluguel recebido (parte deste locador)"
        detalhe={aluguel.pendente ? "O aluguel deste mês ainda não foi confirmado como pago." : undefined}
        valor={aluguel.pendente ? null : aluguel.valorBruto}
      />
      <Linha
        marcado={selecao.incluirComissao}
        onAlternar={() => onChange({ ...selecao, incluirComissao: !selecao.incluirComissao })}
        titulo="Comissão da imobiliária"
        detalhe="Calculada só sobre o aluguel"
        valor={aluguel.pendente ? null : -aluguel.valorComissao}
      />
      <ListaDeDespesasAbatidas itens={itensDisponiveis} idsMarcados={selecao.idsDespesas} onAlternar={alternarDespesa} />
      <div className="flex justify-between pt-3 text-sm font-semibold text-gray-900">
        <span>Repasse (aluguel − comissão − despesas)</span>
        <span>{liquido === null ? "Pendente" : formatarMoeda(liquido)}</span>
      </div>
    </div>
  );
}

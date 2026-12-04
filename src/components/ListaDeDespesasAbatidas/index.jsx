import { formatarMoeda } from "../../utils/formatacao";

const descreverItem = (item) => {
  const partes = [];
  if (item.competencia) {
    const [ano, mes] = item.competencia.split("-");
    partes.push(`Referência ${mes}/${ano}`);
  }
  if (item.status) partes.push(item.status === "PAGA" ? "paga" : "em aberto");
  if (item.doMes === false) partes.push("de outro mês");
  return partes.join(" · ");
};

// Caixas de marcação das despesas que abatem do repasse (usada na prestação de contas e no registro do repasse)
export default function ListaDeDespesasAbatidas({ itens, idsMarcados, onAlternar }) {
  if (itens.length === 0) return <p className="py-2 text-xs text-gray-500">Nenhuma despesa a abater neste mês.</p>;

  return itens.map((item) => (
    <label key={item.idDespesa} className="flex items-start gap-3 py-2 cursor-pointer text-sm">
      <input type="checkbox" className="mt-1" checked={idsMarcados.includes(item.idDespesa)} onChange={() => onAlternar(item.idDespesa)} />
      <span className="flex-1 min-w-0">
        <span className="block text-gray-900">{item.descricao}</span>
        <span className="block text-xs text-gray-500">{descreverItem(item)}</span>
      </span>
      <span className="font-medium text-red-700">{formatarMoeda(-item.valor)}</span>
    </label>
  ));
}

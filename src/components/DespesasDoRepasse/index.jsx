import { formatarMoeda } from "../../utils/formatacao";

// Célula das listas de repasses: quanto foi abatido do aluguel e, ao abrir, por quê
export default function DespesasDoRepasse({ repasse }) {
  const abatimentos = repasse.abatimentos ?? [];
  if (abatimentos.length === 0) return <span className="text-gray-400">—</span>;

  return (
    <details className="text-sm">
      <summary className="cursor-pointer text-red-700 font-medium">
        {formatarMoeda(repasse.valorDespesas)} ({abatimentos.length})
      </summary>
      <ul className="mt-1 space-y-1 text-xs text-gray-600">
        {abatimentos.map((item) => (
          <li key={item.idDespesa}>
            {item.descricao}: <span className="font-medium">{formatarMoeda(item.valor)}</span>
          </li>
        ))}
      </ul>
    </details>
  );
}

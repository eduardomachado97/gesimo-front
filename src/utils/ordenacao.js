import { useCallback, useState } from "react";

const COLLATOR_PT_BR = new Intl.Collator("pt-BR", { sensitivity: "base", numeric: true });

/**
 * Estado da ordenação de uma tabela: nenhuma (padrão) → ascendente → descendente → padrão de novo.
 * Clicar em outra coluna descarta a ordenação anterior e começa pela ascendente na nova.
 *
 * @returns {[ {chave: string, direcao: "asc" | "desc"} | null, (chave: string) => void ]}
 */
export function useOrdenacao() {
  const [ordenacao, setOrdenacao] = useState(null);

  const alternarOrdenacao = useCallback((chave) => {
    setOrdenacao((atual) => {
      if (atual?.chave !== chave) return { chave, direcao: "asc" };
      if (atual.direcao === "asc") return { chave, direcao: "desc" };
      return null;
    });
  }, []);

  return [ordenacao, alternarOrdenacao];
}

function compararValores(a, b) {
  if (typeof a === "number" && typeof b === "number") return a - b;
  return COLLATOR_PT_BR.compare(String(a), String(b));
}

const estaVazio = (valor) => valor === null || valor === undefined || valor === "";

/**
 * Devolve uma cópia ordenada das linhas. Sem ordenação escolhida, usa a ordem alfabética da coluna
 * padrão (Nome/Imóvel). Valores vazios ficam sempre no fim, qualquer que seja a direção — assim
 * "Sem contrato ativo" não vem antes dos valores reais ao inverter a ordem.
 *
 * Cada coluna pode ter `valorOrdenacao(linha)` quando o texto exibido não é o que deve ordenar
 * (ex.: "R$ 1.500,00" deve ordenar pelo número). Sem ele, usa `linha[coluna.key]`.
 */
export function ordenarLinhas(linhas, colunas, ordenacao, chaveColunaPadrao) {
  const chave = ordenacao?.chave ?? chaveColunaPadrao;
  const coluna = colunas.find((candidata) => candidata.key === chave);
  if (!coluna) return linhas;

  const direcao = ordenacao?.direcao === "desc" ? -1 : 1;
  const valorDaLinha = coluna.valorOrdenacao ?? ((linha) => linha[coluna.key]);

  return [...linhas].sort((linhaA, linhaB) => {
    const valorA = valorDaLinha(linhaA);
    const valorB = valorDaLinha(linhaB);

    if (estaVazio(valorA) && estaVazio(valorB)) return 0;
    if (estaVazio(valorA)) return 1;
    if (estaVazio(valorB)) return -1;

    return direcao * compararValores(valorA, valorB);
  });
}

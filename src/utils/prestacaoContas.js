// Seleção das despesas que abatem de uma Prestação de Contas ou de um repasse. O cálculo oficial do documento é do
// backend; aqui só o necessário para os modais mostrarem o total enquanto o usuário marca e desmarca.

const arredondar = (valor) => Math.round(valor * 100) / 100;

// Padrão: aluguel, comissão, e as despesas que o backend marca (pagas do mês e descontos do mês)
export const selecaoPadrao = (previa) => ({
  incluirAluguel: true,
  incluirComissao: true,
  idsDespesas: (previa.itensDisponiveis ?? []).filter((item) => item.marcadoPorPadrao).map((item) => item.idDespesa),
});

// Parâmetros de URL da prévia e do PDF ("idsDespesas" vazio significa nenhuma)
export const parametrosDaSelecao = (selecao) => ({
  incluirAluguel: String(selecao.incluirAluguel),
  incluirComissao: String(selecao.incluirComissao),
  idsDespesas: selecao.idsDespesas.join(","),
});

export const somarDespesas = (itens, idsDespesas) =>
  arredondar(itens.filter((item) => idsDespesas.includes(item.idDespesa)).reduce((soma, item) => soma + item.valor, 0));

// ALUGUEL − COMISSÃO − DESPESAS = REPASSE
export const calcularRepasseLiquido = (valorBruto, valorComissao, valorDespesas) => arredondar(valorBruto - valorComissao - valorDespesas);

export const liquidoDaSelecao = (previa, selecao) => {
  const { aluguel } = previa;
  if (selecao.incluirAluguel && aluguel.pendente) return null; // pendente: o aluguel ainda não foi pago

  return calcularRepasseLiquido(
    selecao.incluirAluguel ? aluguel.valorBruto : 0,
    selecao.incluirComissao ? aluguel.valorComissao : 0,
    somarDespesas(previa.itensDisponiveis ?? [], selecao.idsDespesas),
  );
};

import { paraNumero } from "./formatacao";

// Lógica pura do modal de geração da Memória de Cálculo (sem React), para poder validar sem montar a UI.

// "2026-07" (o que o <input type="month"> usa) <-> "2026-07-01" (o que a API espera)
// Achado real: "new Date().toISOString()" converte o horário local pra UTC antes de formatar — no
// fuso de Brasília (UTC-3), isso faz o mês "virar" cedo demais nas últimas horas de qualquer dia (e,
// no limite do mês, sugere o mês SEGUINTE por engano). Usa os componentes de data locais em vez de
// passar por UTC.
export const mesAtual = () => {
  const agora = new Date();
  return `${agora.getFullYear()}-${String(agora.getMonth() + 1).padStart(2, "0")}`;
};
export const competenciaParaData = (anoMes) => `${anoMes}-01`;
export const dataParaCompetencia = (data) => String(data ?? "").slice(0, 7);

// O contrato está no mês do seu aniversário de reajuste?
export function estaNoMesDeReajuste(dataReajusteContrato, anoMes) {
  return Boolean(dataReajusteContrato) && dataParaCompetencia(dataReajusteContrato) === anoMes;
}

export const TIPOS_DESPESA = [
  { value: "ALUGUEL", label: "Aluguel" },
  { value: "CONDOMINIO", label: "Condomínio" },
  { value: "IPTU", label: "IPTU" },
  { value: "TAXA_BOMBEIRO", label: "Taxa de Bombeiro (Tx. Incêndio)" },
  { value: "SEGURO_INCENDIO", label: "Seguro Incêndio" },
  { value: "MANUTENCAO", label: "Manutenção" },
  { value: "OUTRA", label: "Outra" },
  // Acréscimo (ex.: Fundo de Reserva) e Desconto lançados como despesa: têm status pago/em aberto e aparecem no
  // recibo do locatário. Na memória, o Desconto funciona como abatimento e o Acréscimo, como despesa extra.
  { value: "ACRESCIMO", label: "Acréscimo" },
  { value: "DESCONTO", label: "Desconto" },
];

// O aluguel do mês já entra na memória automaticamente (valor do contrato): nunca é uma despesa extra.
export const TIPOS_DESPESA_EXTRA = TIPOS_DESPESA.filter((tipo) => tipo.value !== "ALUGUEL");

// Esta despesa em aberto é o aluguel do mês da memória? Se for, já está incluída como base do cálculo
// (marcá-la de novo cobraria o aluguel em dobro). Aluguel de OUTRO mês, em atraso, segue selecionável.
export const ehAluguelDoMesDaMemoria = (despesa, anoMes) =>
  despesa.tipo === "ALUGUEL" && dataParaCompetencia(despesa.competencia ?? despesa.dataVencimento) === anoMes;

export const novaDespesaExtraVazia = () => ({
  tipo: "IPTU",
  descricao: "",
  valor: "",
  dataVencimento: "",
});

// Abatimento (reduz o total a depositar) ou acréscimo. Vale para o depósito inteiro — não pertence a um
// proprietário; o backend só o divide entre os locadores para exibir na memória.
export const novoAjusteManualVazio = () => ({
  tipo: "DESCONTO",
  descricao: "",
  valor: "",
});

// Estado inicial do modal a partir do que /preparacao devolveu
export function estadoInicial(preparacao) {
  return {
    proprietariosExtra: Object.fromEntries(
      (preparacao?.proprietarios ?? []).map((p) => [String(p.idLocador), { numeroDependentes: "0" }]),
    ),
    despesasSelecionadas: {},
    despesasNovas: [],
    ajustesManuais: [],
    idContaBancaria: "",
    reajuste: null, // preenchido só depois de aplicar um reajuste (ver FormularioAplicarReajuste)
  };
}

export function validarDespesaNova(despesa, indice) {
  const erros = [];
  if (!despesa.descricao.trim()) erros.push(`Descrição da despesa extra ${indice + 1} é obrigatória.`);
  if (!Number.isFinite(paraNumero(despesa.valor)) || paraNumero(despesa.valor) <= 0) {
    erros.push(`Valor da despesa extra ${indice + 1} deve ser maior que zero.`);
  }
  if (!despesa.dataVencimento) erros.push(`Vencimento da despesa extra ${indice + 1} é obrigatório.`);
  return erros;
}

export function validarAjuste(ajuste, indice) {
  const erros = [];
  if (!ajuste.descricao.trim()) erros.push(`Descrição do abatimento/acréscimo ${indice + 1} é obrigatória.`);
  if (!Number.isFinite(paraNumero(ajuste.valor)) || paraNumero(ajuste.valor) <= 0) {
    erros.push(`Valor do abatimento/acréscimo ${indice + 1} deve ser maior que zero.`);
  }
  return erros;
}

// Alguma despesa nova tem conteúdo digitado (ainda que incompleto)? Usado para decidir se vale
// perguntar ao usuário antes de descartar ao fechar o modal.
export const temDespesaNovaComConteudo = (despesasNovas) =>
  despesasNovas.some((d) => d.descricao.trim() !== "" || String(d.valor).trim() !== "");

export function validarModal(estado) {
  const erros = [];

  estado.despesasNovas.forEach((d, i) => erros.push(...validarDespesaNova(d, i)));
  estado.ajustesManuais.forEach((a, i) => erros.push(...validarAjuste(a, i)));

  return erros;
}

// Estado do modal -> corpo esperado por POST /imoveis/memoria-calculo
export function montarPayload({ idImovel, anoMes, proprietariosComNome, estado, regerar = false, locatarioPessoaJuridica = false }) {
  const despesasExtras = [
    ...Object.keys(estado.despesasSelecionadas).map((idDespesa) => ({
      origem: "EXISTENTE",
      idDespesa: Number(idDespesa),
    })),
    ...estado.despesasNovas.map((d) => ({
      origem: "NOVA",
      tipo: d.tipo,
      descricao: d.descricao.trim(),
      valor: paraNumero(d.valor),
      dataVencimento: d.dataVencimento,
    })),
  ];

  const ajustesManuais = estado.ajustesManuais.map((a) => ({
    tipo: a.tipo,
    descricao: a.descricao.trim(),
    valor: paraNumero(a.valor),
  }));

  return {
    idImovel: Number(idImovel),
    competencia: competenciaParaData(anoMes),
    proprietarios: proprietariosComNome.map((p) => ({
      idLocador: Number(p.idLocador),
      nome: p.nome,
      documento: p.documento || undefined,
      tipoPessoa: p.tipoPessoa || "FISICA",
      numeroDependentes: Number(estado.proprietariosExtra[String(p.idLocador)]?.numeroDependentes || 0),
    })),
    ...(regerar && { regerar: true }),
    // Locatário Pessoa Jurídica: o backend abate o IRRF do total a depositar
    ...(locatarioPessoaJuridica && { locatarioPessoaJuridica: true }),
    ...(despesasExtras.length > 0 && { despesasExtras }),
    ...(ajustesManuais.length > 0 && { ajustesManuais }),
    ...(estado.idContaBancaria && { contaBancaria: estado.contaBancariaEscolhida }),
    ...(estado.reajuste && { reajuste: estado.reajuste }),
  };
}

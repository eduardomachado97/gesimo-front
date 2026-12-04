import { paraNumero } from "./formatacao";
import {
  competenciaParaData,
  novaDespesaExtraVazia,
  novoAjusteManualVazio,
  validarAjuste,
  validarDespesaNova,
} from "./memoriaCalculo";

// Lógica pura do modal de geração da Memória de Cálculo de um GRUPO (sem React). Reaproveita as regras do
// modal por imóvel; a diferença é que despesas e abatimentos podem dizer a qual LOJA pertencem.

export const estadoInicialGrupo = (preparacao) => ({
  proprietariosExtra: Object.fromEntries(
    (preparacao?.proprietarios ?? []).map((p) => [String(p.idLocador), { numeroDependentes: "0" }]),
  ),
  despesasSelecionadas: {},
  despesasNovas: [],
  ajustesManuais: [],
  idContaBancaria: "",
  contaBancariaEscolhida: undefined,
  reajustes: [], // um por contrato reajustado nesta geração (ver FormularioAplicarReajuste)
});

// Despesa nova: precisa de uma loja (o contrato em que ela entra)
export const novaDespesaDoGrupoVazia = () => ({ ...novaDespesaExtraVazia(), idImovel: "" });

// Abatimento/acréscimo: loja vazia = grupo todo
export const novoAjusteDoGrupoVazio = () => ({ ...novoAjusteManualVazio(), idImovel: "" });

export function validarModalGrupo(estado) {
  const erros = [];

  estado.despesasNovas.forEach((despesa, indice) => {
    erros.push(...validarDespesaNova(despesa, indice));
    if (!despesa.idImovel) erros.push(`Escolha a loja da despesa extra ${indice + 1}.`);
  });
  estado.ajustesManuais.forEach((ajuste, indice) => erros.push(...validarAjuste(ajuste, indice)));

  return erros;
}

// Estado do modal -> corpo esperado por POST /imoveis/memoria-calculo/grupo
export function montarPayloadGrupo({ idGrupo, anoMes, proprietariosComNome, estado, regerar = false, locatarioPessoaJuridica = false }) {
  const despesasExtras = [
    ...Object.keys(estado.despesasSelecionadas).map((idDespesa) => ({ origem: "EXISTENTE", idDespesa: Number(idDespesa) })),
    ...estado.despesasNovas.map((d) => ({
      origem: "NOVA",
      idImovel: Number(d.idImovel),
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
    ...(a.idImovel && { idImovel: Number(a.idImovel) }),
  }));

  return {
    idGrupo: Number(idGrupo),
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
    ...(estado.reajustes.length > 0 && { reajustes: estado.reajustes }),
  };
}

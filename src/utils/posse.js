import { api } from "../services/api";

// Locador PF tem "nome"; PJ tem "razaoSocial" (e nome nulo)
export function nomeDoLocador(locador) {
  return locador?.nome || locador?.razaoSocial || "";
}

export function documentoDoLocador(locador) {
  return locador?.cpf || locador?.cnpj || "";
}

// O cadastro de locador não tem um campo "tipoPessoa" explícito — PJ se reconhece pela presença de
// cnpj/razaoSocial (ver nomeDoLocador/documentoDoLocador acima, mesmo critério). Usado para escolher
// a tabela de IR (PF/PJ) ao calcular o IRRF na Memória de Cálculo.
export function tipoPessoaDoLocador(locador) {
  return locador?.cnpj || locador?.razaoSocial ? "JURIDICA" : "FISICA";
}

export function documentoDoLocatario(locatario) {
  return locatario?.pessoaFisica?.cpf || locatario?.pessoaJuridica?.cnpj || locatario?.cpf || locatario?.cnpj || "";
}

// No locatário o nome fica aninhado em pessoaFisica / pessoaJuridica
export function nomeDoLocatario(locatario) {
  return (
    locatario?.pessoaFisica?.nome ||
    locatario?.pessoaJuridica?.razaoSocial ||
    locatario?.nome ||
    locatario?.razaoSocial ||
    ""
  );
}

export function formatarPercentual(valor) {
  const numero = Number(valor);
  return `${(Number.isFinite(numero) ? numero : 0).toFixed(2).replace(".", ",")}%`;
}

// Soma os percentuais de propriedadeimovel (vindo da API), arredondando a 2 casas
export function somaPosse(propriedadeimovel = []) {
  const soma = propriedadeimovel.reduce((total, p) => total + (Number(p.percentualParticipacao) || 0), 0);
  return Math.round(soma * 100) / 100;
}

// Não existe coluna própria para "complemento" no banco — o cadastro/edição de imóvel embute o
// complemento dentro da própria "rua", separado por " - " (ver FormularioImovel.jsx/montarPayload).
// Quem for EXIBIR o endereço precisa desfazer essa junção pra montar a ordem certa (número antes do
// complemento, ex. "Rua X, 123 - Apto 4"), em vez de simplesmente colar ", número" depois da rua já
// com o complemento embutido (o que resultava em "Rua X - Apto 4, 123" — complemento antes do número).
export function separarRuaEComplemento(ruaBruta) {
  const rua = ruaBruta || "";
  if (!rua.includes(" - ")) return { rua, complemento: "" };
  const partes = rua.split(" - ");
  const complemento = partes.pop();
  return { rua: partes.join(" - "), complemento };
}

export function enderecoDoImovel(imovel) {
  const e = imovel?.endereco;
  if (!e) return `Imóvel #${imovel?.id ?? ""}`;
  const { rua, complemento } = separarRuaEComplemento(e.rua);
  const numeroEComplemento = `${e.numero || "S/N"}${complemento ? ` - ${complemento}` : ""}`;
  return `${rua || "Endereço não informado"}, ${numeroEComplemento}${e.bairro ? ` - ${e.bairro}` : ""}`;
}

// Converte propriedadeimovel (API) para o formato usado pelo SeletorProprietarios
export function proprietariosParaEstado(propriedadeimovel = []) {
  return propriedadeimovel.map((p) => ({
    idLocador: String(p.idLocador),
    nomeLocador: "",
    percentualParticipacao: String(p.percentualParticipacao),
  }));
}

// Lista completa de proprietários que o backend espera no PATCH /imoveis/:id (substitui todos os vínculos)
export async function salvarProprietarios(imovelId, proprietarios) {
  await api.patch(`/imoveis/${imovelId}`, {
    proprietarios: proprietarios.map((p) => ({
      idLocador: Number(p.idLocador),
      percentualParticipacao: Number(String(p.percentualParticipacao).replace(",", ".")),
    })),
  });
}

// Mantido aqui para os imports existentes; a implementação agora é compartilhada em utils/erros.js
export { mensagemDeErro } from "./erros";

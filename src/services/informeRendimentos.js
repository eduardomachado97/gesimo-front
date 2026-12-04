import { api } from "./api";
import { extrairNomeArquivo } from "../utils/download";

const corpo = (resposta) => resposta.data?.data ?? resposta.data;

// Prévia (JSON) do Informe de Rendimentos: os 12 meses do ano + totais, a partir das Memórias de
// Cálculo já geradas para esse locador, nesse imóvel. Usada para descobrir o contrato/locatário
// "representativo" do ano antes de pedir o PDF (ver ModalGerarInformeRendimentos).
export const prepararInformeRendimentos = async ({ idImovel, idLocador, ano }) =>
  corpo(await api.get("/imoveis/informe-rendimentos", { params: { idImovel, idLocador, ano } }));

// Informe de um GRUPO de imóveis: soma as lojas do locador e leva a linha "Referente ao grupo".
export const prepararInformeRendimentosGrupo = async ({ idGrupo, idLocador, ano }) =>
  corpo(await api.get("/imoveis/informe-rendimentos/grupo", { params: { idGrupo, idLocador, ano } }));

export const baixarInformeRendimentosGrupoPdf = async (params) => {
  const resposta = await api.get("/imoveis/informe-rendimentos/grupo/pdf", { params, responseType: "blob" });
  return extrairNomeArquivo(resposta, "informe-de-rendimentos-grupo.pdf");
};

// Baixa o PDF. Nome/documento de locador, locatário e administradora são resolvidos no FRONT (vêm de
// outros microsserviços) e enviados como query params — o backend só os usa para exibição/impressão,
// igual à Memória de Cálculo.
export const baixarInformeRendimentosPdf = async (params) => {
  const resposta = await api.get("/imoveis/informe-rendimentos/pdf", { params, responseType: "blob" });
  return extrairNomeArquivo(resposta, "informe-de-rendimentos.pdf");
};

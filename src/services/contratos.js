import { api } from "./api";
import { extrairNomeArquivo } from "../utils/download";

// Baixa o PDF digitalizado anexado ao contrato (upload feito na criação, ver FormularioContrato).
// Disponível mesmo para um contrato ENCERRADO — é um documento histórico, não trava pelo status.
export const baixarArquivoContrato = async (id) => {
  const resposta = await api.get(`/imoveis/contratos/${id}/arquivo`, { responseType: "blob" });
  return extrairNomeArquivo(resposta, `contrato-${id}.pdf`);
};

// "Apagar" um contrato (exclusão lógica, USER ou ADMIN): ele some das listagens e o imóvel volta a
// ficar disponível. "Apagar definitivo" (só ADMIN) remove a linha do banco de verdade.
export const apagarContrato = async (id) => (await api.delete(`/imoveis/contratos/${id}`)).data;
// Reativa um contrato apagado (só ADMIN): volta ao status que tinha antes (e, se era ATIVO, o imóvel
// precisa estar disponível — senão o backend recusa com 400).
export const reativarContrato = async (id) => (await api.patch(`/imoveis/contratos/${id}/reativar`)).data;
export const apagarContratoDefinitivo = async (id) => (await api.delete(`/imoveis/contratos/${id}/hard`)).data;

// Os aditivos usam multipart: o PDF vai em "file" e os demais dados (datas AAAA-MM-DD e a marcação
// de prorrogação) como campos de texto. "prorrogacao" = o fim deste aditivo passa a ser o fim do contrato.
function montarCorpoDoAditivo({ dataInicio, dataFim, prorrogacao, arquivo }) {
  const corpo = new FormData();
  if (arquivo) corpo.append("file", arquivo);
  corpo.append("dataInicio", dataInicio);
  corpo.append("dataFim", dataFim);
  corpo.append("prorrogacao", String(Boolean(prorrogacao)));
  return corpo;
}

const CABECALHO_MULTIPART = { headers: { "Content-Type": "multipart/form-data" } };

// Cadastra um aditivo num contrato ATIVO (o PDF é obrigatório).
export const criarAditivo = async (idContrato, dados) =>
  (await api.post(`/imoveis/contratos/${idContrato}/aditivos`, montarCorpoDoAditivo(dados), CABECALHO_MULTIPART)).data;

// Edita um aditivo; sem "arquivo", o PDF já gravado é mantido.
export const atualizarAditivo = async (idContrato, idAditivo, dados) =>
  (await api.patch(`/imoveis/contratos/${idContrato}/aditivos/${idAditivo}`, montarCorpoDoAditivo(dados), CABECALHO_MULTIPART)).data;

export const apagarAditivo = async (idContrato, idAditivo) =>
  (await api.delete(`/imoveis/contratos/${idContrato}/aditivos/${idAditivo}`)).data;

export const apagarAditivoDefinitivo = async (idContrato, idAditivo) =>
  (await api.delete(`/imoveis/contratos/${idContrato}/aditivos/${idAditivo}/hard`)).data;

// Baixa o PDF de um aditivo. Disponível em qualquer status do contrato (documento histórico).
export const baixarArquivoAditivo = async (idContrato, idAditivo) => {
  const resposta = await api.get(`/imoveis/contratos/${idContrato}/aditivos/${idAditivo}/arquivo`, { responseType: "blob" });
  return extrairNomeArquivo(resposta, `aditivo-${idAditivo}.pdf`);
};

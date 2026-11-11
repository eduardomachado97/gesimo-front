import { api } from "./api";
import { extrairNomeArquivo } from "../utils/download";

// Baixa o PDF digitalizado anexado ao contrato (upload feito na criação, ver FormularioContrato).
// Disponível mesmo para um contrato ENCERRADO — é um documento histórico, não trava pelo status.
export const baixarArquivoContrato = async (id) => {
  const resposta = await api.get(`/imoveis/contratos/${id}/arquivo`, { responseType: "blob" });
  return extrairNomeArquivo(resposta, `contrato-${id}.pdf`);
};

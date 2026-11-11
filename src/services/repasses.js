import { api } from "./api";
import { extrairNomeArquivo } from "../utils/download";

const corpo = (resposta) => resposta.data?.data ?? resposta.data;

// Lista, do mais recente para o mais antigo (por dataRepasse). Todos os filtros são opcionais.
// Só traz repasses ATIVOS — um soft-deletado nunca aparece aqui (ver backend).
export const listarRepasses = async ({ idLocador, idImovel, dataInicio, dataFim } = {}) =>
  corpo(
    await api.get("/repasses", {
      params: {
        ...(idLocador && { idLocador }),
        ...(idImovel && { idImovel }),
        ...(dataInicio && { dataInicio }),
        ...(dataFim && { dataFim }),
      },
    }),
  );

// Monta o multipart (campos + comprovante opcional) — sempre via FormData, mesmo sem arquivo
// escolhido, pra ter um único caminho no backend em vez de dois (JSON vs multipart).
function montarFormData(dados, arquivo) {
  const formData = new FormData();
  Object.entries(dados).forEach(([chave, valor]) => {
    if (valor !== undefined && valor !== null && valor !== "") formData.append(chave, valor);
  });
  if (arquivo) formData.append("file", arquivo);
  return formData;
}

export const criarRepasse = async (dados, arquivo) => corpo(await api.post("/repasses", montarFormData(dados, arquivo)));

export const atualizarRepasse = async (id, dados, arquivo) =>
  corpo(await api.patch(`/repasses/${id}`, montarFormData(dados, arquivo)));

// Soft-delete — preserva o histórico, aberto a qualquer usuário logado (USER ou ADMIN).
export const excluirRepasse = async (id) => corpo(await api.delete(`/repasses/${id}`));

// Exclusão definitiva — ADMIN-only (o backend também garante isso).
export const excluirRepasseDefinitivo = async (id) => corpo(await api.delete(`/repasses/${id}/hard`));

// Baixa o comprovante anexado. O backend detecta o tipo real do arquivo (PDF ou imagem) pelos bytes
// e já devolve o Content-Disposition com a extensão certa.
export const baixarComprovanteRepasse = async (id) => {
  const resposta = await api.get(`/repasses/${id}/comprovante`, { responseType: "blob" });
  return extrairNomeArquivo(resposta, `comprovante-repasse-${id}.pdf`);
};

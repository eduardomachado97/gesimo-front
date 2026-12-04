import { api } from "./api";
import { extrairNomeArquivo } from "../utils/download";

const corpo = (resposta) => resposta.data?.data ?? resposta.data;

// Memória de cálculo de um GRUPO de imóveis (um documento por mês para o grupo todo).

export const prepararMemoriaGrupo = async (idGrupo, competencia) =>
  corpo(await api.get(`/imoveis/memoria-calculo/grupo/${idGrupo}/preparacao`, { params: { competencia } }));

export const listarMemoriasGrupo = async (idGrupo) =>
  corpo(await api.get(`/imoveis/memoria-calculo/grupo/${idGrupo}/historico`));

export const gerarMemoriaGrupo = async (payload) => corpo(await api.post("/imoveis/memoria-calculo/grupo", payload));

export const baixarMemoriaGrupoExcel = async (id) => {
  const resposta = await api.get(`/imoveis/memoria-calculo/grupo/documento/${id}/excel`, { responseType: "blob" });
  return extrairNomeArquivo(resposta, `memoria-calculo-grupo-${id}.xlsx`);
};

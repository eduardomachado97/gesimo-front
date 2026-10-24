import { api } from "./api";

const corpo = (resposta) => resposta.data?.data ?? resposta.data;

// Lista, do mais recente para o mais antigo (por dataRepasse). Todos os filtros são opcionais.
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

export const criarRepasse = async (dados) => corpo(await api.post("/repasses", dados));

export const atualizarRepasse = async (id, dados) => corpo(await api.patch(`/repasses/${id}`, dados));

export const excluirRepasse = async (id) => corpo(await api.delete(`/repasses/${id}`));

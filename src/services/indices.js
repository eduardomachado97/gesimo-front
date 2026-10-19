import { api } from "./api";

// Acesso à API dos índices econômicos (IGP-M/IPCA) via gateway. O token é anexado pelo interceptor de api.js.
const corpo = (resposta) => resposta.data?.data ?? resposta.data;

// Lista, do mais recente para o mais antigo. "tipo" (IGPM|IPCA) é opcional.
export const listarIndices = async (tipo) => corpo(await api.get("/indices", { params: tipo ? { tipo } : {} }));

// Último valor salvo daquele tipo, ou null se nenhum tiver sido cadastrado ainda.
export const buscarUltimoIndice = async (tipo) => corpo(await api.get(`/indices/${tipo}/ultimo`));

// Busca o valor mais recente na API pública do Banco Central — NÃO salva nada, só para revisão.
export const buscarIndiceExterno = async (tipo) => corpo(await api.get(`/indices/${tipo}/externo`));

export const criarIndice = async (dados) => corpo(await api.post("/indices", dados));

export const atualizarIndice = async (id, dados) => corpo(await api.patch(`/indices/${id}`, dados));

export const excluirIndice = async (id) => corpo(await api.delete(`/indices/${id}`));

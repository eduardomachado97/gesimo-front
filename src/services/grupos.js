import { api } from "./api";

const corpo = (resposta) => resposta.data?.data ?? resposta.data;

// Grupos de imóveis (Beta): um imóvel pertence a no máximo um grupo. O grupo agrupa na tela e consolida a
// memória de cálculo do mês; o contrato continua sendo de cada imóvel (ou de vários, se for compartilhado).

// Lista enxuta: [{ id, nome, idsImoveis }] — os imóveis em si vêm de GET /imoveis (campo idGrupo).
export const listarGrupos = async () => corpo(await api.get("/imoveis/grupos"));

// Grupo com os dados completos dos imóveis (endereço, inscrições) e os contratos ATIVOS que os cobrem.
export const buscarGrupo = async (id) => corpo(await api.get(`/imoveis/grupos/${id}`));

export const criarGrupo = async ({ nome, idsImoveis }) => corpo(await api.post("/imoveis/grupos", { nome, idsImoveis }));

// "idsImoveis" SUBSTITUI a composição atual: quem não estiver na lista sai do grupo. Se um imóvel que sai tem
// contrato ativo, o backend responde 409 (codigo DECISAO_DE_CONTRATO_NECESSARIA) listando quem precisa de
// uma decisão; reenvie com "decisoesDeSaida" ({ [idImovel]: "MANTER_CONTRATO" | "ENCERRAR_CONTRATO" }).
export const atualizarGrupo = async (id, { nome, idsImoveis, decisoesDeSaida, dataRescisao }) =>
  corpo(await api.patch(`/imoveis/grupos/${id}`, { nome, idsImoveis, decisoesDeSaida, dataRescisao }));

// Apaga o grupo — os imóveis continuam existindo, apenas ficam soltos. Com "encerrarContratos", os contratos
// ativos deles também são encerrados e os imóveis ficam disponíveis.
export const excluirGrupo = async (id, { encerrarContratos = false, dataRescisao } = {}) =>
  corpo(await api.delete(`/imoveis/grupos/${id}`, { params: { encerrarContratos, dataRescisao } }));

// Encerra de uma vez todos os contratos ativos dos imóveis do grupo (eles ficam disponíveis).
export const encerrarContratosDoGrupo = async (id, dataRescisao) =>
  corpo(await api.post(`/imoveis/grupos/${id}/encerrar-contratos`, { dataRescisao }));

// Une contratos duplicados (o mesmo contrato lançado uma vez em cada loja) num só: o contrato "que fica" passa a
// cobrir as lojas dos duplicados, que são excluídos. Devolve o grupo atualizado.
export const unificarContratosDoGrupo = async (id, { idContratoQueFica, idsContratosDuplicados }) =>
  corpo(await api.post(`/imoveis/grupos/${id}/unificar-contratos`, { idContratoQueFica, idsContratosDuplicados }));

// Quem precisa decidir o destino do contrato antes de sair do grupo? (resposta 409 de atualizarGrupo)
export const decisoesPendentes = (erro) =>
  erro?.response?.status === 409 && erro.response.data?.codigo === "DECISAO_DE_CONTRATO_NECESSARIA"
    ? erro.response.data.imoveis
    : null;

// Contrato compartilhado: inclui mais um imóvel (DISPONÍVEL) no contrato ativo, ou tira um dele.
export const incluirImovelNoContrato = async (idContrato, idImovel) =>
  corpo(await api.post(`/imoveis/contratos/${idContrato}/imoveis`, { idImovel }));

export const tirarImovelDoContrato = async (idContrato, idImovel) =>
  corpo(await api.delete(`/imoveis/contratos/${idContrato}/imoveis/${idImovel}`));

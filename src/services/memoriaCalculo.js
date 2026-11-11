import { api } from "./api";
import { extrairNomeArquivo } from "../utils/download";

const corpo = (resposta) => resposta.data?.data ?? resposta.data;

// Dados para montar o modal: contrato ativo, proprietários, despesas em aberto e a memória do mês (se já existir)
export const prepararMemoriaCalculo = async (idImovel, competencia) =>
  corpo(await api.get(`/imoveis/memoria-calculo/imovel/${idImovel}/preparacao`, { params: { competencia } }));

export const listarMemoriasCalculo = async (idImovel) =>
  corpo(await api.get(`/imoveis/memoria-calculo/imovel/${idImovel}/historico`));

// Consulta geral (todos os imóveis), para a tela "Memórias de Cálculo". "filtros.competencia"
// ("AAAA-MM-01") filtra pelo mês; "filtros.idImovel" filtra por imóvel. Sem filtros, traz tudo.
export const listarTodasMemoriasCalculo = async (filtros = {}) =>
  corpo(await api.get("/imoveis/memoria-calculo", { params: filtros }));

export const gerarMemoriaCalculo = async (payload) => corpo(await api.post("/imoveis/memoria-calculo", payload));

export const buscarMemoriaCalculo = async (id) => corpo(await api.get(`/imoveis/memoria-calculo/${id}`));

// Baixa o Excel e devolve o Blob pronto para o navegador salvar.
// O "filename*" (RFC 5987, UTF-8) tem prioridade sobre o "filename" plain para preservar acentos/espaços
// (ex.: "Memória Cálculo Julho 2026.xlsx"); o plain é só um fallback ASCII.
export const baixarMemoriaCalculoExcel = async (id) => {
  const resposta = await api.get(`/imoveis/memoria-calculo/${id}/excel`, { responseType: "blob" });
  return extrairNomeArquivo(resposta, `memoria-calculo-${id}.xlsx`);
};

export const listarDespesasDoImovel = async (idImovel, emAberto) =>
  corpo(await api.get(`/imoveis/despesas/imovel/${idImovel}`, { params: emAberto ? { emAberto: true } : {} }));

export const aplicarReajusteContrato = async (idContrato, dados) =>
  corpo(await api.patch(`/imoveis/contratos/${idContrato}/reajuste`, dados));

export const listarReajustesContrato = async (idContrato) =>
  corpo(await api.get(`/imoveis/contratos/${idContrato}/reajustes`));

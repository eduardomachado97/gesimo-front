import { api } from "./api";
import { extrairNomeArquivo } from "../utils/download";

const corpo = (resposta) => resposta.data?.data ?? resposta.data;

// Lança uma única despesa avulsa (sem parcelamento), já EM_ABERTO — mesmo endpoint usado pelo
// formulário de despesas do imóvel.
export const criarDespesa = async (payload) => corpo(await api.post("/imoveis/despesas", payload));

// Lança uma despesa comum a vários imóveis de um grupo: uma despesa por imóvel, todas com o MESMO valor, cada
// uma no contrato ativo que cobre o imóvel. "idsImoveis" omitido = todos os imóveis do grupo.
export const criarDespesaDoGrupo = async (payload) => corpo(await api.post("/imoveis/despesas/grupo", payload));

// Lança um conjunto de parcelas já definidas (ex.: IPTU em 10x). Cada parcela volta como uma
// despesa EM_ABERTO independente, com seu próprio vencimento — pronta para a aba "Despesas" do
// imóvel e para a Memória de Cálculo do mês em que vencer.
export const criarDespesaParcelada = async (payload) => corpo(await api.post("/imoveis/despesas/parceladas", payload));

// Cancela e remove uma despesa em aberto. O backend bloqueia (400) a exclusão de uma despesa já PAGA
// — o caixa já foi movimentado — então isso só deve ser oferecido ao usuário para despesas EM_ABERTO.
export const excluirDespesa = async (id) => corpo(await api.delete(`/imoveis/despesas/${id}`));

// Corrige os dados de uma despesa já lançada (descrição, tipo, valor, vencimento, competência): só o que
// for enviado muda. Numa despesa PAGA o backend recusa (400) valor, tipo e vencimento.
export const atualizarDespesa = async (id, alteracoes) =>
  corpo(await api.patch(`/imoveis/despesas/${id}`, alteracoes));

// Baixa o comprovante de pagamento anexado na baixa financeira. O backend detecta o tipo real do
// arquivo (PDF ou imagem) pelos bytes e já devolve o Content-Disposition com a extensão certa.
export const baixarComprovanteDespesa = async (id) => {
  const resposta = await api.get(`/imoveis/despesas/${id}/comprovante`, { responseType: "blob" });
  return extrairNomeArquivo(resposta, `comprovante-despesa-${id}.pdf`);
};

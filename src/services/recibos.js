import { api } from "./api";
import { extrairNomeArquivo } from "../utils/download";

const corpo = (resposta) => resposta.data?.data ?? resposta.data;

// Prévia (JSON) do Recibo de Aluguel — LOCADOR: quanto o locatário pagou, quanto foi retido de
// comissão e quanto foi repassado a ESTE locador, num imóvel, num mês. Usada para descobrir o
// locatário atual do imóvel antes de pedir o PDF (ver ModalGerarReciboAluguel).
export const prepararReciboAluguel = async ({ idImovel, idLocador, competencia }) =>
  corpo(await api.get("/recibos/locador/aluguel", { params: { idImovel, idLocador, competencia } }));

// Baixa o PDF do locador. Nome/documento de locador, locatário e administradora são resolvidos no
// FRONT (vêm de outros microsserviços) e enviados como query params — o backend só os usa para
// exibição/impressão, igual à Memória de Cálculo e ao Informe de Rendimentos.
export const baixarReciboAluguelPdf = async (params) => {
  const resposta = await api.get("/recibos/locador/aluguel/pdf", { params, responseType: "blob" });
  return extrairNomeArquivo(resposta, "recibo-de-aluguel.pdf");
};

// Prestação de Contas do locador num GRUPO: um documento por locador no mês, somando todas as lojas (cada
// contrato com a sua comissão). Mesma convenção de nome/documento resolvidos no front.
export const prepararReciboGrupo = async ({ idGrupo, idLocador, competencia }) =>
  corpo(await api.get("/recibos/locador/grupo/aluguel", { params: { idGrupo, idLocador, competencia } }));

export const baixarReciboGrupoPdf = async (params) => {
  const resposta = await api.get("/recibos/locador/grupo/aluguel/pdf", { params, responseType: "blob" });
  return extrairNomeArquivo(resposta, "prestacao-de-contas-grupo.pdf");
};

// Prévia (JSON) do Recibo de Aluguel — LOCATÁRIO: comprova que ele quitou o aluguel do mês. Sem
// rateio por posse partilhada (ele deve o valor cheio) e sem comissão (assunto interno entre
// corretor e locador, não pertence a este recibo).
export const prepararReciboAluguelLocatario = async ({ idImovel, idLocatario, competencia }) =>
  corpo(await api.get("/recibos/locatario/aluguel", { params: { idImovel, idLocatario, competencia } }));

// Baixa o PDF do locatário. Nome/documento do locatário, e idLocador/nome/documento de cada locador
// (proprietário do imóvel, exibidos no recibo), são resolvidos no FRONT e enviados como query params
// — o backend só os usa para exibição/impressão (o percentual de posse de cada um vem do próprio
// backend, nunca do front). "locadores" aqui é um array; vai como JSON porque query params são
// strings planas.
export const baixarReciboAluguelLocatarioPdf = async ({ locadores, ...params }) => {
  const resposta = await api.get("/recibos/locatario/aluguel/pdf", {
    params: { ...params, ...(locadores?.length > 0 && { locadoresJson: JSON.stringify(locadores) }) },
    responseType: "blob",
  });
  return extrairNomeArquivo(resposta, "recibo-de-aluguel.pdf");
};

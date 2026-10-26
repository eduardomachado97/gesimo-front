import { api } from "./api";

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

// Prévia (JSON) do Recibo de Aluguel — LOCATÁRIO: comprova que ele quitou o aluguel do mês. Sem
// rateio por posse partilhada (ele deve o valor cheio) e sem comissão (assunto interno entre
// corretor e locador, não pertence a este recibo).
export const prepararReciboAluguelLocatario = async ({ idImovel, idLocatario, competencia }) =>
  corpo(await api.get("/recibos/locatario/aluguel", { params: { idImovel, idLocatario, competencia } }));

// Baixa o PDF do locatário. Nome/documento do locatário são resolvidos no FRONT e enviados como
// query params — o backend só os usa para exibição/impressão.
export const baixarReciboAluguelLocatarioPdf = async (params) => {
  const resposta = await api.get("/recibos/locatario/aluguel/pdf", { params, responseType: "blob" });
  return extrairNomeArquivo(resposta, "recibo-de-aluguel.pdf");
};

function extrairNomeArquivo(resposta, nomePadrao) {
  const disposicao = resposta.headers["content-disposition"] || "";
  const nomeUtf8 = disposicao.match(/filename\*=UTF-8''([^;]+)/)?.[1];
  const nomeArquivo = nomeUtf8
    ? decodeURIComponent(nomeUtf8)
    : disposicao.match(/filename="(.+)"/)?.[1] || nomePadrao;
  return { blob: resposta.data, nomeArquivo };
}

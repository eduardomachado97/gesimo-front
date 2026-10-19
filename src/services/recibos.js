import { api } from "./api";

const corpo = (resposta) => resposta.data?.data ?? resposta.data;

// Prévia (JSON) do Recibo de Aluguel: quanto o locatário pagou, quanto foi retido de comissão e quanto
// foi repassado a ESTE locador, num imóvel, num mês. Usada para descobrir o locatário atual do imóvel
// antes de pedir o PDF (ver ModalGerarReciboAluguel).
export const prepararReciboAluguel = async ({ idImovel, idLocador, competencia }) =>
  corpo(await api.get("/recibos/aluguel", { params: { idImovel, idLocador, competencia } }));

// Baixa o PDF. Nome/documento de locador, locatário e administradora são resolvidos no FRONT (vêm de
// outros microsserviços) e enviados como query params — o backend só os usa para exibição/impressão,
// igual à Memória de Cálculo e ao Informe de Rendimentos.
export const baixarReciboAluguelPdf = async (params) => {
  const resposta = await api.get("/recibos/aluguel/pdf", { params, responseType: "blob" });
  const disposicao = resposta.headers["content-disposition"] || "";
  const nomeUtf8 = disposicao.match(/filename\*=UTF-8''([^;]+)/)?.[1];
  const nomeArquivo = nomeUtf8
    ? decodeURIComponent(nomeUtf8)
    : disposicao.match(/filename="(.+)"/)?.[1] || "recibo-de-aluguel.pdf";
  return { blob: resposta.data, nomeArquivo };
};

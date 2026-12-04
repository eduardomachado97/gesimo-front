// Aluguel é o crédito do locador e acréscimo é cobrado direto do locatário; todas as outras despesas abatem do
// repasse (regra espelhada no backend).
export const tipoAbateDoLocador = (tipo) => tipo !== "ALUGUEL" && tipo !== "ACRESCIMO";

// Campo que vai para a API. null = dividida entre os proprietários pela posse.
export const campoDeProprietario = (tipo, idLocadorDestino) => ({
  idLocadorDestino: tipoAbateDoLocador(tipo) && idLocadorDestino ? Number(idLocadorDestino) : null,
});

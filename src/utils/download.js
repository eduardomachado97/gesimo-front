// Dispara o download de um Blob no navegador (primeiro uso disso no projeto: sem precedente a seguir,
// então é o padrão mais comum — link <a download> sintético + URL de objeto revogada logo em seguida).
export function baixarBlob(blob, nomeArquivo) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = nomeArquivo;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

// Extrai o nome de arquivo sugerido pelo backend a partir do cabeçalho Content-Disposition de uma
// resposta "responseType: blob" — usado por todo endpoint de download (recibos, memória de cálculo,
// informe de rendimentos, comprovante de despesa, PDF de contrato...). Prioriza o "filename*" (RFC
// 5987, UTF-8) pra preservar acentos/espaços; cai pro "filename" plain (ASCII) se não houver.
export function extrairNomeArquivo(resposta, nomePadrao) {
  const disposicao = resposta.headers["content-disposition"] || "";
  const nomeUtf8 = disposicao.match(/filename\*=UTF-8''([^;]+)/)?.[1];
  const nomeArquivo = nomeUtf8
    ? decodeURIComponent(nomeUtf8)
    : disposicao.match(/filename="(.+)"/)?.[1] || nomePadrao;
  return { blob: resposta.data, nomeArquivo };
}

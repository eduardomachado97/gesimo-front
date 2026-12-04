import { api } from "../services/api";

// Situação do(s) locatário(s) de uma memória de cálculo quanto à retenção do IRRF:
//  - "PJ": todos são Pessoa Jurídica — ela retém o IRRF dos locadores e deposita só o total já abatido;
//  - "PF": nenhum é PJ — o IRRF é só informativo (retido no repasse ao locador);
//  - "MISTO": numa mesma memória (grupo) há locatários PF e PJ: não há como abater só uma parte do depósito único;
//  - "DESCONHECIDO": não deu para consultar algum locatário. Nunca se assume "PF" nesse caso, porque o valor a
//    depositar sairia errado num documento que vai para o cliente.
export const SITUACAO_LOCATARIO = { PJ: "PJ", PF: "PF", MISTO: "MISTO", DESCONHECIDO: "DESCONHECIDO" };

// O cadastro do locatário traz os dados aninhados em pessoaFisica / pessoaJuridica
const ehPessoaJuridica = (locatario) => Boolean(locatario?.pessoaJuridica) && !locatario?.pessoaFisica;

export async function descobrirSituacaoDosLocatarios(idsLocatarios) {
  const ids = [...new Set((idsLocatarios ?? []).filter(Boolean).map(String))];
  if (ids.length === 0) return SITUACAO_LOCATARIO.PF;

  try {
    const locatarios = await Promise.all(
      ids.map(async (idLocatario) => {
        const resposta = await api.get(`/locatarios/${idLocatario}`);
        return resposta.data?.data || resposta.data;
      }),
    );

    const quantidadeDePj = locatarios.filter(ehPessoaJuridica).length;
    if (quantidadeDePj === 0) return SITUACAO_LOCATARIO.PF;
    return quantidadeDePj === locatarios.length ? SITUACAO_LOCATARIO.PJ : SITUACAO_LOCATARIO.MISTO;
  } catch (erro) {
    console.error("Erro ao consultar o tipo de pessoa do locatário:", erro);
    return SITUACAO_LOCATARIO.DESCONHECIDO;
  }
}

// Mensagem de bloqueio quando a memória não pode ser gerada por causa do locatário; null quando pode
export function mensagemDeBloqueioDoLocatario(situacao) {
  if (situacao === SITUACAO_LOCATARIO.MISTO) {
    return "Este grupo tem contratos de locatários Pessoa Física e Pessoa Jurídica. Uma Pessoa Jurídica abate o I.R.R.F. do que deposita, e o depósito deste documento é único, então ele não pode ser gerado assim. Gere a memória separadamente ou avise o suporte.";
  }
  if (situacao === SITUACAO_LOCATARIO.DESCONHECIDO) {
    return "Não foi possível confirmar se o locatário é Pessoa Física ou Jurídica (isso define se o I.R.R.F. é abatido do depósito). Verifique a conexão e tente de novo.";
  }
  return null;
}

export const AVISO_LOCATARIO_PJ =
  "Locatário Pessoa Jurídica: ela retém e recolhe o I.R.R.F. dos locadores, então o valor calculado será abatido do TOTAL A DEPOSITAR. O I.R.R.F. continua aparecendo na memória. É preciso haver tabela de IR vigente para a competência.";

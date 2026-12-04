import { useCallback, useEffect, useMemo, useState } from "react";
import { Plus, Trash2, AlertTriangle } from "lucide-react";
import Button from "../Button";
import CampoDecimal from "../CampoDecimal";
import FormularioAplicarReajuste from "./FormularioAplicarReajuste";
import { api } from "../../services/api";
import { prepararMemoriaGrupo, gerarMemoriaGrupo, baixarMemoriaGrupoExcel } from "../../services/memoriaGrupo";
import { listarContasBancarias, buscarContaBancariaPadrao } from "../../services/contaBancaria";
import { nomeDoLocador, tipoPessoaDoLocador } from "../../utils/posse";
import { AVISO_LOCATARIO_PJ, SITUACAO_LOCATARIO, descobrirSituacaoDosLocatarios, mensagemDeBloqueioDoLocatario } from "../../utils/locatarioPessoaJuridica";
import { formatarMoeda, formatarData } from "../../utils/formatacao";
import { mensagemDeErro } from "../../utils/erros";
import { baixarBlob } from "../../utils/download";
import {
  mesAtual,
  estaNoMesDeReajuste,
  ehAluguelDoMesDaMemoria,
  TIPOS_DESPESA,
  TIPOS_DESPESA_EXTRA,
} from "../../utils/memoriaCalculo";
import {
  estadoInicialGrupo,
  montarPayloadGrupo,
  novaDespesaDoGrupoVazia,
  novoAjusteDoGrupoVazio,
  validarModalGrupo,
} from "../../utils/memoriaGrupo";

const classeInput = "w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-brand-500 outline-none";
const rotuloTipoDespesa = (tipo) => TIPOS_DESPESA.find((t) => t.value === tipo)?.label || tipo;

// Gera a Memória de Cálculo do GRUPO: um documento por mês com o aluguel e as despesas de cada loja/contrato e
// um depósito único. O aluguel de cada contrato é o da despesa de ALUGUEL do mês (mesma regra da memória por
// imóvel). Loja sem contrato ativo fica de fora do documento: o aviso é só aqui, para não poluir o que o
// locatário recebe.
export default function ModalGerarMemoriaGrupo({ grupoId, onClose, onGerado }) {
  const [anoMes, setAnoMes] = useState(mesAtual());
  const [preparacao, setPreparacao] = useState(null);
  const [nomesLocadores, setNomesLocadores] = useState({});
  const [tiposPessoaLocadores, setTiposPessoaLocadores] = useState({});
  const [contas, setContas] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [erroCarga, setErroCarga] = useState(null);
  const [estado, setEstado] = useState(null);
  const [contratoEmReajuste, setContratoEmReajuste] = useState(null);
  const [gerando, setGerando] = useState(false);
  const [errosValidacao, setErrosValidacao] = useState([]);
  const [erroGeracao, setErroGeracao] = useState(null);
  const [avisoTabelaIrAusente, setAvisoTabelaIrAusente] = useState(false);
  // Locatário PJ retém o IRRF e deposita o total já abatido (ver utils/locatarioPessoaJuridica.js)
  const [situacaoLocatario, setSituacaoLocatario] = useState(null);

  useEffect(() => {
    listarContasBancarias().then(setContas).catch((e) => console.error("Erro ao carregar contas bancárias:", e));
  }, []);

  const carregarPreparacao = useCallback(async () => {
    setCarregando(true);
    setErroCarga(null);

    try {
      const dados = await prepararMemoriaGrupo(grupoId, `${anoMes}-01`);
      setPreparacao(dados);
      descobrirSituacaoDosLocatarios((dados.contratos ?? []).map((contrato) => contrato.idLocatario)).then(setSituacaoLocatario);
      setEstado(estadoInicialGrupo(dados));
      setContratoEmReajuste(null);

      // Nome e tipo de pessoa (PF/PJ, que escolhe a tabela de IR) de cada locador que recebe no grupo
      const pares = await Promise.all(
        (dados.proprietarios ?? []).map(async (p) => {
          try {
            const resposta = await api.get(`/locadores/${p.idLocador}`);
            const locador = resposta.data?.data || resposta.data;
            return [String(p.idLocador), { nome: nomeDoLocador(locador), tipoPessoa: tipoPessoaDoLocador(locador) }];
          } catch {
            return [String(p.idLocador), { nome: `Locador #${p.idLocador}`, tipoPessoa: "FISICA" }];
          }
        }),
      );
      setNomesLocadores(Object.fromEntries(pares.map(([id, info]) => [id, info.nome])));
      setTiposPessoaLocadores(Object.fromEntries(pares.map(([id, info]) => [id, info.tipoPessoa])));
    } catch (e) {
      console.error("Erro ao preparar a memória de cálculo do grupo:", e);
      setErroCarga(mensagemDeErro(e, "Erro ao carregar os dados do grupo."));
    } finally {
      setCarregando(false);
    }
  }, [grupoId, anoMes]);

  useEffect(() => {
    carregarPreparacao();
  }, [carregarPreparacao]);

  const proprietariosComNome = useMemo(
    () =>
      (preparacao?.proprietarios ?? []).map((p) => ({
        idLocador: p.idLocador,
        nome: nomesLocadores[String(p.idLocador)] || `Locador #${p.idLocador}`,
        tipoPessoa: tiposPessoaLocadores[String(p.idLocador)] || "FISICA",
      })),
    [preparacao, nomesLocadores, tiposPessoaLocadores],
  );

  const lojas = useMemo(() => (preparacao?.contratos ?? []).flatMap((contrato) => contrato.imoveis), [preparacao]);

  const atualizarEstado = (campo, valor) => setEstado((atual) => ({ ...atual, [campo]: valor }));

  const selecionarConta = (id, conta) =>
    setEstado((atual) => ({
      ...atual,
      idContaBancaria: id,
      contaBancariaEscolhida: conta
        ? {
            descricao: conta.descricao,
            banco: conta.banco,
            agencia: conta.agencia,
            numero: conta.numeroConta,
            tipoChavePix: conta.tipoChavePix || undefined,
            chavePix: conta.chavePix || undefined,
            titular: conta.titular,
            documentoTitular: conta.documentoTitular,
          }
        : undefined,
    }));

  // Pré-seleciona a conta padrão quando as contas chegam e o usuário ainda não escolheu nenhuma
  useEffect(() => {
    if (estado && !estado.idContaBancaria && contas.length > 0) {
      buscarContaBancariaPadrao().then((padrao) => {
        if (padrao) selecionarConta(String(padrao.id), padrao);
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [contas, preparacao]);

  const alternarDespesa = (despesa, marcada) =>
    setEstado((atual) => {
      const despesasSelecionadas = { ...atual.despesasSelecionadas };
      if (marcada) despesasSelecionadas[despesa.id] = true;
      else delete despesasSelecionadas[despesa.id];
      return { ...atual, despesasSelecionadas };
    });

  const alterarLista = (campo, indice, campos) =>
    atualizarEstado(campo, estado[campo].map((item, i) => (i === indice ? { ...item, ...campos } : item)));
  const removerDaLista = (campo, indice) => atualizarEstado(campo, estado[campo].filter((_, i) => i !== indice));

  const atualizarDependentes = (idLocador, numeroDependentes) =>
    setEstado((atual) => ({ ...atual, proprietariosExtra: { ...atual.proprietariosExtra, [idLocador]: { numeroDependentes } } }));

  const reajusteAplicado = (contrato, resultado) => {
    setPreparacao((atual) => ({
      ...atual,
      contratos: atual.contratos.map((c) =>
        c.id === contrato.id ? { ...c, valorAluguel: resultado.contrato.valorAluguel, dataReajuste: resultado.contrato.dataReajuste } : c,
      ),
    }));
    atualizarEstado("reajustes", [
      ...estado.reajustes.filter((r) => String(r.idContrato) !== contrato.id),
      {
        idContrato: Number(contrato.id),
        indice: resultado.reajuste.indice,
        percentual: resultado.reajuste.percentual,
        valorAnterior: resultado.reajuste.valorAnterior,
      },
    ]);
    setContratoEmReajuste(null);
  };

  const gerarEBaixar = async () => {
    const erros = validarModalGrupo(estado);
    if (erros.length > 0) return setErrosValidacao(erros);
    if (!estado.idContaBancaria) return setErrosValidacao(["Selecione a conta bancária de depósito."]);

    const bloqueio = mensagemDeBloqueioDoLocatario(situacaoLocatario);
    if (bloqueio) return setErrosValidacao([bloqueio]);

    setErrosValidacao([]);
    setErroGeracao(null);
    setGerando(true);
    try {
      const payload = montarPayloadGrupo({
        idGrupo: grupoId,
        anoMes,
        proprietariosComNome,
        estado,
        // Sem isso o backend devolve a memória já gravada e o usuário recebe a versão antiga
        regerar: Boolean(preparacao?.gerandoNovaVersao),
        locatarioPessoaJuridica: situacaoLocatario === SITUACAO_LOCATARIO.PJ,
      });
      const memoria = await gerarMemoriaGrupo(payload);
      const { blob, nomeArquivo } = await baixarMemoriaGrupoExcel(memoria.id);
      baixarBlob(blob, nomeArquivo);
      onGerado?.();

      if (memoria.tabelaIrAusente) setAvisoTabelaIrAusente(true);
      else onClose();
    } catch (e) {
      console.error("Erro ao gerar a memória de cálculo do grupo:", e);
      setErroGeracao(mensagemDeErro(e, "Erro ao gerar a memória de cálculo do grupo."));
    } finally {
      setGerando(false);
    }
  };

  const baixarExistente = async () => {
    setGerando(true);
    try {
      const { blob, nomeArquivo } = await baixarMemoriaGrupoExcel(preparacao.memoriaExistente.id);
      baixarBlob(blob, nomeArquivo);
      onClose();
    } catch (e) {
      console.error("Erro ao baixar a memória de cálculo do grupo:", e);
      setErroGeracao(mensagemDeErro(e, "Erro ao baixar a memória de cálculo."));
    } finally {
      setGerando(false);
    }
  };

  if (carregando && !preparacao) return <p className="text-gray-500 py-6 text-center">Carregando...</p>;
  if (erroCarga) return <p className="text-red-600 py-6 text-center">{erroCarga}</p>;

  const { contratos, imoveisSemContrato, despesasEmAberto, memoriaExistente } = preparacao;
  const semContratos = contratos.length === 0;

  return (
    <div className="space-y-6">
      <div>
        <label htmlFor="grupo-mes-referencia" className="block text-sm text-gray-700 mb-1">Mês de referência</label>
        <input
          id="grupo-mes-referencia"
          type="month"
          value={anoMes}
          onChange={(e) => setAnoMes(e.target.value)}
          className="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-brand-500 outline-none"
        />
      </div>

      {imoveisSemContrato.length > 0 && (
        <div role="alert" className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800 flex items-start gap-2">
          <AlertTriangle size={16} className="shrink-0 mt-0.5" />
          <div>
            <p className="font-medium">Sem contrato ativo, ficam de fora da memória deste mês:</p>
            <ul className="list-disc pl-5">
              {imoveisSemContrato.map((imovel) => <li key={imovel.id}>{imovel.endereco}</li>)}
            </ul>
            <p className="mt-1 text-xs">Este aviso aparece só aqui; o documento do locatário não menciona essas lojas.</p>
          </div>
        </div>
      )}

      {semContratos && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          Nenhum imóvel deste grupo tem contrato de locação ativo. Não é possível gerar a memória de cálculo.
        </div>
      )}

      {memoriaExistente && (
        <div className="rounded-lg border border-brand-200 bg-brand-50 p-4 space-y-3">
          <p className="text-sm text-brand-800">
            Já existe uma memória deste grupo para este mês, no valor total de{" "}
            <strong>{formatarMoeda(memoriaExistente.totalAPagar)}</strong>, em {new Date(memoriaExistente.criadoEm).toLocaleString("pt-BR")}.
          </p>
          <div className="flex justify-end gap-2">
            <Button
              variant="secondary"
              type="button"
              onClick={() => setPreparacao((atual) => ({ ...atual, memoriaExistente: null, gerandoNovaVersao: true }))}
            >
              Gerar uma nova versão
            </Button>
            <Button variant="primary" type="button" onClick={baixarExistente} disabled={gerando}>
              {gerando ? "Baixando..." : "Baixar Excel"}
            </Button>
          </div>
        </div>
      )}

      {!semContratos && !memoriaExistente && (
        <>
          <section>
            <h3 className="text-sm font-bold text-gray-900 mb-2 border-b pb-2">Contratos do grupo neste mês</h3>
            <div className="space-y-2">
              {contratos.map((contrato) => {
                const despesaDoAluguel = contrato.aluguelDoMes.descricao !== null;
                const diferenteDoContrato = despesaDoAluguel && Number(contrato.aluguelDoMes.valor) !== Number(contrato.valorAluguel);
                const reajustado = estado.reajustes.some((r) => String(r.idContrato) === contrato.id);

                return (
                  <div key={contrato.id} className="border border-gray-100 rounded-lg p-3 text-sm">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <span className="font-medium text-gray-900">
                        {contrato.compartilhado
                          ? `${formatarMoeda(contrato.aluguelDoMes.valor)} pelas ${contrato.imoveis.length} lojas`
                          : formatarMoeda(contrato.aluguelDoMes.valor)}
                      </span>
                      <span className="text-gray-500">{contrato.imoveis.map((imovel) => imovel.endereco).join(" e ")}</span>
                    </div>
                    {despesaDoAluguel && (
                      <p className="mt-1 text-xs text-emerald-700">
                        Aluguel do mês: &quot;{contrato.aluguelDoMes.descricao}&quot;. O valor e o nome desta despesa são os usados na memória.
                      </p>
                    )}
                    {diferenteDoContrato && (
                      <p className="mt-1 text-xs text-amber-700">
                        Atenção: o contrato está com {formatarMoeda(contrato.valorAluguel)}, diferente desta despesa.
                        {reajustado
                          ? " Como o reajuste está sendo aplicado agora, vale o valor do contrato."
                          : " A memória usa o valor da despesa; se ele estiver errado, corrija-o em Despesas do imóvel."}
                      </p>
                    )}

                    {estaNoMesDeReajuste(contrato.dataReajuste, anoMes) && (
                      contratoEmReajuste === contrato.id ? (
                        <div className="mt-3">
                          <FormularioAplicarReajuste
                            idContrato={contrato.id}
                            valorAluguelAtual={contrato.valorAluguel}
                            onAplicado={(resultado) => reajusteAplicado(contrato, resultado)}
                            onCancelar={() => setContratoEmReajuste(null)}
                          />
                        </div>
                      ) : (
                        <div className="mt-2 flex items-center justify-between gap-3 text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-md p-2">
                          <span>Este é o mês de reajuste deste contrato.{reajustado && " Reajuste já aplicado para esta geração."}</span>
                          {!reajustado && (
                            <Button variant="outline" type="button" onClick={() => setContratoEmReajuste(contrato.id)}>
                              Aplicar reajuste
                            </Button>
                          )}
                        </div>
                      )
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          <section>
            <h3 className="text-sm font-bold text-gray-900 mb-1 border-b pb-2">Locadores</h3>
            <div className="space-y-2 mt-2">
              {proprietariosComNome.map((p) => (
                <div key={p.idLocador} className="flex items-center justify-between gap-3 text-sm text-gray-700">
                  <span>{p.nome}</span>
                  <label className="flex items-center gap-2 text-xs text-gray-500">
                    Dependentes (IR)
                    <input
                      type="number"
                      min="0"
                      value={estado.proprietariosExtra[String(p.idLocador)]?.numeroDependentes ?? "0"}
                      onChange={(e) => atualizarDependentes(String(p.idLocador), e.target.value)}
                      className="w-16 px-2 py-1 border border-gray-300 rounded-md text-sm"
                    />
                  </label>
                </div>
              ))}
            </div>
            <p className="mt-2 text-xs text-gray-400">
              O IR de cada locador é calculado sobre a soma do que ele recebe em todas as lojas do grupo, e aparece como
              retenção a aplicar no repasse; o valor cobrado do locatário não é reduzido por ele.
            </p>
          </section>

          <section>
            <h3 className="text-sm font-bold text-gray-900 mb-1 border-b pb-2">Despesas em aberto do grupo</h3>
            <p className="mb-3 text-xs text-gray-400">
              O locatário faz um único depósito, integral, na conta escolhida. Cada despesa marcada entra no bloco da loja a que pertence.
            </p>
            {despesasEmAberto.length === 0 ? (
              <p className="text-sm text-gray-400 italic">Nenhuma despesa em aberto.</p>
            ) : (
              <div className="space-y-2">
                {despesasEmAberto.map((despesa) => {
                  const jaIncluida = ehAluguelDoMesDaMemoria(despesa, anoMes);
                  const marcada = jaIncluida || Boolean(estado.despesasSelecionadas[despesa.id]);
                  return (
                    <div key={despesa.id} className="border border-gray-100 rounded-lg p-3">
                      <label className={`flex flex-wrap items-center gap-2 text-sm ${jaIncluida ? "cursor-default" : "cursor-pointer"}`}>
                        <input type="checkbox" checked={marcada} disabled={jaIncluida} onChange={(e) => alternarDespesa(despesa, e.target.checked)} />
                        <span className="font-medium text-gray-900">{despesa.descricao}</span>
                        <span className="text-gray-400">({rotuloTipoDespesa(despesa.tipo)})</span>
                        {despesa.enderecoImovel && <span className="text-xs text-gray-500">— {despesa.enderecoImovel}</span>}
                        <span className="ml-auto font-medium text-gray-900">{formatarMoeda(despesa.valor)}</span>
                        <span className="text-xs text-gray-400">venc. {formatarData(despesa.dataVencimento)}</span>
                      </label>
                      {jaIncluida && <p className="mt-1 pl-6 text-xs text-emerald-700">Já incluída: é o aluguel deste mês.</p>}
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <section>
            <div className="flex items-center justify-between mb-3 border-b pb-2">
              <h3 className="text-sm font-bold text-gray-900">Nova despesa extra (ex.: IPTU, tx. de incêndio)</h3>
              <button
                type="button"
                onClick={() => atualizarEstado("despesasNovas", [...estado.despesasNovas, novaDespesaDoGrupoVazia()])}
                className="inline-flex items-center gap-1 text-sm font-medium text-brand-600 hover:text-brand-800"
              >
                <Plus size={16} /> Adicionar
              </button>
            </div>
            <div className="space-y-3">
              {estado.despesasNovas.map((despesa, indice) => (
                <div key={indice} className="border border-gray-100 rounded-lg p-3 space-y-2">
                  <select
                    value={despesa.idImovel}
                    onChange={(e) => alterarLista("despesasNovas", indice, { idImovel: e.target.value })}
                    className="w-full text-sm border border-gray-300 rounded-md px-2 py-1.5 bg-white"
                    aria-label="Loja da despesa"
                  >
                    <option value="">Escolha a loja...</option>
                    {lojas.map((loja) => <option key={loja.id} value={loja.id}>{loja.endereco}</option>)}
                  </select>
                  <div className="grid grid-cols-1 md:grid-cols-4 gap-2">
                    <select
                      value={despesa.tipo}
                      onChange={(e) => alterarLista("despesasNovas", indice, { tipo: e.target.value })}
                      className="text-sm border border-gray-300 rounded-md px-2 py-1.5 bg-white"
                    >
                      {TIPOS_DESPESA_EXTRA.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
                    </select>
                    <input
                      type="text"
                      placeholder="Descrição"
                      value={despesa.descricao}
                      onChange={(e) => alterarLista("despesasNovas", indice, { descricao: e.target.value })}
                      className="text-sm border border-gray-300 rounded-md px-2 py-1.5 md:col-span-2"
                    />
                    <CampoDecimal prefixo="R$" placeholder="0,00" value={despesa.valor} onChange={(v) => alterarLista("despesasNovas", indice, { valor: v })} className="text-sm" />
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    <input
                      type="date"
                      value={despesa.dataVencimento}
                      onChange={(e) => alterarLista("despesasNovas", indice, { dataVencimento: e.target.value })}
                      className="text-sm border border-gray-300 rounded-md px-2 py-1.5"
                    />
                    <button type="button" onClick={() => removerDaLista("despesasNovas", indice)} className="ml-auto p-1 text-gray-400 hover:text-red-500">
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section>
            <div className="flex items-center justify-between mb-1 border-b pb-2">
              <h3 className="text-sm font-bold text-gray-900">Abatimentos e acréscimos</h3>
              <button
                type="button"
                onClick={() => atualizarEstado("ajustesManuais", [...estado.ajustesManuais, novoAjusteDoGrupoVazio()])}
                className="inline-flex items-center gap-1 text-sm font-medium text-brand-600 hover:text-brand-800"
              >
                <Plus size={16} /> Adicionar
              </button>
            </div>
            <p className="mb-3 text-xs text-gray-400">
              Escolha uma loja ou o grupo todo. Um abatimento reduz o total a depositar; um acréscimo aumenta.
            </p>
            <div className="space-y-2">
              {estado.ajustesManuais.map((ajuste, indice) => (
                <div key={indice} className="grid grid-cols-1 md:grid-cols-5 gap-2 items-center border border-gray-100 rounded-lg p-3">
                  <select
                    value={ajuste.idImovel}
                    onChange={(e) => alterarLista("ajustesManuais", indice, { idImovel: e.target.value })}
                    className="text-sm border border-gray-300 rounded-md px-2 py-1.5 bg-white"
                    aria-label="Loja do abatimento"
                  >
                    <option value="">Grupo todo</option>
                    {lojas.map((loja) => <option key={loja.id} value={loja.id}>{loja.endereco}</option>)}
                  </select>
                  <select
                    value={ajuste.tipo}
                    onChange={(e) => alterarLista("ajustesManuais", indice, { tipo: e.target.value })}
                    className="text-sm border border-gray-300 rounded-md px-2 py-1.5 bg-white"
                  >
                    <option value="DESCONTO">Abatimento (desconto)</option>
                    <option value="ACRESCIMO">Acréscimo</option>
                  </select>
                  <input
                    type="text"
                    placeholder="Descrição (ex.: abatimento por reparo)"
                    value={ajuste.descricao}
                    onChange={(e) => alterarLista("ajustesManuais", indice, { descricao: e.target.value })}
                    className="text-sm border border-gray-300 rounded-md px-2 py-1.5"
                  />
                  <CampoDecimal prefixo="R$" placeholder="0,00" value={ajuste.valor} onChange={(v) => alterarLista("ajustesManuais", indice, { valor: v })} className="text-sm" />
                  <button type="button" onClick={() => removerDaLista("ajustesManuais", indice)} className="justify-self-end p-1 text-gray-400 hover:text-red-500" title="Remover">
                    <Trash2 size={16} />
                  </button>
                </div>
              ))}
            </div>
          </section>

          <section>
            <h3 className="text-sm font-bold text-gray-900 mb-3 border-b pb-2">Conta para depósito</h3>
            <select
              value={estado.idContaBancaria || ""}
              onChange={(e) => selecionarConta(e.target.value, contas.find((c) => String(c.id) === e.target.value))}
              className={`${classeInput} bg-white`}
            >
              <option value="">Selecione a conta...</option>
              {contas.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.descricao} — {c.banco} · Ag. {c.agencia} · Cc {c.numeroConta}{c.padrao ? " (padrão)" : ""}
                </option>
              ))}
            </select>
            {contas.length === 0 && (
              <p className="text-xs text-gray-500 mt-1">Nenhuma conta cadastrada ainda. Cadastre uma em &quot;Contas Bancárias&quot; no menu lateral.</p>
            )}
          </section>

          {errosValidacao.length > 0 && (
            <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              <ul className="list-disc pl-5 space-y-0.5">{errosValidacao.map((e, i) => <li key={i}>{e}</li>)}</ul>
            </div>
          )}
          {erroGeracao && (
            <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700 whitespace-pre-line">{erroGeracao}</div>
          )}
          {situacaoLocatario === SITUACAO_LOCATARIO.PJ && (
            <div className="rounded-lg border border-blue-200 bg-blue-50 p-3 flex items-start gap-2 text-sm text-blue-900">
              <AlertTriangle size={16} className="shrink-0 mt-0.5" />
              {AVISO_LOCATARIO_PJ}
            </div>
          )}

          {avisoTabelaIrAusente && (
            <div role="alert" className="rounded-lg border border-amber-200 bg-amber-50 p-3 flex items-center gap-2 text-sm text-amber-800">
              <AlertTriangle size={16} className="shrink-0" />
              A memória foi gerada e o Excel já foi baixado, mas não há tabela de IR de referência cadastrada para esta
              competência — o I.R.P.F. não foi calculado.
            </div>
          )}

          <div className="pt-4 flex justify-end gap-3 border-t">
            {avisoTabelaIrAusente ? (
              <Button variant="primary" type="button" onClick={onClose}>Entendi, fechar</Button>
            ) : (
              <>
                <Button variant="secondary" type="button" onClick={onClose} disabled={gerando}>Cancelar</Button>
                <Button variant="primary" type="button" onClick={gerarEBaixar} disabled={gerando}>
                  {gerando ? "Gerando..." : "Gerar e baixar Excel"}
                </Button>
              </>
            )}
          </div>
        </>
      )}
    </div>
  );
}

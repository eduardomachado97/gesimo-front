import { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from "react";
import { Plus, Trash2, Download, AlertTriangle } from "lucide-react";
import Button from "../Button";
import CampoDecimal from "../CampoDecimal";
import FormularioAplicarReajuste from "./FormularioAplicarReajuste";
import { api } from "../../services/api";
import {
  prepararMemoriaCalculo,
  gerarMemoriaCalculo,
  baixarMemoriaCalculoExcel,
} from "../../services/memoriaCalculo";
import { criarDespesa } from "../../services/despesas";
import { listarContasBancarias, buscarContaBancariaPadrao } from "../../services/contaBancaria";
import { nomeDoLocador, tipoPessoaDoLocador } from "../../utils/posse";
import { formatarMoeda, formatarData, paraNumero } from "../../utils/formatacao";
import { mensagemDeErro } from "../../utils/erros";
import { baixarBlob } from "../../utils/download";
import {
  mesAtual,
  competenciaParaData,
  estaNoMesDeReajuste,
  estadoInicial,
  validarModal,
  validarDespesaNova,
  temDespesaNovaComConteudo,
  montarPayload,
  novaDespesaExtraVazia,
  novoAjusteManualVazio,
  TIPOS_DESPESA,
} from "../../utils/memoriaCalculo";

const classeInput = "w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-brand-500 outline-none";
const rotuloTipoDespesa = (tipo) => TIPOS_DESPESA.find((t) => t.value === tipo)?.label || tipo;

const ModalGerarMemoriaCalculo = forwardRef(function ModalGerarMemoriaCalculo({ imovelId, onClose, onGerado }, ref) {
  const [anoMes, setAnoMes] = useState(mesAtual());
  const [preparacao, setPreparacao] = useState(null);
  const [nomesLocadores, setNomesLocadores] = useState({});
  const [tiposPessoaLocadores, setTiposPessoaLocadores] = useState({});
  const [contas, setContas] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [erroCarga, setErroCarga] = useState(null);
  const [estado, setEstado] = useState(null);
  const [mostrarFormReajuste, setMostrarFormReajuste] = useState(false);
  const [gerando, setGerando] = useState(false);
  const [salvandoDespesas, setSalvandoDespesas] = useState(false);
  const [errosValidacao, setErrosValidacao] = useState([]);
  const [erroGeracao, setErroGeracao] = useState(null);
  const [avisoTabelaIrAusente, setAvisoTabelaIrAusente] = useState(false);

  // Contas bancárias: carregadas uma vez (não dependem do mês escolhido)
  useEffect(() => {
    listarContasBancarias().then(setContas).catch((e) => console.error("Erro ao carregar contas bancárias:", e));
  }, []);

  // Busca os dados de preparação do mês escolhido. "resetarEstado" controla se as escolhas do
  // usuário (despesas marcadas, ajustes, conta, etc.) são descartadas — sim na primeira carga do
  // mês, não ao só atualizar "despesas em aberto" depois de salvar uma despesa avulsa.
  // "tokenCarregamento" descarta respostas antigas se o mês for trocado de novo antes de a anterior voltar.
  const tokenCarregamento = useRef(0);
  const carregarPreparacao = useCallback(
    async ({ resetarEstado } = { resetarEstado: true }) => {
      const meuToken = ++tokenCarregamento.current;
      setCarregando(true);
      setErroCarga(null);

      try {
        const dados = await prepararMemoriaCalculo(imovelId, competenciaParaData(anoMes));
        if (meuToken !== tokenCarregamento.current) return null;

        setPreparacao(dados);
        if (resetarEstado) {
          setEstado(estadoInicial(dados));
          setMostrarFormReajuste(false);
        }

        // Resolve nome e tipo de pessoa (PF/PJ, pra escolher a tabela de IR certa) dos proprietários
        // (mesmo padrão já usado em Imoveis/detalhes.jsx)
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
        if (meuToken === tokenCarregamento.current) {
          setNomesLocadores(Object.fromEntries(pares.map(([id, info]) => [id, info.nome])));
          setTiposPessoaLocadores(Object.fromEntries(pares.map(([id, info]) => [id, info.tipoPessoa])));
        }

        return dados;
      } catch (e) {
        if (meuToken === tokenCarregamento.current) {
          console.error("Erro ao preparar a memória de cálculo:", e);
          setErroCarga(mensagemDeErro(e, "Erro ao carregar os dados do imóvel."));
        }
        throw e;
      } finally {
        if (meuToken === tokenCarregamento.current) setCarregando(false);
      }
    },
    [imovelId, anoMes],
  );

  // Preparação: recarrega do zero sempre que o mês escolhido muda
  useEffect(() => {
    carregarPreparacao({ resetarEstado: true }).catch(() => {});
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

  const atualizarEstado = (campo, valor) => setEstado((atual) => ({ ...atual, [campo]: valor }));

  const selecionarConta = (id, conta) => {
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
  };

  // Pré-seleciona a conta padrão assim que as contas chegam (e o usuário ainda não escolheu nenhuma)
  useEffect(() => {
    if (estado && !estado.idContaBancaria && contas.length > 0) {
      buscarContaBancariaPadrao().then((padrao) => {
        if (padrao) selecionarConta(String(padrao.id), padrao);
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [contas, preparacao]);

  const alternarDespesaExistente = (despesa, marcada) => {
    setEstado((atual) => {
      const despesasSelecionadas = { ...atual.despesasSelecionadas };
      if (marcada) despesasSelecionadas[despesa.id] = { aplicacao: "RATEIO", idLocadorEspecifico: "" };
      else delete despesasSelecionadas[despesa.id];
      return { ...atual, despesasSelecionadas };
    });
  };

  const atualizarDespesaExistente = (idDespesa, campos) =>
    setEstado((atual) => ({
      ...atual,
      despesasSelecionadas: { ...atual.despesasSelecionadas, [idDespesa]: { ...atual.despesasSelecionadas[idDespesa], ...campos } },
    }));

  const adicionarDespesaNova = () => atualizarEstado("despesasNovas", [...estado.despesasNovas, novaDespesaExtraVazia()]);
  const removerDespesaNova = (indice) => atualizarEstado("despesasNovas", estado.despesasNovas.filter((_, i) => i !== indice));
  const atualizarDespesaNova = (indice, campos) =>
    atualizarEstado("despesasNovas", estado.despesasNovas.map((d, i) => (i === indice ? { ...d, ...campos } : d)));

  // Persiste as despesas extras já digitadas (POST /imoveis/despesas, uma por vez — mesmo endpoint
  // usado por FormularioDespesas.jsx), independente de a memória de cálculo em si ser gerada.
  // Quem não passar a validação é mantida na lista (pro usuário corrigir); as que forem salvas
  // somem da lista e passam a aparecer em "Despesas em aberto" (recarregado abaixo).
  const salvarDespesasNovasAgora = async () => {
    if (!estado || estado.despesasNovas.length === 0) return true;

    const validas = [];
    const erros = [];
    estado.despesasNovas.forEach((despesa, indice) => {
      const errosDaDespesa = validarDespesaNova(despesa, indice);
      if (errosDaDespesa.length === 0) validas.push(despesa);
      else erros.push(...errosDaDespesa);
    });

    if (validas.length === 0) {
      setErrosValidacao(erros);
      return false;
    }

    setSalvandoDespesas(true);
    try {
      for (const despesa of validas) {
        await criarDespesa({
          idContratoLocacao: Number(preparacao.contratoAtivo.id),
          descricao: despesa.descricao.trim(),
          valor: paraNumero(despesa.valor),
          tipo: despesa.tipo,
          dataVencimento: despesa.dataVencimento,
        });
      }

      atualizarEstado("despesasNovas", estado.despesasNovas.filter((d) => !validas.includes(d)));
      setErrosValidacao(erros);
      await carregarPreparacao({ resetarEstado: false });
      return erros.length === 0;
    } catch (e) {
      console.error("Erro ao salvar despesa(s) avulsa(s):", e);
      setErrosValidacao([mensagemDeErro(e, "Erro ao salvar as despesas.")]);
      return false;
    } finally {
      setSalvandoDespesas(false);
    }
  };

  // Intercepta QUALQUER forma de fechar o modal (botão "Cancelar" aqui dentro e o X do
  // ModalContainer, exposto via ref ao componente pai) — se houver despesa extra digitada e não
  // salva, pergunta antes de descartar.
  const fecharComConfirmacao = async () => {
    if (estado && temDespesaNovaComConteudo(estado.despesasNovas)) {
      const confirmarSalvar = window.confirm(
        "Você tem despesas digitadas que ainda não foram salvas. Deseja salvá-las antes de fechar?",
      );
      if (confirmarSalvar) await salvarDespesasNovasAgora();
    }
    onClose();
  };

  useImperativeHandle(ref, () => ({ solicitarFechar: fecharComConfirmacao }));

  const adicionarAjuste = () => atualizarEstado("ajustesManuais", [...estado.ajustesManuais, novoAjusteManualVazio()]);
  const removerAjuste = (indice) => atualizarEstado("ajustesManuais", estado.ajustesManuais.filter((_, i) => i !== indice));
  const atualizarAjuste = (indice, campos) =>
    atualizarEstado("ajustesManuais", estado.ajustesManuais.map((a, i) => (i === indice ? { ...a, ...campos } : a)));

  const atualizarDependentes = (idLocador, numeroDependentes) =>
    setEstado((atual) => ({
      ...atual,
      proprietariosExtra: { ...atual.proprietariosExtra, [idLocador]: { numeroDependentes } },
    }));

  const reajusteAplicado = (resultado) => {
    setPreparacao((atual) => ({
      ...atual,
      contratoAtivo: { ...atual.contratoAtivo, valorAluguel: resultado.contrato.valorAluguel, dataReajuste: resultado.contrato.dataReajuste },
    }));
    atualizarEstado("reajuste", {
      indice: resultado.reajuste.indice,
      percentual: resultado.reajuste.percentual,
      valorAnterior: resultado.reajuste.valorAnterior,
    });
    setMostrarFormReajuste(false);
  };

  const gerarEBaixar = async () => {
    const erros = validarModal(estado);
    if (erros.length > 0) {
      setErrosValidacao(erros);
      return;
    }
    if (!estado.idContaBancaria) {
      setErrosValidacao(["Selecione a conta bancária de depósito."]);
      return;
    }

    setErrosValidacao([]);
    setErroGeracao(null);
    setGerando(true);
    try {
      const payload = montarPayload({ idImovel: imovelId, anoMes, proprietariosComNome, estado });
      const memoria = await gerarMemoriaCalculo(payload);
      const { blob, nomeArquivo } = await baixarMemoriaCalculoExcel(memoria.id);
      baixarBlob(blob, nomeArquivo);
      onGerado?.();

      // Sem tabela de IR vigente, a geração não é bloqueada (pode até ser isento) — mas o modal fica
      // aberto com o aviso em vez de fechar direto, pra garantir que o usuário realmente veja isso.
      if (memoria.tabelaIrAusente) setAvisoTabelaIrAusente(true);
      else onClose();
    } catch (e) {
      console.error("Erro ao gerar a memória de cálculo:", e);
      setErroGeracao(mensagemDeErro(e, "Erro ao gerar a memória de cálculo."));
    } finally {
      setGerando(false);
    }
  };

  const baixarExistente = async () => {
    setGerando(true);
    try {
      const { blob, nomeArquivo } = await baixarMemoriaCalculoExcel(preparacao.memoriaExistente.id);
      baixarBlob(blob, nomeArquivo);
      onClose();
    } catch (e) {
      console.error("Erro ao baixar a memória de cálculo:", e);
      setErroGeracao(mensagemDeErro(e, "Erro ao baixar a memória de cálculo."));
    } finally {
      setGerando(false);
    }
  };

  if (carregando) return <p className="text-gray-500 py-6 text-center">Carregando...</p>;
  if (erroCarga) return <p className="text-red-600 py-6 text-center">{erroCarga}</p>;

  const { contratoAtivo, despesasEmAberto, memoriaExistente } = preparacao;

  return (
    <div className="space-y-5">
      <div>
        <label htmlFor="memoria-competencia" className="block text-sm text-gray-700 mb-1">Mês de referência</label>
        <input
          id="memoria-competencia"
          type="month"
          value={anoMes}
          onChange={(e) => setAnoMes(e.target.value)}
          className={`${classeInput} max-w-[200px]`}
        />
      </div>

      {!contratoAtivo && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          Este imóvel não tem um contrato de locação ativo. Não é possível gerar a memória de cálculo.
        </div>
      )}

      {contratoAtivo && memoriaExistente && (
        <div className="rounded-lg border border-brand-200 bg-brand-50 p-4 space-y-3">
          <p className="text-sm text-brand-800">
            Já existe uma memória gerada para este mês, no valor total de{" "}
            <strong>{formatarMoeda(memoriaExistente.totalAPagar)}</strong>, em{" "}
            {new Date(memoriaExistente.criadoEm).toLocaleString("pt-BR")}.
          </p>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" type="button" onClick={() => setPreparacao((atual) => ({ ...atual, memoriaExistente: null }))}>
              Gerar uma nova versão
            </Button>
            <Button variant="primary" icon={Download} type="button" onClick={baixarExistente} disabled={gerando}>
              {gerando ? "Baixando..." : "Baixar Excel"}
            </Button>
          </div>
        </div>
      )}

      {contratoAtivo && !memoriaExistente && (
        <>
          {estaNoMesDeReajuste(contratoAtivo.dataReajuste, anoMes) && (
            mostrarFormReajuste ? (
              <FormularioAplicarReajuste
                idContrato={contratoAtivo.id}
                valorAluguelAtual={contratoAtivo.valorAluguel}
                onAplicado={reajusteAplicado}
                onCancelar={() => setMostrarFormReajuste(false)}
              />
            ) : (
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 flex items-center justify-between gap-3 text-sm text-amber-800">
                <span className="flex items-center gap-2">
                  <AlertTriangle size={16} /> Este é o mês de reajuste deste contrato.
                  {estado?.reajuste && " Reajuste já aplicado para esta geração."}
                </span>
                {!estado?.reajuste && (
                  <Button variant="outline" type="button" onClick={() => setMostrarFormReajuste(true)}>
                    Aplicar reajuste
                  </Button>
                )}
              </div>
            )
          )}

          <section>
            <h3 className="text-sm font-bold text-gray-900 mb-3 border-b pb-2">
              Proprietários — Aluguel: {formatarMoeda(contratoAtivo.valorAluguel)}
            </h3>
            <div className="space-y-2">
              {(preparacao.proprietarios ?? []).map((p) => (
                <div key={p.idLocador} className="flex items-center justify-between gap-3 text-sm">
                  <span className="text-gray-700">
                    {nomesLocadores[String(p.idLocador)] || `Locador #${p.idLocador}`} — {p.percentualParticipacao}% (
                    {formatarMoeda((contratoAtivo.valorAluguel * p.percentualParticipacao) / 100)})
                  </span>
                  <label className="flex items-center gap-2 text-xs text-gray-500 shrink-0">
                    Dependentes (IR)
                    <input
                      type="number"
                      min={0}
                      max={50}
                      value={estado?.proprietariosExtra[String(p.idLocador)]?.numeroDependentes ?? "0"}
                      onChange={(e) => atualizarDependentes(String(p.idLocador), e.target.value)}
                      className="w-16 px-2 py-1 border border-gray-300 rounded-md text-sm"
                    />
                  </label>
                </div>
              ))}
            </div>
            <p className="mt-2 text-xs text-gray-400">
              O nº de dependentes só define o IR de cada locador, exibido na memória como retenção a
              aplicar no repasse — o valor cobrado do locatário não é reduzido por ele.
            </p>
          </section>

          <section>
            <h3 className="text-sm font-bold text-gray-900 mb-3 border-b pb-2">Despesas em aberto deste imóvel</h3>
            {despesasEmAberto.length === 0 ? (
              <p className="text-sm text-gray-400 italic">Nenhuma despesa em aberto para este imóvel.</p>
            ) : (
              <div className="space-y-2">
                {despesasEmAberto.map((despesa) => {
                  const marcada = Boolean(estado?.despesasSelecionadas[despesa.id]);
                  const selecao = estado?.despesasSelecionadas[despesa.id];
                  return (
                    <div key={despesa.id} className="border border-gray-100 rounded-lg p-3">
                      <label className="flex items-center gap-2 text-sm cursor-pointer">
                        <input
                          type="checkbox"
                          checked={marcada}
                          onChange={(e) => alternarDespesaExistente(despesa, e.target.checked)}
                        />
                        <span className="font-medium text-gray-900">{despesa.descricao}</span>
                        <span className="text-gray-400">({rotuloTipoDespesa(despesa.tipo)})</span>
                        <span className="ml-auto font-medium text-gray-900">{formatarMoeda(despesa.valor)}</span>
                        <span className="text-xs text-gray-400">venc. {formatarData(despesa.dataVencimento)}</span>
                      </label>

                      {marcada && (
                        <div className="mt-2 pl-6 flex flex-wrap items-center gap-3 text-sm">
                          <label className="flex items-center gap-1.5">
                            <input
                              type="radio"
                              name={`aplicacao-${despesa.id}`}
                              checked={selecao.aplicacao === "RATEIO"}
                              onChange={() => atualizarDespesaExistente(despesa.id, { aplicacao: "RATEIO" })}
                            />
                            Ratear entre todos
                          </label>
                          <label className="flex items-center gap-1.5">
                            <input
                              type="radio"
                              name={`aplicacao-${despesa.id}`}
                              checked={selecao.aplicacao === "LOCADOR_ESPECIFICO"}
                              onChange={() => atualizarDespesaExistente(despesa.id, { aplicacao: "LOCADOR_ESPECIFICO" })}
                            />
                            Reembolsar integralmente a
                          </label>
                          {selecao.aplicacao === "LOCADOR_ESPECIFICO" && (
                            <select
                              value={selecao.idLocadorEspecifico}
                              onChange={(e) => atualizarDespesaExistente(despesa.id, { idLocadorEspecifico: e.target.value })}
                              className="text-sm border border-gray-300 rounded-md px-2 py-1 bg-white"
                            >
                              <option value="">Selecione...</option>
                              {proprietariosComNome.map((p) => (
                                <option key={p.idLocador} value={p.idLocador}>{p.nome}</option>
                              ))}
                            </select>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <section>
            <div className="flex items-center justify-between mb-3 border-b pb-2">
              <h3 className="text-sm font-bold text-gray-900">Nova despesa extra (ex.: IPTU, tx. de incêndio)</h3>
              <button type="button" onClick={adicionarDespesaNova} className="inline-flex items-center gap-1 text-sm font-medium text-brand-600 hover:text-brand-800">
                <Plus size={16} /> Adicionar
              </button>
            </div>
            <div className="space-y-3">
              {estado?.despesasNovas.map((despesa, indice) => (
                <div key={indice} className="border border-gray-100 rounded-lg p-3 space-y-2">
                  <div className="grid grid-cols-1 md:grid-cols-4 gap-2">
                    <select
                      value={despesa.tipo}
                      onChange={(e) => atualizarDespesaNova(indice, { tipo: e.target.value })}
                      className="text-sm border border-gray-300 rounded-md px-2 py-1.5 bg-white"
                    >
                      {TIPOS_DESPESA.map((t) => (
                        <option key={t.value} value={t.value}>{t.label}</option>
                      ))}
                    </select>
                    <input
                      type="text"
                      placeholder="Descrição"
                      value={despesa.descricao}
                      onChange={(e) => atualizarDespesaNova(indice, { descricao: e.target.value })}
                      className="text-sm border border-gray-300 rounded-md px-2 py-1.5 md:col-span-2"
                    />
                    <CampoDecimal prefixo="R$" placeholder="0,00" value={despesa.valor} onChange={(v) => atualizarDespesaNova(indice, { valor: v })} className="text-sm" />
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    <input
                      type="date"
                      value={despesa.dataVencimento}
                      onChange={(e) => atualizarDespesaNova(indice, { dataVencimento: e.target.value })}
                      className="text-sm border border-gray-300 rounded-md px-2 py-1.5"
                    />
                    <label className="flex items-center gap-1.5 text-sm">
                      <input type="radio" checked={despesa.aplicacao === "RATEIO"} onChange={() => atualizarDespesaNova(indice, { aplicacao: "RATEIO" })} />
                      Ratear
                    </label>
                    <label className="flex items-center gap-1.5 text-sm">
                      <input type="radio" checked={despesa.aplicacao === "LOCADOR_ESPECIFICO"} onChange={() => atualizarDespesaNova(indice, { aplicacao: "LOCADOR_ESPECIFICO" })} />
                      Reembolsar a
                    </label>
                    {despesa.aplicacao === "LOCADOR_ESPECIFICO" && (
                      <select
                        value={despesa.idLocadorEspecifico}
                        onChange={(e) => atualizarDespesaNova(indice, { idLocadorEspecifico: e.target.value })}
                        className="text-sm border border-gray-300 rounded-md px-2 py-1 bg-white"
                      >
                        <option value="">Selecione...</option>
                        {proprietariosComNome.map((p) => (
                          <option key={p.idLocador} value={p.idLocador}>{p.nome}</option>
                        ))}
                      </select>
                    )}
                    <button type="button" onClick={() => removerDespesaNova(indice)} className="ml-auto p-1 text-gray-400 hover:text-red-500">
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
            {estado?.despesasNovas.length > 0 && (
              <div className="mt-3 flex justify-end">
                <Button variant="outline" type="button" onClick={salvarDespesasNovasAgora} disabled={salvandoDespesas}>
                  {salvandoDespesas ? "Salvando..." : "Salvar despesa(s) agora"}
                </Button>
              </div>
            )}
          </section>

          <section>
            <div className="flex items-center justify-between mb-3 border-b pb-2">
              <h3 className="text-sm font-bold text-gray-900">Ajuste manual (acréscimo/desconto pontual)</h3>
              <button type="button" onClick={adicionarAjuste} className="inline-flex items-center gap-1 text-sm font-medium text-brand-600 hover:text-brand-800">
                <Plus size={16} /> Adicionar
              </button>
            </div>
            <div className="space-y-2">
              {estado?.ajustesManuais.map((ajuste, indice) => (
                <div key={indice} className="grid grid-cols-1 md:grid-cols-5 gap-2 items-center border border-gray-100 rounded-lg p-3">
                  <select
                    value={ajuste.idLocador}
                    onChange={(e) => atualizarAjuste(indice, { idLocador: e.target.value })}
                    className="text-sm border border-gray-300 rounded-md px-2 py-1.5 bg-white"
                  >
                    <option value="">Proprietário...</option>
                    {proprietariosComNome.map((p) => (
                      <option key={p.idLocador} value={p.idLocador}>{p.nome}</option>
                    ))}
                  </select>
                  <select
                    value={ajuste.tipo}
                    onChange={(e) => atualizarAjuste(indice, { tipo: e.target.value })}
                    className="text-sm border border-gray-300 rounded-md px-2 py-1.5 bg-white"
                  >
                    <option value="DESCONTO">Desconto</option>
                    <option value="ACRESCIMO">Acréscimo</option>
                  </select>
                  <input
                    type="text"
                    placeholder="Descrição"
                    value={ajuste.descricao}
                    onChange={(e) => atualizarAjuste(indice, { descricao: e.target.value })}
                    className="text-sm border border-gray-300 rounded-md px-2 py-1.5"
                  />
                  <CampoDecimal prefixo="R$" placeholder="0,00" value={ajuste.valor} onChange={(v) => atualizarAjuste(indice, { valor: v })} className="text-sm" />
                  <button type="button" onClick={() => removerAjuste(indice)} className="justify-self-end p-1 text-gray-400 hover:text-red-500">
                    <Trash2 size={16} />
                  </button>
                </div>
              ))}
            </div>
          </section>

          <section>
            <h3 className="text-sm font-bold text-gray-900 mb-3 border-b pb-2">Conta para depósito</h3>
            <select
              value={estado?.idContaBancaria || ""}
              onChange={(e) => {
                const conta = contas.find((c) => String(c.id) === e.target.value);
                selecionarConta(e.target.value, conta);
              }}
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
              <p className="text-xs text-gray-500 mt-1">
                Nenhuma conta cadastrada ainda. Cadastre uma em "Contas Bancárias" no menu lateral.
              </p>
            )}
          </section>

          {errosValidacao.length > 0 && (
            <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              <ul className="list-disc pl-5 space-y-0.5">
                {errosValidacao.map((e, i) => <li key={i}>{e}</li>)}
              </ul>
            </div>
          )}
          {erroGeracao && (
            <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700 whitespace-pre-line">
              {erroGeracao}
            </div>
          )}

          {avisoTabelaIrAusente && (
            <div role="alert" className="rounded-lg border border-amber-200 bg-amber-50 p-3 flex items-center gap-2 text-sm text-amber-800">
              <AlertTriangle size={16} className="shrink-0" />
              A memória foi gerada e o Excel já foi baixado, mas não há tabela de IR de referência
              cadastrada para esta competência — o I.R.P.F. não foi calculado (pode ser que o aluguel
              seja isento; isso não bloqueia a geração do documento).
            </div>
          )}

          <div className="pt-4 flex justify-end gap-3 border-t">
            {avisoTabelaIrAusente ? (
              <Button variant="primary" type="button" onClick={onClose}>
                Entendi, fechar
              </Button>
            ) : (
              <>
                <Button variant="secondary" type="button" onClick={fecharComConfirmacao} disabled={gerando}>
                  Cancelar
                </Button>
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
});

export default ModalGerarMemoriaCalculo;

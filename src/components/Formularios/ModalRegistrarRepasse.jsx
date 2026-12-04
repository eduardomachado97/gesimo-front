import { useEffect, useState } from "react";
import Button from "../Button";
import CampoDecimal from "../CampoDecimal";
import { criarRepasse, atualizarRepasse, baixarComprovanteRepasse } from "../../services/repasses";
import { competenciaParaData, dataParaCompetencia, mesAtual } from "../../utils/memoriaCalculo";
import { formatarMoeda, numeroParaCampo, paraNumero, hojeIso } from "../../utils/formatacao";
import { mensagemDeErro } from "../../utils/erros";
import { baixarBlob } from "../../utils/download";
import { enderecoDoImovel } from "../../utils/posse";
import ListaDeDespesasAbatidas from "../ListaDeDespesasAbatidas";
import { prepararReciboAluguel, prepararReciboGrupo } from "../../services/recibos";
import { calcularRepasseLiquido, selecaoPadrao, somarDespesas } from "../../utils/prestacaoContas";

const classeCampo = "w-full p-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-brand-500 outline-none bg-white";

// Registra (ou edita) um repasse (locador recebeu o valor líquido do aluguel de um mês). Combina 2
// eixos independentes — "locador fixo ou escolhido" e "imóvel fixo ou escolhido" — nos modos:
// - locadorId fixo + imoveis por dropdown: registro manual na seção de Repasses do Locador.
// - imovelFixo fixo + locadores por dropdown: registro em contexto na aba Repasses do Imóvel.
// - nem locadorId nem imovelFixo: registro na tela central (locadores+imoveis, ambos por dropdown).
// - "valoresIniciais" informado, sem "repasseId" (atalho pós-Prestação de Contas): imóvel+mês ficam fixos e as
//   despesas escolhidas no documento já vêm marcadas.
// Nos modos de criação, aluguel, comissão e líquido são preenchidos pelo que está lançado no imóvel naquele mês
// (ALUGUEL − COMISSÃO − DESPESAS), e continuam editáveis. As despesas marcadas são gravadas junto do repasse.
// - "repasseId" informado (editar um repasse já existente): imóvel+mês continuam fixos (a API não
//   aceita mudá-los — ver AtualizarRepasseDto), mas os valores/data/forma/observação/comprovante são
//   editáveis.
export default function ModalRegistrarRepasse({
  locadorId,
  locadorNomeFixo,
  locadores = [],
  imovelFixo,
  imoveis = [],
  valoresIniciais,
  repasseId,
  onClose,
  onSuccess,
}) {
  const editando = Boolean(repasseId);
  const identidadeFixa = Boolean(valoresIniciais); // imóvel+mês não mudam nem no atalho pós-recibo nem na edição
  const imovelEhFixo = identidadeFixa || Boolean(imovelFixo); // valoresIniciais OU vindo da aba do Imóvel

  const [idLocadorSelecionado, setIdLocadorSelecionado] = useState(
    locadorId ? String(locadorId) : locadores.length === 1 ? String(locadores[0].id) : "",
  );
  const [idImovel, setIdImovel] = useState(
    valoresIniciais?.idImovel
      ? String(valoresIniciais.idImovel)
      : imovelFixo
        ? String(imovelFixo.id)
        : imoveis.length === 1
          ? String(imoveis[0].id)
          : "",
  );
  const [competencia, setCompetencia] = useState(
    valoresIniciais?.competencia ? dataParaCompetencia(valoresIniciais.competencia) : mesAtual(),
  );
  const [valorAluguelBruto, setValorAluguelBruto] = useState(numeroParaCampo(valoresIniciais?.valorAluguelBruto ?? ""));
  const [valorComissao, setValorComissao] = useState(numeroParaCampo(valoresIniciais?.valorComissao ?? ""));
  const [valorRepassado, setValorRepassado] = useState(numeroParaCampo(valoresIniciais?.valorRepassado ?? ""));
  const [dataRepasse, setDataRepasse] = useState(valoresIniciais?.dataRepasse ?? hojeIso());
  const [formaPagamento, setFormaPagamento] = useState(valoresIniciais?.formaPagamento ?? "");
  const [observacao, setObservacao] = useState(valoresIniciais?.observacao ?? "");
  const [arquivo, setArquivo] = useState(null);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState(null);

  const idLocadorFinal = locadorId ?? (idLocadorSelecionado || valoresIniciais?.idLocador);
  const idGrupo = valoresIniciais?.idGrupo;

  // O que está lançado no imóvel (ou grupo) no mês: aluguel, comissão e as despesas que podem abater
  const [lancamentos, setLancamentos] = useState(null);
  const [idsDespesas, setIdsDespesas] = useState(() => (valoresIniciais?.abatimentos ?? []).map((item) => item.idDespesa));
  const [erroLancamentos, setErroLancamentos] = useState(null);
  const chave = idLocadorFinal && idImovel && competencia ? `${idLocadorFinal}|${idGrupo ?? idImovel}|${competencia}` : null;

  useEffect(() => {
    if (!chave) return undefined;
    let cancelado = false;

    const parametros = { idLocador: idLocadorFinal, competencia: competenciaParaData(competencia) };
    const consulta = idGrupo ? prepararReciboGrupo({ ...parametros, idGrupo }) : prepararReciboAluguel({ ...parametros, idImovel });

    consulta
      .then((previa) => {
        if (cancelado) return;
        setErroLancamentos(null);
        setLancamentos({ chave, ...previa });
        // Editando, valem os valores e as despesas já gravados: nada é recalculado até o usuário mexer
        if (editando) return;

        const selecao = valoresIniciais?.selecao ?? selecaoPadrao(previa);
        const bruto = selecao.incluirAluguel ? previa.aluguel.valorBruto : 0;
        const comissao = selecao.incluirComissao ? previa.aluguel.valorComissao : 0;
        const despesas = somarDespesas(previa.itensDisponiveis, selecao.idsDespesas);

        setIdsDespesas(selecao.idsDespesas);
        setValorAluguelBruto(numeroParaCampo(bruto));
        setValorComissao(numeroParaCampo(comissao));
        setValorRepassado(numeroParaCampo(calcularRepasseLiquido(bruto, comissao, despesas)));
      })
      .catch((falha) => {
        if (cancelado) return;
        setLancamentos(null);
        setErroLancamentos(mensagemDeErro(falha, "Não foi possível buscar os lançamentos deste mês."));
      });

    return () => {
      cancelado = true;
    };
    // "chave" resume locador, imóvel/grupo e mês: só eles pedem uma nova busca
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chave]);

  const lancamentosAtuais = lancamentos?.chave === chave ? lancamentos : null;
  // As despesas disponíveis agora, mais as já gravadas no repasse que não aparecem mais na lista
  const itensDisponiveis = lancamentosAtuais?.itensDisponiveis ?? [];
  const itens = [
    ...itensDisponiveis,
    ...(valoresIniciais?.abatimentos ?? []).filter((gravado) => !itensDisponiveis.some((item) => item.idDespesa === gravado.idDespesa)),
  ];
  const totalDespesas = somarDespesas(itens, idsDespesas);

  // Mexer no aluguel, na comissão ou nas despesas recalcula o líquido (que ainda pode ser ajustado à mão)
  const recalcularLiquido = (bruto, comissao, despesas) => {
    const numeroBruto = paraNumero(bruto);
    const numeroComissao = paraNumero(comissao);
    if (!Number.isFinite(numeroBruto) || !Number.isFinite(numeroComissao)) return;
    setValorRepassado(numeroParaCampo(calcularRepasseLiquido(numeroBruto, numeroComissao, despesas)));
  };

  const alterarBruto = (valor) => {
    setValorAluguelBruto(valor);
    recalcularLiquido(valor, valorComissao, totalDespesas);
  };

  const alterarComissao = (valor) => {
    setValorComissao(valor);
    recalcularLiquido(valorAluguelBruto, valor, totalDespesas);
  };

  const alternarDespesa = (idDespesa) => {
    const novos = idsDespesas.includes(idDespesa) ? idsDespesas.filter((id) => id !== idDespesa) : [...idsDespesas, idDespesa];
    setIdsDespesas(novos);
    recalcularLiquido(valorAluguelBruto, valorComissao, somarDespesas(itens, novos));
  };

  // Fotografia das despesas marcadas (e, no grupo, o valor de cada contrato), para consulta futura
  const camposDosAbatimentos = () => {
    const marcadas = itens.filter((item) => idsDespesas.includes(item.idDespesa));
    const abatimentos = marcadas.map(({ idDespesa, tipo, descricao, valor, competencia: mes }) => ({ idDespesa, tipo, descricao, valor, competencia: mes }));
    const detalhamento = (lancamentosAtuais?.blocos ?? []).map((bloco) => {
      const despesasDoContrato = somarDespesas(bloco.itensDisponiveis ?? [], idsDespesas);
      return {
        idContrato: bloco.idContrato,
        valorBruto: bloco.aluguel.valorBruto,
        valorComissao: bloco.aluguel.valorComissao,
        valorDespesas: despesasDoContrato,
        valorLiquido: calcularRepasseLiquido(bloco.aluguel.valorBruto, bloco.aluguel.valorComissao, despesasDoContrato),
      };
    });

    return {
      valorDespesas: totalDespesas,
      abatimentos: JSON.stringify(abatimentos),
      ...(idGrupo && detalhamento.length > 0 && { detalhamento: JSON.stringify(detalhamento) }),
    };
  };

  const handleBaixarComprovanteAtual = async () => {
    try {
      const { blob, nomeArquivo } = await baixarComprovanteRepasse(repasseId);
      baixarBlob(blob, nomeArquivo);
    } catch (erroRequisicao) {
      console.error("Erro ao baixar o comprovante:", erroRequisicao);
      setErro(mensagemDeErro(erroRequisicao, "Erro ao baixar o comprovante."));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    const bruto = paraNumero(valorAluguelBruto);
    const comissao = paraNumero(valorComissao);
    const repassado = paraNumero(valorRepassado);

    if (
      !idLocadorFinal ||
      !idImovel ||
      !dataRepasse ||
      !Number.isFinite(bruto) ||
      !Number.isFinite(comissao) ||
      !Number.isFinite(repassado)
    ) {
      setErro("Preencha o locador, o imóvel, o mês, os valores e a data do repasse.");
      return;
    }

    if (repassado < 0) {
      setErro("As despesas superam o aluguel: o valor repassado não pode ser negativo. Desmarque alguma despesa ou ajuste os valores.");
      return;
    }

    setErro(null);
    setSalvando(true);
    try {
      if (editando) {
        await atualizarRepasse(
          repasseId,
          {
            valorAluguelBruto: bruto,
            valorComissao: comissao,
            valorRepassado: repassado,
            ...camposDosAbatimentos(),
            dataRepasse,
            formaPagamento: formaPagamento || undefined,
            observacao: observacao || undefined,
          },
          arquivo,
        );
      } else {
        await criarRepasse(
          {
            idLocador: idLocadorFinal,
            idImovel: Number(idImovel),
            idContrato: valoresIniciais?.idContrato ?? undefined,
            // Repasse de um GRUPO: um lançamento por locador e mês com o total; o imóvel é a "âncora" do grupo
            ...(idGrupo && { idGrupo, nomeGrupo: valoresIniciais.nomeGrupo }),
            ...camposDosAbatimentos(),
            competencia: competenciaParaData(competencia),
            valorAluguelBruto: bruto,
            valorComissao: comissao,
            valorRepassado: repassado,
            dataRepasse,
            formaPagamento: formaPagamento || undefined,
            observacao: observacao || undefined,
          },
          arquivo,
        );
      }
      onSuccess();
    } catch (erroRequisicao) {
      console.error("Erro ao salvar o repasse:", erroRequisicao);
      setErro(mensagemDeErro(erroRequisicao, "Erro ao salvar o repasse."));
    } finally {
      setSalvando(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="p-6 space-y-4">
      {editando && (
        <p className="text-sm text-gray-500">
          Imóvel e mês de referência não podem ser alterados — para corrigi-los, exclua este repasse e
          registre um novo.
        </p>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {!locadorId && (
          <div className="md:col-span-2">
            <label htmlFor="repasse-locador" className="block text-sm text-gray-700 mb-1">Locador</label>
            {editando ? (
              // Editar não muda o locador (a API não aceita — ver AtualizarRepasseDto); mostrar como
              // dropdown funcional aqui enganaria o usuário, já que a escolha seria ignorada ao salvar.
              <div className="px-3 py-2 border border-gray-200 bg-gray-50 rounded-lg text-sm text-gray-700">
                {locadorNomeFixo || `Locador #${valoresIniciais?.idLocador ?? ""}`}
              </div>
            ) : (
              <select
                id="repasse-locador"
                value={idLocadorSelecionado}
                onChange={(e) => setIdLocadorSelecionado(e.target.value)}
                className={classeCampo}
              >
                <option value="">Selecione um locador...</option>
                {locadores.map((locador) => (
                  <option key={locador.id} value={String(locador.id)}>{locador.nome}</option>
                ))}
              </select>
            )}
          </div>
        )}

        <div>
          <label htmlFor="repasse-imovel" className="block text-sm text-gray-700 mb-1">Imóvel</label>
          {imovelEhFixo ? (
            <div className="px-3 py-2 border border-gray-200 bg-gray-50 rounded-lg text-sm text-gray-700">
              {imovelFixo
                ? imovelFixo.endereco
                : imoveis.find((i) => String(i.id) === idImovel)
                  ? enderecoDoImovel(imoveis.find((i) => String(i.id) === idImovel))
                  : `Imóvel #${idImovel}`}
            </div>
          ) : (
            <select id="repasse-imovel" value={idImovel} onChange={(e) => setIdImovel(e.target.value)} className={classeCampo}>
              <option value="">Selecione um imóvel...</option>
              {imoveis.map((imovel) => (
                <option key={imovel.id} value={String(imovel.id)}>{enderecoDoImovel(imovel)}</option>
              ))}
            </select>
          )}
        </div>

        <div>
          <label htmlFor="repasse-competencia" className="block text-sm text-gray-700 mb-1">Mês de referência</label>
          {identidadeFixa ? (
            <div className="px-3 py-2 border border-gray-200 bg-gray-50 rounded-lg text-sm text-gray-700">{competencia}</div>
          ) : (
            <input id="repasse-competencia" type="month" value={competencia} onChange={(e) => setCompetencia(e.target.value)} className={classeCampo} />
          )}
        </div>

        <div className="md:col-span-2 border border-gray-200 rounded-xl px-3 divide-y divide-gray-100">
          <p className="py-2 text-sm font-medium text-gray-700">Despesas abatidas do aluguel neste mês</p>
          {erroLancamentos && <p className="py-2 text-xs text-amber-800">{erroLancamentos} Preencha os valores à mão.</p>}
          {!chave && <p className="py-2 text-xs text-gray-500">Escolha o locador, o imóvel e o mês para buscar os lançamentos.</p>}
          {chave && !lancamentosAtuais && !erroLancamentos && <p className="py-2 text-xs text-gray-500">Buscando os lançamentos do mês...</p>}
          {(lancamentosAtuais || itens.length > 0) && <ListaDeDespesasAbatidas itens={itens} idsMarcados={idsDespesas} onAlternar={alternarDespesa} />}
          {lancamentosAtuais?.aluguel.pendente && (
            <p className="py-2 text-xs text-amber-800">Atenção: o aluguel deste mês ainda não consta como pago.</p>
          )}
          <div className="flex justify-between py-2 text-sm font-semibold text-gray-900">
            <span>Total das despesas</span>
            <span>{formatarMoeda(totalDespesas)}</span>
          </div>
        </div>

        <div>
          <label htmlFor="repasse-bruto" className="block text-sm text-gray-700 mb-1">Valor do aluguel (bruto)</label>
          <CampoDecimal id="repasse-bruto" prefixo="R$" placeholder="0,00" value={valorAluguelBruto} onChange={alterarBruto} />
        </div>

        <div>
          <label htmlFor="repasse-comissao" className="block text-sm text-gray-700 mb-1">Comissão retida</label>
          <CampoDecimal id="repasse-comissao" prefixo="R$" placeholder="0,00" value={valorComissao} onChange={alterarComissao} />
        </div>

        <div>
          <label htmlFor="repasse-liquido" className="block text-sm text-gray-700 mb-1">Valor repassado (aluguel − comissão − despesas)</label>
          <CampoDecimal id="repasse-liquido" prefixo="R$" placeholder="0,00" value={valorRepassado} onChange={setValorRepassado} />
        </div>

        <div>
          <label htmlFor="repasse-data" className="block text-sm text-gray-700 mb-1">Data do repasse</label>
          <input id="repasse-data" type="date" value={dataRepasse} onChange={(e) => setDataRepasse(e.target.value)} className={classeCampo} />
        </div>

        <div className="md:col-span-2">
          <label htmlFor="repasse-forma" className="block text-sm text-gray-700 mb-1">Forma de pagamento <span className="text-gray-400">(opcional)</span></label>
          <input
            id="repasse-forma"
            type="text"
            placeholder="PIX, TED, dinheiro..."
            value={formaPagamento}
            onChange={(e) => setFormaPagamento(e.target.value)}
            className={classeCampo}
          />
        </div>

        <div className="md:col-span-2">
          <label htmlFor="repasse-observacao" className="block text-sm text-gray-700 mb-1">Observação <span className="text-gray-400">(opcional)</span></label>
          <input id="repasse-observacao" type="text" value={observacao} onChange={(e) => setObservacao(e.target.value)} className={classeCampo} />
        </div>

        <div className="md:col-span-2">
          <label htmlFor="repasse-comprovante" className="block text-sm text-gray-700 mb-1">
            Comprovante <span className="text-gray-400">(opcional)</span>
          </label>
          <input
            id="repasse-comprovante"
            type="file"
            accept=".pdf,image/*"
            onChange={(e) => setArquivo(e.target.files?.[0] || null)}
            className="w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-brand-50 file:text-brand-700 hover:file:bg-brand-100"
          />
          {editando && valoresIniciais?.temComprovante && (
            <button
              type="button"
              onClick={handleBaixarComprovanteAtual}
              className="text-xs text-brand-600 hover:text-brand-800 mt-1"
            >
              Baixar comprovante atual
            </button>
          )}
          <p className="text-xs text-gray-500 mt-1">
            {editando
              ? "Enviar um novo arquivo substitui o comprovante atual. Deixe em branco pra manter o que já está anexado."
              : "Pode ser anexado depois também, editando o repasse."}
          </p>
        </div>
      </div>

      {erro && <p className="text-sm text-red-700">{erro}</p>}

      <div className="pt-4 flex justify-end gap-3 border-t">
        <Button variant="secondary" type="button" onClick={onClose} disabled={salvando}>
          Cancelar
        </Button>
        <Button variant="primary" type="submit" disabled={salvando}>
          {salvando ? "Salvando..." : editando ? "Salvar alterações" : "Registrar repasse"}
        </Button>
      </div>
    </form>
  );
}

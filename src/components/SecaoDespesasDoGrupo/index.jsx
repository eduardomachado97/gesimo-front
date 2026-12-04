import { useEffect, useMemo, useState } from "react";
import { AlertCircle, CheckCircle2, Download, Edit, FileText, FileWarning } from "lucide-react";
import Button from "../Button";
import ModalContainer from "../ModalContainer";
import ModalEditarDespesa from "../Formularios/ModalEditarDespesa";
import FormularioLiquidarDespesa from "../Formularios/FormularioLiquidarDespesa";
import ModalExcluirDespesa from "../Formularios/ModalExcluirDespesa";
import { listarDespesasDoImovel } from "../../services/memoriaCalculo";
import { baixarComprovanteDespesa, excluirDespesa } from "../../services/despesas";
import { enderecoDoImovel } from "../../utils/posse";
import { formatarData, formatarMoeda } from "../../utils/formatacao";
import { mensagemDeErro } from "../../utils/erros";
import { baixarBlob } from "../../utils/download";
import { TIPOS_DESPESA } from "../../utils/memoriaCalculo";

const FILTRO_VAZIO = { idImovel: "", dataDe: "", dataAte: "", tipo: "", situacao: "" };
const classeCampo = "w-full p-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-brand-500 outline-none bg-white";

// Histórico de despesas de TODAS as lojas do grupo, na mesma linha da aba do imóvel, com o filtro extra "Loja".
// As despesas de um contrato compartilhado chegam repetidas em cada loja: aqui cada uma aparece uma vez só, e a
// coluna "Loja" diz de qual loja é (ou "Contrato das N lojas" quando é do contrato inteiro, como o aluguel).
// "versao" muda quando outra parte da tela lançou uma despesa, para esta lista recarregar.
export default function SecaoDespesasDoGrupo({ grupo, versao, onNovaDespesa }) {
  const [despesasPorImovel, setDespesasPorImovel] = useState(new Map());
  const [carregando, setCarregando] = useState(true);
  const [recarregarEm, setRecarregarEm] = useState(0);
  const [filtro, setFiltro] = useState(FILTRO_VAZIO);
  const [despesaEmEdicao, setDespesaEmEdicao] = useState(null);
  const [despesaEmLiquidacao, setDespesaEmLiquidacao] = useState(null);
  const [despesaParaExcluir, setDespesaParaExcluir] = useState(null);
  const [excluindo, setExcluindo] = useState(false);

  const imoveis = grupo.imoveis;

  useEffect(() => {
    let cancelado = false;

    Promise.all(
      imoveis.map((imovel) =>
        listarDespesasDoImovel(imovel.id)
          .then((despesas) => [imovel.id, Array.isArray(despesas) ? despesas : []])
          .catch((erro) => {
            console.error(`Erro ao carregar as despesas do imóvel ${imovel.id}:`, erro);
            return [imovel.id, []];
          }),
      ),
    ).then((pares) => {
      if (cancelado) return;
      setDespesasPorImovel(new Map(pares));
      setCarregando(false);
    });

    return () => {
      cancelado = true;
    };
  }, [imoveis, versao, recarregarEm]);

  const enderecoPorImovel = useMemo(() => new Map(imoveis.map((imovel) => [imovel.id, enderecoDoImovel(imovel)])), [imoveis]);

  // Cada despesa uma vez, com as lojas em que ela apareceu
  const despesas = useMemo(() => {
    const porId = new Map();
    for (const [idImovel, lista] of despesasPorImovel) {
      for (const despesa of lista) {
        const existente = porId.get(despesa.id) ?? { ...despesa, idsImoveis: [] };
        existente.idsImoveis.push(idImovel);
        porId.set(despesa.id, existente);
      }
    }
    return [...porId.values()].sort((a, b) => a.dataVencimento.localeCompare(b.dataVencimento));
  }, [despesasPorImovel]);

  const descreverLoja = (despesa) =>
    despesa.idsImoveis.length === 1 ? enderecoPorImovel.get(despesa.idsImoveis[0]) : `Contrato das ${despesa.idsImoveis.length} lojas`;

  const filtrosAtivos = Object.values(filtro).some((valor) => valor !== "");
  const despesasFiltradas = despesas.filter((despesa) => {
    if (filtro.idImovel && !despesa.idsImoveis.includes(Number(filtro.idImovel))) return false;
    if (filtro.dataDe && despesa.dataVencimento.slice(0, 10) < filtro.dataDe) return false;
    if (filtro.dataAte && despesa.dataVencimento.slice(0, 10) > filtro.dataAte) return false;
    if (filtro.tipo && despesa.tipo !== filtro.tipo) return false;
    if (filtro.situacao === "EM_ABERTO" && despesa.status !== "EM_ABERTO") return false;
    if (filtro.situacao === "PAGA" && !(despesa.status === "PAGA" && despesa.temComprovante)) return false;
    if (filtro.situacao === "SEM_COMPROVANTE" && !(despesa.status === "PAGA" && !despesa.temComprovante)) return false;
    return true;
  });

  const pagasSemComprovante = despesas.filter((despesa) => despesa.status === "PAGA" && !despesa.temComprovante);
  const atualizarCampo = (campo, valor) => setFiltro((atual) => ({ ...atual, [campo]: valor }));
  const recarregar = () => setRecarregarEm((atual) => atual + 1);

  const baixarComprovante = async (despesa) => {
    try {
      const { blob, nomeArquivo } = await baixarComprovanteDespesa(despesa.id);
      baixarBlob(blob, nomeArquivo);
    } catch (erro) {
      console.error("Erro ao baixar o comprovante:", erro);
      alert(mensagemDeErro(erro, "Erro ao baixar o comprovante."));
    }
  };

  const confirmarExclusao = async () => {
    setExcluindo(true);
    try {
      await excluirDespesa(despesaParaExcluir.id);
      setDespesaParaExcluir(null);
      recarregar();
    } catch (erro) {
      console.error("Erro ao excluir despesa:", erro);
      alert(mensagemDeErro(erro, "Erro ao excluir a despesa."));
    } finally {
      setExcluindo(false);
    }
  };

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
      <div className="flex flex-wrap justify-between items-center gap-3 mb-6">
        <h2 className="text-lg font-semibold text-gray-900">Histórico de Despesas</h2>
        <Button variant="primary" onClick={onNovaDespesa}>+ Nova Despesa do grupo</Button>
      </div>

      {pagasSemComprovante.length > 0 && (
        <div className="flex items-center gap-3 mb-4 p-3 rounded-xl border border-amber-200 bg-amber-50 text-amber-800">
          <AlertCircle size={20} className="shrink-0" />
          <p className="text-sm flex-1">
            {pagasSemComprovante.length === 1
              ? "Há 1 despesa marcada como paga, mas sem comprovante anexado."
              : `Há ${pagasSemComprovante.length} despesas marcadas como pagas, mas sem comprovante anexado.`}
          </p>
          <button
            type="button"
            onClick={() => setFiltro({ ...FILTRO_VAZIO, situacao: "SEM_COMPROVANTE" })}
            className="text-sm font-semibold text-amber-900 hover:text-amber-950 underline underline-offset-2 shrink-0"
          >
            Clique aqui para visualizá-las
          </button>
        </div>
      )}

      <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mb-4 p-3 bg-gray-50 rounded-xl border border-gray-100">
        <div className="col-span-2 md:col-span-1">
          <label htmlFor="grupo-desp-loja" className="block text-xs text-gray-500 mb-1">Loja</label>
          <select id="grupo-desp-loja" value={filtro.idImovel} onChange={(e) => atualizarCampo("idImovel", e.target.value)} className={classeCampo}>
            <option value="">Todas as lojas</option>
            {imoveis.map((imovel) => (
              <option key={imovel.id} value={imovel.id}>{enderecoPorImovel.get(imovel.id)}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="grupo-desp-de" className="block text-xs text-gray-500 mb-1">Vencimento de</label>
          <input id="grupo-desp-de" type="date" value={filtro.dataDe} onChange={(e) => atualizarCampo("dataDe", e.target.value)} className={classeCampo} />
        </div>
        <div>
          <label htmlFor="grupo-desp-ate" className="block text-xs text-gray-500 mb-1">Vencimento até</label>
          <input id="grupo-desp-ate" type="date" value={filtro.dataAte} onChange={(e) => atualizarCampo("dataAte", e.target.value)} className={classeCampo} />
        </div>
        <div>
          <label htmlFor="grupo-desp-tipo" className="block text-xs text-gray-500 mb-1">Tipo de despesa</label>
          <select id="grupo-desp-tipo" value={filtro.tipo} onChange={(e) => atualizarCampo("tipo", e.target.value)} className={classeCampo}>
            <option value="">Todos os tipos</option>
            {TIPOS_DESPESA.map((tipo) => <option key={tipo.value} value={tipo.value}>{tipo.label}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="grupo-desp-situacao" className="block text-xs text-gray-500 mb-1">Situação</label>
          <select id="grupo-desp-situacao" value={filtro.situacao} onChange={(e) => atualizarCampo("situacao", e.target.value)} className={classeCampo}>
            <option value="">Todas</option>
            <option value="EM_ABERTO">Em aberto</option>
            <option value="PAGA">Pagas</option>
            <option value="SEM_COMPROVANTE">Pagas sem comprovante</option>
          </select>
        </div>
        {filtrosAtivos && (
          <button
            type="button"
            onClick={() => setFiltro(FILTRO_VAZIO)}
            className="col-span-2 md:col-span-5 text-left text-xs text-brand-600 hover:text-brand-800 font-medium"
          >
            Limpar filtros
          </button>
        )}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="text-xs text-gray-500 uppercase bg-gray-50/50 border-b border-gray-100">
            <tr>
              <th className="px-4 py-3 font-medium">Descrição</th>
              <th className="px-4 py-3 font-medium">Loja</th>
              <th className="px-4 py-3 font-medium">Tipo</th>
              <th className="px-4 py-3 font-medium">Vencimento</th>
              <th className="px-4 py-3 font-medium">Valor</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium text-right">Ações</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {carregando ? (
              <tr><td colSpan={7} className="px-4 py-8 text-center text-gray-500">Carregando despesas...</td></tr>
            ) : despesasFiltradas.length === 0 ? (
              <tr>
                <td className="px-4 py-4" colSpan={7}>
                  <span className="flex items-center gap-3 font-medium text-gray-500">
                    <FileText size={18} className="text-gray-400" />
                    {filtrosAtivos ? "Nenhuma despesa encontrada com esses filtros." : "Nenhuma despesa lançada para este grupo ainda."}
                  </span>
                </td>
              </tr>
            ) : (
              despesasFiltradas.map((despesa) => {
                const quitada = despesa.status === "PAGA" && despesa.temComprovante;
                const pagaSemComprovante = despesa.status === "PAGA" && !despesa.temComprovante;

                return (
                  <tr key={despesa.id} className="hover:bg-gray-50/50 transition-colors">
                    <td className="px-4 py-4 text-gray-900 font-medium">
                      {despesa.descricao}
                    </td>
                    <td className="px-4 py-4 text-gray-500">{descreverLoja(despesa)}</td>
                    <td className="px-4 py-4 text-gray-500">{TIPOS_DESPESA.find((tipo) => tipo.value === despesa.tipo)?.label || despesa.tipo}</td>
                    <td className="px-4 py-4 text-gray-500">{formatarData(despesa.dataVencimento)}</td>
                    <td className="px-4 py-4 text-gray-900 font-bold">{formatarMoeda(despesa.valor)}</td>
                    <td className="px-4 py-4">
                      {quitada && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
                          <CheckCircle2 size={12} /> Quitada
                        </span>
                      )}
                      {pagaSemComprovante && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-orange-50 text-orange-700 border border-orange-200">
                          <FileWarning size={12} /> Paga, falta comprovante
                        </span>
                      )}
                      {!quitada && !pagaSemComprovante && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-amber-50 text-amber-700 border border-amber-200">
                          <AlertCircle size={12} /> Em Aberto
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-4 text-right">
                      <div className="flex items-center justify-end gap-3">
                        <button
                          onClick={() => setDespesaEmEdicao(despesa)}
                          className="flex items-center gap-1 text-gray-500 hover:text-gray-800 font-medium text-xs"
                          title="Corrigir os dados desta despesa (ex.: o dia do vencimento)"
                        >
                          <Edit size={13} /> Editar
                        </button>
                        {quitada && (
                          <button onClick={() => baixarComprovante(despesa)} className="flex items-center gap-1 text-gray-500 hover:text-gray-800 font-medium text-xs" title="Baixar o comprovante anexado">
                            <Download size={13} /> Comprovante
                          </button>
                        )}
                        {!quitada && (
                          <button onClick={() => setDespesaEmLiquidacao(despesa)} className="text-brand-600 hover:text-brand-800 font-medium text-xs">
                            Anexar comprovante
                          </button>
                        )}
                        {despesa.status === "EM_ABERTO" && (
                          <button onClick={() => setDespesaParaExcluir(despesa)} className="text-red-600 hover:text-red-800 font-medium text-xs">
                            Excluir
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {despesaEmEdicao && (
        <ModalContainer isOpen onClose={() => setDespesaEmEdicao(null)} title="Editar despesa">
          <ModalEditarDespesa
            despesa={despesaEmEdicao}
            imovelId={despesaEmEdicao.idsImoveis[0]}
            onClose={() => setDespesaEmEdicao(null)}
            onSuccess={() => {
              setDespesaEmEdicao(null);
              recarregar();
            }}
          />
        </ModalContainer>
      )}

      {despesaEmLiquidacao && (
        <ModalContainer isOpen onClose={() => setDespesaEmLiquidacao(null)} title="Registrar pagamento da despesa">
          <FormularioLiquidarDespesa
            despesa={despesaEmLiquidacao}
            onClose={() => setDespesaEmLiquidacao(null)}
            onSuccess={() => {
              setDespesaEmLiquidacao(null);
              recarregar();
            }}
          />
        </ModalContainer>
      )}

      {despesaParaExcluir && (
        <ModalExcluirDespesa
          despesa={despesaParaExcluir}
          excluindo={excluindo}
          onCancelar={() => setDespesaParaExcluir(null)}
          onConfirmar={confirmarExclusao}
        />
      )}
    </div>
  );
}

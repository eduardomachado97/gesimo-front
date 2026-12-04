import { useState } from "react";
import { Link2, Plus, Unlink } from "lucide-react";
import { incluirImovelNoContrato, tirarImovelDoContrato } from "../../services/grupos";
import { enderecoDoImovel } from "../../utils/posse";
import { formatarData, formatarMoeda } from "../../utils/formatacao";
import { mensagemDeErro } from "../../utils/erros";

// Contratos ATIVOS que cobrem os imóveis do grupo. Cada contrato aparece uma vez: um contrato de uma loja só, ou
// um contrato compartilhado ("R$ 5.000 pelas duas lojas"). Aqui se inclui uma loja disponível num contrato
// compartilhado e se tira uma loja dele (o contrato continua para as demais).
export default function SecaoContratosDoGrupo({ grupo, onAtualizar }) {
  const [trabalhando, setTrabalhando] = useState(false);
  const [escolhaPorContrato, setEscolhaPorContrato] = useState({});

  const imovelPorId = new Map(grupo.imoveis.map((imovel) => [imovel.id, imovel]));
  const enderecoDe = (idImovel) => (imovelPorId.has(idImovel) ? enderecoDoImovel(imovelPorId.get(idImovel)) : `Imóvel #${idImovel}`);

  //Lojas do grupo que podem entrar num contrato: disponíveis (sem contrato ativo)
  const disponiveis = grupo.imoveis.filter((imovel) => imovel.status === "DISPONIVEL");

  const executar = async (acao, mensagemDeErroPadrao) => {
    setTrabalhando(true);
    try {
      await acao();
      onAtualizar();
    } catch (erro) {
      console.error(mensagemDeErroPadrao, erro);
      alert(mensagemDeErro(erro, mensagemDeErroPadrao));
    } finally {
      setTrabalhando(false);
    }
  };

  const tirar = (contrato, idImovel) => {
    if (!window.confirm(`Tirar "${enderecoDe(idImovel)}" do contrato? O imóvel fica disponível e o contrato continua valendo para as outras lojas.`)) return;
    executar(() => tirarImovelDoContrato(contrato.id, idImovel), "Erro ao tirar o imóvel do contrato.");
  };

  const incluir = (contrato) => {
    const idImovel = Number(escolhaPorContrato[contrato.id]);
    if (!idImovel) return;
    executar(async () => {
      await incluirImovelNoContrato(contrato.id, idImovel);
      setEscolhaPorContrato((atual) => ({ ...atual, [contrato.id]: "" }));
    }, "Erro ao incluir o imóvel no contrato.");
  };

  if (grupo.contratosAtivos.length === 0) {
    return (
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 mb-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-1">Contratos ativos</h2>
        <p className="text-sm text-gray-500 italic">Nenhum imóvel deste grupo tem contrato ativo.</p>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 mb-6">
      <h2 className="text-lg font-semibold text-gray-900 mb-1">Contratos ativos</h2>
      <p className="text-sm text-gray-500 mb-4">
        Cada contrato é independente: pode cobrir uma loja ou várias. O reajuste e o encerramento são por contrato.
      </p>

      <div className="space-y-3">
        {grupo.contratosAtivos.map((contrato) => {
          const compartilhado = contrato.idsImoveis.length > 1;
          const candidatas = disponiveis.filter((imovel) => !contrato.idsImoveis.includes(imovel.id));

          return (
            <div key={contrato.id} className="border border-gray-100 rounded-xl p-4 text-sm">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="font-semibold text-gray-900">
                  {formatarMoeda(contrato.valorAluguel)}
                  {compartilhado && ` pelas ${contrato.idsImoveis.length} lojas`}
                </span>
                <span className="text-gray-500">{contrato.nome || `Contrato #${contrato.id}`}</span>
              </div>

              <ul className="mt-2 space-y-1">
                {contrato.idsImoveis.map((idImovel) => (
                  <li key={idImovel} className="flex items-center justify-between gap-2 text-gray-700">
                    <span>{enderecoDe(idImovel)}</span>
                    {compartilhado && (
                      <button
                        type="button"
                        onClick={() => tirar(contrato, idImovel)}
                        disabled={trabalhando}
                        className="inline-flex items-center gap-1 text-xs text-gray-500 hover:text-red-600"
                        title="Tirar este imóvel do contrato"
                      >
                        <Unlink size={13} /> Tirar do contrato
                      </button>
                    )}
                  </li>
                ))}
              </ul>

              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-gray-500">
                {contrato.dataReajuste && <span>Próximo reajuste: {formatarData(contrato.dataReajuste)}</span>}
                {contrato.dataFim && <span>Fim previsto: {formatarData(contrato.dataFim)}</span>}
              </div>

              {candidatas.length > 0 && (
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <Link2 size={14} className="text-gray-400" />
                  <select
                    value={escolhaPorContrato[contrato.id] || ""}
                    onChange={(e) => setEscolhaPorContrato((atual) => ({ ...atual, [contrato.id]: e.target.value }))}
                    className="text-xs border border-gray-300 rounded-md px-2 py-1 bg-white"
                    aria-label="Loja disponível para incluir neste contrato"
                  >
                    <option value="">Incluir loja disponível neste contrato...</option>
                    {candidatas.map((imovel) => <option key={imovel.id} value={imovel.id}>{enderecoDoImovel(imovel)}</option>)}
                  </select>
                  <button
                    type="button"
                    onClick={() => incluir(contrato)}
                    disabled={trabalhando || !escolhaPorContrato[contrato.id]}
                    className="inline-flex items-center gap-1 text-xs font-medium text-brand-600 hover:text-brand-800 disabled:text-gray-300"
                  >
                    <Plus size={13} /> Incluir
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

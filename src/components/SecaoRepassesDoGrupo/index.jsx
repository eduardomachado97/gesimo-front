import DespesasDoRepasse from "../DespesasDoRepasse";
import { useEffect, useMemo, useState } from "react";
import { Download, Pencil, Trash2 } from "lucide-react";
import ModalContainer from "../ModalContainer";
import ModalRegistrarRepasse from "../Formularios/ModalRegistrarRepasse";
import { api } from "../../services/api";
import { baixarComprovanteRepasse, excluirRepasse, listarRepasses } from "../../services/repasses";
import { enderecoDoImovel, nomeDoLocador } from "../../utils/posse";
import { formatarData, formatarMoeda } from "../../utils/formatacao";
import { mensagemDeErro } from "../../utils/erros";
import { baixarBlob } from "../../utils/download";

const classeBotaoIcone = "p-2 text-gray-400 hover:text-brand-600 hover:bg-gray-100 rounded-full transition-colors";

// Repasses ligados às lojas do grupo: o repasse do GRUPO (um por locador e mês, com o total, guardado sob a loja
// "âncora") e os repasses avulsos de cada loja. Cada repasse aparece uma vez só. O repasse do grupo nasce da
// Prestação de contas; os de uma loja, da aba Repasses da página da loja.
export default function SecaoRepassesDoGrupo({ grupo }) {
  const [repasses, setRepasses] = useState([]);
  const [nomesLocadores, setNomesLocadores] = useState({});
  const [carregando, setCarregando] = useState(true);
  const [recarregarEm, setRecarregarEm] = useState(0);
  const [repasseEmEdicao, setRepasseEmEdicao] = useState(null);

  const imoveis = grupo.imoveis;
  const enderecoPorImovel = useMemo(() => new Map(imoveis.map((imovel) => [imovel.id, enderecoDoImovel(imovel)])), [imoveis]);

  useEffect(() => {
    let cancelado = false;

    Promise.all(
      imoveis.map((imovel) =>
        listarRepasses({ idImovel: imovel.id }).catch((erro) => {
          console.error(`Erro ao carregar os repasses do imóvel ${imovel.id}:`, erro);
          return [];
        }),
      ),
    ).then(async (listas) => {
      const porId = new Map(listas.flat().map((repasse) => [repasse.id, repasse]));
      const ordenados = [...porId.values()].sort((a, b) => String(b.dataRepasse).localeCompare(String(a.dataRepasse)));

      const idsLocadores = [...new Set(ordenados.map((repasse) => String(repasse.idLocador)))];
      const pares = await Promise.all(
        idsLocadores.map(async (idLocador) => {
          try {
            const resposta = await api.get(`/locadores/${idLocador}`);
            return [idLocador, nomeDoLocador(resposta.data.data || resposta.data)];
          } catch {
            return [idLocador, ""];
          }
        }),
      );

      if (cancelado) return;
      setRepasses(ordenados);
      setNomesLocadores(Object.fromEntries(pares));
      setCarregando(false);
    });

    return () => {
      cancelado = true;
    };
  }, [imoveis, recarregarEm]);

  const nomeLocador = (idLocador) => nomesLocadores[String(idLocador)] || `Locador #${idLocador}`;
  const descreverLoja = (repasse) => (repasse.nomeGrupo ? `Grupo ${repasse.nomeGrupo} (soma das lojas)` : enderecoPorImovel.get(repasse.idImovel) ?? `Imóvel #${repasse.idImovel}`);
  const recarregar = () => setRecarregarEm((atual) => atual + 1);

  const baixarComprovante = async (repasse) => {
    try {
      const { blob, nomeArquivo } = await baixarComprovanteRepasse(repasse.id);
      baixarBlob(blob, nomeArquivo);
    } catch (erro) {
      console.error("Erro ao baixar o comprovante do repasse:", erro);
      alert(mensagemDeErro(erro, "Erro ao baixar o comprovante do repasse."));
    }
  };

  const excluir = async (repasse) => {
    if (!window.confirm(`Excluir o repasse de ${formatarData(repasse.competencia)} (${formatarMoeda(repasse.valorRepassado)})?`)) return;

    try {
      await excluirRepasse(repasse.id);
      recarregar();
    } catch (erro) {
      console.error("Erro ao excluir repasse:", erro);
      alert(mensagemDeErro(erro, "Erro ao excluir o repasse."));
    }
  };

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
      <h2 className="text-lg font-semibold text-gray-900 mb-1">Repasses</h2>
      <p className="text-sm text-gray-500 mb-6">
        O repasse do grupo é registrado ao gerar a Prestação de contas (um por locador e mês, com o total das lojas).
      </p>

      {carregando ? (
        <p className="text-gray-500">Carregando repasses...</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs text-gray-500 uppercase bg-gray-50/50 border-b border-gray-100">
              <tr>
                <th className="px-4 py-3 font-medium">Locador</th>
                <th className="px-4 py-3 font-medium">Loja / grupo</th>
                <th className="px-4 py-3 font-medium">Mês de referência</th>
                <th className="px-4 py-3 font-medium">Bruto</th>
                <th className="px-4 py-3 font-medium">Comissão</th>
                <th className="px-4 py-3 font-medium">Despesas</th>
                <th className="px-4 py-3 font-medium">Repassado</th>
                <th className="px-4 py-3 font-medium">Data do repasse</th>
                <th className="px-4 py-3 font-medium">Comprovante</th>
                <th className="px-4 py-3 font-medium text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {repasses.length === 0 ? (
                <tr><td colSpan={10} className="px-4 py-4 text-gray-500 italic">Nenhum repasse registrado ainda.</td></tr>
              ) : (
                repasses.map((repasse) => (
                  <tr key={repasse.id} className="hover:bg-gray-50/50 transition-colors">
                    <td className="px-4 py-4 text-gray-900">{nomeLocador(repasse.idLocador)}</td>
                    <td className="px-4 py-4 text-gray-500">{descreverLoja(repasse)}</td>
                    <td className="px-4 py-4 text-gray-500">{formatarData(repasse.competencia)}</td>
                    <td className="px-4 py-4 text-gray-500">{formatarMoeda(repasse.valorAluguelBruto)}</td>
                    <td className="px-4 py-4 text-gray-500">{formatarMoeda(repasse.valorComissao)}</td>
                    <td className="px-4 py-4"><DespesasDoRepasse repasse={repasse} /></td>
                    <td className="px-4 py-4 font-medium text-emerald-700">{formatarMoeda(repasse.valorRepassado)}</td>
                    <td className="px-4 py-4 text-gray-500">{formatarData(repasse.dataRepasse)}</td>
                    <td className="px-4 py-4">
                      {repasse.temComprovante ? (
                        <span className="inline-flex px-2.5 py-1 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">Com comprovante</span>
                      ) : (
                        <span className="inline-flex px-2.5 py-1 rounded-full text-xs font-medium bg-amber-50 text-amber-700 border border-amber-200">Sem comprovante</span>
                      )}
                    </td>
                    <td className="px-4 py-4 text-right">
                      <div className="flex justify-end gap-1">
                        {repasse.temComprovante && (
                          <button type="button" onClick={() => baixarComprovante(repasse)} title="Baixar comprovante" className={classeBotaoIcone}>
                            <Download size={16} />
                          </button>
                        )}
                        <button type="button" onClick={() => setRepasseEmEdicao(repasse)} title="Editar" className={classeBotaoIcone}>
                          <Pencil size={16} />
                        </button>
                        <button type="button" onClick={() => excluir(repasse)} title="Excluir" className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-full transition-colors">
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {repasseEmEdicao && (
        <ModalContainer isOpen onClose={() => setRepasseEmEdicao(null)} title="Editar repasse">
          <ModalRegistrarRepasse
            imovelFixo={{ id: repasseEmEdicao.idImovel, endereco: descreverLoja(repasseEmEdicao) }}
            locadorNomeFixo={nomeLocador(repasseEmEdicao.idLocador)}
            repasseId={repasseEmEdicao.id}
            valoresIniciais={repasseEmEdicao}
            onClose={() => setRepasseEmEdicao(null)}
            onSuccess={() => {
              setRepasseEmEdicao(null);
              recarregar();
            }}
          />
        </ModalContainer>
      )}
    </div>
  );
}

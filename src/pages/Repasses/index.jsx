import DespesasDoRepasse from "../../components/DespesasDoRepasse";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Banknote, Download, Pencil, Trash2, ShieldAlert } from "lucide-react";
import LayoutPagina from "../../components/LayoutPagina";
import ModalContainer from "../../components/ModalContainer";
import Button from "../../components/Button";
import ModalRegistrarRepasse from "../../components/Formularios/ModalRegistrarRepasse";
import { ITEM_DASHBOARD } from "../../utils/breadcrumbs";
import { api } from "../../services/api";
import { listarRepasses, excluirRepasse, excluirRepasseDefinitivo, baixarComprovanteRepasse } from "../../services/repasses";
import { baixarBlob } from "../../utils/download";
import { formatarData, formatarMoeda } from "../../utils/formatacao";
import { mensagemDeErro } from "../../utils/erros";
import { isAdmin } from "../../utils/auth";
import { nomeDoLocador, enderecoDoImovel } from "../../utils/posse";

// Consulta central de repasses — todos os locadores e imóveis, não escopada a um só (ver também a
// seção de Repasses na página do Locador, e a aba Repasses na página do Imóvel, que mostram o mesmo
// dado já filtrado pelo contexto). Locadores/imóveis vêm inteiros (sem paginação de verdade no
// backend — ver GET /locadores, GET /imoveis) tanto para os filtros quanto para resolver nome/
// endereço a partir dos IDs crus que o repasse carrega, e também pros dropdowns do formulário de
// registro, que aqui não tem nem locador nem imóvel fixo.
export default function Repasses() {
  const [locadores, setLocadores] = useState([]);
  const [imoveis, setImoveis] = useState([]);
  const [repasses, setRepasses] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState(null);

  const [filtroLocador, setFiltroLocador] = useState("");
  const [filtroImovel, setFiltroImovel] = useState("");
  const [filtroDataInicio, setFiltroDataInicio] = useState("");
  const [filtroDataFim, setFiltroDataFim] = useState("");

  const [modalRepasseAberto, setModalRepasseAberto] = useState(false);
  const [repasseEmEdicao, setRepasseEmEdicao] = useState(null);

  useEffect(() => {
    api
      .get("/locadores")
      .then((resposta) => setLocadores(resposta.data?.data ?? resposta.data ?? []))
      .catch((erro) => console.error("Erro ao carregar locadores para o filtro:", erro));
    api
      .get("/imoveis")
      .then((resposta) => setImoveis(resposta.data?.data ?? resposta.data ?? []))
      .catch((erro) => console.error("Erro ao carregar imóveis para o filtro:", erro));
  }, []);

  const carregarRepasses = () => {
    setCarregando(true);
    setErro(null);
    listarRepasses({
      idLocador: filtroLocador || undefined,
      idImovel: filtroImovel || undefined,
      dataInicio: filtroDataInicio || undefined,
      dataFim: filtroDataFim || undefined,
    })
      .then((dados) => setRepasses(Array.isArray(dados) ? dados : []))
      .catch((erro) => {
        console.error("Erro ao carregar os repasses:", erro);
        setErro(mensagemDeErro(erro, "Erro ao carregar os repasses."));
      })
      .finally(() => setCarregando(false));
  };

  useEffect(carregarRepasses, [filtroLocador, filtroImovel, filtroDataInicio, filtroDataFim]);

  const nomeLocador = (idLocador) => {
    const locador = locadores.find((l) => String(l.id) === String(idLocador));
    return locador ? nomeDoLocador(locador) : `Locador #${idLocador}`;
  };

  const enderecoImovel = (idImovel) => {
    const imovel = imoveis.find((i) => String(i.id) === String(idImovel));
    return imovel ? enderecoDoImovel(imovel) : `Imóvel #${idImovel}`;
  };

  const locadoresParaModal = locadores.map((l) => ({ id: l.id, nome: nomeDoLocador(l) }));

  const excluirRegistroDeRepasse = async (repasse) => {
    if (!window.confirm(`Excluir o repasse de ${formatarData(repasse.competencia)} (${formatarMoeda(repasse.valorRepassado)})?`)) return;

    try {
      await excluirRepasse(repasse.id);
      carregarRepasses();
    } catch (erro) {
      console.error("Erro ao excluir repasse:", erro);
      alert(mensagemDeErro(erro, "Erro ao excluir o repasse."));
    }
  };

  const excluirRegistroDeRepasseDefinitivamente = async (repasse) => {
    if (!window.confirm(`ATENÇÃO: excluir DEFINITIVAMENTE o repasse de ${formatarData(repasse.competencia)} (${formatarMoeda(repasse.valorRepassado)})? Essa ação não pode ser desfeita.`)) return;

    try {
      await excluirRepasseDefinitivo(repasse.id);
      carregarRepasses();
    } catch (erro) {
      console.error("Erro ao excluir repasse definitivamente:", erro);
      alert(mensagemDeErro(erro, "Erro ao excluir o repasse definitivamente."));
    }
  };

  const handleBaixarComprovante = async (repasse) => {
    try {
      const { blob, nomeArquivo } = await baixarComprovanteRepasse(repasse.id);
      baixarBlob(blob, nomeArquivo);
    } catch (erro) {
      console.error("Erro ao baixar o comprovante do repasse:", erro);
      alert(mensagemDeErro(erro, "Erro ao baixar o comprovante do repasse."));
    }
  };

  return (
    <LayoutPagina
      titulo="Repasses"
      descricao="Consulte, registre e edite os repasses feitos aos locadores, de qualquer imóvel."
      trilha={[ITEM_DASHBOARD, { label: "Repasses" }]}
    >
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
        <div className="flex flex-wrap justify-between items-center gap-3 mb-6">
          <h2 className="text-lg font-semibold text-gray-900">Todos os repasses</h2>
          <Button variant="primary" icon={Banknote} onClick={() => setModalRepasseAberto(true)}>
            Registrar repasse
          </Button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
          <div>
            <label htmlFor="repasses-filtro-locador" className="block text-sm text-gray-700 mb-1">Locador</label>
            <select
              id="repasses-filtro-locador"
              value={filtroLocador}
              onChange={(e) => setFiltroLocador(e.target.value)}
              className="w-full p-2 border border-gray-300 rounded-lg text-sm bg-white focus:ring-2 focus:ring-brand-500 outline-none"
            >
              <option value="">Todos os locadores</option>
              {locadores.map((locador) => (
                <option key={locador.id} value={String(locador.id)}>{nomeDoLocador(locador)}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="repasses-filtro-imovel" className="block text-sm text-gray-700 mb-1">Imóvel</label>
            <select
              id="repasses-filtro-imovel"
              value={filtroImovel}
              onChange={(e) => setFiltroImovel(e.target.value)}
              className="w-full p-2 border border-gray-300 rounded-lg text-sm bg-white focus:ring-2 focus:ring-brand-500 outline-none"
            >
              <option value="">Todos os imóveis</option>
              {imoveis.map((imovel) => (
                <option key={imovel.id} value={String(imovel.id)}>{enderecoDoImovel(imovel)}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="repasses-filtro-de" className="block text-sm text-gray-700 mb-1">De</label>
            <input
              id="repasses-filtro-de"
              type="date"
              value={filtroDataInicio}
              onChange={(e) => setFiltroDataInicio(e.target.value)}
              className="w-full p-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-brand-500 outline-none"
            />
          </div>
          <div>
            <label htmlFor="repasses-filtro-ate" className="block text-sm text-gray-700 mb-1">Até</label>
            <input
              id="repasses-filtro-ate"
              type="date"
              value={filtroDataFim}
              onChange={(e) => setFiltroDataFim(e.target.value)}
              className="w-full p-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-brand-500 outline-none"
            />
          </div>
        </div>

        {carregando && <p className="text-gray-500">Carregando repasses...</p>}

        {!carregando && erro && (
          <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {erro}
          </div>
        )}

        {!carregando && !erro && (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="text-xs text-gray-500 uppercase bg-gray-50/50 border-b border-gray-100">
                <tr>
                  <th className="px-4 py-3 font-medium">Locador</th>
                  <th className="px-4 py-3 font-medium">Imóvel</th>
                  <th className="px-4 py-3 font-medium">Mês de referência</th>
                  <th className="px-4 py-3 font-medium">Bruto</th>
                  <th className="px-4 py-3 font-medium">Comissão</th>
                  <th className="px-4 py-3 font-medium">Despesas</th>
                  <th className="px-4 py-3 font-medium">Repassado</th>
                  <th className="px-4 py-3 font-medium">Data do repasse</th>
                  <th className="px-4 py-3 font-medium">Forma</th>
                  <th className="px-4 py-3 font-medium">Comprovante</th>
                  <th className="px-4 py-3 font-medium text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {repasses.length === 0 ? (
                  <tr>
                    <td colSpan={11} className="px-4 py-8 text-center text-gray-500">
                      {filtroLocador || filtroImovel || filtroDataInicio || filtroDataFim
                        ? "Nenhum repasse encontrado para este filtro."
                        : "Nenhum repasse registrado ainda."}
                    </td>
                  </tr>
                ) : (
                  repasses.map((repasse) => (
                    <tr key={repasse.id} className="hover:bg-gray-50/50 transition-colors">
                      <td className="px-4 py-4">
                        <Link to={`/locadores/${repasse.idLocador}`} className="text-brand-600 hover:text-brand-800 font-medium">
                          {nomeLocador(repasse.idLocador)}
                        </Link>
                      </td>
                      <td className="px-4 py-4">
                        <Link to={`/imoveis/${repasse.idImovel}`} className="text-brand-600 hover:text-brand-800 font-medium">
                          {repasse.nomeGrupo ? `Grupo ${repasse.nomeGrupo} (soma das lojas)` : enderecoImovel(repasse.idImovel)}
                        </Link>
                      </td>
                      <td className="px-4 py-4 text-gray-500">{formatarData(repasse.competencia)}</td>
                      <td className="px-4 py-4 text-gray-500">{formatarMoeda(repasse.valorAluguelBruto)}</td>
                      <td className="px-4 py-4 text-gray-500">{formatarMoeda(repasse.valorComissao)}</td>
                      <td className="px-4 py-4"><DespesasDoRepasse repasse={repasse} /></td>
                      <td className="px-4 py-4 font-medium text-emerald-700">{formatarMoeda(repasse.valorRepassado)}</td>
                      <td className="px-4 py-4 text-gray-500">{formatarData(repasse.dataRepasse)}</td>
                      <td className="px-4 py-4 text-gray-500">{repasse.formaPagamento || "—"}</td>
                      <td className="px-4 py-4">
                        {repasse.temComprovante ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
                            Com comprovante
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-amber-50 text-amber-700 border border-amber-200">
                            Sem comprovante
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-4 text-right">
                        <div className="flex justify-end gap-1">
                          {repasse.temComprovante && (
                            <button
                              type="button"
                              onClick={() => handleBaixarComprovante(repasse)}
                              title="Baixar comprovante"
                              aria-label={`Baixar comprovante do repasse de ${formatarData(repasse.competencia)}`}
                              className="p-2 text-gray-400 hover:text-brand-600 hover:bg-gray-100 rounded-full transition-colors"
                            >
                              <Download size={16} />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setRepasseEmEdicao(repasse)}
                            title="Editar"
                            aria-label={`Editar repasse de ${formatarData(repasse.competencia)}`}
                            className="p-2 text-gray-400 hover:text-brand-600 hover:bg-gray-100 rounded-full transition-colors"
                          >
                            <Pencil size={16} />
                          </button>
                          <button
                            type="button"
                            onClick={() => excluirRegistroDeRepasse(repasse)}
                            title="Excluir"
                            aria-label={`Excluir repasse de ${formatarData(repasse.competencia)}`}
                            className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-full transition-colors"
                          >
                            <Trash2 size={16} />
                          </button>
                          {isAdmin() && (
                            <button
                              type="button"
                              onClick={() => excluirRegistroDeRepasseDefinitivamente(repasse)}
                              title="Excluir definitivamente"
                              aria-label={`Excluir definitivamente o repasse de ${formatarData(repasse.competencia)}`}
                              className="p-2 text-red-400 hover:text-red-700 hover:bg-red-50 rounded-full transition-colors"
                            >
                              <ShieldAlert size={16} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {modalRepasseAberto && (
        <ModalContainer isOpen onClose={() => setModalRepasseAberto(false)} title="Registrar repasse">
          <ModalRegistrarRepasse
            locadores={locadoresParaModal}
            imoveis={imoveis}
            onClose={() => setModalRepasseAberto(false)}
            onSuccess={() => {
              setModalRepasseAberto(false);
              carregarRepasses();
            }}
          />
        </ModalContainer>
      )}

      {repasseEmEdicao && (
        <ModalContainer isOpen onClose={() => setRepasseEmEdicao(null)} title="Editar repasse">
          <ModalRegistrarRepasse
            imoveis={imoveis}
            locadorNomeFixo={nomeLocador(repasseEmEdicao.idLocador)}
            repasseId={repasseEmEdicao.id}
            valoresIniciais={repasseEmEdicao}
            onClose={() => setRepasseEmEdicao(null)}
            onSuccess={() => {
              setRepasseEmEdicao(null);
              carregarRepasses();
            }}
          />
        </ModalContainer>
      )}
    </LayoutPagina>
  );
}

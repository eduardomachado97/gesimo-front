import DespesasDoRepasse from "../../components/DespesasDoRepasse";
import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { ArrowLeft, Edit, Trash2, MapPin, User, Mail, Phone, Home, Plus, FileText, Receipt, Pencil, Banknote, AlertTriangle, Download, ShieldAlert, RotateCcw } from 'lucide-react';
import Sidebar from '../../components/Sidebar';
import Header from '../../components/Header';
import Button from '../../components/Button';
import Badge from '../../components/Badge';
import FormularioLocador from '../../components/Formularios/FormularioLocador';
import FormularioAtribuirImovel from '../../components/Formularios/FormularioAtribuirImovel';
import ModalGerarInformeRendimentos from '../../components/Formularios/ModalGerarInformeRendimentos';
import ModalGerarReciboAluguel from '../../components/Formularios/ModalGerarReciboAluguel';
import ModalRegistrarRepasse from '../../components/Formularios/ModalRegistrarRepasse';
import ModalContainer from '../../components/ModalContainer';
import Breadcrumbs from '../../components/Breadcrumbs';
import { ITEM_DASHBOARD } from '../../utils/breadcrumbs';
import { api } from '../../services/api';
import { isAdmin } from '../../utils/auth';
import { formatarData, formatarMoeda } from '../../utils/formatacao';
import { listarRepasses, excluirRepasse, excluirRepasseDefinitivo, baixarComprovanteRepasse } from '../../services/repasses';
import { baixarBlob } from '../../utils/download';
import {
  enderecoDoImovel,
  formatarPercentual,
  mensagemDeErro,
  nomeDoLocador,
  proprietariosParaEstado,
  salvarProprietarios,
  somaPosse,
} from '../../utils/posse';

export default function DetalhesLocador() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const isEditInit = new URLSearchParams(location.search).get('edit') === 'true';

  const [locador, setLocador] = useState(null);
  const [carregando, setCarregando] = useState(true);
  const [modalEdicaoAberto, setModalEdicaoAberto] = useState(isEditInit);
  const [modalAtribuirAberto, setModalAtribuirAberto] = useState(false);
  const [modalInformeAberto, setModalInformeAberto] = useState(false);
  const [modalReciboAberto, setModalReciboAberto] = useState(false);
  const [modalRepasseAberto, setModalRepasseAberto] = useState(false);
  const [repasseEmEdicao, setRepasseEmEdicao] = useState(null);
  const [imoveis, setImoveis] = useState([]);
  const [erroExclusao, setErroExclusao] = useState(null);

  const [repasses, setRepasses] = useState([]);
  const [carregandoRepasses, setCarregandoRepasses] = useState(true);
  const [filtroImovelRepasse, setFiltroImovelRepasse] = useState('');
  const [filtroDataInicio, setFiltroDataInicio] = useState('');
  const [filtroDataFim, setFiltroDataFim] = useState('');

  const [nomeUsuario, setNomeUsuario] = useState("");
  const [menuAberto, setMenuAberto] = useState(() => {
    const preferenciaSalva = localStorage.getItem("@gesimo:menuAberto");
    return preferenciaSalva !== null ? JSON.parse(preferenciaSalva) : true;
  });

  useEffect(() => {
    setNomeUsuario(localStorage.getItem("@gesimo:nome") || "Usuário");
  }, []);

  const carregarDetalhes = async () => {
    try {
      const token = localStorage.getItem("@gesimo:token");
      const resposta = await api.get(`/locadores/${id}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setLocador(resposta.data.data || resposta.data);
    } catch (erro) {
      console.error("Erro ao carregar detalhes do locador:", erro);
    } finally {
      setCarregando(false);
    }
  };

  useEffect(() => {
    if (id) carregarDetalhes();
  }, [id]);

  // Imóveis em que este locador é proprietário (com todos os proprietários e percentuais de cada um)
  const carregarImoveis = async () => {
    try {
      const resposta = await api.get(`/imoveis/locador/${id}`);
      const dados = resposta.data?.data || resposta.data || [];
      setImoveis(Array.isArray(dados) ? dados : []);
    } catch (erro) {
      console.error("Erro ao carregar imóveis do locador:", erro);
    }
  };

  useEffect(() => {
    if (id) carregarImoveis();
  }, [id]);

  // Repasses deste locador — refeita sempre que o locador ou os filtros (imóvel/período) mudam
  const carregarRepasses = useCallback(() => {
    return listarRepasses({
      idLocador: id,
      idImovel: filtroImovelRepasse || undefined,
      dataInicio: filtroDataInicio || undefined,
      dataFim: filtroDataFim || undefined,
    })
      .then((dados) => setRepasses(Array.isArray(dados) ? dados : []))
      .catch((erro) => console.error('Erro ao carregar repasses:', erro))
      .finally(() => setCarregandoRepasses(false));
  }, [id, filtroImovelRepasse, filtroDataInicio, filtroDataFim]);

  useEffect(() => {
    if (id) carregarRepasses();
  }, [id, carregarRepasses]);

  const enderecoDoRepasse = (idImovel) => {
    const imovel = imoveis.find((i) => i.id === idImovel);
    return imovel ? enderecoDoImovel(imovel) : `Imóvel #${idImovel}`;
  };

  const excluirRegistroDeRepasse = async (repasse) => {
    if (!window.confirm(`Excluir o repasse de ${formatarData(repasse.competencia)} (${formatarMoeda(repasse.valorRepassado)})?`)) return;

    try {
      await excluirRepasse(repasse.id);
      carregarRepasses();
    } catch (erro) {
      console.error('Erro ao excluir repasse:', erro);
      alert(mensagemDeErro(erro, 'Erro ao excluir o repasse.'));
    }
  };

  const excluirRegistroDeRepasseDefinitivamente = async (repasse) => {
    if (!window.confirm(`ATENÇÃO: excluir DEFINITIVAMENTE o repasse de ${formatarData(repasse.competencia)} (${formatarMoeda(repasse.valorRepassado)})? Essa ação não pode ser desfeita.`)) return;

    try {
      await excluirRepasseDefinitivo(repasse.id);
      carregarRepasses();
    } catch (erro) {
      console.error('Erro ao excluir repasse definitivamente:', erro);
      alert(mensagemDeErro(erro, 'Erro ao excluir o repasse definitivamente.'));
    }
  };

  const handleBaixarComprovanteRepasse = async (repasse) => {
    try {
      const { blob, nomeArquivo } = await baixarComprovanteRepasse(repasse.id);
      baixarBlob(blob, nomeArquivo);
    } catch (erro) {
      console.error('Erro ao baixar o comprovante do repasse:', erro);
      alert(mensagemDeErro(erro, 'Erro ao baixar o comprovante do repasse.'));
    }
  };

  // Fecha o modal de recibo e recarrega os repasses — o atalho pós-recibo pode ter criado um novo
  const fecharModalRecibo = () => {
    setModalReciboAberto(false);
    carregarRepasses();
  };

  const percentualDoLocador = (imovel) => {
    const vinculo = (imovel.propriedadeimovel || []).find((p) => String(p.idLocador) === String(id));
    return vinculo ? vinculo.percentualParticipacao : 0;
  };

  // Remove o locador da lista de proprietários do imóvel. Os demais mantêm seus percentuais.
  const desvincularImovel = async (imovel) => {
    const restantes = (imovel.propriedadeimovel || []).filter((p) => String(p.idLocador) !== String(id));
    const totalRestante = somaPosse(restantes);

    let aviso = "";
    if (restantes.length > 0 && totalRestante < 100) {
      aviso += `\n\nA posse do imóvel ficará com ${formatarPercentual(totalRestante)} atribuídos.`;
    }
    if (restantes.length === 0) {
      aviso += "\n\nO imóvel ficará sem nenhum proprietário vinculado.";
    }
    if (imovel.status === "ALUGADO") {
      aviso += "\n\nAtenção: este imóvel está alugado.";
    }

    if (!window.confirm(`Desvincular este locador do imóvel "${enderecoDoImovel(imovel)}"?${aviso}`)) return;

    try {
      await salvarProprietarios(imovel.id, proprietariosParaEstado(restantes));
      carregarImoveis();
    } catch (erro) {
      console.error("Erro ao desvincular imóvel:", erro);
      alert(mensagemDeErro(erro, "Erro ao desvincular o imóvel."));
    }
  };

  const handleDelete = async () => {
    if (window.confirm("Deseja realmente apagar este locador?")) {
      setErroExclusao(null);
      try {
        const token = localStorage.getItem("@gesimo:token");
        await api.delete(`/locadores/${id}`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        navigate('/locadores');
      } catch (erro) {
        console.error("Erro ao apagar locador:", erro);
        setErroExclusao(mensagemDeErro(erro, "Erro ao apagar o locador."));
      }
    }
  };

  // "Último proprietário" (ver reatribuirRepresentanteSeNecessario, microsservico-imoveis): vem como
  // 400 do backend e precisa aparecer como um aviso claro na tela, não um alert() — por isso vira um
  // banner (erroExclusao) em vez do alert() usado antes aqui.
  const handleHardDelete = async () => {
    if (window.confirm("ATENÇÃO: Deseja apagar este locador PERMANENTEMENTE? (Hard Delete)")) {
      setErroExclusao(null);
      try {
        const token = localStorage.getItem("@gesimo:token");
        await api.delete(`/locadores/${id}/hard`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        navigate('/locadores');
      } catch (erro) {
        console.error("Erro ao apagar locador permanentemente:", erro);
        setErroExclusao(mensagemDeErro(erro, "Erro ao apagar o locador permanentemente."));
      }
    }
  };

  const handleReativar = async () => {
    if (!window.confirm("Reativar este locador?")) return;

    setErroExclusao(null);
    try {
      const token = localStorage.getItem("@gesimo:token");
      const resposta = await api.patch(`/locadores/${id}/reativar`, {}, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setLocador((prev) => ({ ...prev, ...(resposta.data.data || resposta.data) }));
    } catch (erro) {
      console.error("Erro ao reativar locador:", erro);
      setErroExclusao(mensagemDeErro(erro, "Erro ao reativar o locador."));
    }
  };

  if (carregando) {
    return (
      <div className="flex h-full bg-cream items-center justify-center font-sans">
        <p className="text-gray-500">Carregando informações...</p>
      </div>
    );
  }

  if (!locador) {
    return (
      <div className="flex h-full bg-cream items-center justify-center font-sans">
        <p className="text-red-500">Locador não encontrado.</p>
      </div>
    );
  }

  const isPJ = locador.tipoPessoa === "JURIDICA";
  const nomeExibicao = isPJ ? locador.razaoSocial || "N/A" : locador.nome || "N/A";
  const documentoExibicao = isPJ ? locador.cnpj || "N/A" : locador.cpf || "N/A";

  return (
    <div className="flex h-full bg-cream overflow-hidden font-sans">
      <Sidebar menuAberto={menuAberto} setMenuAberto={setMenuAberto} nome={nomeUsuario} />
      
      <div className="min-w-0 flex-1 flex flex-col overflow-y-auto">
        <Header nome={nomeUsuario} />

        <main className="p-4 sm:p-6 xl:p-8 max-w-7xl mx-auto w-full flex-1">
          <Breadcrumbs
            itens={[ITEM_DASHBOARD, { label: "Locadores", path: "/locadores" }, { label: nomeExibicao }]}
          />

          <button
            onClick={() => navigate('/locadores')}
            className="flex items-center gap-2 text-sm text-gray-500 hover:text-gray-800 mb-6 transition-colors"
          >
            <ArrowLeft size={16} />
            Voltar para lista
          </button>

          {erroExclusao && (
            <div className="flex items-start gap-3 p-4 rounded-xl border border-red-200 bg-red-50 text-sm text-red-800 mb-6">
              <AlertTriangle size={20} className="shrink-0 mt-0.5" />
              <p>{erroExclusao}</p>
            </div>
          )}

          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-8 mb-8">
            <div className="flex justify-between items-start mb-6">
              <div>
                <div className="flex items-center gap-3 mb-2">
                  <h1 className="text-3xl font-bold text-gray-900 tracking-tight">
                    {nomeExibicao}
                  </h1>
                  {locador.status === "INATIVO" && (
                    <Badge variant="INATIVO">Inativo</Badge>
                  )}
                </div>
                <div className="flex items-center gap-2 text-gray-500">
                  <MapPin size={16} />
                  <span>
                    {locador.endereco?.rua || locador.endereco?.logradouro || "Endereço não informado"}, {locador.endereco?.numero || "S/N"}
                    {locador.endereco?.complemento ? ` - ${locador.endereco.complemento}` : ""}
                    {" — "}{locador.endereco?.cidade || ""} / {locador.endereco?.estado || ""}
                  </span>
                </div>
              </div>
              <div className="flex flex-wrap justify-end gap-3">
                <Button variant="outline" icon={Receipt} onClick={() => setModalReciboAberto(true)}>
                  Gerar Prestação de Contas de Aluguel
                </Button>
                <Button variant="outline" icon={FileText} onClick={() => setModalInformeAberto(true)}>
                  Gerar Informe de Rendimentos
                </Button>
                <Button variant="secondary" icon={Edit} onClick={() => setModalEdicaoAberto(true)}>Editar</Button>
                {locador.status === "INATIVO" ? (
                  isAdmin() && (
                    <Button variant="primary" icon={RotateCcw} onClick={handleReativar} className="bg-emerald-600 hover:bg-emerald-700 text-white border-none">Reativar</Button>
                  )
                ) : (
                  <Button variant="primary" icon={Trash2} onClick={handleDelete} className="bg-red-600 hover:bg-red-700 text-white border-none">Apagar</Button>
                )}
                {isAdmin() && (
                  <Button variant="primary" icon={Trash2} onClick={handleHardDelete} className="bg-red-900 hover:bg-red-950 text-white border-none">Remoção Definitiva</Button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8 pt-6 border-t border-gray-100">
              <div className="space-y-3 text-sm">
                <div className="flex items-center gap-2 text-gray-500 mb-1"><User size={16}/><span>{isPJ ? "CNPJ" : "CPF"}</span></div>
                <div className="font-medium text-gray-900">{documentoExibicao}</div>
              </div>
              <div className="space-y-3 text-sm">
                <div className="flex items-center gap-2 text-gray-500 mb-1"><Mail size={16}/><span>Email</span></div>
                <div className="font-medium text-gray-900">{locador.email || "N/A"}</div>
              </div>
              <div className="space-y-3 text-sm">
                <div className="flex items-center gap-2 text-gray-500 mb-1"><Phone size={16}/><span>Telefone</span></div>
                <div className="font-medium text-gray-900">{locador.telefone || "N/A"}</div>
              </div>
              <div className="space-y-3 text-sm">
                <div className="flex items-center gap-2 text-gray-500 mb-1"><Home size={16}/><span>Imóveis</span></div>
                <div className="font-medium text-gray-900">{imoveis.length} vinculados</div>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-lg font-semibold text-gray-900">Imóveis vinculados</h2>
              <Button variant="primary" icon={Plus} onClick={() => setModalAtribuirAberto(true)}>
                Atribuir imóvel
              </Button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="text-xs text-gray-500 uppercase bg-gray-50/50 border-b border-gray-100">
                  <tr>
                    <th className="px-4 py-3 font-medium">Imóvel</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                    <th className="px-4 py-3 font-medium">Participação do locador</th>
                    <th className="px-4 py-3 font-medium">Posse total atribuída</th>
                    <th className="px-4 py-3 font-medium text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {imoveis.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-4 text-gray-500 italic">
                        Nenhum imóvel vinculado a este locador.
                      </td>
                    </tr>
                  ) : (
                    imoveis.map((imovel) => (
                      <tr key={imovel.id} className="hover:bg-gray-50/50 transition-colors">
                        <td className="px-4 py-4">
                          <button
                            onClick={() => navigate(`/imoveis/${imovel.id}`)}
                            className="text-brand-600 hover:text-brand-800 font-medium text-left"
                          >
                            {enderecoDoImovel(imovel)}
                          </button>
                        </td>
                        <td className="px-4 py-4">
                          <Badge variant={imovel.status}>{imovel.status}</Badge>
                        </td>
                        <td className="px-4 py-4 text-gray-900 font-medium">
                          {formatarPercentual(percentualDoLocador(imovel))}
                        </td>
                        <td className="px-4 py-4 text-gray-500">
                          {formatarPercentual(somaPosse(imovel.propriedadeimovel))}
                        </td>
                        <td className="px-4 py-4 text-right">
                          <button
                            onClick={() => desvincularImovel(imovel)}
                            className="text-red-600 hover:text-red-800 font-medium text-xs"
                          >
                            Desvincular
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 mt-8">
            <div className="flex flex-wrap justify-between items-center gap-3 mb-6">
              <h2 className="text-lg font-semibold text-gray-900">Repasses</h2>
              <Button variant="primary" icon={Banknote} onClick={() => setModalRepasseAberto(true)}>
                Registrar repasse
              </Button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
              <div>
                <label htmlFor="repasse-filtro-imovel" className="block text-xs text-gray-600 mb-1">Imóvel</label>
                <select
                  id="repasse-filtro-imovel"
                  value={filtroImovelRepasse}
                  onChange={(e) => setFiltroImovelRepasse(e.target.value)}
                  className="w-full p-2 border border-gray-300 rounded-lg text-sm bg-white focus:ring-2 focus:ring-brand-500 outline-none"
                >
                  <option value="">Todos os imóveis</option>
                  {imoveis.map((imovel) => (
                    <option key={imovel.id} value={String(imovel.id)}>{enderecoDoImovel(imovel)}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="repasse-filtro-de" className="block text-xs text-gray-600 mb-1">De</label>
                <input
                  id="repasse-filtro-de"
                  type="date"
                  value={filtroDataInicio}
                  onChange={(e) => setFiltroDataInicio(e.target.value)}
                  className="w-full p-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-brand-500 outline-none"
                />
              </div>
              <div>
                <label htmlFor="repasse-filtro-ate" className="block text-xs text-gray-600 mb-1">Até</label>
                <input
                  id="repasse-filtro-ate"
                  type="date"
                  value={filtroDataFim}
                  onChange={(e) => setFiltroDataFim(e.target.value)}
                  className="w-full p-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-brand-500 outline-none"
                />
              </div>
            </div>

            {carregandoRepasses && <p className="text-gray-500">Carregando repasses...</p>}

            {!carregandoRepasses && (
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="text-xs text-gray-500 uppercase bg-gray-50/50 border-b border-gray-100">
                    <tr>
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
                        <td colSpan={10} className="px-4 py-4 text-gray-500 italic">
                          Nenhum repasse registrado{filtroImovelRepasse || filtroDataInicio || filtroDataFim ? " para este filtro." : " ainda."}
                        </td>
                      </tr>
                    ) : (
                      repasses.map((repasse) => (
                        <tr key={repasse.id} className="hover:bg-gray-50/50 transition-colors">
                          <td className="px-4 py-4 text-gray-900">{enderecoDoRepasse(repasse.idImovel)}</td>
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
                                  onClick={() => handleBaixarComprovanteRepasse(repasse)}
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
        </main>
      </div>

      <ModalContainer isOpen={modalEdicaoAberto} onClose={() => setModalEdicaoAberto(false)} title="Editar Locador">
        <FormularioLocador initialData={locador} onClose={() => setModalEdicaoAberto(false)} onSuccess={carregarDetalhes} />
      </ModalContainer>

      {modalAtribuirAberto && (
        <ModalContainer isOpen={modalAtribuirAberto} onClose={() => setModalAtribuirAberto(false)} title="Atribuir imóvel ao locador">
          <FormularioAtribuirImovel
            locador={{ id: locador.id, nome: nomeDoLocador(locador) }}
            idsImoveisVinculados={imoveis.map((i) => i.id)}
            onClose={() => setModalAtribuirAberto(false)}
            onSuccess={() => {
              setModalAtribuirAberto(false);
              carregarImoveis();
            }}
          />
        </ModalContainer>
      )}

      {modalInformeAberto && (
        <ModalContainer isOpen onClose={() => setModalInformeAberto(false)} title="Gerar Informe de Rendimentos">
          <ModalGerarInformeRendimentos
            locadorId={locador.id}
            locadorNome={nomeExibicao}
            locadorDocumento={documentoExibicao}
            imoveis={imoveis}
            onClose={() => setModalInformeAberto(false)}
          />
        </ModalContainer>
      )}

      {modalReciboAberto && (
        <ModalContainer isOpen onClose={fecharModalRecibo} title="Gerar Prestação de Contas de Aluguel">
          <ModalGerarReciboAluguel
            locadorId={locador.id}
            locadorNome={nomeExibicao}
            locadorDocumento={documentoExibicao}
            imoveis={imoveis}
            onClose={fecharModalRecibo}
          />
        </ModalContainer>
      )}

      {modalRepasseAberto && (
        <ModalContainer isOpen onClose={() => setModalRepasseAberto(false)} title="Registrar repasse">
          <ModalRegistrarRepasse
            locadorId={locador.id}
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
            locadorId={locador.id}
            imoveis={imoveis}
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
    </div>
  );
}

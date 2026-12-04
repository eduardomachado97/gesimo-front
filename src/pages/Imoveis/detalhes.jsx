import DespesasDoRepasse from "../../components/DespesasDoRepasse";
import React, { useState, useEffect, useRef, useCallback } from "react";
import { useParams, useNavigate, useLocation } from "react-router-dom";
import { FileText, FileWarning, Edit, MapPin, ArrowLeft, Trash2, AlertCircle, AlertTriangle, CheckCircle2, UserPlus, Calculator, Download, Banknote, Pencil, ShieldAlert, RotateCcw, Plus, ChevronRight, ChevronDown, History, Layers } from "lucide-react";
import Sidebar from "../../components/Sidebar";
import Header from "../../components/Header";
import Badge from "../../components/Badge";
import Button from "../../components/Button";
import ModalContainer from "../../components/ModalContainer";
import FormularioEdicaoImovel from "../../components/Formularios/FormularioEdicaoImovel";
import FormularioContrato from "../../components/Formularios/FormularioContrato";
import FormularioCoLocatario from "../../components/Formularios/FormularioCoLocatario";
import FormularioDespesa from "../../components/Formularios/FormularioDespesas";
import FormularioLiquidarDespesa from "../../components/Formularios/FormularioLiquidarDespesa";
import ModalExcluirDespesa from "../../components/Formularios/ModalExcluirDespesa";
import ModalEditarDespesa from "../../components/Formularios/ModalEditarDespesa";
import EditorPosseImovel from "../../components/Formularios/EditorPosseImovel";
import ModalGerarMemoriaCalculo from "../../components/Formularios/ModalGerarMemoriaCalculo";
import ModalGerarInformeRendimentos from "../../components/Formularios/ModalGerarInformeRendimentos";
import ModalRegistrarRepasse from "../../components/Formularios/ModalRegistrarRepasse";
import Breadcrumbs from "../../components/Breadcrumbs";
import { ITEM_DASHBOARD } from "../../utils/breadcrumbs";
import { api } from "../../services/api";
import { listarDespesasDoImovel } from "../../services/memoriaCalculo";
import { excluirDespesa, baixarComprovanteDespesa } from "../../services/despesas";
import { baixarArquivoContrato, baixarArquivoAditivo, apagarContrato, apagarContratoDefinitivo, reativarContrato, apagarAditivo, apagarAditivoDefinitivo } from "../../services/contratos";
import MenuAcoes from "../../components/MenuAcoes";
import FormularioAditivo from "../../components/Formularios/FormularioAditivo";
import { listarRepasses, excluirRepasse, excluirRepasseDefinitivo, baixarComprovanteRepasse } from "../../services/repasses";
import { isAdmin } from "../../utils/auth";
import { baixarBlob } from "../../utils/download";
import { formatarMoeda } from "../../utils/formatacao";
import { TIPOS_DESPESA } from "../../utils/memoriaCalculo";
import {
  enderecoDoImovel,
  formatarPercentual,
  mensagemDeErro,
  nomeDoLocador,
  nomeDoLocatario,
  proprietariosParaEstado,
  ruaEComplementoDoEndereco,
  somaPosse,
} from "../../utils/posse";

// Filtros da aba "Despesas": "situacao" distingue as três categorias contábeis de uma despesa —
// ainda em aberto, paga (quitada) ou paga mas sem comprovante anexado (a mesma noção de "quitada"
// usada no resto da tela). O período filtra pela data de VENCIMENTO, não pela data de pagamento.
const FILTRO_DESPESAS_VAZIO = { dataDe: "", dataAte: "", tipo: "", situacao: "" };

// Todos os locatários de um contrato: o principal primeiro, depois os co-locatários.
function idsDosLocatarios(contrato) {
  return [String(contrato.idLocatario), ...(contrato.locatariosAdicionais ?? []).map(String)];
}

export default function DetalhesImovel() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const isEditInit = new URLSearchParams(location.search).get("edit") === "true";

  const [imovel, setImovel] = useState(null);
  const [carregando, setCarregando] = useState(true);
  const [abaAtiva, setAbaAtiva] = useState(location.state?.abaInicial || "visao-geral");
  const [modalEdicaoAberto, setModalEdicaoAberto] = useState(isEditInit);
  const [modalContratoAberto, setModalContratoAberto] = useState(false);
  // Segundo (terceiro...) locatário do mesmo contrato: abre o modal de vínculo em vez do de novo contrato.
  const [modalCoLocatarioAberto, setModalCoLocatarioAberto] = useState(false);
  // Contrato que está recebendo um aditivo (abre o modal de aditivo) e IDs dos contratos cuja linha
  // de aditivos está expandida na tabela.
  const [contratoParaAditivo, setContratoParaAditivo] = useState(null);
  const [aditivoEmEdicao, setAditivoEmEdicao] = useState(null);
  // ADMIN pode alternar a aba de contratos para a lista dos contratos apagados (exclusão lógica).
  const [mostrarContratosApagados, setMostrarContratosApagados] = useState(false);
  const [idsContratosExpandidos, setIdsContratosExpandidos] = useState([]);
  const [modalDespesaAberto, setModalDespesaAberto] = useState(false);
  const [modalPosseAberto, setModalPosseAberto] = useState(false);
  const [modalMemoriaAberto, setModalMemoriaAberto] = useState(false);
  const modalMemoriaRef = useRef(null);
  const [modalInformeAberto, setModalInformeAberto] = useState(false);
  const [contratos, setContratos] = useState([]);
  const [contratoEmEdicao, setContratoEmEdicao] = useState(null);
  const [despesasImovel, setDespesasImovel] = useState([]);
  const [carregandoDespesas, setCarregandoDespesas] = useState(true);
  const [filtroDespesas, setFiltroDespesas] = useState({ ...FILTRO_DESPESAS_VAZIO, ...location.state?.filtroInicial });
  const [despesaEmLiquidacao, setDespesaEmLiquidacao] = useState(null);
  const [despesaParaExcluir, setDespesaParaExcluir] = useState(null);
  const [despesaEmEdicao, setDespesaEmEdicao] = useState(null);
  const [excluindoDespesa, setExcluindoDespesa] = useState(false);
  const [repassesImovel, setRepassesImovel] = useState([]);
  const [carregandoRepassesImovel, setCarregandoRepassesImovel] = useState(true);
  const [filtroRepasseLocador, setFiltroRepasseLocador] = useState("");
  const [filtroRepasseDataInicio, setFiltroRepasseDataInicio] = useState("");
  const [filtroRepasseDataFim, setFiltroRepasseDataFim] = useState("");
  const [modalRepasseAberto, setModalRepasseAberto] = useState(false);
  const [repasseEmEdicao, setRepasseEmEdicao] = useState(null);
  // Nomes resolvidos por ID (o imóvel e o contrato só guardam idLocador/idLocatario)
  const [nomesLocadores, setNomesLocadores] = useState({});
  const [nomesLocatarios, setNomesLocatarios] = useState({});

  const [nomeUsuario, setNomeUsuario] = useState("");
  const [menuAberto, setMenuAberto] = useState(() => {
    const preferenciaSalva = localStorage.getItem("@gesimo:menuAberto");
    return preferenciaSalva !== null ? JSON.parse(preferenciaSalva) : true;
  });

  const abas = [
    { id: "visao-geral", label: "Visão Geral" },
    { id: "contratos", label: "Contratos" },
    { id: "despesas", label: "Despesas" },
    { id: "repasses", label: "Repasses" },
  ];

  useEffect(() => {
    setNomeUsuario(localStorage.getItem("@gesimo:nome") || "Usuário");
  }, []);

  useEffect(() => {
    localStorage.setItem("@gesimo:menuAberto", JSON.stringify(menuAberto));
  }, [menuAberto]);

  useEffect(() => {
    const carregarDetalhes = async () => {
      try {
        const token = localStorage.getItem("@gesimo:token");
        const resposta = await api.get(`/imoveis/${id}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        setImovel(resposta.data.data || resposta.data);
      } catch (erro) {
        console.error("Erro ao carregar detalhes do imóvel:", erro);
      } finally {
        setCarregando(false);
      }
    };

    if (id) carregarDetalhes();
  }, [id]);

  const carregarContratos = useCallback(async () => {
    try {
      const resposta = await api.get("/imoveis/contratos", {
        params: { idImovel: id, ...(mostrarContratosApagados && { status: "INATIVO" }) },
      });
      const dados = resposta.data.data || resposta.data || [];
      setContratos(Array.isArray(dados) ? dados : []);
    } catch (erro) {
      console.error("Erro ao carregar contratos do imóvel:", erro);
    }
  }, [id, mostrarContratosApagados]);

  useEffect(() => {
    if (id) carregarContratos();
  }, [id, carregarContratos]);

  const recarregarDespesas = () => {
    if (!id) return;
    setCarregandoDespesas(true);
    listarDespesasDoImovel(id)
      .then((dados) => setDespesasImovel(Array.isArray(dados) ? dados : []))
      .catch((erro) => console.error("Erro ao carregar despesas do imóvel:", erro))
      .finally(() => setCarregandoDespesas(false));
  };

  useEffect(recarregarDespesas, [id]);

  const confirmarExclusaoDespesa = async () => {
    setExcluindoDespesa(true);
    try {
      await excluirDespesa(despesaParaExcluir.id);
      setDespesaParaExcluir(null);
      recarregarDespesas();
    } catch (erro) {
      console.error("Erro ao excluir despesa:", erro);
      alert(mensagemDeErro(erro, "Erro ao excluir a despesa."));
    } finally {
      setExcluindoDespesa(false);
    }
  };

  // Repasses deste imóvel (de qualquer locador) — refeita sempre que o imóvel ou os filtros
  // (locador/período) mudam.
  const carregarRepassesImovel = useCallback(() => {
    if (!id) return;
    setCarregandoRepassesImovel(true);
    listarRepasses({
      idImovel: id,
      idLocador: filtroRepasseLocador || undefined,
      dataInicio: filtroRepasseDataInicio || undefined,
      dataFim: filtroRepasseDataFim || undefined,
    })
      .then((dados) => setRepassesImovel(Array.isArray(dados) ? dados : []))
      .catch((erro) => console.error("Erro ao carregar repasses do imóvel:", erro))
      .finally(() => setCarregandoRepassesImovel(false));
  }, [id, filtroRepasseLocador, filtroRepasseDataInicio, filtroRepasseDataFim]);

  useEffect(() => {
    carregarRepassesImovel();
  }, [carregarRepassesImovel]);

  const excluirRegistroDeRepasseImovel = async (repasse) => {
    if (!window.confirm(`Excluir o repasse de ${formatarData(repasse.competencia)} (${formatarMoeda(repasse.valorRepassado)})?`)) return;

    try {
      await excluirRepasse(repasse.id);
      carregarRepassesImovel();
    } catch (erro) {
      console.error("Erro ao excluir repasse:", erro);
      alert(mensagemDeErro(erro, "Erro ao excluir o repasse."));
    }
  };

  const excluirRegistroDeRepasseImovelDefinitivamente = async (repasse) => {
    if (!window.confirm(`ATENÇÃO: excluir DEFINITIVAMENTE o repasse de ${formatarData(repasse.competencia)} (${formatarMoeda(repasse.valorRepassado)})? Essa ação não pode ser desfeita.`)) return;

    try {
      await excluirRepasseDefinitivo(repasse.id);
      carregarRepassesImovel();
    } catch (erro) {
      console.error("Erro ao excluir repasse definitivamente:", erro);
      alert(mensagemDeErro(erro, "Erro ao excluir o repasse definitivamente."));
    }
  };

  const handleBaixarComprovanteRepasseImovel = async (repasse) => {
    try {
      const { blob, nomeArquivo } = await baixarComprovanteRepasse(repasse.id);
      baixarBlob(blob, nomeArquivo);
    } catch (erro) {
      console.error("Erro ao baixar o comprovante do repasse:", erro);
      alert(mensagemDeErro(erro, "Erro ao baixar o comprovante do repasse."));
    }
  };

  // Resolve os nomes de locadores (proprietários + locadores dos contratos) e locatários dos contratos
  useEffect(() => {
    if (!imovel) return;

    const idsLocadores = [
      ...new Set([
        ...(imovel.propriedadeimovel || []).map((p) => String(p.idLocador)),
        ...contratos.map((c) => String(c.idLocador)),
      ]),
    ];
    const idsLocatarios = [...new Set(contratos.flatMap((c) => idsDosLocatarios(c)))];

    const buscarNomes = async (ids, rota, obterNome) => {
      const pares = await Promise.all(
        ids.map(async (idBuscado) => {
          try {
            const resposta = await api.get(`${rota}/${idBuscado}`);
            return [idBuscado, obterNome(resposta.data.data || resposta.data)];
          } catch {
            return [idBuscado, ""];
          }
        }),
      );
      return Object.fromEntries(pares);
    };

    buscarNomes(idsLocadores, "/locadores", nomeDoLocador).then(setNomesLocadores);
    buscarNomes(idsLocatarios, "/locatarios", nomeDoLocatario).then(setNomesLocatarios);
  }, [imovel, contratos]);

  const nomeLocador = (idLocador) => nomesLocadores[String(idLocador)] || `Locador #${idLocador}`;
  const nomeLocatario = (idLocatario) => nomesLocatarios[String(idLocatario)] || `Locatário #${idLocatario}`;

  const formatarData = (data) => {
    if (!data) return "-";
    return new Date(data).toLocaleDateString("pt-BR", { timeZone: "UTC" });
  };

  const formatarComissao = (comissao) => {
    if (comissao === undefined || comissao === null) return "-";
    return `${(Number(comissao) * 100).toFixed(2).replace(".", ",")}%`;
  };

  const abrirEdicaoContrato = (contrato) => {
    setContratoEmEdicao(contrato);
    setModalContratoAberto(true);
  };

  const handleDesvincularLocatario = async (contrato, idLocatario) => {
    if (!window.confirm(`Desvincular ${nomeLocatario(idLocatario)} deste contrato?`)) return;

    try {
      await api.delete(`/imoveis/contratos/${contrato.id}/locatarios/${idLocatario}`);
      await carregarContratos();
    } catch (erro) {
      console.error("Erro ao desvincular o locatário:", erro);
      alert(mensagemDeErro(erro, "Erro ao desvincular o locatário."));
    }
  };

  const handleDelete = async () => {
    if (window.confirm("Deseja realmente apagar este imóvel?")) {
      try {
        const token = localStorage.getItem("@gesimo:token");
        await api.delete(`/imoveis/${id}`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        navigate('/imoveis');
      } catch (erro) {
        console.error("Erro ao apagar imóvel:", erro);
        alert(mensagemDeErro(erro, "Erro ao apagar o imóvel."));
      }
    }
  };

  const handleHardDelete = async () => {
    if (window.confirm("ATENÇÃO: Deseja apagar este imóvel PERMANENTEMENTE? (Hard Delete)")) {
      try {
        const token = localStorage.getItem("@gesimo:token");
        await api.delete(`/imoveis/${id}/hard`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        navigate('/imoveis');
      } catch (erro) {
        console.error("Erro ao apagar imóvel permanentemente:", erro);
        alert(mensagemDeErro(erro, "Erro ao apagar o imóvel permanentemente."));
      }
    }
  };

  const handleReativar = async () => {
    if (!window.confirm("Reativar este imóvel? Ele voltará a aparecer no catálogo como Disponível.")) return;

    try {
      const token = localStorage.getItem("@gesimo:token");
      const resposta = await api.patch(`/imoveis/${id}/reativar`, {}, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setImovel((prev) => ({ ...prev, ...(resposta.data.data || resposta.data) }));
    } catch (erro) {
      console.error("Erro ao reativar imóvel:", erro);
      alert(mensagemDeErro(erro, "Erro ao reativar o imóvel."));
    }
  };

  const formatarPalavra = (palavra) => {
    if (!palavra) return "";
    return palavra.charAt(0).toUpperCase() + palavra.slice(1).toLowerCase();
  };

  const handleBaixarContrato = async (contrato) => {
    try {
      const { blob, nomeArquivo } = await baixarArquivoContrato(contrato.id);
      baixarBlob(blob, nomeArquivo);
    } catch (erro) {
      console.error("Erro ao baixar o arquivo do contrato:", erro);
      alert(mensagemDeErro(erro, "Erro ao baixar o arquivo do contrato."));
    }
  };

  const alternarAditivosDoContrato = (idContrato) => {
    setIdsContratosExpandidos((idsAtuais) =>
      idsAtuais.includes(idContrato) ? idsAtuais.filter((idAtual) => idAtual !== idContrato) : [...idsAtuais, idContrato],
    );
  };

  const handleBaixarAditivo = async (contrato, aditivo) => {
    try {
      const { blob, nomeArquivo } = await baixarArquivoAditivo(contrato.id, aditivo.id);
      baixarBlob(blob, nomeArquivo);
    } catch (erro) {
      console.error("Erro ao baixar o arquivo do aditivo:", erro);
      alert(mensagemDeErro(erro, "Erro ao baixar o arquivo do aditivo."));
    }
  };

  const abrirCadastroDeAditivo = (contrato) => {
    setAditivoEmEdicao(null);
    setContratoParaAditivo(contrato);
  };

  const abrirEdicaoDeAditivo = (contrato, aditivo) => {
    setAditivoEmEdicao(aditivo);
    setContratoParaAditivo(contrato);
  };

  const fecharModalDeAditivo = () => {
    setContratoParaAditivo(null);
    setAditivoEmEdicao(null);
  };

  const handleAditivoSalvo = (contrato) => {
    fecharModalDeAditivo();
    // Abre a linha de aditivos já mostrando o aditivo salvo.
    setIdsContratosExpandidos((idsAtuais) => (idsAtuais.includes(contrato.id) ? idsAtuais : [...idsAtuais, contrato.id]));
    carregarContratos(); // uma prorrogação muda o "Fim" do contrato, então a tabela inteira é recarregada
  };

  // Executa uma exclusão já confirmada e recarrega os contratos (a vigência do contrato pode mudar
  // ao apagar uma prorrogação, e apagar um contrato muda o status do imóvel).
  const executarExclusao = async (confirmacao, acao, mensagemDeFalha) => {
    if (!window.confirm(confirmacao)) return;

    try {
      await acao();
      await carregarContratos();
    } catch (erro) {
      console.error(mensagemDeFalha, erro);
      alert(mensagemDeErro(erro, mensagemDeFalha));
    }
  };

  const handleApagarContrato = (contrato) =>
    executarExclusao(
      "Deseja realmente apagar este contrato? Ele deixará de aparecer na lista e o imóvel voltará a ficar disponível.",
      () => apagarContrato(contrato.id),
      "Erro ao apagar o contrato.",
    );

  const handleReativarContrato = (contrato) =>
    executarExclusao(
      "Reativar este contrato? Ele voltará ao status que tinha antes de ser apagado (se era ativo, o imóvel volta a ficar alugado).",
      () => reativarContrato(contrato.id),
      "Erro ao reativar o contrato.",
    );

  const handleApagarContratoDefinitivo = (contrato) =>
    executarExclusao(
      "ATENÇÃO: Deseja apagar este contrato PERMANENTEMENTE, junto com seus aditivos e despesas? Esta ação não pode ser desfeita.",
      () => apagarContratoDefinitivo(contrato.id),
      "Erro ao apagar o contrato permanentemente.",
    );

  const handleApagarAditivo = (contrato, aditivo) =>
    executarExclusao(
      "Deseja realmente apagar este aditivo?",
      () => apagarAditivo(contrato.id, aditivo.id),
      "Erro ao apagar o aditivo.",
    );

  const handleApagarAditivoDefinitivo = (contrato, aditivo) =>
    executarExclusao(
      "ATENÇÃO: Deseja apagar este aditivo PERMANENTEMENTE? Esta ação não pode ser desfeita.",
      () => apagarAditivoDefinitivo(contrato.id, aditivo.id),
      "Erro ao apagar o aditivo permanentemente.",
    );

  const handleBaixarComprovante = async (despesa) => {
    try {
      const { blob, nomeArquivo } = await baixarComprovanteDespesa(despesa.id);
      baixarBlob(blob, nomeArquivo);
    } catch (erro) {
      console.error("Erro ao baixar o comprovante:", erro);
      alert(mensagemDeErro(erro, "Erro ao baixar o comprovante."));
    }
  };

  if (carregando)
    return (
      <div className="flex h-full bg-cream items-center justify-center font-sans">
        Carregando...
      </div>
    );
  if (!imovel)
    return (
      <div className="flex h-full bg-cream items-center justify-center font-sans text-red-500">
        Imóvel não encontrado.
      </div>
    );

  const proprietarios = imovel.propriedadeimovel || [];
  const totalPosse = somaPosse(proprietarios);
  const contratoAtivo = contratos.find((c) => c.status === "ATIVO");
  const { rua: ruaImovel, complemento: complementoImovel } = ruaEComplementoDoEndereco(imovel.endereco);

  const filtrosDespesasAtivos = Object.values(filtroDespesas).some((valor) => valor !== "");
  const despesasFiltradas = despesasImovel.filter((despesa) => {
    if (filtroDespesas.dataDe && despesa.dataVencimento.slice(0, 10) < filtroDespesas.dataDe) return false;
    if (filtroDespesas.dataAte && despesa.dataVencimento.slice(0, 10) > filtroDespesas.dataAte) return false;
    if (filtroDespesas.tipo && despesa.tipo !== filtroDespesas.tipo) return false;

    if (filtroDespesas.situacao === "EM_ABERTO" && despesa.status !== "EM_ABERTO") return false;
    if (filtroDespesas.situacao === "PAGA" && !(despesa.status === "PAGA" && despesa.comprovantePagamento)) return false;
    if (filtroDespesas.situacao === "SEM_COMPROVANTE" && !(despesa.status === "PAGA" && !despesa.comprovantePagamento)) return false;

    return true;
  });

  // Independente do filtro em uso: quantas despesas estão PAGAS mas sem comprovante anexado (a
  // pendência "silenciosa" que não se nota de relance numa lista grande) — vira o aviso âmbar acima da tabela.
  const despesasPagasSemComprovante = despesasImovel.filter((d) => d.status === "PAGA" && !d.comprovantePagamento);

  // Locatário só entra por contrato: o imóvel precisa ter proprietários (pra o contrato apontar um
  // deles) e ainda não ter um contrato ATIVO. Achado real: travar isso em "imovel.status ===
  // DISPONIVEL" bloqueava o fluxo de forma pouco intuitiva — um imóvel marcado como ALUGADO no
  // próprio cadastro (sem contrato nenhum ainda) ficava sem jeito de vincular um locatário. O que
  // realmente importa é se já existe um contratoAtivo de verdade, não a flag de status do imóvel.
  // Com contrato ATIVO, o botão passa a vincular um locatário ADICIONAL a esse contrato (contratos
  // alugados por mais de uma pessoa) em vez de ficar bloqueado.
  let motivoSemLocatario = "";
  if (proprietarios.length === 0) {
    motivoSemLocatario = "Vincule ao menos um locador proprietário antes de vincular um locatário.";
  }

  const idsLocatariosDoContratoAtivo = contratoAtivo ? idsDosLocatarios(contratoAtivo) : [];
  const resumoLocatarios =
    idsLocatariosDoContratoAtivo.length === 0
      ? "Não vinculado"
      : idsLocatariosDoContratoAtivo.length === 1
        ? nomeLocatario(idsLocatariosDoContratoAtivo[0])
        : `${nomeLocatario(idsLocatariosDoContratoAtivo[0])} +${idsLocatariosDoContratoAtivo.length - 1}`;

  const abrirVinculoDeLocatario = () => {
    setContratoEmEdicao(null);
    if (contratoAtivo) {
      setModalCoLocatarioAberto(true);
    } else {
      setModalContratoAberto(true);
    }
  };

  const resumoLocadores =
    proprietarios.length === 0
      ? "Não vinculado"
      : proprietarios.length === 1
        ? nomeLocador(proprietarios[0].idLocador)
        : `${nomeLocador(proprietarios[0].idLocador)} +${proprietarios.length - 1}`;

  // Locador do contrato precisa poder ser escolhido entre os proprietários (com nome resolvido) —
  // mesma lista reaproveitada pelo seletor de locador do registro de repasse nesta tela.
  const proprietariosParaContrato = proprietarios.map((p) => ({
    id: p.idLocador,
    nome: nomeLocador(p.idLocador),
    percentual: p.percentualParticipacao,
  }));

  // Imóvel fixo pro ModalRegistrarRepasse quando criado a partir desta aba — só o locador é escolhido.
  const imovelFixoParaRepasse = { id: imovel.id, endereco: enderecoDoImovel(imovel) };

  // Sempre parte da posse atual e deixa uma linha vazia pronta para o novo locador
  const proprietariosIniciaisModal = [
    ...proprietariosParaEstado(proprietarios).map((p) => ({
      ...p,
      nomeLocador: nomesLocadores[String(p.idLocador)] || "",
    })),
    { idLocador: "", nomeLocador: "", percentualParticipacao: "" },
  ];

  return (
    <div className="flex h-full bg-cream overflow-hidden font-sans">
      <Sidebar
        menuAberto={menuAberto}
        setMenuAberto={setMenuAberto}
        nome={nomeUsuario}
      />

      <div className="min-w-0 flex-1 flex flex-col overflow-y-auto">
        <Header nome={nomeUsuario} />

        <main className="p-4 sm:p-6 xl:p-8 max-w-7xl mx-auto w-full flex-1">
          <Breadcrumbs
            itens={[ITEM_DASHBOARD, { label: "Imóveis", path: "/imoveis" }, { label: enderecoDoImovel(imovel) }]}
          />

          <button
            onClick={() => navigate("/imoveis")}
            className="flex items-center gap-2 text-sm text-gray-500 hover:text-gray-800 mb-6 transition-colors"
          >
            <ArrowLeft size={16} /> Voltar para lista
          </button>

          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-8 mb-8">
            <div className="flex justify-between items-start mb-6">
              <div>
                <div className="flex items-center gap-3 mb-2">
                  <h1 className="text-3xl font-bold text-gray-900 tracking-tight">
                    {formatarPalavra(imovel.tipologia)} no{" "}
                    {imovel.endereco?.bairro || "Bairro não informado"}
                  </h1>
                  <Badge variant={imovel.status || "DISPONIVEL"}>
                    {formatarPalavra(imovel.status || "Disponível")}
                  </Badge>
                </div>
                <div className="flex items-center gap-2 text-gray-500 mt-2">
                  <MapPin size={16} />
                  <span>
                    {ruaImovel || "Endereço não informado"},{" "}
                    {imovel.endereco?.numero || "S/N"}
                    {complementoImovel ? ` - ${complementoImovel}` : ""}
                  </span>
                </div>
              </div>
              <div className="flex flex-wrap justify-end gap-3">
                {imovel.idGrupo && (
                  <Button variant="outline" icon={Layers} onClick={() => navigate(`/imoveis/grupos/${imovel.idGrupo}`)}>
                    Ver grupo de imóveis
                  </Button>
                )}
                <Button variant="outline" icon={Calculator} onClick={() => setModalMemoriaAberto(true)}>
                  Gerar Memória de Cálculo
                </Button>
                <Button variant="outline" icon={FileText} onClick={() => setModalInformeAberto(true)}>
                  Gerar Informe de Rendimentos
                </Button>
                <Button
                  variant="secondary"
                  icon={Edit}
                  onClick={() => setModalEdicaoAberto(true)}
                >
                  Editar
                </Button>
                {imovel.status === "INATIVO" ? (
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

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 xl:gap-8 pt-6 border-t border-gray-100">
              <div className="space-y-3 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-500">Tipo</span>
                  <span className="font-medium text-gray-900">
                    {formatarPalavra(imovel.tipologia)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">Metragem</span>
                  <span className="font-medium text-gray-900">
                    {imovel.metragem || "Não informada"}
                  </span>
                </div>
              </div>
              <div className="space-y-3 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-500">Locador</span>
                  <span className="font-medium text-gray-900">{resumoLocadores}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">Locatário</span>
                  <span className="font-medium text-gray-900">
                    {resumoLocatarios}
                  </span>
                </div>
              </div>
              <div className="space-y-3 text-sm bg-gray-50 p-4 rounded-xl">
                <div className="flex justify-between">
                  <span className="text-gray-500">Insc. Bombeiros</span>
                  <span className="font-medium text-gray-900 text-right">
                    {imovel.inscricoesBombeiro?.length > 0
                      ? imovel.inscricoesBombeiro.join(", ")
                      : "N/A"}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">Insc. IPTU</span>
                  <span className="font-medium text-gray-900 text-right">
                    {imovel.inscricoesIPTU?.length > 0
                      ? imovel.inscricoesIPTU.join(", ")
                      : "N/A"}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="border-b border-gray-200 mb-6">
            <nav className="flex gap-8">
              {abas.map((aba) => (
                <button
                  key={aba.id}
                  onClick={() => setAbaAtiva(aba.id)}
                  className={`pb-4 text-sm font-medium transition-colors relative
                    ${abaAtiva === aba.id ? "text-brand-600" : "text-gray-500 hover:text-gray-800"}
                  `}
                >
                  {aba.label}
                  {abaAtiva === aba.id && (
                    <span className="absolute bottom-0 left-0 w-full h-0.5 bg-brand-600 rounded-t-full"></span>
                  )}
                </button>
              ))}
            </nav>
          </div>

          {/* === ABA VISÃO GERAL: posse (locadores) e locatário atual === */}
          {abaAtiva === "visao-geral" && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
                <div className="flex justify-between items-center mb-4">
                  <h2 className="text-lg font-semibold text-gray-900">
                    Proprietários (Posse Partilhada)
                  </h2>
                  <Button variant="primary" icon={UserPlus} onClick={() => setModalPosseAberto(true)}>
                    Vincular locador
                  </Button>
                </div>

                <table className="w-full text-sm text-left">
                  <thead className="text-xs text-gray-500 uppercase bg-gray-50/50 border-b border-gray-100">
                    <tr>
                      <th className="px-4 py-3 font-medium">Locador</th>
                      <th className="px-4 py-3 font-medium text-right">Participação</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {proprietarios.length === 0 ? (
                      <tr>
                        <td colSpan={2} className="px-4 py-4 text-gray-500 italic">
                          Nenhum locador vinculado a este imóvel.
                        </td>
                      </tr>
                    ) : (
                      proprietarios.map((p) => (
                        <tr key={p.id} className="hover:bg-gray-50/50 transition-colors">
                          <td className="px-4 py-3">
                            <button
                              onClick={() => navigate(`/locadores/${p.idLocador}`)}
                              className="text-brand-600 hover:text-brand-800 font-medium"
                            >
                              {nomeLocador(p.idLocador)}
                            </button>
                          </td>
                          <td className="px-4 py-3 text-right text-gray-900 font-medium">
                            {formatarPercentual(p.percentualParticipacao)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>

                {proprietarios.length > 0 && (
                  <div className="mt-3 pt-3 border-t border-gray-100 flex items-center justify-between text-sm">
                    <span className="text-gray-500">Total da posse</span>
                    <span
                      className={`font-bold ${
                        totalPosse === 100 ? "text-green-600" : "text-amber-500"
                      }`}
                    >
                      {formatarPercentual(totalPosse)}
                      {totalPosse < 100 && ` · faltam ${formatarPercentual(100 - totalPosse)}`}
                      {totalPosse === 100 && " · completo"}
                    </span>
                  </div>
                )}
              </div>

              <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
                <div className="flex justify-between items-center mb-4">
                  <h2 className="text-lg font-semibold text-gray-900">Locatário Atual</h2>
                  <span title={motivoSemLocatario}>
                    <Button
                      variant="primary"
                      icon={UserPlus}
                      disabled={Boolean(motivoSemLocatario)}
                      onClick={abrirVinculoDeLocatario}
                    >
                      Vincular locatário
                    </Button>
                  </span>
                </div>

                {motivoSemLocatario && (
                  <p className="text-xs text-gray-500 mb-4">{motivoSemLocatario}</p>
                )}

                {contratoAtivo ? (
                  <div className="space-y-3 text-sm">
                    {idsLocatariosDoContratoAtivo.map((idLocatario, indice) => (
                      <div key={idLocatario} className="flex justify-between items-center">
                        <span className="text-gray-500">{indice === 0 ? "Locatário" : "Co-locatário"}</span>
                        <span className="flex items-center gap-3">
                          <button
                            onClick={() => navigate(`/locatarios/${idLocatario}`)}
                            className="text-brand-600 hover:text-brand-800 font-medium"
                          >
                            {nomeLocatario(idLocatario)}
                          </button>
                          {indice > 0 && (
                            <button
                              onClick={() => handleDesvincularLocatario(contratoAtivo, idLocatario)}
                              className="text-red-600 hover:text-red-800 text-xs font-medium"
                              title="Desvincular este locatário do contrato"
                            >
                              Remover
                            </button>
                          )}
                        </span>
                      </div>
                    ))}
                    <div className="flex justify-between">
                      <span className="text-gray-500">Locador do contrato</span>
                      <span className="font-medium text-gray-900">
                        {nomeLocador(contratoAtivo.idLocador)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-500">Aluguel</span>
                      <span className="font-medium text-gray-900">
                        {Number(contratoAtivo.valorAluguel).toLocaleString("pt-BR", {
                          style: "currency",
                          currency: "BRL",
                        })}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-500">Vigência</span>
                      <span className="font-medium text-gray-900">
                        {formatarData(contratoAtivo.dataInicio)} até {formatarData(contratoAtivo.dataFim)}
                      </span>
                    </div>
                  </div>
                ) : (
                  <p className="text-sm text-gray-500 italic">Nenhum locatário vinculado no momento.</p>
                )}
              </div>
            </div>
          )}

          {/* Área principal das Abas */}
          {(abaAtiva === "contratos" || abaAtiva === "despesas") && (
            <div className="flex gap-6">
              
              {/* === ABA CONTRATOS === */}
              {abaAtiva === "contratos" && (
                <div className="flex-1 bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
                  <div className="flex justify-between items-center mb-6">
                    <h2 className="text-lg font-semibold text-gray-900">
                      {mostrarContratosApagados ? "Contratos Apagados" : "Contratos Ativos"}
                    </h2>
                    <div className="flex items-center gap-3">
                      {isAdmin() && (
                        <Button
                          variant={mostrarContratosApagados ? "primary" : "outline"}
                          icon={mostrarContratosApagados ? FileText : History}
                          onClick={() => setMostrarContratosApagados((atual) => !atual)}
                        >
                          {mostrarContratosApagados ? "Ver contratos ativos" : "Ver contratos apagados"}
                        </Button>
                      )}
                      {!mostrarContratosApagados && (
                        <Button
                          variant="primary"
                          onClick={() => setModalContratoAberto(true)}
                        >
                          + Novo Contrato
                        </Button>
                      )}
                    </div>
                  </div>

                  <div className="overflow-visible">
                    <table className="w-full text-sm text-left">
                      <thead className="text-xs text-gray-500 uppercase bg-gray-50/50 border-b border-gray-100">
                        <tr>
                          <th className="px-4 py-3 font-medium">Nome</th>
                          <th className="px-4 py-3 font-medium">Locador</th>
                          <th className="px-4 py-3 font-medium">Locatário</th>
                          <th className="px-4 py-3 font-medium">Valor Aluguel</th>
                          <th className="px-4 py-3 font-medium">Comissão</th>
                          <th className="px-4 py-3 font-medium">Início</th>
                          <th className="px-4 py-3 font-medium">Fim</th>
                          <th className="px-4 py-3 font-medium">Status</th>
                          <th className="px-4 py-3 font-medium text-right">Ações</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {contratos.length === 0 ? (
                          <tr className="hover:bg-gray-50/50 transition-colors group">
                            <td className="px-4 py-4 flex items-center gap-3" colSpan={9}>
                              <FileText size={18} className="text-gray-400" />
                              <span className="font-medium text-gray-500">
                                Nenhum contrato encontrado...
                              </span>
                            </td>
                          </tr>
                        ) : (
                          contratos.map((contrato) => {
                            const aditivos = contrato.aditivos ?? [];
                            const temAditivos = aditivos.length > 0;
                            const aditivosVisiveis = temAditivos && idsContratosExpandidos.includes(contrato.id);
                            // Sem aditivo: "+" cadastra o primeiro (só em contrato ATIVO). Com aditivos:
                            // ">" expande e "v" recolhe a lista logo abaixo do contrato.
                            const podeCadastrarAditivo = contrato.status === "ATIVO";
                            const contratoApagado = contrato.status === "INATIVO";

                            return (
                            <React.Fragment key={contrato.id}>
                            <tr className="hover:bg-gray-50/50 transition-colors group">
                              <td className="px-4 py-4 text-gray-900 font-medium">
                                <div className="flex items-center gap-3">
                                  {temAditivos ? (
                                    <button
                                      type="button"
                                      onClick={() => alternarAditivosDoContrato(contrato.id)}
                                      className="shrink-0 w-6 h-6 rounded-full bg-brand-600 hover:bg-brand-700 text-white flex items-center justify-center"
                                      title={aditivosVisiveis ? "Ocultar aditivos" : `Mostrar aditivos (${aditivos.length})`}
                                      aria-expanded={aditivosVisiveis}
                                    >
                                      {aditivosVisiveis ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                                    </button>
                                  ) : podeCadastrarAditivo ? (
                                    <button
                                      type="button"
                                      onClick={() => abrirCadastroDeAditivo(contrato)}
                                      className="shrink-0 w-6 h-6 rounded-full bg-brand-600 hover:bg-brand-700 text-white flex items-center justify-center"
                                      title="Cadastrar aditivo"
                                    >
                                      <Plus size={14} />
                                    </button>
                                  ) : (
                                    <span className="shrink-0 w-6 h-6" aria-hidden="true" />
                                  )}
                                  <span>{contrato.nome || `Contrato #${contrato.id}`}</span>
                                </div>
                              </td>
                              <td className="px-4 py-4 text-gray-900">
                                {nomeLocador(contrato.idLocador)}
                              </td>
                              <td className="px-4 py-4 text-gray-900">
                                {idsDosLocatarios(contrato).map((idLocatario) => (
                                  <div key={idLocatario}>{nomeLocatario(idLocatario)}</div>
                                ))}
                              </td>
                              <td className="px-4 py-4 text-gray-900 font-medium">
                                {Number(contrato.valorAluguel).toLocaleString("pt-BR", {
                                  style: "currency",
                                  currency: "BRL",
                                })}
                              </td>
                              <td className="px-4 py-4 text-gray-900">
                                {formatarComissao(contrato.comissao)}
                              </td>
                              <td className="px-4 py-4 text-gray-500">
                                {formatarData(contrato.dataInicio)}
                              </td>
                              <td className="px-4 py-4 text-gray-500">
                                {formatarData(contrato.dataFim)}
                              </td>
                              <td className="px-4 py-4">
                                <Badge variant={contrato.status}>
                                  {formatarPalavra(contrato.status)}
                                </Badge>
                              </td>
                              <td className="px-4 py-4 text-right">
                                <div className="flex items-center justify-end gap-3">
                                  <button
                                    onClick={() => handleBaixarContrato(contrato)}
                                    className="flex items-center gap-1 text-gray-500 hover:text-gray-800 font-medium text-xs"
                                    title="Baixar o PDF digitalizado do contrato"
                                  >
                                    <Download size={13} /> PDF
                                  </button>
                                  <MenuAcoes
                                    opcoes={[
                                      ...(contratoApagado
                                        ? [{ label: "Reativar", icon: RotateCcw, onClick: () => handleReativarContrato(contrato) }]
                                        : [
                                            { label: "Editar", icon: Pencil, onClick: () => abrirEdicaoContrato(contrato) },
                                            { label: "Apagar", icon: Trash2, danger: true, onClick: () => handleApagarContrato(contrato) },
                                          ]),
                                      ...(isAdmin()
                                        ? [{ label: "Apagar DEFINITIVO", icon: AlertTriangle, danger: true, onClick: () => handleApagarContratoDefinitivo(contrato) }]
                                        : []),
                                    ]}
                                  />
                                </div>
                              </td>
                            </tr>
                            {aditivosVisiveis && (
                              <tr className="bg-gray-50/40">
                                <td colSpan={9} className="px-4 py-3 pl-14">
                                  <ul className="space-y-1">
                                    {aditivos.map((aditivo, indice) => (
                                      <li key={aditivo.id} className="flex items-center gap-4 text-sm text-gray-900">
                                        <span className="font-semibold">
                                          Aditivo #{indice + 1} - Início: {formatarData(aditivo.dataInicio)} ; Fim: {formatarData(aditivo.dataFim)}
                                          {aditivo.prorrogacao && (
                                            <span className="ml-2 text-xs font-medium text-brand-700">(prorrogação)</span>
                                          )}
                                        </span>
                                        <button
                                          type="button"
                                          onClick={() => handleBaixarAditivo(contrato, aditivo)}
                                          className="flex items-center gap-1 text-gray-500 hover:text-gray-800 font-medium text-xs"
                                          title="Baixar o PDF do aditivo"
                                        >
                                          <Download size={13} /> PDF
                                        </button>
                                        {!contratoApagado && (
                                          <MenuAcoes
                                            opcoes={[
                                              { label: "Editar", icon: Pencil, onClick: () => abrirEdicaoDeAditivo(contrato, aditivo) },
                                              { label: "Apagar", icon: Trash2, danger: true, onClick: () => handleApagarAditivo(contrato, aditivo) },
                                              ...(isAdmin()
                                                ? [{ label: "Apagar DEFINITIVO", icon: AlertTriangle, danger: true, onClick: () => handleApagarAditivoDefinitivo(contrato, aditivo) }]
                                                : []),
                                            ]}
                                          />
                                        )}
                                      </li>
                                    ))}
                                  </ul>
                                  {podeCadastrarAditivo && (
                                    <button
                                      type="button"
                                      onClick={() => abrirCadastroDeAditivo(contrato)}
                                      className="mt-2 text-brand-600 hover:text-brand-800 font-medium text-xs"
                                    >
                                      + Novo aditivo
                                    </button>
                                  )}
                                </td>
                              </tr>
                            )}
                            </React.Fragment>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* === ABA DESPESAS === */}
              {abaAtiva === "despesas" && (
                <div className="flex-1 bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
                  <div className="flex justify-between items-center mb-6">
                    <h2 className="text-lg font-semibold text-gray-900">
                      Histórico de Despesas
                    </h2>
                    <Button
                      variant="primary"
                      onClick={() => setModalDespesaAberto(true)}
                    >
                      + Nova Despesa
                    </Button>
                  </div>

                  {despesasPagasSemComprovante.length > 0 && (
                    <div className="flex items-center gap-3 mb-4 p-3 rounded-xl border border-amber-200 bg-amber-50 text-amber-800">
                      <AlertTriangle size={20} className="shrink-0" />
                      <p className="text-sm flex-1">
                        {despesasPagasSemComprovante.length === 1
                          ? "Há 1 despesa marcada como paga, mas sem comprovante anexado."
                          : `Há ${despesasPagasSemComprovante.length} despesas marcadas como pagas, mas sem comprovante anexado.`}
                      </p>
                      <button
                        type="button"
                        onClick={() => setFiltroDespesas({ ...FILTRO_DESPESAS_VAZIO, situacao: "SEM_COMPROVANTE" })}
                        className="text-sm font-semibold text-amber-900 hover:text-amber-950 underline underline-offset-2 shrink-0"
                      >
                        Clique aqui para visualizá-las
                      </button>
                    </div>
                  )}

                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4 p-3 bg-gray-50 rounded-xl border border-gray-100">
                    <div>
                      <label className="block text-xs text-gray-500 mb-1">Vencimento de</label>
                      <input
                        type="date"
                        value={filtroDespesas.dataDe}
                        onChange={(e) => setFiltroDespesas((prev) => ({ ...prev, dataDe: e.target.value }))}
                        className="w-full p-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-brand-500 outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-gray-500 mb-1">Vencimento até</label>
                      <input
                        type="date"
                        value={filtroDespesas.dataAte}
                        onChange={(e) => setFiltroDespesas((prev) => ({ ...prev, dataAte: e.target.value }))}
                        className="w-full p-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-brand-500 outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-gray-500 mb-1">Tipo de despesa</label>
                      <select
                        value={filtroDespesas.tipo}
                        onChange={(e) => setFiltroDespesas((prev) => ({ ...prev, tipo: e.target.value }))}
                        className="w-full p-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-brand-500 outline-none bg-white"
                      >
                        <option value="">Todos os tipos</option>
                        {TIPOS_DESPESA.map((t) => (
                          <option key={t.value} value={t.value}>{t.label}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs text-gray-500 mb-1">Situação</label>
                      <select
                        value={filtroDespesas.situacao}
                        onChange={(e) => setFiltroDespesas((prev) => ({ ...prev, situacao: e.target.value }))}
                        className="w-full p-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-brand-500 outline-none bg-white"
                      >
                        <option value="">Todas</option>
                        <option value="EM_ABERTO">Em aberto</option>
                        <option value="PAGA">Pagas</option>
                        <option value="SEM_COMPROVANTE">Pagas sem comprovante</option>
                      </select>
                    </div>
                    {filtrosDespesasAtivos && (
                      <button
                        type="button"
                        onClick={() => setFiltroDespesas(FILTRO_DESPESAS_VAZIO)}
                        className="col-span-2 md:col-span-4 text-left text-xs text-brand-600 hover:text-brand-800 font-medium"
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
                          <th className="px-4 py-3 font-medium">Tipo</th>
                          <th className="px-4 py-3 font-medium">Vencimento</th>
                          <th className="px-4 py-3 font-medium">Valor</th>
                          <th className="px-4 py-3 font-medium">Status</th>
                          <th className="px-4 py-3 font-medium text-right">Ações</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {carregandoDespesas ? (
                          <tr>
                            <td colSpan={6} className="px-4 py-8 text-center text-gray-500">
                              Carregando despesas...
                            </td>
                          </tr>
                        ) : despesasFiltradas.length === 0 ? (
                          <tr className="hover:bg-gray-50/50 transition-colors group">
                            <td className="px-4 py-4 flex items-center gap-3" colSpan={6}>
                              <FileText size={18} className="text-gray-400" />
                              <span className="font-medium text-gray-500">
                                {filtrosDespesasAtivos
                                  ? "Nenhuma despesa encontrada com esses filtros."
                                  : "Nenhuma despesa lançada para este imóvel ainda."}
                              </span>
                            </td>
                          </tr>
                        ) : (
                          despesasFiltradas.map((despesa) => {
                            const quitada = despesa.status === "PAGA" && despesa.temComprovante;
                            const pagaSemComprovante = despesa.status === "PAGA" && !despesa.temComprovante;
                            return (
                              <tr key={despesa.id} className="hover:bg-gray-50/50 transition-colors group">
                                <td className="px-4 py-4 text-gray-900 font-medium">
                                  {despesa.descricao}
                                </td>
                                <td className="px-4 py-4 text-gray-500">
                                  {TIPOS_DESPESA.find((t) => t.value === despesa.tipo)?.label || despesa.tipo}
                                </td>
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
                                      title="Corrigir os dados desta despesa"
                                    >
                                      <Edit size={13} /> Editar
                                    </button>
                                    {quitada && (
                                      <button
                                        onClick={() => handleBaixarComprovante(despesa)}
                                        className="flex items-center gap-1 text-gray-500 hover:text-gray-800 font-medium text-xs"
                                        title="Baixar o comprovante anexado"
                                      >
                                        <Download size={13} /> Comprovante
                                      </button>
                                    )}
                                    {!quitada && (
                                      <button
                                        onClick={() => setDespesaEmLiquidacao(despesa)}
                                        className="text-brand-600 hover:text-brand-800 font-medium text-xs"
                                      >
                                        Anexar comprovante
                                      </button>
                                    )}
                                    {despesa.status === "EM_ABERTO" && (
                                      <button
                                        onClick={() => setDespesaParaExcluir(despesa)}
                                        className="text-red-600 hover:text-red-800 font-medium text-xs"
                                      >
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
                </div>
              )}
            </div>
          )}

          {/* === ABA REPASSES === */}
          {abaAtiva === "repasses" && (
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
              <div className="flex flex-wrap justify-between items-center gap-3 mb-6">
                <h2 className="text-lg font-semibold text-gray-900">Repasses</h2>
                <Button variant="primary" icon={Banknote} onClick={() => setModalRepasseAberto(true)}>
                  Registrar repasse
                </Button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
                <div>
                  <label htmlFor="repasse-imovel-filtro-locador" className="block text-xs text-gray-600 mb-1">Locador</label>
                  <select
                    id="repasse-imovel-filtro-locador"
                    value={filtroRepasseLocador}
                    onChange={(e) => setFiltroRepasseLocador(e.target.value)}
                    className="w-full p-2 border border-gray-300 rounded-lg text-sm bg-white focus:ring-2 focus:ring-brand-500 outline-none"
                  >
                    <option value="">Todos os locadores</option>
                    {proprietariosParaContrato.map((p) => (
                      <option key={p.id} value={String(p.id)}>{p.nome}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="repasse-imovel-filtro-de" className="block text-xs text-gray-600 mb-1">De</label>
                  <input
                    id="repasse-imovel-filtro-de"
                    type="date"
                    value={filtroRepasseDataInicio}
                    onChange={(e) => setFiltroRepasseDataInicio(e.target.value)}
                    className="w-full p-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-brand-500 outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="repasse-imovel-filtro-ate" className="block text-xs text-gray-600 mb-1">Até</label>
                  <input
                    id="repasse-imovel-filtro-ate"
                    type="date"
                    value={filtroRepasseDataFim}
                    onChange={(e) => setFiltroRepasseDataFim(e.target.value)}
                    className="w-full p-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-brand-500 outline-none"
                  />
                </div>
              </div>

              {carregandoRepassesImovel && <p className="text-gray-500">Carregando repasses...</p>}

              {!carregandoRepassesImovel && (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="text-xs text-gray-500 uppercase bg-gray-50/50 border-b border-gray-100">
                      <tr>
                        <th className="px-4 py-3 font-medium">Locador</th>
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
                      {repassesImovel.length === 0 ? (
                        <tr>
                          <td colSpan={10} className="px-4 py-4 text-gray-500 italic">
                            Nenhum repasse registrado{filtroRepasseLocador || filtroRepasseDataInicio || filtroRepasseDataFim ? " para este filtro." : " ainda."}
                          </td>
                        </tr>
                      ) : (
                        repassesImovel.map((repasse) => (
                          <tr key={repasse.id} className="hover:bg-gray-50/50 transition-colors">
                            <td className="px-4 py-4 text-gray-900">{nomeLocador(repasse.idLocador)}</td>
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
                                    onClick={() => handleBaixarComprovanteRepasseImovel(repasse)}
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
                                  onClick={() => excluirRegistroDeRepasseImovel(repasse)}
                                  title="Excluir"
                                  aria-label={`Excluir repasse de ${formatarData(repasse.competencia)}`}
                                  className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-full transition-colors"
                                >
                                  <Trash2 size={16} />
                                </button>
                                {isAdmin() && (
                                  <button
                                    type="button"
                                    onClick={() => excluirRegistroDeRepasseImovelDefinitivamente(repasse)}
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
          )}

        </main>
      </div>

      {/* MODAIS */}
      {modalEdicaoAberto && (
        <ModalContainer
          isOpen={modalEdicaoAberto}
          onClose={() => setModalEdicaoAberto(false)}
          title="Editar Imóvel"
        >
          <FormularioEdicaoImovel
            imovel={imovel}
            onClose={() => setModalEdicaoAberto(false)}
            onSuccess={() => {
              setModalEdicaoAberto(false);
              window.location.reload();
            }}
          />
        </ModalContainer>
      )}

      {modalContratoAberto && (
        <ModalContainer
          isOpen={modalContratoAberto}
          onClose={() => {
            setModalContratoAberto(false);
            setContratoEmEdicao(null);
          }}
          title={contratoEmEdicao ? "Editar Contrato" : "Novo Contrato de Locação"}
        >
          <FormularioContrato
            imovelId={imovel.id}
            imovel={imovel}
            contrato={contratoEmEdicao}
            proprietarios={proprietariosParaContrato}
            nomeLocatario={contratoEmEdicao ? nomeLocatario(contratoEmEdicao.idLocatario) : undefined}
            onClose={() => {
              setModalContratoAberto(false);
              setContratoEmEdicao(null);
            }}
            onSuccess={() => {
              setModalContratoAberto(false);
              setContratoEmEdicao(null);
              window.location.reload();
            }}
          />
        </ModalContainer>
      )}

      {modalCoLocatarioAberto && contratoAtivo && (
        <ModalContainer
          isOpen={modalCoLocatarioAberto}
          onClose={() => setModalCoLocatarioAberto(false)}
          title="Vincular Locatário ao Contrato"
        >
          <FormularioCoLocatario
            contratos={contratos.filter((contrato) => contrato.status === "ATIVO")}
            nomeLocador={nomeLocador}
            onClose={() => setModalCoLocatarioAberto(false)}
            onSuccess={() => {
              setModalCoLocatarioAberto(false);
              carregarContratos();
            }}
          />
        </ModalContainer>
      )}

      {contratoParaAditivo && (
        <ModalContainer
          isOpen={!!contratoParaAditivo}
          onClose={fecharModalDeAditivo}
          title={aditivoEmEdicao ? "Editar Aditivo" : "Novo Aditivo"}
        >
          <FormularioAditivo
            key={aditivoEmEdicao?.id ?? "novo"}
            contrato={contratoParaAditivo}
            aditivo={aditivoEmEdicao}
            onClose={fecharModalDeAditivo}
            onSuccess={() => handleAditivoSalvo(contratoParaAditivo)}
          />
        </ModalContainer>
      )}

      {modalPosseAberto && (
        <ModalContainer
          isOpen={modalPosseAberto}
          onClose={() => setModalPosseAberto(false)}
          title="Vincular locador ao imóvel"
        >
          <EditorPosseImovel
            imovelId={imovel.id}
            proprietariosIniciais={proprietariosIniciaisModal}
            textoConfirmar="Salvar posse"
            onClose={() => setModalPosseAberto(false)}
            onSuccess={() => {
              setModalPosseAberto(false);
              window.location.reload();
            }}
          />
        </ModalContainer>
      )}

      {modalDespesaAberto && (
        <ModalContainer
          isOpen={modalDespesaAberto}
          onClose={() => setModalDespesaAberto(false)}
          title="Nova Despesa"
        >
          <FormularioDespesa
            imovelId={imovel.id}
            contratos={contratos}
            onClose={() => setModalDespesaAberto(false)}
            onSuccess={() => {
              setModalDespesaAberto(false);
              recarregarDespesas();
            }}
          />
        </ModalContainer>
      )}

      {despesaEmEdicao && (
        <ModalContainer
          isOpen
          onClose={() => setDespesaEmEdicao(null)}
          title="Editar despesa"
        >
          <ModalEditarDespesa
            despesa={despesaEmEdicao}
            imovelId={imovel.id}
            onClose={() => setDespesaEmEdicao(null)}
            onSuccess={() => {
              setDespesaEmEdicao(null);
              recarregarDespesas();
            }}
          />
        </ModalContainer>
      )}

      {despesaEmLiquidacao && (
        <ModalContainer
          isOpen
          onClose={() => setDespesaEmLiquidacao(null)}
          title="Registrar pagamento da despesa"
        >
          <FormularioLiquidarDespesa
            despesa={despesaEmLiquidacao}
            onClose={() => setDespesaEmLiquidacao(null)}
            onSuccess={() => {
              setDespesaEmLiquidacao(null);
              recarregarDespesas();
            }}
          />
        </ModalContainer>
      )}

      {despesaParaExcluir && (
        <ModalExcluirDespesa
          despesa={despesaParaExcluir}
          excluindo={excluindoDespesa}
          onCancelar={() => setDespesaParaExcluir(null)}
          onConfirmar={confirmarExclusaoDespesa}
        />
      )}

      {modalMemoriaAberto && (
        <ModalContainer
          isOpen
          onClose={() => modalMemoriaRef.current?.solicitarFechar()}
          title="Gerar Memória de Cálculo"
          largura="max-w-4xl"
        >
          <ModalGerarMemoriaCalculo
            ref={modalMemoriaRef}
            imovelId={imovel.id}
            onClose={() => setModalMemoriaAberto(false)}
            onGerado={recarregarDespesas}
          />
        </ModalContainer>
      )}

      {modalInformeAberto && (
        <ModalContainer
          isOpen
          onClose={() => setModalInformeAberto(false)}
          title="Gerar Informe de Rendimentos"
        >
          <ModalGerarInformeRendimentos
            imovelId={imovel.id}
            proprietarios={proprietariosParaContrato}
            onClose={() => setModalInformeAberto(false)}
            aoVerDespesasSemComprovante={() => {
              setModalInformeAberto(false);
              setAbaAtiva("despesas");
              setFiltroDespesas({ ...FILTRO_DESPESAS_VAZIO, situacao: "SEM_COMPROVANTE" });
            }}
          />
        </ModalContainer>
      )}

      {modalRepasseAberto && (
        <ModalContainer isOpen onClose={() => setModalRepasseAberto(false)} title="Registrar repasse">
          <ModalRegistrarRepasse
            imovelFixo={imovelFixoParaRepasse}
            locadores={proprietariosParaContrato}
            onClose={() => setModalRepasseAberto(false)}
            onSuccess={() => {
              setModalRepasseAberto(false);
              carregarRepassesImovel();
            }}
          />
        </ModalContainer>
      )}

      {repasseEmEdicao && (
        <ModalContainer isOpen onClose={() => setRepasseEmEdicao(null)} title="Editar repasse">
          <ModalRegistrarRepasse
            imovelFixo={imovelFixoParaRepasse}
            locadorNomeFixo={nomeLocador(repasseEmEdicao.idLocador)}
            repasseId={repasseEmEdicao.id}
            valoresIniciais={repasseEmEdicao}
            onClose={() => setRepasseEmEdicao(null)}
            onSuccess={() => {
              setRepasseEmEdicao(null);
              carregarRepassesImovel();
            }}
          />
        </ModalContainer>
      )}
    </div>
  );
}
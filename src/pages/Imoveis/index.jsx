import React, { useState, useEffect, useCallback, useMemo } from "react";
import { useNavigate } from 'react-router-dom';
import { Plus, Home, Eye, Edit2, FileText, Trash2, AlertTriangle, RotateCcw, History, Layers } from "lucide-react";
import Sidebar from "../../components/Sidebar";
import Header from "../../components/Header";
import Footer from "../../components/Footer";
import Badge from "../../components/Badge";
import Button from "../../components/Button";
import DataTable from "../../components/DataTable";
import ModalContainer from "../../components/ModalContainer";
import FormularioImovel from "../../components/Formularios/FormularioImovel";
import FormularioEdicaoImovel from "../../components/Formularios/FormularioEdicaoImovel";
import FormularioGrupo from "../../components/Formularios/FormularioGrupo";
import MenuAcoes from "../../components/MenuAcoes";
import Breadcrumbs from "../../components/Breadcrumbs";
import { ITEM_DASHBOARD } from "../../utils/breadcrumbs";
import { api } from "../../services/api";
import { excluirGrupo, listarGrupos } from "../../services/grupos";
import { correspondeABusca } from "../../utils/busca";
import { ordenarLinhas, useOrdenacao } from "../../utils/ordenacao";

// "valor" ordena pelo número do aluguel do contrato ativo (sem contrato = vazio, vai para o fim) e
// "status" pelo texto do status, já que a célula exibida é um Badge.
const COLUNAS_DA_TABELA = [
  { key: "imovelExibicao", label: "Imóvel" },
  { key: "tipoExibicao", label: "Tipo" },
  { key: "enderecoExibicao", label: "Endereço" },
  {
    key: "valorExibicao",
    label: "Valor",
    valorOrdenacao: (linha) => {
      const valor = linha.contratolocacao?.[0]?.valorAluguel;
      return valor === undefined || valor === null ? null : Number(valor);
    },
  },
  { key: "statusBadge", label: "Status", valorOrdenacao: (linha) => linha.status },
  { key: "acoes", label: "Ações" },
];
import { mensagemDeErro } from "../../utils/erros";
import { formatarMoeda } from "../../utils/formatacao";
import { ruaEComplementoDoEndereco } from "../../utils/posse";
import { isAdmin } from "../../utils/auth";

export default function Imoveis() {
  const navigate = useNavigate();

  const [menuAberto, setMenuAberto] = useState(() => {
    const preferenciaSalva = localStorage.getItem("@gesimo:menuAberto");
    return preferenciaSalva !== null ? JSON.parse(preferenciaSalva) : true;
  });

  const [nomeUsuario, setNomeUsuario] = useState("");
  const [imoveis, setImoveis] = useState([]);
  const [termoBusca, setTermoBusca] = useState("");
  const [paginaAtual, setPaginaAtual] = useState(1);
  const [totalPaginas, setTotalPaginas] = useState(1);
  const [modalAberto, setModalAberto] = useState(false);
  const [imovelEdicao, setImovelEdicao] = useState(null);
  const [mostrarInativados, setMostrarInativados] = useState(false);

  const handleDelete = async (id) => {
    if (window.confirm("Deseja realmente apagar este imóvel?")) {
      try {
        const token = localStorage.getItem("@gesimo:token");
        await api.delete(`/imoveis/${id}`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        carregarImoveis();
      } catch (erro) {
        console.error("Erro ao apagar imóvel:", erro);
        alert(mensagemDeErro(erro, "Erro ao apagar o imóvel."));
      }
    }
  };

  const handleHardDelete = async (id) => {
    if (window.confirm("ATENÇÃO: Deseja apagar este imóvel PERMANENTEMENTE? (Hard Delete)")) {
      try {
        const token = localStorage.getItem("@gesimo:token");
        await api.delete(`/imoveis/${id}/hard`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        carregarImoveis();
      } catch (erro) {
        console.error("Erro ao apagar imóvel permanentemente:", erro);
        alert(mensagemDeErro(erro, "Erro ao apagar o imóvel permanentemente."));
      }
    }
  };

  const handleReativar = async (id) => {
    if (!window.confirm("Reativar este imóvel? Ele voltará a aparecer no catálogo como Disponível.")) return;

    try {
      const token = localStorage.getItem("@gesimo:token");
      await api.patch(`/imoveis/${id}/reativar`, {}, {
        headers: { Authorization: `Bearer ${token}` }
      });
      carregarImoveis();
    } catch (erro) {
      console.error("Erro ao reativar imóvel:", erro);
      alert(mensagemDeErro(erro, "Erro ao reativar o imóvel."));
    }
  };


  const [ordenacao, alternarOrdenacao] = useOrdenacao();

  // Grupos (Beta): agrupamento visual de imóveis. Falha ao carregar não derruba a lista de imóveis:
  // nesse caso os imóveis aparecem soltos.
  const [grupos, setGrupos] = useState([]);
  const [modalGrupoAberto, setModalGrupoAberto] = useState(false);
  const [grupoEmEdicao, setGrupoEmEdicao] = useState(null);

  const carregarGrupos = useCallback(async () => {
    try {
      setGrupos(await listarGrupos());
    } catch (erro) {
      console.error("Erro ao carregar os grupos de imóveis:", erro);
      setGrupos([]);
    }
  }, []);

  useEffect(() => {
    carregarGrupos();
  }, [carregarGrupos]);

  const recarregarImoveisEGrupos = () => {
    carregarImoveis();
    carregarGrupos();
  };

  const fecharModalGrupo = () => {
    setModalGrupoAberto(false);
    setGrupoEmEdicao(null);
  };

  const handleApagarGrupo = async (grupo) => {
    if (!window.confirm(`Apagar o grupo "${grupo.nome}"? Só o grupo é apagado: os imóveis continuam cadastrados, apenas deixam de ser agrupados.`)) return;

    try {
      await excluirGrupo(grupo.id);
      recarregarImoveisEGrupos();
    } catch (erro) {
      console.error("Erro ao apagar o grupo:", erro);
      alert(mensagemDeErro(erro, "Erro ao apagar o grupo."));
    }
  };

  const formatarPalavra = (palavra) => {
    if (!palavra) return "";
    return palavra.charAt(0).toUpperCase() + palavra.slice(1).toLowerCase();
  };

  const carregarImoveis = useCallback(async () => {
    const token = localStorage.getItem("@gesimo:token");
    const filtroStatus = mostrarInativados ? "&status=INATIVO" : "";

    try {
      const resposta = await api.get(`/imoveis?page=${paginaAtual}&limit=10${filtroStatus}`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      const dadosBrutos = resposta.data.data || resposta.data;

      const imoveisFormatados = dadosBrutos.map((imovel) => {
        const bairro = imovel.endereco?.bairro || "";
        // O complemento vem embutido dentro de "rua" (ver utils/posse.js) — separa pra montar
        // "Rua, Número - Complemento" na ordem certa, em vez de colar ", número" depois da rua já
        // com o complemento grudado (dava "Rua - Complemento, Número").
        const { rua, complemento } = ruaEComplementoDoEndereco(imovel.endereco);
        const numero = imovel.endereco?.numero || "S/N";
        const tipoFormatado = formatarPalavra(imovel.tipologia);

        // O valor do aluguel não existe na tabela de imóveis — quem dita o valor vigente é o
        // contrato de locação ATIVO (ver imoveis.service.ts: listarTodos() já traz ele junto).
        // Sem contrato ativo, "R$ 0,00" passaria a impressão errada de que o valor é zero; o certo
        // é deixar claro que não há contrato nenhum ditando um valor.
        const contratoAtivo = imovel.contratolocacao?.[0];
        // Contrato compartilhado: o valor é um só para todos os imóveis do contrato, não o aluguel só deste.
        const valorExibicao = contratoAtivo
          ? `${formatarMoeda(contratoAtivo.valorAluguel)}${contratoAtivo.compartilhado ? " (contrato compartilhado)" : ""}`
          : "Sem contrato ativo";

        return {
          ...imovel,
          imovelExibicao: `${tipoFormatado} ${bairro}`,
          tipoExibicao: tipoFormatado,
          enderecoExibicao: `${rua}, ${numero}${complemento ? ` - ${complemento}` : ""}`,
          valorExibicao,

          statusBadge: (
            <Badge variant={imovel.status}>
              {formatarPalavra(imovel.status)}
            </Badge>
          ),

          acoes: (
            <div className="flex justify-end">
              <MenuAcoes
                opcoes={[
                  {
                    label: 'Visualizar',
                    icon: Eye,
                    atalho: true,
                    onClick: () => navigate(`/imoveis/${imovel.id}`)
                  },
                  {
                    label: 'Editar',
                    icon: Edit2,
                    onClick: () => navigate(`/imoveis/${imovel.id}?edit=true`)
                  },
                  {
                    label: 'Ver contratos',
                    icon: FileText,
                    onClick: () => console.log(`Contratos do imóvel ${imovel.id}`)
                  },
                  ...(imovel.status === "INATIVO"
                    ? (isAdmin() ? [{ label: "Reativar", icon: RotateCcw, onClick: () => handleReativar(imovel.id) }] : [])
                    : [{ label: 'Apagar', icon: Trash2, danger: true, onClick: () => handleDelete(imovel.id) }]),
                  ...(isAdmin() ? [{ label: "Remoção Definitiva", icon: AlertTriangle, danger: true, onClick: () => handleHardDelete(imovel.id) }] : [])
                ]}
              />
            </div>
          ),
        };
      });

      setImoveis(imoveisFormatados);
      setTotalPaginas(resposta.data.meta?.totalPages || 1);
    } catch (erro) {
      console.error("Erro ao carregar imóveis:", erro);
    }
  }, [paginaAtual, navigate, mostrarInativados]);

  useEffect(() => {
    setNomeUsuario(localStorage.getItem("@gesimo:nome") || "Usuário");
    carregarImoveis();
  }, [carregarImoveis]);

  useEffect(() => {
    localStorage.setItem("@gesimo:menuAberto", JSON.stringify(menuAberto));
  }, [menuAberto]);

  // O catálogo já vem completo do servidor, então o filtro roda em memória a cada tecla (sem novas requisições)
  const imoveisFiltrados = useMemo(
    () =>
      imoveis.filter((imovel) =>
        correspondeABusca(termoBusca, [
          imovel.tipoExibicao,
          imovel.endereco?.rua,
          imovel.endereco?.numero,
          imovel.endereco?.complemento,
          imovel.endereco?.bairro,
          imovel.endereco?.cidade,
          imovel.endereco?.estado,
          imovel.endereco?.cep,
          imovel.status,
          imovel.inscricoesIPTU?.join(" "),
          imovel.inscricoesBombeiro?.join(" "),
        ]),
      ),
    [imoveis, termoBusca],
  );

  // Grupos viram linhas com os imóveis dentro ("filhos", na ordem do cadastro, sem reordenar); imóveis
  // sem grupo continuam soltos. Só o nível de cima (grupos + soltos) é ordenado: o nome do grupo
  // entra na coluna "Imóvel" e, nas demais colunas, o grupo não tem valor e fica no fim.
  // Grupos só existem na lista de ativos — os inativados nunca aparecem agrupados.
  const linhasDaTabela = (() => {
    if (mostrarInativados) return ordenarLinhas(imoveisFiltrados, COLUNAS_DA_TABELA, ordenacao, "imovelExibicao");

    const idsDosGrupos = new Set(grupos.map((grupo) => grupo.id));
    const idsQueCasaramComABusca = new Set(imoveisFiltrados.map((imovel) => imovel.id));
    const buscaAtiva = termoBusca.trim() !== "";

    const linhasDeGrupo = grupos
      .map((grupo) => {
        const membros = imoveis.filter((imovel) => imovel.idGrupo === grupo.id);
        const nomeCasou = correspondeABusca(termoBusca, [grupo.nome]);
        // Se o nome do grupo casou com a busca, mostra todos os imóveis dele; senão, só os que casaram.
        const filhos = nomeCasou ? membros : membros.filter((imovel) => idsQueCasaramComABusca.has(imovel.id));

        if (buscaAtiva && !nomeCasou && filhos.length === 0) return null;

        return {
          chaveLinha: `grupo-${grupo.id}`,
          id: grupo.id,
          imovelExibicao: grupo.nome,
          filhos,
          acoes: (
            <div className="flex justify-end">
              <MenuAcoes
                opcoes={[
                  { label: "Visualizar", icon: Eye, atalho: true, onClick: () => navigate(`/imoveis/grupos/${grupo.id}`) },
                  { label: "Editar", icon: Edit2, onClick: () => { setGrupoEmEdicao(grupo); setModalGrupoAberto(true); } },
                  { label: "Apagar", icon: Trash2, danger: true, onClick: () => handleApagarGrupo(grupo) },
                ]}
              />
            </div>
          ),
        };
      })
      .filter(Boolean);

    const imoveisSoltos = imoveisFiltrados.filter((imovel) => !idsDosGrupos.has(imovel.idGrupo));

    return ordenarLinhas([...linhasDeGrupo, ...imoveisSoltos], COLUNAS_DA_TABELA, ordenacao, "imovelExibicao");
  })();

  const botaoNovoImovel = (
    <div className="flex flex-wrap gap-3">
      {!mostrarInativados && (
        <Button variant="outline" icon={Layers} onClick={() => { setGrupoEmEdicao(null); setModalGrupoAberto(true); }}>
          Criar grupo (Beta)
        </Button>
      )}
      <Button variant="primary" icon={Plus} onClick={() => { setImovelEdicao(null); setModalAberto(true); }}>
        Novo Imóvel
      </Button>
    </div>
  );

  return (
    <div className="flex h-full w-full bg-cream overflow-hidden font-sans">
      <Sidebar menuAberto={menuAberto} setMenuAberto={setMenuAberto} nome={nomeUsuario} />

      <div className="min-w-0 flex-1 flex flex-col overflow-y-auto">
        <Header nome={nomeUsuario} />

        <main className="p-4 sm:p-6 xl:p-8 max-w-7xl mx-auto w-full flex-1 flex flex-col">
          <Breadcrumbs itens={[ITEM_DASHBOARD, { label: "Imóveis" }]} />
          <div className="flex flex-wrap items-start justify-between gap-3 mb-1">
            <h1 className="text-3xl font-bold text-gray-900">Imóveis</h1>
            {isAdmin() && (
              <Button
                variant={mostrarInativados ? "primary" : "outline"}
                icon={mostrarInativados ? Home : History}
                onClick={() => { setMostrarInativados((atual) => !atual); setPaginaAtual(1); }}
              >
                {mostrarInativados ? "Ver imóveis ativos" : "Ver inativados"}
              </Button>
            )}
          </div>
          <p className="text-gray-500 text-sm mb-8">
            {mostrarInativados
              ? "Imóveis inativados (exclusão lógica) — reative para voltarem ao catálogo."
              : "Catálogo de imóveis cadastrados"}
          </p>

          <DataTable
            colunas={COLUNAS_DA_TABELA}
            dados={linhasDaTabela}
            ordenacao={ordenacao}
            onOrdenar={alternarOrdenacao}
            paginaAtual={paginaAtual}
            totalPaginas={totalPaginas}
            onPageChange={(nova) => setPaginaAtual(nova)}
            placeholderBusca="Buscar por endereço, bairro, tipo ou status"
            botaoAcao={botaoNovoImovel}
            onSearch={setTermoBusca}
            totalResultados={imoveisFiltrados.length}
            mensagemVazia={
              termoBusca.trim()
                ? `Nenhum imóvel encontrado para "${termoBusca.trim()}".`
                : mostrarInativados
                  ? "Nenhum imóvel inativado."
                  : "Nenhum registro encontrado."
            }
          />
          <Footer />
        </main>
      </div>

      <ModalContainer
        isOpen={modalGrupoAberto}
        onClose={fecharModalGrupo}
        title={grupoEmEdicao ? "Editar grupo (Beta)" : "Criar grupo (Beta)"}
      >
        {modalGrupoAberto && (
          <FormularioGrupo
            grupo={grupoEmEdicao}
            imoveis={imoveis}
            onClose={fecharModalGrupo}
            onSuccess={() => { fecharModalGrupo(); recarregarImoveisEGrupos(); }}
          />
        )}
      </ModalContainer>

      <ModalContainer
        isOpen={modalAberto}
        onClose={() => { setModalAberto(false); setImovelEdicao(null); }}
        title={imovelEdicao ? "Editar Imóvel" : "Novo Imóvel"}
      >
        {imovelEdicao ? (
            <FormularioEdicaoImovel 
                imovel={imovelEdicao} 
                onClose={() => { setModalAberto(false); setImovelEdicao(null); }} 
                onSuccess={() => { carregarImoveis(); setModalAberto(false); }}
            />
        ) : (
            <FormularioImovel 
                onClose={() => setModalAberto(false)} 
                onSuccess={carregarImoveis} 
            />
        )}
      </ModalContainer>
    </div>
  );
}
// src/pages/Locadores/index.jsx
import React, { useState, useEffect, useCallback, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { Plus, Eye, Edit, Trash2, AlertTriangle, RotateCcw, History, Users } from "lucide-react";
import Sidebar from "../../components/Sidebar";
import Header from "../../components/Header";
import Footer from "../../components/Footer";
import Button from "../../components/Button";
import DataTable from "../../components/DataTable";
import ModalContainer from "../../components/ModalContainer"; // Importe o container
import FormularioLocador from "../../components/Formularios/FormularioLocador"; // Importe o formulário
import MenuAcoes from "../../components/MenuAcoes";
import Breadcrumbs from "../../components/Breadcrumbs";
import { ITEM_DASHBOARD } from "../../utils/breadcrumbs";
import { api } from "../../services/api";
import { correspondeABusca } from "../../utils/busca";
import { ordenarLinhas, useOrdenacao } from "../../utils/ordenacao";

// "imoveis" ordena pelo número (null = contagem indisponível, vai para o fim); o texto exibido é "—" nesse caso.
const COLUNAS_DA_TABELA = [
  { key: "nomeExibicao", label: "Nome" },
  { key: "documentoExibicao", label: "CPF/CNPJ" },
  { key: "email", label: "Email" },
  { key: "imoveis", label: "Imóveis", valorOrdenacao: (linha) => linha.quantidadeImoveis },
  { key: "acoes", label: "Ações" },
];
import { mensagemDeErro } from "../../utils/erros";
import { isAdmin } from "../../utils/auth";

export default function Locadores() {
  const [menuAberto, setMenuAberto] = useState(() => {
    const preferenciaSalva = localStorage.getItem("@gesimo:menuAberto");
    return preferenciaSalva !== null ? JSON.parse(preferenciaSalva) : true;
  });

  const [nome, setNome] = useState("");
  const [locadores, setLocadores] = useState([]);
  const [termoBusca, setTermoBusca] = useState("");
  const [paginaAtual, setPaginaAtual] = useState(1);
  const [totalPaginas, setTotalPaginas] = useState(1);
  const navigate = useNavigate();
  
  // 1. Estado para controlar o modal
  const [modalAberto, setModalAberto] = useState(false);
  const [erroExclusao, setErroExclusao] = useState(null);
  const [mostrarInativados, setMostrarInativados] = useState(false);

  const handleDelete = async (id) => {
    if (window.confirm("Deseja realmente apagar este locador?")) {
      setErroExclusao(null);
      try {
        const token = localStorage.getItem("@gesimo:token");
        await api.delete(`/locadores/${id}`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        carregarLocadores();
      } catch (erro) {
        console.error("Erro ao apagar locador:", erro);
        setErroExclusao(mensagemDeErro(erro, "Erro ao apagar o locador."));
      }
    }
  };

  // "Último proprietário" (ver reatribuirRepresentanteSeNecessario, microsservico-imoveis): vem como
  // 400 do backend e precisa aparecer como um aviso claro na tela, não um alert() — por isso vira um
  // banner (erroExclusao) em vez do alert() usado antes aqui.
  const handleHardDelete = async (id) => {
    if (window.confirm("ATENÇÃO: Deseja apagar este locador PERMANENTEMENTE? (Hard Delete)")) {
      setErroExclusao(null);
      try {
        const token = localStorage.getItem("@gesimo:token");
        await api.delete(`/locadores/${id}/hard`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        carregarLocadores();
      } catch (erro) {
        console.error("Erro ao apagar locador permanentemente:", erro);
        setErroExclusao(mensagemDeErro(erro, "Erro ao apagar o locador permanentemente."));
      }
    }
  };

  const handleReativar = async (id) => {
    if (!window.confirm("Reativar este locador?")) return;

    setErroExclusao(null);
    try {
      const token = localStorage.getItem("@gesimo:token");
      await api.patch(`/locadores/${id}/reativar`, {}, {
        headers: { Authorization: `Bearer ${token}` }
      });
      carregarLocadores();
    } catch (erro) {
      console.error("Erro ao reativar locador:", erro);
      setErroExclusao(mensagemDeErro(erro, "Erro ao reativar o locador."));
    }
  };

  const [ordenacao, alternarOrdenacao] = useOrdenacao();

  // Quantidade de imóveis por locador (id -> total). null enquanto carrega ou se a consulta falhar:
  // nesse caso a coluna mostra "—", nunca um "0" que pareceria verdadeiro.
  const [imoveisPorLocador, setImoveisPorLocador] = useState(null);

  useEffect(() => {
    let cancelado = false;

    api
      .get("/imoveis")
      .then((resposta) => {
        if (cancelado) return;
        const imoveis = resposta.data?.data ?? resposta.data ?? [];
        const contagem = {};
        imoveis.forEach((imovel) => {
          (imovel.propriedadeimovel ?? []).forEach((posse) => {
            const idLocador = String(posse.idLocador);
            contagem[idLocador] = (contagem[idLocador] ?? 0) + 1;
          });
        });
        setImoveisPorLocador(contagem);
      })
      .catch((erro) => {
        console.error("Erro ao contar os imóveis dos locadores:", erro);
        if (!cancelado) setImoveisPorLocador(null);
      });

    return () => {
      cancelado = true;
    };
  }, []);

  // 2. Usamos useCallback para que a função possa ser chamada de outros lugares
  const carregarLocadores = useCallback(async () => {
    // Pegamos o token do localStorage
    const token = localStorage.getItem("@gesimo:token");
    const filtroStatus = mostrarInativados ? "&status=INATIVO" : "";

    try {
      // INJETAMOS O TOKEN AQUI NO CABEÇALHO DA REQUISIÇÃO
      const resposta = await api.get(`/locadores?page=${paginaAtual}&limit=10${filtroStatus}`, {
        headers: {
          Authorization: `Bearer ${token}`
        }
      });

      const rawData = resposta.data.data || resposta.data;

      const locadoresComAcoes = rawData.map(locador => ({
        ...locador,
        nomeExibicao: locador.tipoPessoa === "JURIDICA" ? locador.razaoSocial : locador.nome,
        documentoExibicao: locador.tipoPessoa === "JURIDICA" ? locador.cnpj : locador.cpf,
        acoes: (
          <MenuAcoes
            opcoes={[
              { label: "Visualizar", icon: Eye, atalho: true, onClick: () => navigate(`/locadores/${locador.id}`) },
              { label: "Editar", icon: Edit, onClick: () => navigate(`/locadores/${locador.id}?edit=true`) },
              ...(locador.status === "INATIVO"
                ? (isAdmin() ? [{ label: "Reativar", icon: RotateCcw, onClick: () => handleReativar(locador.id) }] : [])
                : [{ label: "Apagar", icon: Trash2, danger: true, onClick: () => handleDelete(locador.id) }]),
              ...(isAdmin() ? [{ label: "Remoção Definitiva", icon: AlertTriangle, danger: true, onClick: () => handleHardDelete(locador.id) }] : [])
            ]}
          />
        )
      }));

      setLocadores(locadoresComAcoes);
      setTotalPaginas(resposta.data.meta?.totalPages || 1);
    } catch (erro) {
      console.error("Erro ao carregar locadores:", erro);
    }
  }, [paginaAtual, mostrarInativados]);

  useEffect(() => {
    setNome(localStorage.getItem("@gesimo:nome") || "Usuário");
    carregarLocadores();
  }, [carregarLocadores]);

  useEffect(() => {
    localStorage.setItem("@gesimo:menuAberto", JSON.stringify(menuAberto));
  }, [menuAberto]);

  const lidarComMudancaDePagina = (novaPagina) => setPaginaAtual(novaPagina);

  // A lista já vem completa do servidor, então o filtro roda em memória a cada tecla (sem novas requisições)
  const locadoresFiltrados = useMemo(
    () =>
      locadores.filter((locador) =>
        correspondeABusca(termoBusca, [
          locador.nomeExibicao,
          locador.nome,
          locador.razaoSocial,
          locador.documentoExibicao,
          locador.email,
        ]),
      ),
    [locadores, termoBusca],
  );

  // Sem ordenação escolhida, a tabela abre em ordem alfabética de nome.
  const locadoresOrdenados = useMemo(() => {
    const comContagem = locadoresFiltrados.map((locador) => {
      const quantidadeImoveis = imoveisPorLocador ? (imoveisPorLocador[String(locador.id)] ?? 0) : null;
      return { ...locador, quantidadeImoveis, imoveis: quantidadeImoveis ?? "—" };
    });
    return ordenarLinhas(comContagem, COLUNAS_DA_TABELA, ordenacao, "nomeExibicao");
  }, [locadoresFiltrados, imoveisPorLocador, ordenacao]);

  const botaoNovoLocador = (
    <Button variant="primary" icon={Plus} onClick={() => setModalAberto(true)}>
      Novo Locador
    </Button>
  );

  return (
    <div className="flex h-full w-full bg-cream overflow-hidden font-sans">
      <Sidebar menuAberto={menuAberto} setMenuAberto={setMenuAberto} nome={nome} />

      <div className="min-w-0 flex-1 flex flex-col overflow-y-auto">
        <Header nome={nome} />

        <main className="p-4 sm:p-6 xl:p-8 max-w-7xl mx-auto w-full flex-1 flex flex-col">
          <Breadcrumbs itens={[ITEM_DASHBOARD, { label: "Locadores" }]} />
          <div className="flex flex-wrap items-start justify-between gap-3 mb-8">
            <div>
              <h1 className="text-3xl font-bold text-gray-900 mb-1 tracking-tight">Locadores</h1>
              <p className="text-gray-500 text-sm">
                {mostrarInativados
                  ? "Locadores inativados (exclusão lógica) — reative para voltarem ao catálogo."
                  : "Gerencie os locadores cadastrados."}
              </p>
            </div>
            {isAdmin() && (
              <Button
                variant={mostrarInativados ? "primary" : "outline"}
                icon={mostrarInativados ? Users : History}
                onClick={() => { setMostrarInativados((atual) => !atual); setPaginaAtual(1); }}
              >
                {mostrarInativados ? "Ver locadores ativos" : "Ver inativados"}
              </Button>
            )}
          </div>

          {erroExclusao && (
            <div className="flex items-start gap-3 p-4 rounded-xl border border-red-200 bg-red-50 text-sm text-red-800 mb-6">
              <AlertTriangle size={20} className="shrink-0 mt-0.5" />
              <p>{erroExclusao}</p>
            </div>
          )}

          <DataTable
            colunas={COLUNAS_DA_TABELA}
            dados={locadoresOrdenados}
            ordenacao={ordenacao}
            onOrdenar={alternarOrdenacao}
            paginaAtual={paginaAtual}
            totalPaginas={totalPaginas}
            onPageChange={lidarComMudancaDePagina}
            placeholderBusca="Buscar por nome, CPF, CNPJ ou e-mail"
            botaoAcao={botaoNovoLocador}
            onSearch={setTermoBusca}
            totalResultados={locadoresFiltrados.length}
            mensagemVazia={
              termoBusca.trim()
                ? `Nenhum locador encontrado para "${termoBusca.trim()}".`
                : mostrarInativados
                  ? "Nenhum locador inativado."
                  : "Nenhum registro encontrado."
            }
          />

          <div className="flex-1"></div>
          <Footer />
        </main>
      </div>

      <ModalContainer
        isOpen={modalAberto}
        onClose={() => setModalAberto(false)}
        title="Novo Locador"
      >
        <FormularioLocador
          onClose={() => setModalAberto(false)}
          onSuccess={() => carregarLocadores()}
        />
      </ModalContainer>
    </div>
  );
}
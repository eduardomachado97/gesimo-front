import React, { useState, useEffect, useCallback, useMemo } from "react";
import { useNavigate } from 'react-router-dom';
import { Plus, Home, Eye, Edit2, FileText, Trash2, AlertTriangle, RotateCcw, History } from "lucide-react";
import Sidebar from "../../components/Sidebar";
import Header from "../../components/Header";
import Footer from "../../components/Footer";
import Badge from "../../components/Badge";
import Button from "../../components/Button";
import DataTable from "../../components/DataTable";
import ModalContainer from "../../components/ModalContainer";
import FormularioImovel from "../../components/Formularios/FormularioImovel";
import FormularioEdicaoImovel from "../../components/Formularios/FormularioEdicaoImovel";
import MenuAcoes from "../../components/MenuAcoes";
import Breadcrumbs from "../../components/Breadcrumbs";
import { ITEM_DASHBOARD } from "../../utils/breadcrumbs";
import { api } from "../../services/api";
import { correspondeABusca } from "../../utils/busca";
import { mensagemDeErro } from "../../utils/erros";
import { formatarMoeda } from "../../utils/formatacao";
import { separarRuaEComplemento } from "../../utils/posse";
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


  // Colunas espelhadas EXATAMENTE como no protótipo image_fb251e.jpg
  const colunasDaTabela = [
    { key: "imovelExibicao", label: "Imóvel" },
    { key: "tipoExibicao", label: "Tipo" },
    { key: "enderecoExibicao", label: "Endereço" },
    { key: "valorExibicao", label: "Valor" },
    { key: "statusBadge", label: "Status" },
    { key: "acoes", label: "Ações" },
  ];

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
        const { rua, complemento } = separarRuaEComplemento(imovel.endereco?.rua);
        const numero = imovel.endereco?.numero || "S/N";
        const tipoFormatado = formatarPalavra(imovel.tipologia);

        // O valor do aluguel não existe na tabela de imóveis — quem dita o valor vigente é o
        // contrato de locação ATIVO (ver imoveis.service.ts: listarTodos() já traz ele junto).
        // Sem contrato ativo, "R$ 0,00" passaria a impressão errada de que o valor é zero; o certo
        // é deixar claro que não há contrato nenhum ditando um valor.
        const contratoAtivo = imovel.contratolocacao?.[0];
        const valorExibicao = contratoAtivo ? formatarMoeda(contratoAtivo.valorAluguel) : "Sem contrato ativo";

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
          imovel.endereco?.bairro,
          imovel.endereco?.cidade,
          imovel.endereco?.estado,
          imovel.endereco?.cep,
          imovel.status,
          imovel.inscricaoIPTU,
          imovel.inscricaoBombeiro,
        ]),
      ),
    [imoveis, termoBusca],
  );

  const botaoNovoImovel = (
    <Button variant="primary" icon={Plus} onClick={() => { setImovelEdicao(null); setModalAberto(true); }}>
      Novo Imóvel
    </Button>
  );

  return (
    <div className="flex h-full w-screen bg-cream overflow-hidden font-sans">
      <Sidebar menuAberto={menuAberto} setMenuAberto={setMenuAberto} nome={nomeUsuario} />

      <div className="flex-1 flex flex-col overflow-y-auto">
        <Header nome={nomeUsuario} />

        <main className="p-8 max-w-7xl mx-auto w-full flex-1 flex flex-col">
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
            colunas={colunasDaTabela}
            dados={imoveisFiltrados}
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
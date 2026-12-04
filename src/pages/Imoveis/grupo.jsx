import React, { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { AlertTriangle, ArrowLeft, Calculator, ChevronDown, ChevronUp, Edit, FileText, Info, MapPin, Receipt, Trash2, XCircle } from "lucide-react";
import Sidebar from "../../components/Sidebar";
import Header from "../../components/Header";
import Badge from "../../components/Badge";
import Button from "../../components/Button";
import ModalContainer from "../../components/ModalContainer";
import Breadcrumbs from "../../components/Breadcrumbs";
import FormularioGrupo from "../../components/Formularios/FormularioGrupo";
import FormularioDespesaGrupo from "../../components/Formularios/FormularioDespesaGrupo";
import ModalGerarReciboGrupo from "../../components/Formularios/ModalGerarReciboGrupo";
import ModalGerarMemoriaGrupo from "../../components/Formularios/ModalGerarMemoriaGrupo";
import ModalEncerrarOuApagarGrupo from "../../components/Formularios/ModalEncerrarOuApagarGrupo";
import ModalContratosDuplicados from "../../components/Formularios/ModalContratosDuplicados";
import SecaoContratosDoGrupo from "../../components/SecaoContratosDoGrupo";
import SecaoDespesasDoGrupo from "../../components/SecaoDespesasDoGrupo";
import SecaoRepassesDoGrupo from "../../components/SecaoRepassesDoGrupo";
import { ITEM_DASHBOARD } from "../../utils/breadcrumbs";
import { api } from "../../services/api";
import { buscarGrupo } from "../../services/grupos";
import { haSuspeitaNaoDecidida, manterConjuntosSeparados } from "../../utils/contratosDuplicados";
import { enderecoDoImovel, mensagemDeErro } from "../../utils/posse";

const ABAS = [
  { id: "visao-geral", label: "Visão geral" },
  { id: "contratos", label: "Contratos" },
  { id: "despesas", label: "Despesas" },
  { id: "repasses", label: "Repasses" },
];

const MAXIMO_DE_ENDERECOS_NO_CABECALHO = 3;
const IMOVEIS_VISIVEIS_POR_PADRAO = 2;

const formatarPalavra = (palavra) => (palavra ? palavra.charAt(0).toUpperCase() + palavra.slice(1).toLowerCase() : "");

const listaOuNaoSeAplica = (numeros) => (numeros?.length > 0 ? numeros.join(", ") : "N/A");

function Linha({ rotulo, valor }) {
  return (
    <div className="flex justify-between gap-4">
      <span className="text-gray-500">{rotulo}</span>
      <span className="font-medium text-gray-900 text-right">{valor}</span>
    </div>
  );
}

// Página de um grupo de imóveis (Beta): os imóveis agrupados, os contratos ativos que os cobrem e as ações do
// mês (memória de cálculo do grupo, despesa comum às lojas). Cada contrato continua independente do grupo.
export default function DetalhesGrupo() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [grupo, setGrupo] = useState(null);
  const [carregando, setCarregando] = useState(true);
  const [mostrarTodos, setMostrarTodos] = useState(false);
  const [abaAtiva, setAbaAtiva] = useState("visao-geral");
  // Muda quando uma despesa é lançada pelo botão do grupo, para a aba Despesas recarregar a lista
  const [versaoDespesas, setVersaoDespesas] = useState(0);
  const [imoveisParaEdicao, setImoveisParaEdicao] = useState(null);
  // Qual janela está aberta: "memoria" | "recibo" | "despesa" | "encerrar" | "apagar" | "duplicados" | null
  const [janelaAberta, setJanelaAberta] = useState(null);
  const [nomeUsuario, setNomeUsuario] = useState("");
  const [menuAberto, setMenuAberto] = useState(() => {
    const preferenciaSalva = localStorage.getItem("@gesimo:menuAberto");
    return preferenciaSalva !== null ? JSON.parse(preferenciaSalva) : true;
  });

  useEffect(() => {
    setNomeUsuario(localStorage.getItem("@gesimo:nome") || "Usuário");
  }, []);

  useEffect(() => {
    localStorage.setItem("@gesimo:menuAberto", JSON.stringify(menuAberto));
  }, [menuAberto]);

  // O aviso de contratos duplicados abre sozinho UMA vez por visita e só se houver suspeita que o usuário ainda não
  // decidiu "manter separada" neste computador; depois fica o botão "Revisar" no alerta
  const avisoDeDuplicadosJaAbriu = useRef(false);

  const carregarGrupo = useCallback(async () => {
    try {
      const grupoCarregado = await buscarGrupo(id);
      setGrupo(grupoCarregado);

      if (!avisoDeDuplicadosJaAbriu.current && haSuspeitaNaoDecidida(id, grupoCarregado.contratosPossivelmenteDuplicados)) {
        avisoDeDuplicadosJaAbriu.current = true;
        setJanelaAberta("duplicados");
      }
    } catch (erro) {
      console.error("Erro ao carregar o grupo:", erro);
      setGrupo(null);
    } finally {
      setCarregando(false);
    }
  }, [id]);

  useEffect(() => {
    carregarGrupo();
  }, [carregarGrupo]);

  // O formulário de edição precisa de todos os imóveis ativos (para escolher quem entra no grupo).
  const abrirEdicao = async () => {
    try {
      const resposta = await api.get("/imoveis");
      setImoveisParaEdicao(resposta.data?.data ?? resposta.data ?? []);
    } catch (erro) {
      console.error("Erro ao carregar os imóveis:", erro);
      alert(mensagemDeErro(erro, "Erro ao carregar os imóveis para edição."));
    }
  };

  if (carregando) {
    return <div className="flex h-full bg-cream items-center justify-center font-sans">Carregando...</div>;
  }

  if (!grupo) {
    return <div className="flex h-full bg-cream items-center justify-center font-sans text-red-500">Grupo não encontrado.</div>;
  }

  const imoveis = grupo.imoveis;
  const temContratosPossivelmenteDuplicados = grupo.contratosPossivelmenteDuplicados?.length > 0;
  // Imóveis do grupo que têm contrato ativo (só eles recebem despesa do grupo)
  const idsComContrato = [...new Set(grupo.contratosAtivos.flatMap((contrato) => contrato.idsImoveis))].filter((idImovel) =>
    imoveis.some((imovel) => imovel.id === idImovel),
  );
  const enderecosNoCabecalho = imoveis.slice(0, MAXIMO_DE_ENDERECOS_NO_CABECALHO).map(enderecoDoImovel);
  const enderecosOcultos = imoveis.length - enderecosNoCabecalho.length;
  const imoveisExibidos = mostrarTodos ? imoveis : imoveis.slice(0, IMOVEIS_VISIVEIS_POR_PADRAO);
  const imoveisEscondidos = imoveis.length - IMOVEIS_VISIVEIS_POR_PADRAO;

  return (
    <div className="flex h-full bg-cream overflow-hidden font-sans">
      <Sidebar menuAberto={menuAberto} setMenuAberto={setMenuAberto} nome={nomeUsuario} />

      <div className="min-w-0 flex-1 flex flex-col overflow-y-auto">
        <Header nome={nomeUsuario} />

        <main className="p-4 sm:p-6 xl:p-8 max-w-7xl mx-auto w-full flex-1">
          <Breadcrumbs itens={[ITEM_DASHBOARD, { label: "Imóveis", path: "/imoveis" }, { label: grupo.nome }]} />

          <button
            onClick={() => navigate("/imoveis")}
            className="flex items-center gap-2 text-sm text-gray-500 hover:text-gray-800 mb-6 transition-colors"
          >
            <ArrowLeft size={16} /> Voltar para lista
          </button>

          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-8 mb-6">
            <div className="flex flex-col gap-6">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-3 mb-2">
                  <h1 className="text-3xl font-bold text-gray-900 tracking-tight break-words min-w-0">{grupo.nome}</h1>
                  <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-amber-100 text-amber-700 border border-amber-200">
                    Beta
                  </span>
                </div>

                <div className="flex items-start gap-2 text-gray-500 mt-2">
                  <MapPin size={16} className="mt-1 shrink-0" />
                  {imoveis.length === 0 ? (
                    <span>Nenhum imóvel neste grupo.</span>
                  ) : (
                    <span>
                      {enderecosNoCabecalho.join("  •  ")}
                      {enderecosOcultos > 0 && <span className="ml-2 font-medium text-gray-700">+{enderecosOcultos}</span>}
                    </span>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap gap-3">
                <Button variant="primary" icon={Calculator} onClick={() => setJanelaAberta("memoria")}>
                  Memória de cálculo
                </Button>
                <Button variant="outline" icon={FileText} onClick={() => setJanelaAberta("recibo")} disabled={idsComContrato.length === 0}>
                  Prestação de contas
                </Button>
                <Button variant="outline" icon={Receipt} onClick={() => setJanelaAberta("despesa")} disabled={idsComContrato.length === 0}>
                  Lançar despesa do grupo
                </Button>
                <Button variant="secondary" icon={Edit} onClick={abrirEdicao}>
                  Editar
                </Button>
                <Button variant="outline" icon={XCircle} onClick={() => setJanelaAberta("encerrar")} disabled={grupo.contratosAtivos.length === 0}>
                  Encerrar contratos
                </Button>
                <Button
                  variant="primary"
                  icon={Trash2}
                  onClick={() => setJanelaAberta("apagar")}
                  className="bg-red-600 hover:bg-red-700 text-white border-none"
                >
                  Apagar grupo
                </Button>
              </div>
            </div>
          </div>

          <div className="flex items-start gap-3 p-4 rounded-xl border border-amber-200 bg-amber-50 text-sm text-amber-800 mb-6">
            <Info size={18} className="shrink-0 mt-0.5" />
            <p>
              Grupos estão em fase Beta. O grupo reúne a memória de cálculo do mês num só documento; contratos, despesas
              e recibos continuam sendo de cada imóvel (ou de cada contrato, quando ele cobre várias lojas).
            </p>
          </div>

          {temContratosPossivelmenteDuplicados && (
            <div className="flex items-start gap-3 p-4 rounded-xl border border-amber-300 bg-amber-50 text-sm text-amber-900 mb-6">
              <AlertTriangle size={18} className="shrink-0 mt-0.5" />
              <p className="flex-1">
                Há lojas deste grupo com contratos separados do mesmo locatário. Se for o mesmo contrato lançado em cada loja, o aluguel
                será somado mais de uma vez na memória de cálculo.
              </p>
              <button
                type="button"
                onClick={() => setJanelaAberta("duplicados")}
                className="shrink-0 font-semibold text-amber-900 underline hover:text-amber-700"
              >
                Revisar
              </button>
            </div>
          )}

          <div className="border-b border-gray-200 mb-6">
            <nav className="flex gap-8 overflow-x-auto">
              {ABAS.map((aba) => (
                <button
                  key={aba.id}
                  onClick={() => setAbaAtiva(aba.id)}
                  className={`pb-4 text-sm font-medium transition-colors relative whitespace-nowrap ${abaAtiva === aba.id ? "text-brand-600" : "text-gray-500 hover:text-gray-800"}`}
                >
                  {aba.label}
                  {abaAtiva === aba.id && <span className="absolute bottom-0 left-0 w-full h-0.5 bg-brand-600 rounded-t-full"></span>}
                </button>
              ))}
            </nav>
          </div>

          {abaAtiva === "visao-geral" && (
            <>
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
              {imoveis.length === 0 ? (
                <p className="text-sm text-gray-500 italic">
                  Este grupo ainda não tem imóveis. Use Editar para adicionar.
                </p>
              ) : (
                <div className="divide-y divide-gray-100">
                  {imoveisExibidos.map((imovel) => (
                    <div key={imovel.id} className="py-5 first:pt-0 last:pb-0">
                      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                        <div className="flex items-center gap-3">
                          <h2 className="text-lg font-semibold text-gray-900">
                            {formatarPalavra(imovel.tipologia)} no {imovel.endereco?.bairro || "bairro não informado"}
                          </h2>
                          <Badge variant={imovel.status}>{formatarPalavra(imovel.status)}</Badge>
                        </div>
                        <button
                          onClick={() => navigate(`/imoveis/${imovel.id}`)}
                          className="text-sm font-medium text-brand-600 hover:text-brand-800"
                        >
                          Abrir imóvel
                        </button>
                      </div>
  
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-sm">
                        <div className="space-y-3">
                          <Linha rotulo="Endereço" valor={enderecoDoImovel(imovel)} />
                          <Linha rotulo="Tipo" valor={formatarPalavra(imovel.tipologia)} />
                        </div>
                        <div className="space-y-3">
                          <Linha rotulo="Classificação" valor={formatarPalavra(imovel.classificacao) || "N/A"} />
                          <Linha rotulo="Metragem" valor={imovel.metragem || "Não informada"} />
                        </div>
                        <div className="space-y-3 bg-gray-50 p-4 rounded-xl">
                          <Linha rotulo="Insc. Bombeiros" valor={listaOuNaoSeAplica(imovel.inscricoesBombeiro)} />
                          <Linha rotulo="Insc. IPTU" valor={listaOuNaoSeAplica(imovel.inscricoesIPTU)} />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
  
            {imoveisEscondidos > 0 && (
              <button
                onClick={() => setMostrarTodos((atual) => !atual)}
                className="mt-4 mx-auto flex items-center gap-1 text-sm font-semibold text-brand-600 hover:text-brand-800"
              >
                {mostrarTodos ? (
                  <>
                    Ver menos <ChevronUp size={16} />
                  </>
                ) : (
                  <>
                    Ver mais ({imoveisEscondidos}) <ChevronDown size={16} />
                  </>
                )}
              </button>
            )}
            </>
          )}

          {abaAtiva === "contratos" && <SecaoContratosDoGrupo grupo={grupo} onAtualizar={carregarGrupo} />}

          {abaAtiva === "despesas" && (
            <SecaoDespesasDoGrupo grupo={grupo} versao={versaoDespesas} onNovaDespesa={() => setJanelaAberta("despesa")} />
          )}

          {abaAtiva === "repasses" && <SecaoRepassesDoGrupo grupo={grupo} />}
        </main>
      </div>

      <ModalContainer isOpen={janelaAberta === "duplicados"} onClose={() => setJanelaAberta(null)} title="Contratos possivelmente duplicados" largura="max-w-3xl">
        {janelaAberta === "duplicados" && temContratosPossivelmenteDuplicados && (
          <ModalContratosDuplicados
            grupo={grupo}
            onClose={() => setJanelaAberta(null)}
            onManterSeparados={() => {
              manterConjuntosSeparados(id, grupo.contratosPossivelmenteDuplicados);
              setJanelaAberta(null);
            }}
            onUnificado={async () => {
              // Recarrega o grupo: se não restar nenhuma suspeita, fecha; senão segue para o próximo conjunto
              const grupoAtualizado = await buscarGrupo(id);
              setGrupo(grupoAtualizado);
              if (!(grupoAtualizado.contratosPossivelmenteDuplicados?.length > 0)) setJanelaAberta(null);
            }}
          />
        )}
      </ModalContainer>

      <ModalContainer isOpen={janelaAberta === "memoria"} onClose={() => setJanelaAberta(null)} title="Gerar memória de cálculo do grupo" largura="max-w-4xl">
        {janelaAberta === "memoria" && <ModalGerarMemoriaGrupo grupoId={grupo.id} onClose={() => setJanelaAberta(null)} onGerado={carregarGrupo} />}
      </ModalContainer>

      <ModalContainer isOpen={janelaAberta === "recibo"} onClose={() => setJanelaAberta(null)} title="Prestação de contas do grupo (locador)">
        {janelaAberta === "recibo" && <ModalGerarReciboGrupo grupoId={grupo.id} onClose={() => setJanelaAberta(null)} />}
      </ModalContainer>

      <ModalContainer isOpen={janelaAberta === "despesa"} onClose={() => setJanelaAberta(null)} title="Lançar despesa do grupo">
        {janelaAberta === "despesa" && (
          <FormularioDespesaGrupo
            grupoId={grupo.id}
            imoveis={imoveis}
            idsComContrato={idsComContrato}
            onClose={() => setJanelaAberta(null)}
            onSuccess={() => {
              setJanelaAberta(null);
              setAbaAtiva("despesas");
              setVersaoDespesas((atual) => atual + 1);
            }}
          />
        )}
      </ModalContainer>

      <ModalContainer
        isOpen={janelaAberta === "encerrar" || janelaAberta === "apagar"}
        onClose={() => setJanelaAberta(null)}
        title={janelaAberta === "apagar" ? "Apagar grupo" : "Encerrar contratos do grupo"}
      >
        {(janelaAberta === "encerrar" || janelaAberta === "apagar") && (
          <ModalEncerrarOuApagarGrupo
            modo={janelaAberta}
            grupo={grupo}
            onClose={() => setJanelaAberta(null)}
            onSuccess={() => {
              if (janelaAberta === "apagar") {
                navigate("/imoveis");
              } else {
                setJanelaAberta(null);
                carregarGrupo();
              }
            }}
          />
        )}
      </ModalContainer>

      <ModalContainer isOpen={imoveisParaEdicao !== null} onClose={() => setImoveisParaEdicao(null)} title="Editar grupo (Beta)">
        {imoveisParaEdicao !== null && (
          <FormularioGrupo
            grupo={{ id: grupo.id, nome: grupo.nome, idsImoveis: imoveis.map((imovel) => imovel.id) }}
            imoveis={imoveisParaEdicao}
            onClose={() => setImoveisParaEdicao(null)}
            onSuccess={() => {
              setImoveisParaEdicao(null);
              carregarGrupo();
            }}
          />
        )}
      </ModalContainer>
    </div>
  );
}

import React, { useState, useEffect } from "react";
import { api } from "../../services/api";
import Button from "../Button";
import CampoDecimal from "../CampoDecimal";
import CampoValorMonetario from "../CampoValorMonetario";
import { Search } from "lucide-react";
import { enderecoDoImovel, mensagemDeErro, nomeDoLocador, nomeDoLocatario, formatarPercentual } from "../../utils/posse";
import { formatarData, hojeIso } from "../../utils/formatacao";

const MESES_POR_PERIODICIDADE = { MENSAL: 1, SEMESTRAL: 6, ANUAL: 12 };

const NOMES_DOS_MESES = [
  "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
  "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro",
];

// Soma `quantidadeMeses` a um "YYYY-MM" e devolve outro "YYYY-MM" (sem lib de datas: é só
// aritmética de ano/mês, convertendo pra um total de meses e voltando).
function somarMeses(anoMes, quantidadeMeses) {
  if (!anoMes) return "";
  const [anoStr, mesStr] = anoMes.split("-");
  const totalMeses = Number(anoStr) * 12 + (Number(mesStr) - 1) + quantidadeMeses;
  const anoResultado = Math.floor(totalMeses / 12);
  const mesResultado = (totalMeses % 12) + 1;
  return `${anoResultado}-${String(mesResultado).padStart(2, "0")}`;
}

// Mesma ideia de somarMeses, mas preservando o DIA (usado pra calcular a Data Fim a partir da Data
// Início + um prazo em meses, ex. 30/60) — sem lib de datas, e sem passar por "new Date(iso)" pra
// evitar o fuso horário (isso já mostrou o dia errado em outro lugar do sistema). O dia é clipado
// pro último dia válido do mês de destino (ex.: 31/jan + 1 mês vira o último dia de fevereiro, não
// "31 de fevereiro").
function somarMesesComDia(dataIso, quantidadeMeses) {
  if (!dataIso) return "";
  const [anoStr, mesStr, diaStr] = dataIso.split("-");
  const totalMeses = Number(anoStr) * 12 + (Number(mesStr) - 1) + quantidadeMeses;
  const anoResultado = Math.floor(totalMeses / 12);
  const mesResultado = (totalMeses % 12) + 1;
  const ultimoDiaDoMesResultado = new Date(anoResultado, mesResultado, 0).getDate();
  const diaResultado = Math.min(Number(diaStr), ultimoDiaDoMesResultado);
  return `${anoResultado}-${String(mesResultado).padStart(2, "0")}-${String(diaResultado).padStart(2, "0")}`;
}

// 60 meses para Comercial, 30 para Residencial — e também o fallback pra Rural/Industrial/
// classificação ausente, que o pedido original não cobriu explicitamente.
function prazoPadraoPorClassificacao(classificacao) {
  return classificacao === "COMERCIAL" ? "60" : "30";
}

// Proprietário de maior percentual de participação (desempate alfabético pelo nome — aqui, ao
// contrário do backend, os nomes já estão disponíveis, então o desempate pedido é literal). Usado
// como palpite automático de quem representa o contrato quando o imóvel tem posse partilhada — ver
// "Múltiplos proprietários" no campo de Locador abaixo.
function maiorProprietarioPorPercentual(proprietarios) {
  if (proprietarios.length === 0) return null;
  return [...proprietarios].sort((a, b) => {
    const diferenca = Number(b.percentual) - Number(a.percentual);
    if (diferenca !== 0) return diferenca;
    return (a.nome || "").localeCompare(b.nome || "");
  })[0];
}

// Só pra ANUAL (único caso em que "sempre o mesmo mês, independente do ano" é realmente verdade —
// SEMESTRAL alterna entre dois meses por ano, MENSAL muda todo mês): deriva um ano pra um mês de
// reajuste escolhido manualmente quando ainda não existe nenhum valor prévio de onde herdar o ano
// (ex.: contrato antigo editado que nunca teve dataReajuste). Pega a ocorrência mais próxima do mês
// escolhido que fique a pelo menos 12 meses de distância da Data Início — mesmo intervalo mínimo que
// a sugestão automática (dataInicio + 12 meses) já respeita, pra nunca cair no mesmo ano do início.
function anoParaPrimeiroReajusteAnual(dataInicioIso, mesEscolhido) {
  if (!dataInicioIso) return "";
  const anoInicio = Number(dataInicioIso.slice(0, 4));
  const mesInicio = Number(dataInicioIso.slice(5, 7));
  const ano = anoInicio + 1 + (mesEscolhido < mesInicio ? 1 : 0);
  return String(ano);
}

// ==========================================
// SUBCOMPONENTE: BUSCADOR COM FILTRO LOCAL
// ==========================================
export const BuscadorPessoa = ({ label, placeholder, endpoint, obterNome, onSelecionar }) => {
  const [busca, setBusca] = useState("");
  const [todosDados, setTodosDados] = useState([]); // Guarda a lista inteira do banco
  const [resultados, setResultados] = useState([]); // Guarda apenas os filtrados
  const [selecionado, setSelecionado] = useState(null);
  const [foco, setFoco] = useState(false);

  // 1. Busca TODOS os registros UMA única vez quando o componente carrega
  useEffect(() => {
    const buscarTodos = async () => {
      try {
        const token = localStorage.getItem("@gesimo:token");
        const resposta = await api.get(endpoint, {
          headers: { Authorization: `Bearer ${token}` },
        });

        // Garante que é um array
        const dados = resposta.data.data || resposta.data || [];

        // 👇 ADICIONE ESTA LINHA PARA INVESTIGARMOS 👇
        console.log(`🕵️ Dados recebidos da rota ${endpoint}:`, dados);

        setTodosDados(dados);
      } catch (erro) {
        console.error(`Erro ao buscar dados de ${endpoint}:`, erro);
      }
    };

    buscarTodos();
  }, [endpoint]);

  // 2. Filtra localmente via JavaScript sempre que a pessoa digitar algo
  useEffect(() => {
    if (busca.length < 1) {
      setResultados([]);
      return;
    }

    const termoBusca = busca.toLowerCase();

    // Filtra a lista completa que está na memória
    const filtrados = todosDados.filter(
      (pessoa) => obterNome(pessoa).toLowerCase().includes(termoBusca),
    );

    setResultados(filtrados);
  }, [busca, todosDados]);

  const handleSelecionar = (pessoa) => {
    setSelecionado(pessoa);
    setBusca(obterNome(pessoa));
    setFoco(false);
    onSelecionar(pessoa.id); // Envia o ID para o formulário pai
  };

  return (
    <div className="relative">
      <label className="block text-sm text-gray-700 mb-1">{label}</label>
      <div className="relative">
        <input
          type="text"
          value={selecionado ? obterNome(selecionado) : busca}
          onChange={(e) => {
            setBusca(e.target.value);
            setSelecionado(null); // Limpa a seleção se o usuário voltar a digitar
            onSelecionar("");
          }}
          onFocus={() => setFoco(true)}
          onBlur={() => setTimeout(() => setFoco(false), 200)} // Delay para dar tempo de clicar na lista
          placeholder={placeholder}
          className="w-full p-2 pl-9 border border-gray-300 rounded-lg focus:ring-2 focus:ring-brand-500 outline-none"
        />
        <Search size={16} className="absolute left-3 top-3 text-gray-400" />
      </div>

      {/* Dropdown de Resultados */}
      {foco && resultados.length > 0 && !selecionado && (
        <ul className="absolute z-10 w-full mt-1 bg-white border border-gray-200 rounded-lg shadow-lg max-h-48 overflow-y-auto">
          {resultados.map((pessoa) => (
            <li
              key={pessoa.id}
              onClick={() => handleSelecionar(pessoa)}
              className="p-2 hover:bg-brand-50 cursor-pointer text-sm text-gray-700 border-b border-gray-50 last:border-0"
            >
              {obterNome(pessoa)}{" "}
              <span className="text-gray-400 text-xs ml-2">
                (ID: {pessoa.id})
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

// ==========================================
// FORMULÁRIO PRINCIPAL
// ==========================================
// "imovel": objeto do imóvel (endereço etc.), usado só para sugerir o nome do contrato na criação
// ("Contrato <endereço do imóvel>") — o usuário pode trocar livremente antes de salvar.
// "proprietarios": [{ id, nome, percentual }] do imóvel. Quando informado, o locador do contrato
// só pode ser um deles (regra validada também no backend).
// "locatarioFixo": { id, nome } quando o contrato é aberto a partir da tela de um locatário.
// "nomeLocatario": nome já resolvido do locatário do contrato (em modoEdicao) — o backend não inclui
// essa relação, então quem chama precisa resolver o nome à parte (ver Imoveis/detalhes.jsx).
export default function FormularioContrato({ imovelId, imovel, contrato, proprietarios = [], locatarioFixo, nomeLocatario, onClose, onSuccess }) {
  const modoEdicao = Boolean(contrato);
  // Contrato compartilhado: um contrato (e um aluguel só) cobrindo mais de um imóvel. Só na criação; depois, as lojas
  // entram e saem do contrato pela página do grupo.
  const [imoveisDisponiveis, setImoveisDisponiveis] = useState([]);
  const [idsImoveisAdicionais, setIdsImoveisAdicionais] = useState([]);
  const restringirLocador = !modoEdicao && proprietarios.length > 0;
  // Em modoEdicao, só contratos ATIVOS podem ter o representante trocado (mesma regra do backend
  // pra atualizarDados — ver ContratosService.atualizarDados).
  const podeEditarLocador = modoEdicao ? contrato.status === "ATIVO" : true;

  const maiorProprietario = maiorProprietarioPorPercentual(proprietarios);

  const [formData, setFormData] = useState({
    nome: contrato?.nome || (imovel ? `Contrato ${enderecoDoImovel(imovel)}` : ""),
    idLocador:
      contrato?.idLocador?.toString() ||
      (proprietarios.length === 1
        ? String(proprietarios[0].id)
        : maiorProprietario
          ? String(maiorProprietario.id)
          : ""),
    idLocatario: contrato?.idLocatario?.toString() || (locatarioFixo ? String(locatarioFixo.id) : ""),
    dataInicio: contrato?.dataInicio ? contrato.dataInicio.slice(0, 10) : "",
    dataFim: contrato?.dataFim ? contrato.dataFim.slice(0, 10) : "",
    // Só mês/ano importam de verdade pro reajuste — o dia é sempre salvo como 1º (ver backend).
    dataReajuste: contrato?.dataReajuste ? contrato.dataReajuste.slice(0, 7) : "",
    periodicidade: contrato?.periodicidade || "ANUAL",
    valorAluguel: contrato?.valorAluguel ?? "",
    comissaoPercentual: contrato?.comissao
      ? String(Number(contrato.comissao) * 100)
      : "",
  });

  const [arquivoSelecionado, setArquivoSelecionado] = useState(null);

  // Enquanto o usuário não escolher um proprietário explicitamente, o dropdown mostra "Múltiplos
  // proprietários" em vez do nome de quem foi auto-selecionado (maiorProprietario) — por baixo, o
  // idLocador já está preenchido normalmente (ver formData acima). Só se aplica na criação, com mais
  // de um proprietário; em modoEdicao o representante já é uma escolha explícita e feita, não um
  // palpite — sempre mostra o nome real.
  const [locadorTocadoManualmente, setLocadorTocadoManualmente] = useState(
    modoEdicao || proprietarios.length <= 1,
  );

  // "30"/"60" (meses) ou "PERSONALIZADO". Em modo edição começa em "Personalizado" com a Data Fim
  // já salva do contrato, sem recalcular nada sozinho (mesmo raciocínio do mês de reajuste logo
  // abaixo: um contrato de verdade não deve ter uma data trocada só por abrir a tela de edição). Em
  // modo criação, o padrão é 30 ou 60 meses conforme a classificação do imóvel (Residencial/
  // Comercial — Rural/Industrial e qualquer coisa fora disso caem no fallback de 30).
  const [prazoSelecionado, setPrazoSelecionado] = useState(() =>
    modoEdicao ? "PERSONALIZADO" : prazoPadraoPorClassificacao(imovel?.classificacao),
  );

  // Data Fim = Data Início + prazo selecionado, enquanto o prazo não for "Personalizado" — troca de
  // Data Início ou do prazo recalcula na hora; mudar pra "Personalizado" simplesmente para de
  // recalcular, mantendo a última data calculada como ponto de partida pra uma correção manual.
  useEffect(() => {
    if (prazoSelecionado === "PERSONALIZADO") return;
    const novaDataFim = somarMesesComDia(formData.dataInicio, Number(prazoSelecionado));
    setFormData((prev) => (prev.dataFim === novaDataFim ? prev : { ...prev, dataFim: novaDataFim }));
  }, [formData.dataInicio, prazoSelecionado]);

  // Em modo edição o mês de reajuste já vem preenchido com o valor real do contrato e não deve
  // ser recalculado sozinho (evitaria sobrescrever um contrato de verdade). Em modo criação, o
  // campo começa "não tocado" e se auto-preenche até o usuário editá-lo manualmente.
  const [reajusteTocadoManualmente, setReajusteTocadoManualmente] = useState(modoEdicao);

  // Default do mês de reajuste = mês de início + 1/6/12 meses conforme a periodicidade — só
  // enquanto o usuário não tiver editado o campo manualmente.
  useEffect(() => {
    if (reajusteTocadoManualmente) return;
    if (!formData.dataInicio) return;

    const mesInicio = formData.dataInicio.slice(0, 7);
    const quantidadeMeses = MESES_POR_PERIODICIDADE[formData.periodicidade] ?? 12;
    const novoMesReajuste = somarMeses(mesInicio, quantidadeMeses);

    setFormData((prev) =>
      prev.dataReajuste === novoMesReajuste ? prev : { ...prev, dataReajuste: novoMesReajuste },
    );
  }, [formData.dataInicio, formData.periodicidade, reajusteTocadoManualmente]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleComissaoChange = (e) => {
    const { value } = e.target;
    // Aceita apenas dígitos e um único separador decimal (. ou ,)
    if (!/^[0-9]*[.,]?[0-9]*$/.test(value)) return;

    // Bloqueia já na digitação qualquer valor que resultaria em comissão acima de 100%
    const numero = Number(value.replace(",", "."));
    if (value !== "" && !Number.isNaN(numero) && numero > 100) return;

    setFormData((prev) => ({ ...prev, comissaoPercentual: value }));
  };

  // Rescisão antecipada — ação própria, independente do "Salvar Alterações" principal (mesmo
  // raciocínio de "nome" ter sua própria chamada: rescindir é uma ação consequente demais, que
  // encerra o contrato e libera o imóvel, pra ficar misturada com uma edição qualquer de campo).
  const [mostrarRescisao, setMostrarRescisao] = useState(false);
  const [dataRescisao, setDataRescisao] = useState(hojeIso);

  const podeRescindir = modoEdicao && contrato.status === "ATIVO";

  // Imóveis disponíveis para dividir este contrato (só na criação)
  useEffect(() => {
    if (modoEdicao) return;

    api
      .get("/imoveis", { params: { status: "DISPONIVEL" } })
      .then((resposta) => {
        const lista = resposta.data?.data ?? resposta.data ?? [];
        setImoveisDisponiveis(lista.filter((outro) => String(outro.id) !== String(imovelId) && outro.status === "DISPONIVEL"));
      })
      .catch((erro) => console.error("Erro ao carregar os imóveis disponíveis:", erro));
  }, [modoEdicao, imovelId]);

  const handleRescindir = async () => {
    if (!window.confirm("Confirma a rescisão deste contrato? O imóvel volta a ficar disponível para uma nova locação. Essa ação não pode ser desfeita.")) {
      return;
    }

    try {
      const token = localStorage.getItem("@gesimo:token");
      await api.patch(
        `/imoveis/contratos/${contrato.id}/rescisao`,
        { dataRescisao },
        { headers: { Authorization: `Bearer ${token}` } },
      );
      onSuccess();
    } catch (erro) {
      console.error("Erro ao rescindir contrato:", erro);
      alert(mensagemDeErro(erro, "Erro ao rescindir o contrato."));
    }
  };

  const handleFileChange = (e) => {
    if (e.target.files && e.target.files.length > 0) {
      setArquivoSelecionado(e.target.files[0]);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!formData.nome.trim()) {
      alert("Por favor, informe um nome para o contrato.");
      return;
    }

    if (!modoEdicao && (!formData.idLocador || !formData.idLocatario)) {
      alert("Por favor, busque e selecione o Locador e o Locatário na lista.");
      return;
    }

    const comissao =
      Number(String(formData.comissaoPercentual).replace(",", ".")) / 100;

    if (!formData.comissaoPercentual || Number.isNaN(comissao) || comissao < 0) {
      alert("Por favor, informe um valor de comissão válido.");
      return;
    }
    if (comissao > 1) {
      alert("A comissão não pode ser maior que 100%.");
      return;
    }

    try {
      const token = localStorage.getItem("@gesimo:token");

      if (modoEdicao) {
        // Renomear é independente do status do contrato (ver ModalContainer "Editar Contrato" e o
        // backend: PATCH .../nome nunca bloqueia por status, diferente de PATCH .../dados abaixo).
        // Por isso é uma chamada própria, sempre tentada primeiro.
        await api.patch(
          `/imoveis/contratos/${contrato.id}/nome`,
          { nome: formData.nome.trim() },
          { headers: { Authorization: `Bearer ${token}` } },
        );

        try {
          await api.patch(
            `/imoveis/contratos/${contrato.id}/dados`,
            {
              idLocador: podeEditarLocador && formData.idLocador ? Number(formData.idLocador) : undefined,
              dataInicio: formData.dataInicio,
              dataFim: formData.dataFim || undefined,
              dataReajuste: formData.dataReajuste ? `${formData.dataReajuste}-01` : undefined,
              periodicidade: formData.periodicidade,
              valorAluguel: Number(formData.valorAluguel),
              comissao,
            },
            { headers: { Authorization: `Bearer ${token}` } },
          );
        } catch (erroDados) {
          // O nome já foi salvo; só os demais campos (financeiros/datas) não puderam ser alterados
          // — normalmente porque o contrato não está mais ATIVO.
          console.error("Erro ao atualizar os demais dados do contrato:", erroDados);
          alert(
            `O nome do contrato foi salvo, mas os demais dados não puderam ser atualizados: ${mensagemDeErro(erroDados, "verifique o status do contrato.")}`,
          );
          onSuccess();
          return;
        }

        onSuccess();
        return;
      }

      // 1. Cria o contrato no banco
      const payloadContrato = {
        idImovel: Number(imovelId),
        ...(idsImoveisAdicionais.length > 0 && { idsImoveisAdicionais: idsImoveisAdicionais.map(Number) }),
        nome: formData.nome.trim(),
        idLocador: Number(formData.idLocador),
        idLocatario: Number(formData.idLocatario),
        dataInicio: formData.dataInicio,
        dataFim: formData.dataFim || undefined,
        dataReajuste: formData.dataReajuste ? `${formData.dataReajuste}-01` : undefined,
        periodicidade: formData.periodicidade,
        valorAluguel: Number(formData.valorAluguel),
        comissao,
      };

      const respostaContrato = await api.post("/imoveis/contratos", payloadContrato, {
        headers: { Authorization: `Bearer ${token}` },
      });

      const novoContratoId = respostaContrato.data.id;

      // 2. Anexa o arquivo (se existir)
      if (arquivoSelecionado) {
        const payloadArquivo = new FormData();
        payloadArquivo.append("file", arquivoSelecionado);

        await api.patch(
          `/imoveis/contratos/${novoContratoId}/arquivo`,
          payloadArquivo,
          {
            headers: {
              Authorization: `Bearer ${token}`,
              "Content-Type": "multipart/form-data",
            },
          },
        );

        // 🌟 A MÁGICA ENTRA AQUI 🌟
        // Já que um contrato foi criado E um arquivo foi anexado, o imóvel está alugado!
        await api.patch(
          `/imoveis/${imovelId}`,
          { status: "ALUGADO" },
          { headers: { Authorization: `Bearer ${token}` } },
        );
      }

      // Conclui e recarrega a página (que já vai voltar com a Badge vermelha de "Alugado")
      onSuccess();
    } catch (erro) {
      console.error("Erro ao salvar contrato:", erro);
      alert(mensagemDeErro(erro, "Erro ao salvar o contrato. Tente novamente."));
    }
  };
  return (
    <form onSubmit={handleSubmit} className="p-6 space-y-4 overflow-visible">
      <div>
        <label className="block text-sm text-gray-700 mb-1">Nome do Contrato</label>
        <input
          type="text"
          name="nome"
          value={formData.nome}
          onChange={handleChange}
          required
          placeholder="Ex: Contrato Rua Buenos Aires, 113"
          className="w-full p-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-brand-500 outline-none"
        />
      </div>

      <div className="grid grid-cols-2 gap-4">
        {modoEdicao ? (
          <>
            <div>
              <label className="block text-sm text-gray-700 mb-1">
                Locador (Proprietário)
              </label>
              {podeEditarLocador && proprietarios.length > 0 ? (
                <select
                  name="idLocador"
                  value={formData.idLocador}
                  onChange={handleChange}
                  required
                  className="w-full p-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-brand-500 outline-none bg-white"
                >
                  {proprietarios.map((p) => (
                    <option key={p.id} value={String(p.id)}>
                      {p.nome} ({formatarPercentual(p.percentual)})
                    </option>
                  ))}
                </select>
              ) : (
                <div className="w-full p-2 border border-gray-200 bg-gray-50 rounded-lg text-gray-500 text-sm">
                  {proprietarios.find((p) => String(p.id) === String(contrato.idLocador))?.nome ||
                    `ID ${contrato.idLocador}`}
                </div>
              )}
            </div>
            <div>
              <label className="block text-sm text-gray-700 mb-1">
                Locatário (Inquilino)
              </label>
              <div className="w-full p-2 border border-gray-200 bg-gray-50 rounded-lg text-gray-500 text-sm">
                {nomeLocatario || `ID ${contrato.idLocatario}`}
              </div>
            </div>
          </>
        ) : (
          <>
            {restringirLocador ? (
              <div>
                <label className="block text-sm text-gray-700 mb-1">
                  Locador (Proprietário)
                </label>
                <select
                  name="idLocador"
                  value={formData.idLocador}
                  onChange={(e) => {
                    setLocadorTocadoManualmente(true);
                    handleChange(e);
                  }}
                  required
                  className="w-full p-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-brand-500 outline-none bg-white"
                >
                  {/* Posse partilhada, ainda não tocado: a opção já vem selecionada (o de maior %,
                      ver maiorProprietarioPorPercentual) mas aparece como "Múltiplos proprietários"
                      em vez do nome de uma pessoa específica — escolher qualquer opção abaixo troca
                      a exibição pro nome real daí em diante. */}
                  {!locadorTocadoManualmente && maiorProprietario && (
                    <option value={String(maiorProprietario.id)}>Múltiplos proprietários</option>
                  )}
                  {proprietarios.map((p) => (
                    <option key={p.id} value={String(p.id)}>
                      {p.nome} ({formatarPercentual(p.percentual)})
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <BuscadorPessoa
                label="Locador (Proprietário)"
                placeholder="Digite o nome do locador..."
                endpoint="/locadores"
                obterNome={nomeDoLocador}
                onSelecionar={(id) =>
                  setFormData((prev) => ({ ...prev, idLocador: id }))
                }
              />
            )}

            {locatarioFixo ? (
              <div>
                <label className="block text-sm text-gray-700 mb-1">
                  Locatário (Inquilino)
                </label>
                <div className="w-full p-2 border border-gray-200 bg-gray-50 rounded-lg text-gray-500 text-sm">
                  {locatarioFixo.nome}
                </div>
              </div>
            ) : (
              <BuscadorPessoa
                label="Locatário (Inquilino)"
                placeholder="Digite o nome do inquilino..."
                endpoint="/locatarios"
                obterNome={nomeDoLocatario}
                onSelecionar={(id) =>
                  setFormData((prev) => ({ ...prev, idLocatario: id }))
                }
              />
            )}
          </>
        )}

        <div>
          <label className="block text-sm text-gray-700 mb-1">
            Data Início
          </label>
          <input
            type="date"
            name="dataInicio"
            value={formData.dataInicio}
            onChange={handleChange}
            required
            className="w-full p-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-brand-500 outline-none"
          />
        </div>

        <div>
          <label className="block text-sm text-gray-700 mb-1">
            Data Fim (Opcional)
          </label>
          <select
            value={prazoSelecionado}
            onChange={(e) => setPrazoSelecionado(e.target.value)}
            className="w-full p-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-brand-500 outline-none bg-white"
          >
            <option value="30">30 Meses</option>
            <option value="60">60 Meses</option>
            <option value="PERSONALIZADO">Personalizado</option>
          </select>

          {prazoSelecionado === "PERSONALIZADO" ? (
            <input
              type="date"
              name="dataFim"
              value={formData.dataFim}
              onChange={handleChange}
              className="w-full mt-2 p-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-brand-500 outline-none"
            />
          ) : (
            <p className="mt-1 text-xs text-gray-500">
              {formData.dataFim
                ? `Data fim calculada: ${formatarData(formData.dataFim)}`
                : "Informe a Data Início para calcular."}
            </p>
          )}
        </div>

        <div>
          <label className="block text-sm text-gray-700 mb-1">
            Mês de Reajuste (Opcional)
          </label>

          {formData.periodicidade === "MENSAL" ? (
            <p className="text-xs text-gray-500 p-2 border border-dashed border-gray-300 rounded-lg">
              Periodicidade mensal: o reajuste é considerado todo mês, sem precisar de uma data fixa aqui.
            </p>
          ) : formData.periodicidade === "ANUAL" ? (
            // Só aqui "sempre o mesmo mês, independente do ano" é realmente verdade — por isso o
            // campo mostra só o mês, sem o seletor de ano nativo do <input type="month">. O ano
            // continua sendo guardado por trás (formData.dataReajuste continua "YYYY-MM" completo);
            // ao trocar o mês, só o ano já existente é reaproveitado (ou derivado da Data Início,
            // se ainda não houver nenhum — ver anoParaPrimeiroReajusteAnual).
            <select
              value={formData.dataReajuste ? formData.dataReajuste.slice(5, 7) : ""}
              onChange={(e) => {
                const novoMes = e.target.value;
                const anoExistente = formData.dataReajuste ? formData.dataReajuste.slice(0, 4) : "";
                const ano = anoExistente || anoParaPrimeiroReajusteAnual(formData.dataInicio, Number(novoMes));
                setReajusteTocadoManualmente(true);
                if (ano) setFormData((prev) => ({ ...prev, dataReajuste: `${ano}-${novoMes}` }));
              }}
              disabled={!formData.dataReajuste && !formData.dataInicio}
              className="w-full p-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-brand-500 outline-none bg-white disabled:bg-gray-50 disabled:text-gray-400"
            >
              <option value="" disabled>
                Informe a Data Início primeiro
              </option>
              {NOMES_DOS_MESES.map((nomeMes, indice) => (
                <option key={nomeMes} value={String(indice + 1).padStart(2, "0")}>
                  {nomeMes}
                </option>
              ))}
            </select>
          ) : (
            <>
              <input
                type="month"
                name="dataReajuste"
                value={formData.dataReajuste}
                onChange={(e) => {
                  setReajusteTocadoManualmente(true);
                  handleChange(e);
                }}
                className="w-full p-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-brand-500 outline-none"
              />
              <p className="mt-1 text-xs text-gray-500">
                Vale só pro 1º reajuste — os seguintes acompanham a periodicidade automaticamente.
              </p>
            </>
          )}
        </div>

        <div>
          <label className="block text-sm text-gray-700 mb-1">
            Periodicidade do Reajuste
          </label>
          <select
            name="periodicidade"
            value={formData.periodicidade}
            onChange={handleChange}
            className="w-full p-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-brand-500 outline-none bg-white"
          >
            <option value="MENSAL">Mensal</option>
            <option value="SEMESTRAL">Semestral</option>
            <option value="ANUAL">Anual</option>
          </select>
        </div>

        <div>
          <label className="block text-sm text-gray-700 mb-1">
            Valor do Aluguel (R$)
          </label>
          <CampoValorMonetario
            name="valorAluguel"
            value={formData.valorAluguel}
            onChange={(valor) => setFormData((prev) => ({ ...prev, valorAluguel: valor }))}
            required
          />
        </div>

        <div>
          <label className="block text-sm text-gray-700 mb-1">
            Comissão do Corretor
          </label>
          <CampoDecimal
            name="comissaoPercentual"
            value={formData.comissaoPercentual}
            onChange={(valor) => handleComissaoChange({ target: { value: valor } })}
            sufixo="%"
            placeholder="7"
            required
          />
        </div>
      </div>

      {!modoEdicao && imoveisDisponiveis.length > 0 && (
        <fieldset className="pt-2 border-t border-gray-100 mt-4">
          <legend className="block text-sm text-gray-700 mb-1">Este contrato cobre outros imóveis? (opcional)</legend>
          <p className="mb-2 text-xs text-gray-500">
            Marque as lojas que entram neste mesmo contrato. O valor do aluguel acima é um só, pelo conjunto.
          </p>
          <div className="max-h-40 overflow-y-auto space-y-1">
            {imoveisDisponiveis.map((outro) => (
              <label key={outro.id} className="flex items-center gap-2 text-sm text-gray-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={idsImoveisAdicionais.includes(String(outro.id))}
                  onChange={(e) =>
                    setIdsImoveisAdicionais((atuais) =>
                      e.target.checked ? [...atuais, String(outro.id)] : atuais.filter((id) => id !== String(outro.id)),
                    )
                  }
                />
                {enderecoDoImovel(outro)}
              </label>
            ))}
          </div>
        </fieldset>
      )}

      {!modoEdicao && (
        <div className="pt-2 border-t border-gray-100 mt-4">
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Anexar PDF do Contrato
          </label>
          <input
            type="file"
            accept=".pdf"
            onChange={handleFileChange}
            className="w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-brand-50 file:text-brand-700 hover:file:bg-brand-100"
          />
        </div>
      )}

      {podeRescindir && (
        <div className="pt-4 border-t border-gray-100 mt-4">
          {!mostrarRescisao ? (
            <button
              type="button"
              onClick={() => setMostrarRescisao(true)}
              className="text-sm font-medium text-red-600 hover:text-red-700"
            >
              Rescindir contrato antecipadamente
            </button>
          ) : (
            <div className="p-4 rounded-xl border border-red-200 bg-red-50 space-y-3">
              <p className="text-sm text-red-800">
                Encerra o contrato antes do prazo e libera o imóvel para uma nova locação. A data
                informada vira a data de fim do contrato.
              </p>
              <div>
                <label className="block text-sm text-red-900 mb-1">Data da rescisão</label>
                <input
                  type="date"
                  value={dataRescisao}
                  onChange={(e) => setDataRescisao(e.target.value)}
                  className="w-full p-2 border border-red-300 rounded-lg focus:ring-2 focus:ring-red-400 outline-none"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setMostrarRescisao(false)}
                  className="text-sm text-gray-600 hover:text-gray-800 px-3 py-1.5"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={handleRescindir}
                  className="text-sm font-medium bg-red-600 hover:bg-red-700 text-white px-4 py-1.5 rounded-lg transition-colors"
                >
                  Confirmar rescisão
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      <div className="pt-6 flex justify-end gap-3">
        <Button variant="secondary" onClick={onClose} type="button">
          Cancelar
        </Button>
        <Button variant="primary" type="submit">
          {modoEdicao ? "Salvar Alterações" : "Salvar e Enviar"}
        </Button>
      </div>
    </form>
  );
}

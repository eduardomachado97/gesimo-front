import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Settings } from "lucide-react";
import LayoutPagina from "../../components/LayoutPagina";
import { ITEM_DASHBOARD } from "../../utils/breadcrumbs";
import Button from "../../components/Button";
import TabelaIrrfCard from "../../components/Irrf/TabelaIrrfCard";
import useTabelasIrrf from "../../hooks/useTabelasIrrf";
import useIndices from "../../hooks/useIndices";
import { isAdmin } from "../../utils/auth";
import { formatarData } from "../../utils/formatacao";
import { formatarPercentual } from "../../utils/posse";
import { ROTULOS_SITUACAO, descreverVigencia } from "../../utils/irrf";

const ABAS = [
  { id: "tabela-irrf", label: "Tabela IR" },
  { id: "indices", label: "Índices (IGP-M/IPCA)" },
];

const TIPOS_PESSOA_CONSULTA = [
  { value: "FISICA", label: "Pessoa Física" },
  { value: "JURIDICA", label: "Pessoa Jurídica" },
];

// Consulta: tabela IR (PF e PJ, separadas) e índices econômicos (IGP-M/IPCA) cadastrados — somente
// leitura, para todos os usuários. Mesma página, em abas (a edição de ambos fica em /irrf/gerenciar, só para ADMIN).
export default function Irrf() {
  const navigate = useNavigate();
  const [abaAtiva, setAbaAtiva] = useState("tabela-irrf");
  const admin = isAdmin();

  const irParaGerenciar = admin ? (
    <Button variant="outline" icon={Settings} onClick={() => navigate("/irrf/gerenciar")}>
      Gerenciar
    </Button>
  ) : null;

  return (
    <LayoutPagina
      titulo="Índices e Tabelas IR"
      descricao="Tabela progressiva do IR (Pessoa Física e Jurídica) e índices econômicos (IGP-M/IPCA) usados nos cálculos do sistema."
      trilha={[ITEM_DASHBOARD, { label: "Índices e Tabelas IR" }]}
    >
      <div className="border-b border-gray-200 mb-6">
        <nav className="flex gap-8">
          {ABAS.map((aba) => (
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

      {abaAtiva === "tabela-irrf" && <AbaTabelaIrrf irParaGerenciar={irParaGerenciar} admin={admin} />}
      {abaAtiva === "indices" && <AbaIndices irParaGerenciar={irParaGerenciar} />}
    </LayoutPagina>
  );
}

function AbaTabelaIrrf({ irParaGerenciar, admin }) {
  const { tabelas: todasAsTabelas, carregando, erro } = useTabelasIrrf();
  const [tipoPessoa, setTipoPessoa] = useState("FISICA");
  const [escolhidaId, setEscolhidaId] = useState(null);

  const tabelas = todasAsTabelas.filter((t) => t.tipoPessoa === tipoPessoa);
  const vigente = tabelas.find((t) => t.situacao === "VIGENTE") ?? null;
  const selecionada = tabelas.find((t) => t.id === escolhidaId) ?? vigente;
  const ehPessoaJuridica = tipoPessoa === "JURIDICA";

  // PF e PJ são linhas do tempo de vigência independentes (ver backend) — por isso ficam separadas
  // aqui em vez de uma lista só, o que também deixa claro quando ainda não há nenhuma tabela PJ.
  const seletorDeTipoPessoa = (
    <div className="inline-flex rounded-lg border border-gray-200 bg-white p-1">
      {TIPOS_PESSOA_CONSULTA.map((t) => (
        <button
          key={t.value}
          type="button"
          onClick={() => {
            setTipoPessoa(t.value);
            setEscolhidaId(null);
          }}
          className={`px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${
            tipoPessoa === t.value ? "bg-brand-600 text-white" : "text-gray-600 hover:bg-gray-50"
          }`}
        >
          {t.label}
        </button>
      ))}
    </div>
  );

  if (carregando) return <p className="text-gray-500">Carregando tabelas...</p>;

  if (erro) {
    return (
      <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
        {erro}
      </div>
    );
  }

  if (tabelas.length === 0) {
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          {seletorDeTipoPessoa}
          {irParaGerenciar}
        </div>

        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-8 text-center">
          <p className="text-gray-900 font-medium mb-1">
            {ehPessoaJuridica
              ? "Ainda não há valores de referência para IR de Pessoa Jurídica."
              : "Nenhuma tabela IR cadastrada."}
          </p>
          <p className="text-sm text-gray-500 mb-4">
            {ehPessoaJuridica
              ? "Isso não impede a geração de memórias de cálculo para locadores PJ: elas são geradas normalmente, só sem o cálculo de IR até uma tabela ser cadastrada."
              : admin
                ? "Cadastre a primeira tabela para que os cálculos de IR possam ser feitos."
                : "Peça a um administrador para cadastrar a tabela vigente."}
          </p>
          {!ehPessoaJuridica && irParaGerenciar}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        {seletorDeTipoPessoa}
        {irParaGerenciar}
      </div>

      <div className="w-full sm:w-96">
        <label htmlFor="irrf-versao" className="block text-sm text-gray-700 mb-1">
          Versão da tabela
        </label>
        <select
          id="irrf-versao"
          value={selecionada?.id ?? ""}
          onChange={(e) => setEscolhidaId(Number(e.target.value))}
          className="w-full p-2 border border-gray-300 rounded-lg text-sm bg-white focus:ring-2 focus:ring-brand-500 outline-none"
        >
          {!selecionada && <option value="">Selecione uma versão...</option>}
          {tabelas.map((tabela) => (
            <option key={tabela.id} value={tabela.id}>
              {descreverVigencia(tabela, formatarData)} · {ROTULOS_SITUACAO[tabela.situacao]}
              {tabela.situacao === "VIGENTE" ? " (atual)" : ""}
            </option>
          ))}
        </select>
      </div>

      {!vigente && (
        <div role="status" className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
          <p className="font-medium">Não há tabela vigente para hoje.</p>
          <p>
            {admin
              ? "Cadastre uma nova tabela em Gerenciar. Enquanto isso, o cálculo de IR será recusado."
              : "Avise um administrador: enquanto não houver tabela vigente, o cálculo de IR será recusado."}
          </p>
        </div>
      )}

      {selecionada ? (
        <TabelaIrrfCard tabela={selecionada} />
      ) : (
        <p className="text-sm text-gray-500">Escolha uma versão para ver as faixas.</p>
      )}
    </div>
  );
}

function AbaIndices({ irParaGerenciar }) {
  const { indices, carregando, erro } = useIndices();
  const [tipo, setTipo] = useState("IGPM");

  if (carregando) return <p className="text-gray-500">Carregando índices...</p>;

  if (erro) {
    return (
      <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
        {erro}
      </div>
    );
  }

  const ultimo = indices.find((i) => i.tipo === tipo) ?? null; // já vem ordenado do mais recente

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="w-full sm:w-64">
          <label htmlFor="indice-tipo-consulta" className="block text-sm text-gray-700 mb-1">Índice</label>
          <select
            id="indice-tipo-consulta"
            value={tipo}
            onChange={(e) => setTipo(e.target.value)}
            className="w-full p-2 border border-gray-300 rounded-lg text-sm bg-white focus:ring-2 focus:ring-brand-500 outline-none"
          >
            <option value="IGPM">IGP-M</option>
            <option value="IPCA">IPCA</option>
          </select>
        </div>
        {irParaGerenciar}
      </div>

      {ultimo ? (
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
          <p className="text-sm text-gray-500 mb-1">Variação acumulada dos últimos 12 meses</p>
          <p className="text-3xl font-bold text-gray-900 mb-1">{formatarPercentual(ultimo.valorAcumulado12Meses)}</p>
          <p className="text-xs text-gray-500">Registrado em {formatarData(ultimo.dataReferencia)}</p>
        </div>
      ) : (
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-8 text-center">
          <p className="text-gray-900 font-medium mb-1">Nenhum índice {tipo} cadastrado.</p>
          <p className="text-sm text-gray-500">
            Ele pode ser registrado por aqui (em Gerenciar) ou no próprio ato de aplicar um reajuste de contrato.
          </p>
        </div>
      )}
    </div>
  );
}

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
  { id: "tabela-irrf", label: "Tabela IRRF" },
  { id: "indices", label: "Índices (IGP-M/IPCA)" },
];

// Consulta: tabela IRRF e índices econômicos (IGP-M/IPCA) cadastrados — somente leitura, para todos os
// usuários. Mesma página, em abas (a edição de ambos fica em /irrf/gerenciar, só para ADMIN).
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
      titulo="Índices e Tabelas IRRF"
      descricao="Tabela progressiva do IRRF e índices econômicos (IGP-M/IPCA) usados nos cálculos do sistema."
      trilha={[ITEM_DASHBOARD, { label: "Índices e Tabelas IRRF" }]}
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
  const { tabelas, carregando, erro } = useTabelasIrrf();
  const [escolhidaId, setEscolhidaId] = useState(null);

  const vigente = tabelas.find((t) => t.situacao === "VIGENTE") ?? null;
  const selecionada = tabelas.find((t) => t.id === escolhidaId) ?? vigente;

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
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-8 text-center">
        <p className="text-gray-900 font-medium mb-1">Nenhuma tabela IRRF cadastrada.</p>
        <p className="text-sm text-gray-500 mb-4">
          {admin
            ? "Cadastre a primeira tabela para que os cálculos de IRRF possam ser feitos."
            : "Peça a um administrador para cadastrar a tabela vigente."}
        </p>
        {irParaGerenciar}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-4">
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
        {irParaGerenciar}
      </div>

      {!vigente && (
        <div role="status" className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
          <p className="font-medium">Não há tabela vigente para hoje.</p>
          <p>
            {admin
              ? "Cadastre uma nova tabela em Gerenciar. Enquanto isso, o cálculo de IRRF será recusado."
              : "Avise um administrador: enquanto não houver tabela vigente, o cálculo de IRRF será recusado."}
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

import { useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import LayoutPagina from "../../components/LayoutPagina";
import { ITEM_DASHBOARD } from "../../utils/breadcrumbs";
import Badge from "../../components/Badge";
import Button from "../../components/Button";
import ModalContainer from "../../components/ModalContainer";
import FormularioTabelaIrrf from "../../components/Formularios/FormularioTabelaIrrf";
import FormularioIndiceEconomico from "../../components/Formularios/FormularioIndiceEconomico";
import useTabelasIrrf from "../../hooks/useTabelasIrrf";
import useIndices from "../../hooks/useIndices";
import { excluirTabelaIrrf } from "../../services/irrf";
import { excluirIndice } from "../../services/indices";
import { formatarData } from "../../utils/formatacao";
import { formatarPercentual } from "../../utils/posse";
import { mensagemDeErro } from "../../utils/erros";
import { ROTULOS_SITUACAO, descreverVigencia, formVazio, tabelaParaForm } from "../../utils/irrf";

const AVISO_NOVA = "Os valores vieram da tabela vigente. Informe a data de início e ajuste apenas o que mudou.";
const AVISO_EM_VIGOR =
  "Esta tabela já está (ou já esteve) em vigor. Alterá-la muda o resultado de novos cálculos das competências desse período.";

const ABAS = [
  { id: "tabela-irrf", label: "Tabela IR" },
  { id: "indices", label: "Índices (IGP-M/IPCA)" },
];

// Cadastro e manutenção da tabela IR (PF/PJ) e dos índices econômicos (somente ADMIN; a rota e o menu
// já filtram, e o servidor confere de novo).
export default function GerenciarIrrf() {
  const [abaAtiva, setAbaAtiva] = useState("tabela-irrf");

  return (
    <LayoutPagina
      titulo="Gerenciar Índices e Tabelas IR"
      descricao="Cadastre uma nova versão da tabela IR quando a oficial mudar, e registre os índices econômicos (IGP-M/IPCA) usados no reajuste de contratos."
      trilha={[ITEM_DASHBOARD, { label: "Índices e Tabelas IR", path: "/irrf" }, { label: "Gerenciar" }]}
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

      {abaAtiva === "tabela-irrf" && <AbaGerenciarTabelaIrrf />}
      {abaAtiva === "indices" && <AbaGerenciarIndices />}
    </LayoutPagina>
  );
}

function AbaGerenciarTabelaIrrf() {
  const { tabelas, carregando, erro, recarregar } = useTabelasIrrf();
  // { tabela } = editando; { tabela: null } = nova
  const [modal, setModal] = useState(null);

  // "Nova tabela" parte dos valores da tabela PF vigente (PF é o default do dropdown de tipo de
  // pessoa) — o usuário pode trocar pra PJ no formulário, mas então revisa os valores manualmente.
  const base = tabelas.find((t) => t.tipoPessoa === "FISICA" && t.situacao === "VIGENTE") ?? tabelas.find((t) => t.tipoPessoa === "FISICA") ?? null;

  const fecharModal = () => setModal(null);
  const salvou = () => {
    fecharModal();
    recarregar();
  };

  const excluir = async (tabela) => {
    const emVigor = tabela.situacao !== "FUTURA";
    const pergunta =
      `Excluir a tabela com vigência ${descreverVigencia(tabela, formatarData)}?` +
      (emVigor ? "\n\nEla já está (ou já esteve) em vigor: as competências desse período passarão a usar a tabela anterior." : "");

    if (!window.confirm(pergunta)) return;

    try {
      await excluirTabelaIrrf(tabela.id);
      recarregar();
    } catch (e) {
      console.error("Erro ao excluir a tabela IR:", e);
      alert(mensagemDeErro(e, "Erro ao excluir a tabela IR."));
    }
  };

  const formularioDoModal = () => {
    if (modal.tabela) {
      return { formInicial: tabelaParaForm(modal.tabela), tabelaId: modal.tabela.id, aviso: modal.tabela.situacao !== "FUTURA" ? AVISO_EM_VIGOR : null };
    }
    return base
      ? { formInicial: tabelaParaForm(base, { comoNova: true }), tabelaId: null, aviso: AVISO_NOVA }
      : { formInicial: formVazio(), tabelaId: null, aviso: null };
  };

  return (
    <>
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-lg font-semibold text-gray-900">Versões cadastradas</h2>
          <Button variant="primary" icon={Plus} onClick={() => setModal({ tabela: null })}>
            Nova tabela
          </Button>
        </div>

        {carregando && <p className="text-gray-500">Carregando tabelas...</p>}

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
                  <th scope="col" className="px-4 py-3 font-medium">Tipo</th>
                  <th scope="col" className="px-4 py-3 font-medium">Vigência</th>
                  <th scope="col" className="px-4 py-3 font-medium">Descrição</th>
                  <th scope="col" className="px-4 py-3 font-medium">Faixas</th>
                  <th scope="col" className="px-4 py-3 font-medium">Situação</th>
                  <th scope="col" className="px-4 py-3 font-medium text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {tabelas.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-gray-500">
                      Nenhuma tabela cadastrada. Use "Nova tabela" para cadastrar a primeira.
                    </td>
                  </tr>
                )}

                {tabelas.map((tabela) => (
                  <tr key={tabela.id} className="hover:bg-gray-50/50 transition-colors">
                    <td className="px-4 py-4">
                      <Badge variant={tabela.tipoPessoa}>{tabela.tipoPessoa === "JURIDICA" ? "PJ" : "PF"}</Badge>
                    </td>
                    <td className="px-4 py-4 font-medium text-gray-900">{descreverVigencia(tabela, formatarData)}</td>
                    <td className="px-4 py-4 text-gray-500">{tabela.descricao || "—"}</td>
                    <td className="px-4 py-4 text-gray-500">{tabela.faixas.length}</td>
                    <td className="px-4 py-4">
                      <Badge variant={tabela.situacao}>{ROTULOS_SITUACAO[tabela.situacao]}</Badge>
                    </td>
                    <td className="px-4 py-4">
                      <div className="flex justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => setModal({ tabela })}
                          disabled={!tabela.editavel}
                          title={tabela.editavel ? "Editar" : "Já usada em recibos: cadastre uma nova versão"}
                          aria-label={`Editar tabela com vigência ${descreverVigencia(tabela, formatarData)}`}
                          className="p-2 text-gray-400 hover:text-brand-600 hover:bg-gray-100 rounded-full transition-colors disabled:opacity-40 disabled:hover:text-gray-400 disabled:hover:bg-transparent"
                        >
                          <Pencil size={16} />
                        </button>
                        <button
                          type="button"
                          onClick={() => excluir(tabela)}
                          disabled={!tabela.editavel}
                          title={tabela.editavel ? "Excluir" : "Já usada em recibos: não pode ser excluída"}
                          aria-label={`Excluir tabela com vigência ${descreverVigencia(tabela, formatarData)}`}
                          className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-full transition-colors disabled:opacity-40 disabled:hover:text-gray-400 disabled:hover:bg-transparent"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {modal && (
        <ModalContainer
          isOpen
          onClose={fecharModal}
          title={modal.tabela ? "Editar tabela IR" : "Nova tabela IR"}
          largura="max-w-4xl"
        >
          <FormularioTabelaIrrf {...formularioDoModal()} onClose={fecharModal} onSuccess={salvou} />
        </ModalContainer>
      )}
    </>
  );
}

function AbaGerenciarIndices() {
  const { indices, carregando, erro, recarregar } = useIndices();
  // { indice } = editando; { indice: null } = novo
  const [modal, setModal] = useState(null);

  const fecharModal = () => setModal(null);
  const salvou = () => {
    fecharModal();
    recarregar();
  };

  const excluir = async (indice) => {
    const pergunta = `Excluir o índice ${indice.tipo} registrado em ${formatarData(indice.dataReferencia)}?`;
    if (!window.confirm(pergunta)) return;

    try {
      await excluirIndice(indice.id);
      recarregar();
    } catch (e) {
      console.error("Erro ao excluir o índice econômico:", e);
      alert(mensagemDeErro(e, "Erro ao excluir o índice econômico."));
    }
  };

  return (
    <>
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-lg font-semibold text-gray-900">Índices cadastrados</h2>
          <Button variant="primary" icon={Plus} onClick={() => setModal({ indice: null })}>
            Novo índice
          </Button>
        </div>

        {carregando && <p className="text-gray-500">Carregando índices...</p>}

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
                  <th scope="col" className="px-4 py-3 font-medium">Índice</th>
                  <th scope="col" className="px-4 py-3 font-medium">Data de referência</th>
                  <th scope="col" className="px-4 py-3 font-medium">Variação acumulada (12 meses)</th>
                  <th scope="col" className="px-4 py-3 font-medium">Origem</th>
                  <th scope="col" className="px-4 py-3 font-medium text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {indices.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-gray-500">
                      Nenhum índice cadastrado. Use "Novo índice" para cadastrar o primeiro.
                    </td>
                  </tr>
                )}

                {indices.map((indice) => (
                  <tr key={indice.id} className="hover:bg-gray-50/50 transition-colors">
                    <td className="px-4 py-4 font-medium text-gray-900">{indice.tipo === "IGPM" ? "IGP-M" : "IPCA"}</td>
                    <td className="px-4 py-4 text-gray-500">{formatarData(indice.dataReferencia)}</td>
                    <td className="px-4 py-4 text-gray-500">{formatarPercentual(indice.valorAcumulado12Meses)}</td>
                    <td className="px-4 py-4">
                      <Badge variant={indice.origem}>
                        {indice.origem === "API_BCB" ? "API do Banco Central" : "Manual"}
                      </Badge>
                    </td>
                    <td className="px-4 py-4">
                      <div className="flex justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => setModal({ indice })}
                          title="Editar"
                          aria-label={`Editar índice ${indice.tipo} de ${formatarData(indice.dataReferencia)}`}
                          className="p-2 text-gray-400 hover:text-brand-600 hover:bg-gray-100 rounded-full transition-colors"
                        >
                          <Pencil size={16} />
                        </button>
                        <button
                          type="button"
                          onClick={() => excluir(indice)}
                          title="Excluir"
                          aria-label={`Excluir índice ${indice.tipo} de ${formatarData(indice.dataReferencia)}`}
                          className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-full transition-colors"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {modal && (
        <ModalContainer
          isOpen
          onClose={fecharModal}
          title={modal.indice ? "Editar índice econômico" : "Novo índice econômico"}
        >
          <FormularioIndiceEconomico
            indiceInicial={modal.indice}
            indiceId={modal.indice?.id ?? null}
            onClose={fecharModal}
            onSuccess={salvou}
          />
        </ModalContainer>
      )}
    </>
  );
}

import React, { useState } from "react";
import {
  Search,
  X,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
} from "lucide-react";
import Button from "../Button";

// Células de dados: o texto QUEBRA linha (inclusive e-mails e endereços longos) em vez de alargar a
// tabela e forçar rolagem horizontal em telas menores. Só a coluna de ações fica numa linha, para os
// botões nunca quebrarem; o padding encolhe abaixo de 1280px.
function celulaDeDados(coluna) {
  const base = "py-3 px-3 xl:py-4 xl:px-6 text-sm text-gray-800";
  return coluna.key === "acoes" ? `${base} whitespace-nowrap` : `${base} [overflow-wrap:anywhere]`;
}

export default function DataTable({
  colunas,
  dados,
  onSearch,
  placeholderBusca = "Buscar...",
  botaoAcao,
  paginaAtual = 1,
  totalPaginas = 1,
  onPageChange,
  // Total de resultados da busca atual (exibido enquanto há termo digitado)
  totalResultados,
  // Mensagem do estado vazio; a página pode personalizar quando há busca ativa
  mensagemVazia = "Nenhum registro encontrado.",
  // Enquanto uma busca no servidor está em andamento, a tabela fica esmaecida
  carregando = false,
  // Ordenação por coluna: `ordenacao` = { chave, direcao } | null e `onOrdenar(chaveDaColuna)`.
  // Sem `onOrdenar`, os cabeçalhos ficam como texto simples. A tabela só mostra o estado; quem
  // ordena os `dados` é a página (ver utils/ordenacao.js).
  ordenacao = null,
  onOrdenar,
}) {
  const [valorBusca, setValorBusca] = useState("");

  const alterarBusca = (valor) => {
    setValorBusca(valor);
    if (onSearch) onSearch(valor);
  };

  const buscaAtiva = valorBusca.trim() !== "";

  // Grupos recolhidos pelo usuário (chave da linha). Começa vazio: todo grupo abre expandido ao
  // carregar a página. Durante uma busca os grupos ficam sempre expandidos, para mostrar o que casou.
  const [gruposRecolhidos, setGruposRecolhidos] = useState(() => new Set());

  const alternarGrupo = (chave) =>
    setGruposRecolhidos((atuais) => {
      const proximos = new Set(atuais);
      if (!proximos.delete(chave)) proximos.add(chave);
      return proximos;
    });

  return (
    <div className="w-full flex flex-col gap-4">
      {/* 1. BARRA SUPERIOR: Busca e Botões */}
      <div className="flex flex-col sm:flex-row justify-between items-center gap-4 mb-2">
        {/* Input de Busca com Ícone Embutido */}
        <div className="w-full sm:w-96">
          <div className="relative" role="search">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
              <Search size={18} className="text-gray-400" />
            </div>
            <input
              type="text"
              inputMode="search"
              autoComplete="off"
              spellCheck={false}
              maxLength={100}
              placeholder={placeholderBusca}
              aria-label={placeholderBusca}
              value={valorBusca}
              onChange={(e) => alterarBusca(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Escape" && valorBusca) alterarBusca("");
              }}
              className="w-full pl-10 pr-9 py-2 border border-gray-200 rounded-lg text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-brand-100 focus:border-brand-500 transition-all placeholder:text-gray-400"
            />
            {valorBusca && (
              <button
                type="button"
                onClick={() => alterarBusca("")}
                aria-label="Limpar busca"
                title="Limpar busca (Esc)"
                className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray-400 hover:text-gray-600"
              >
                <X size={16} />
              </button>
            )}
          </div>

          {/* Anuncia a quantidade de resultados para leitores de tela e para quem digita */}
          <p className="mt-1 h-4 text-xs text-gray-500" role="status" aria-live="polite">
            {buscaAtiva && totalResultados !== undefined && !carregando
              ? `${totalResultados} ${totalResultados === 1 ? "resultado" : "resultados"}`
              : ""}
          </p>
        </div>

        {/* Botão Dinâmico */}
        {botaoAcao && (
          <div className="shrink-0 w-full sm:w-auto">{botaoAcao}</div>
        )}
      </div>

      {/* 2. CORPO DA TABELA */}
      <div
        className={`bg-white border border-gray-100 rounded-xl shadow-sm flex flex-col transition-opacity ${
          carregando ? "opacity-60" : ""
        }`}
        aria-busy={carregando}
      >
        {/* Removemos o overflow-hidden de cima e adicionamos min-h-[300px] aqui embaixo */}
        <div className="overflow-x-visible overflow-y-visible">
          <table className="w-full text-left border-collapse">
            {/* Cabeçalho */}
            <thead>
              <tr className="border-b border-gray-100 bg-white">
                {colunas.map((coluna, index) => {
                  const ordenavel = Boolean(onOrdenar) && coluna.ordenavel !== false && coluna.key !== "acoes";
                  const direcaoDaColuna = ordenacao?.chave === coluna.key ? ordenacao.direcao : null;
                  const IconeDeOrdem =
                    direcaoDaColuna === "asc" ? ArrowUp : direcaoDaColuna === "desc" ? ArrowDown : ArrowUpDown;

                  return (
                    <th
                      key={index}
                      aria-sort={
                        direcaoDaColuna === "asc" ? "ascending" : direcaoDaColuna === "desc" ? "descending" : undefined
                      }
                      className="py-3 px-3 xl:py-4 xl:px-6 text-sm font-medium text-gray-500 whitespace-nowrap"
                    >
                      {ordenavel ? (
                        <button
                          type="button"
                          onClick={() => onOrdenar(coluna.key)}
                          title={`Ordenar por ${coluna.label}`}
                          className="inline-flex items-center gap-1.5 hover:text-gray-800 transition-colors"
                        >
                          {coluna.label}
                          <IconeDeOrdem
                            size={14}
                            className={direcaoDaColuna ? "text-brand-600" : "text-gray-400"}
                          />
                        </button>
                      ) : (
                        coluna.label
                      )}
                    </th>
                  );
                })}
              </tr>
            </thead>

            {/* Linhas */}
            <tbody>
              {dados?.map((linha, rowIndex) => {
                const chaveDaLinha = linha.chaveLinha ?? linha.id ?? rowIndex;

                // Linha de grupo: só o nome (com seta de recolher/expandir) e as ações; os imóveis do
                // grupo vêm em "filhos" e aparecem logo abaixo, na ordem recebida (não são reordenados).
                if (linha.filhos) {
                  const expandido = buscaAtiva || !gruposRecolhidos.has(chaveDaLinha);
                  const SetaDoGrupo = expandido ? ChevronDown : ChevronRight;
                  const ultimaColuna = colunas[colunas.length - 1];

                  return (
                    <React.Fragment key={chaveDaLinha}>
                      <tr className="border-b border-gray-100 bg-slate-50 hover:bg-slate-100/70 transition-colors">
                        <td colSpan={colunas.length - 1} className="py-3 px-3 xl:px-6 text-sm">
                          <button
                            type="button"
                            onClick={() => alternarGrupo(chaveDaLinha)}
                            aria-expanded={expandido}
                            title={expandido ? "Recolher grupo" : "Expandir grupo"}
                            className="inline-flex items-center gap-2 font-semibold text-gray-900"
                          >
                            <SetaDoGrupo size={16} className="text-gray-500" />
                            {linha[colunas[0].key]}
                          </button>
                        </td>
                        <td className="py-3 px-3 xl:px-6 text-sm whitespace-nowrap">{linha[ultimaColuna.key]}</td>
                      </tr>

                      {expandido && linha.filhos.length === 0 && (
                        <tr className="border-b border-gray-50">
                          <td colSpan={colunas.length} className="py-3 pl-14 text-sm italic text-gray-400">
                            Nenhum imóvel neste grupo.
                          </td>
                        </tr>
                      )}

                      {expandido &&
                        linha.filhos.map((filho, indiceDoFilho) => (
                          <tr
                            key={`${chaveDaLinha}-${filho.id ?? indiceDoFilho}`}
                            className="border-b border-gray-50 hover:bg-slate-50 transition-colors"
                          >
                            {colunas.map((coluna, colIndex) => (
                              <td
                                key={colIndex}
                                className={`${celulaDeDados(coluna)} ${
                                  colIndex === 0 ? "pl-8 xl:pl-12 border-l-4 border-l-brand-100" : ""
                                }`}
                              >
                                {filho[coluna.key]}
                              </td>
                            ))}
                          </tr>
                        ))}
                    </React.Fragment>
                  );
                }

                return (
                  <tr
                    key={chaveDaLinha}
                    className="border-b border-gray-50 hover:bg-slate-50 transition-colors last:border-0"
                  >
                    {colunas.map((coluna, colIndex) => (
                      <td
                        key={colIndex}
                        className={celulaDeDados(coluna)}
                      >
                        {/* O DataTable agora simplesmente renderiza o que a página mandar! */}
                        {linha[coluna.key]}
                      </td>
                    ))}
                  </tr>
                );
              })}

              {/* Estado Vazio */}
              {(!dados || dados.length === 0) && (
                <tr>
                  <td
                    colSpan={colunas.length}
                    className="py-12 text-center text-sm text-gray-400"
                  >
                    {mensagemVazia}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 3. PAGINAÇÃO DINÂMICA */}
      {totalPaginas > 1 && (
        <div className="flex items-center justify-center gap-2 mt-6">
          <Button
            variant="ghost"
            onClick={() => onPageChange(paginaAtual - 1)}
            disabled={paginaAtual === 1}
            className="text-gray-600 font-medium text-sm gap-1 disabled:invisible"
          >
            <ChevronLeft size={16} /> Anterior
          </Button>

          <div className="flex items-center gap-1">
            {Array.from({ length: totalPaginas }, (_, index) => index + 1).map(
              (numeroPagina) => (
                <button
                  key={numeroPagina}
                  onClick={() => onPageChange && onPageChange(numeroPagina)}
                  className={`w-8 h-8 flex items-center justify-center rounded-lg border text-sm shadow-sm transition-colors
                  ${
                    paginaAtual === numeroPagina
                      ? "border-gray-200 bg-gray-50 text-gray-800 font-bold"
                      : "border-transparent hover:bg-gray-50 text-gray-600 font-medium"
                  }`}
                >
                  {numeroPagina}
                </button>
              ),
            )}
          </div>

          <Button
            variant="ghost"
            onClick={() => onPageChange(paginaAtual + 1)}
            disabled={paginaAtual === totalPaginas}
            className="text-gray-600 font-medium text-sm gap-1 disabled:invisible"
          >
            Próxima <ChevronRight size={16} />
          </Button>
        </div>
      )}
    </div>
  );
}

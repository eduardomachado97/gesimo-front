import { useEffect, useState } from "react";
import { AlertTriangle, Download } from "lucide-react";
import Button from "../Button";
import CampoDecimal from "../CampoDecimal";
import { aplicarReajusteContrato } from "../../services/memoriaCalculo";
import { buscarIndiceExterno, buscarUltimoIndice, criarIndice } from "../../services/indices";
import { formatarMoeda, formatarData, numeroParaCampo, paraNumero } from "../../utils/formatacao";
import { mensagemDeErro } from "../../utils/erros";

const classeInput = "w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-brand-500 outline-none";
const INDICES_RASTREADOS = ["IGPM", "IPCA"]; // só estes têm índice salvo/buscável; INCC/OUTRO continuam 100% manuais

// Aplica de fato o reajuste (grava o histórico e atualiza o valorAluguel do contrato) — uma ação própria
// e auditável, separada da geração da memória. "onAplicado" recebe {indice, percentual, valorAnterior}
// para o modal de memória usar como retrato, e o valorAluguel/dataReajuste atualizados do contrato.
//
// Para IGP-M/IPCA, o percentual não é mais só digitado: o formulário busca o último índice salvo
// (mostrando a data em que foi registrado) e deixa escolher entre usá-lo ou registrar um novo agora —
// inclusive buscando automaticamente na API do Banco Central. Para INCC/Outro, nada muda.
export default function FormularioAplicarReajuste({ idContrato, valorAluguelAtual, onAplicado, onCancelar }) {
  const [indice, setIndice] = useState("IGPM");
  const [percentualManual, setPercentualManual] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState(null);

  // Estado específico do fluxo IGP-M/IPCA. "ultimoPorTipo" guarda o último índice salvo (ou null, se
  // nenhum) já buscado para cada tipo — ausência de chave == ainda carregando aquele tipo. Fica num
  // mapa (em vez de um único "ultimoSalvo") para que toda atualização aconteça dentro do .then/.catch
  // da busca, nunca de forma síncrona no corpo do efeito (o que disparadaria cascading renders).
  const [ultimoPorTipo, setUltimoPorTipo] = useState({});
  const [indiceEscolhido, setIndiceEscolhido] = useState(null); // {valorAcumulado12Meses, dataReferencia}
  const [modoNovoIndice, setModoNovoIndice] = useState(false);
  const [novoValorIndice, setNovoValorIndice] = useState("");
  const [novaDataIndice, setNovaDataIndice] = useState(new Date().toISOString().slice(0, 10));
  const [buscandoExterno, setBuscandoExterno] = useState(false);
  const [salvandoIndice, setSalvandoIndice] = useState(false);
  const [erroIndice, setErroIndice] = useState(null);

  const rastreado = INDICES_RASTREADOS.includes(indice);
  const ultimoSalvo = ultimoPorTipo[indice]; // undefined = ainda não buscado/carregando, null = nenhum

  useEffect(() => {
    if (!rastreado || ultimoSalvo !== undefined) return;

    let ativo = true;

    buscarUltimoIndice(indice)
      .then((resultado) => {
        if (!ativo) return;
        setUltimoPorTipo((atual) => ({ ...atual, [indice]: resultado }));
        setIndiceEscolhido(resultado);
        setModoNovoIndice(!resultado);
      })
      .catch((e) => {
        console.error(`Erro ao buscar o último ${indice} salvo:`, e);
        if (ativo) {
          setUltimoPorTipo((atual) => ({ ...atual, [indice]: null }));
          setModoNovoIndice(true);
        }
      });

    return () => {
      ativo = false;
    };
  }, [indice, rastreado, ultimoSalvo]);

  const percentualEfetivo = rastreado
    ? indiceEscolhido?.valorAcumulado12Meses ?? NaN
    : paraNumero(percentualManual);

  const valorNovoPrevisto = () => (Number.isFinite(percentualEfetivo) ? valorAluguelAtual * (1 + percentualEfetivo / 100) : null);

  const buscarAutomaticamente = async () => {
    setErroIndice(null);
    setBuscandoExterno(true);
    try {
      const resultado = await buscarIndiceExterno(indice);
      setNovaDataIndice(resultado.dataReferencia);
      setNovoValorIndice(numeroParaCampo(resultado.valorAcumulado12Meses));
    } catch (e) {
      console.error("Erro ao buscar o índice na API do Banco Central:", e);
      setErroIndice(mensagemDeErro(e, "Erro ao buscar o índice na API do Banco Central. Informe o valor manualmente."));
    } finally {
      setBuscandoExterno(false);
    }
  };

  const salvarEUsarNovoIndice = async () => {
    const valorNumero = paraNumero(novoValorIndice);
    if (!novaDataIndice || !Number.isFinite(valorNumero)) {
      setErroIndice("Informe a data de referência e o valor acumulado.");
      return;
    }

    setErroIndice(null);
    setSalvandoIndice(true);
    try {
      const salvo = await criarIndice({ tipo: indice, dataReferencia: novaDataIndice, valorAcumulado12Meses: valorNumero });
      setIndiceEscolhido(salvo);
      setUltimoPorTipo((atual) => ({ ...atual, [indice]: salvo }));
      setModoNovoIndice(false);
    } catch (e) {
      console.error("Erro ao salvar o índice econômico:", e);
      setErroIndice(mensagemDeErro(e, "Erro ao salvar o índice. Tente novamente."));
    } finally {
      setSalvandoIndice(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!Number.isFinite(percentualEfetivo)) {
      setErro("Informe a variação do índice.");
      return;
    }
    if (rastreado && percentualEfetivo <= 0) {
      setErro(`A variação do ${indice} está zerada ou negativa — o reajuste não pode ser aplicado.`);
      return;
    }

    setErro(null);
    setEnviando(true);
    try {
      const resultado = await aplicarReajusteContrato(idContrato, { indice, percentual: percentualEfetivo });
      onAplicado(resultado);
    } catch (e) {
      console.error("Erro ao aplicar o reajuste:", e);
      setErro(mensagemDeErro(e, "Erro ao aplicar o reajuste."));
    } finally {
      setEnviando(false);
    }
  };

  const previsto = valorNovoPrevisto();
  const bloqueadoPorVariacaoNaoPositiva = rastreado && Number.isFinite(percentualEfetivo) && percentualEfetivo <= 0;

  return (
    <form onSubmit={handleSubmit} className="rounded-lg border border-amber-200 bg-amber-50 p-4 space-y-3">
      <div className="flex items-start gap-2 text-sm text-amber-800">
        <AlertTriangle size={18} className="shrink-0 mt-0.5" />
        <p>
          Este contrato está no mês do seu aniversário de reajuste. Você pode aplicá-lo agora (o valor do
          aluguel do contrato é atualizado de verdade) para que a memória deste mês já use o valor reajustado.
        </p>
      </div>

      <div>
        <label htmlFor="reajuste-indice" className="block text-xs text-gray-600 mb-1">Índice</label>
        <select id="reajuste-indice" value={indice} onChange={(e) => setIndice(e.target.value)} className={`${classeInput} bg-white md:w-48`}>
          <option value="IGPM">IGP-M</option>
          <option value="IPCA">IPCA</option>
          <option value="INCC">INCC</option>
          <option value="OUTRO">Outro</option>
        </select>
      </div>

      {rastreado ? (
        <div className="space-y-3 rounded-lg border border-gray-200 bg-white p-3">
          {ultimoSalvo === undefined && <p className="text-sm text-gray-500">Buscando o último {indice} salvo...</p>}

          {ultimoSalvo !== undefined && (
            <>
              {ultimoSalvo && (
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => { setModoNovoIndice(false); setIndiceEscolhido(ultimoSalvo); }}
                    className={`px-3 py-1.5 rounded-lg text-sm font-medium border transition-colors ${
                      !modoNovoIndice ? "bg-brand-600 text-white border-brand-600" : "bg-white text-gray-700 border-gray-300 hover:bg-gray-50"
                    }`}
                  >
                    Usar índice salvo ({numeroParaCampo(ultimoSalvo.valorAcumulado12Meses)}% — {formatarData(ultimoSalvo.dataReferencia)})
                  </button>
                  <button
                    type="button"
                    onClick={() => setModoNovoIndice(true)}
                    className={`px-3 py-1.5 rounded-lg text-sm font-medium border transition-colors ${
                      modoNovoIndice ? "bg-brand-600 text-white border-brand-600" : "bg-white text-gray-700 border-gray-300 hover:bg-gray-50"
                    }`}
                  >
                    Registrar um novo índice agora
                  </button>
                </div>
              )}

              {!ultimoSalvo && (
                <p className="text-sm text-gray-600">
                  Nenhum {indice} salvo ainda. Registre o valor acumulado dos últimos 12 meses abaixo para usar neste e nos próximos reajustes.
                </p>
              )}

              {modoNovoIndice && (
                <div className="space-y-2 pt-1">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="reajuste-novo-indice-data" className="block text-xs text-gray-600 mb-1">Data de referência</label>
                      <input
                        id="reajuste-novo-indice-data"
                        type="date"
                        value={novaDataIndice}
                        onChange={(e) => setNovaDataIndice(e.target.value)}
                        className={classeInput}
                      />
                    </div>
                    <div>
                      <label htmlFor="reajuste-novo-indice-valor" className="block text-xs text-gray-600 mb-1">
                        Variação acumulada (12 meses)
                      </label>
                      <div className="flex gap-2">
                        <CampoDecimal id="reajuste-novo-indice-valor" sufixo="%" placeholder="0,0000" value={novoValorIndice} onChange={setNovoValorIndice} />
                        <Button type="button" variant="secondary" icon={Download} onClick={buscarAutomaticamente} disabled={buscandoExterno}>
                          {buscandoExterno ? "Buscando..." : "Buscar"}
                        </Button>
                      </div>
                    </div>
                  </div>

                  {erroIndice && <p className="text-sm text-red-700">{erroIndice}</p>}

                  <div className="flex justify-end">
                    <Button type="button" variant="secondary" onClick={salvarEUsarNovoIndice} disabled={salvandoIndice}>
                      {salvandoIndice ? "Salvando..." : "Salvar índice e usar"}
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      ) : (
        <div>
          <label htmlFor="reajuste-percentual" className="block text-xs text-gray-600 mb-1">Variação do índice</label>
          <CampoDecimal id="reajuste-percentual" sufixo="%" placeholder="0,00" value={percentualManual} onChange={setPercentualManual} />
        </div>
      )}

      <div>
        <span className="block text-xs text-gray-600 mb-1">Novo valor do aluguel</span>
        <div className="px-3 py-2 border border-gray-200 bg-white rounded-lg text-sm text-gray-700">
          {previsto !== null ? formatarMoeda(previsto) : "—"}
        </div>
      </div>

      {bloqueadoPorVariacaoNaoPositiva && (
        <p className="text-sm text-red-700">
          A variação do {indice} está zerada ou negativa — o reajuste não pode ser aplicado.
        </p>
      )}

      {erro && <p className="text-sm text-red-700">{erro}</p>}

      <div className="flex justify-end gap-2 pt-1">
        <Button variant="secondary" type="button" onClick={onCancelar} disabled={enviando}>
          Agora não
        </Button>
        <Button variant="primary" type="submit" disabled={enviando || bloqueadoPorVariacaoNaoPositiva || !Number.isFinite(percentualEfetivo)}>
          {enviando ? "Aplicando..." : "Aplicar reajuste"}
        </Button>
      </div>
    </form>
  );
}

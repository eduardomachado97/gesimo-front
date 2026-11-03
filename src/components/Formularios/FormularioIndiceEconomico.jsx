import { useState } from "react";
import { Download } from "lucide-react";
import Button from "../Button";
import CampoDecimal from "../CampoDecimal";
import { atualizarIndice, buscarIndiceExterno, criarIndice } from "../../services/indices";
import { numeroParaCampo, paraNumero } from "../../utils/formatacao";
import { mensagemDeErro } from "../../utils/erros";

const classeInput = "w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-brand-500 outline-none";

// Cria (sem "indiceId") ou edita ("indiceId") um índice econômico (IGP-M/IPCA). O valor guardado é a
// variação ACUMULADA dos últimos 12 meses — o que de fato se usa para reajustar um contrato anualmente.
export default function FormularioIndiceEconomico({ indiceInicial, indiceId, onClose, onSuccess }) {
  const [tipo, setTipo] = useState(indiceInicial?.tipo ?? "IGPM");
  const [dataReferencia, setDataReferencia] = useState(indiceInicial?.dataReferencia ?? new Date().toISOString().slice(0, 10));
  const [valor, setValor] = useState(indiceInicial ? numeroParaCampo(indiceInicial.valorAcumulado12Meses) : "");
  const [buscandoExterno, setBuscandoExterno] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState(null);

  const buscarAutomaticamente = async () => {
    setErro(null);
    setBuscandoExterno(true);
    try {
      const resultado = await buscarIndiceExterno(tipo);
      setDataReferencia(resultado.dataReferencia);
      setValor(numeroParaCampo(resultado.valorAcumulado12Meses));
    } catch (e) {
      console.error("Erro ao buscar o índice na API do Banco Central:", e);
      setErro(mensagemDeErro(e, "Erro ao buscar o índice na API do Banco Central. Informe o valor manualmente."));
    } finally {
      setBuscandoExterno(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    const valorNumero = paraNumero(valor);
    if (!dataReferencia || !Number.isFinite(valorNumero)) {
      setErro("Informe a data de referência e o valor acumulado.");
      return;
    }

    setErro(null);
    setSalvando(true);
    try {
      const payload = { tipo, dataReferencia, valorAcumulado12Meses: valorNumero };
      if (indiceId) await atualizarIndice(indiceId, payload);
      else await criarIndice(payload);
      onSuccess();
    } catch (e) {
      console.error("Erro ao salvar o índice econômico:", e);
      setErro(mensagemDeErro(e, "Erro ao salvar o índice econômico. Tente novamente."));
    } finally {
      setSalvando(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label htmlFor="indice-tipo" className="block text-sm text-gray-700 mb-1">Índice</label>
          <select
            id="indice-tipo"
            value={tipo}
            onChange={(e) => setTipo(e.target.value)}
            disabled={Boolean(indiceId)}
            className={`${classeInput} bg-white disabled:bg-gray-50 disabled:text-gray-400`}
          >
            <option value="IGPM">IGP-M</option>
            <option value="IPCA">IPCA</option>
          </select>
        </div>

        <div>
          <label htmlFor="indice-data" className="block text-sm text-gray-700 mb-1">Data de referência</label>
          <input
            id="indice-data"
            type="date"
            value={dataReferencia}
            onChange={(e) => setDataReferencia(e.target.value)}
            className={classeInput}
          />
        </div>

        <div className="md:col-span-2">
          <label htmlFor="indice-valor" className="block text-sm text-gray-700 mb-1">
            Variação acumulada dos últimos 12 meses
          </label>
          <div className="flex gap-2">
            <CampoDecimal id="indice-valor" sufixo="%" placeholder="0,0000" value={valor} onChange={setValor} />
            <Button type="button" variant="secondary" icon={Download} onClick={buscarAutomaticamente} disabled={buscandoExterno}>
              {buscandoExterno ? "Buscando..." : "Buscar automaticamente"}
            </Button>
          </div>
          <p className="mt-1 text-xs text-gray-500">
            "Buscar automaticamente" consulta a API pública do Banco Central (SGS) e preenche os campos acima para você revisar antes de salvar.
          </p>
        </div>
      </div>

      {erro && <p className="text-sm text-red-700">{erro}</p>}

      <div className="pt-4 flex justify-end gap-3 border-t">
        <Button variant="secondary" type="button" onClick={onClose} disabled={salvando}>
          Cancelar
        </Button>
        <Button variant="primary" type="submit" disabled={salvando}>
          {salvando ? "Salvando..." : "Salvar índice"}
        </Button>
      </div>
    </form>
  );
}

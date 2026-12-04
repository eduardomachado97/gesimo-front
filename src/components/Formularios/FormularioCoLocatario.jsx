import React, { useState } from "react";
import { api } from "../../services/api";
import Button from "../Button";
import { BuscadorPessoa } from "./FormularioContrato";
import { mensagemDeErro, nomeDoLocatario } from "../../utils/posse";
import { formatarData, formatarMoeda } from "../../utils/formatacao";

// Vincula mais um locatário a um contrato JÁ existente (contratos alugados por mais de uma pessoa).
// É o mesmo modal de "Vincular locatário", mas nada do contrato é redigitado: locador, vigência,
// valor e comissão são herdados do contrato escolhido e mostrados só para conferência. O PDF também
// não é reenviado — o contrato é um só, escolhido na lista em vez de anexado de novo.
//
// "contratos": contratos ATIVOS do imóvel (hoje no máximo um, mas o select já aceita vários).
// "nomeLocador": função (idLocador) => nome, resolvida por quem chama.
export default function FormularioCoLocatario({ contratos, nomeLocador, onClose, onSuccess }) {
  const [idContratoSelecionado, setIdContratoSelecionado] = useState(String(contratos[0]?.id ?? ""));
  const [idLocatario, setIdLocatario] = useState("");
  const [salvando, setSalvando] = useState(false);

  const contratoSelecionado = contratos.find((contrato) => String(contrato.id) === idContratoSelecionado);

  const handleSubmit = async (evento) => {
    evento.preventDefault();

    if (!contratoSelecionado) {
      alert("Escolha o contrato ao qual o locatário será vinculado.");
      return;
    }

    if (!idLocatario) {
      alert("Busque e selecione o locatário na lista.");
      return;
    }

    setSalvando(true);
    try {
      await api.post(`/imoveis/contratos/${contratoSelecionado.id}/locatarios`, {
        idLocatario: Number(idLocatario),
      });
      onSuccess();
    } catch (erro) {
      console.error("Erro ao vincular o locatário ao contrato:", erro);
      alert(mensagemDeErro(erro, "Erro ao vincular o locatário. Tente novamente."));
    } finally {
      setSalvando(false);
    }
  };

  const dadosHerdados = contratoSelecionado
    ? [
        ["Locador", nomeLocador(contratoSelecionado.idLocador)],
        ["Valor do aluguel", formatarMoeda(contratoSelecionado.valorAluguel)],
        ["Comissão", `${(Number(contratoSelecionado.comissao) * 100).toFixed(2).replace(".", ",")}%`],
        ["Início", formatarData(contratoSelecionado.dataInicio)],
        ["Fim", contratoSelecionado.dataFim ? formatarData(contratoSelecionado.dataFim) : "-"],
        ["Periodicidade do reajuste", contratoSelecionado.periodicidade],
      ]
    : [];

  return (
    <form onSubmit={handleSubmit} className="p-6 space-y-4 overflow-visible">
      <div>
        <label className="block text-sm text-gray-700 mb-1">Contrato</label>
        <select
          value={idContratoSelecionado}
          onChange={(e) => setIdContratoSelecionado(e.target.value)}
          required
          className="w-full p-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-brand-500 outline-none bg-white"
        >
          {contratos.map((contrato) => (
            <option key={contrato.id} value={String(contrato.id)}>
              {contrato.nome || `Contrato #${contrato.id}`}
            </option>
          ))}
        </select>
      </div>

      <dl className="grid grid-cols-2 gap-x-6 gap-y-2 p-4 rounded-xl bg-gray-50 border border-gray-100 text-sm">
        {dadosHerdados.map(([rotulo, valor]) => (
          <div key={rotulo} className="flex justify-between gap-2">
            <dt className="text-gray-500">{rotulo}</dt>
            <dd className="font-medium text-gray-900 text-right">{valor}</dd>
          </div>
        ))}
        <p className="col-span-2 text-xs text-gray-500">
          Estes dados são herdados do contrato e valem para todos os locatários dele.
        </p>
      </dl>

      <BuscadorPessoa
        label="Locatário (Inquilino)"
        placeholder="Digite o nome do inquilino..."
        endpoint="/locatarios"
        obterNome={nomeDoLocatario}
        onSelecionar={setIdLocatario}
      />

      <div className="pt-6 flex justify-end gap-3">
        <Button variant="secondary" onClick={onClose} type="button">
          Cancelar
        </Button>
        <Button variant="primary" type="submit" disabled={salvando}>
          Vincular
        </Button>
      </div>
    </form>
  );
}

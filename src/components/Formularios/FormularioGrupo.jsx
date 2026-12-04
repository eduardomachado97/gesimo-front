import React, { useState } from "react";
import { AlertTriangle, Plus, Trash2 } from "lucide-react";
import Button from "../Button";
import SeletorDeImovel from "./SeletorDeImovel";
import { atualizarGrupo, criarGrupo, decisoesPendentes } from "../../services/grupos";
import { mensagemDeErro } from "../../utils/erros";
import { enderecoDoImovel } from "../../utils/posse";
import { hojeIso } from "../../utils/formatacao";

const formatarPalavra = (palavra) => (palavra ? palavra.charAt(0).toUpperCase() + palavra.slice(1).toLowerCase() : "");

let proximaChaveDeLinha = 0;
const novaLinha = (idImovel = "") => ({ chave: ++proximaChaveDeLinha, idImovel: String(idImovel) });

// Cria ou edita um grupo (Beta): nome + imóveis. Sem "grupo" é criação; com "grupo"
// ({ id, nome, idsImoveis }) é edição, e a lista de imóveis enviada SUBSTITUI a composição atual.
// "imoveis": todos os imóveis ativos (com idGrupo) — cada linha só oferece os que estão soltos ou
// já são deste grupo (um imóvel só pode estar em um grupo) e que não foram escolhidos em outra linha.
export default function FormularioGrupo({ grupo, imoveis, onClose, onSuccess }) {
  const [nome, setNome] = useState(grupo?.nome ?? "");
  const [linhas, setLinhas] = useState(() =>
    grupo?.idsImoveis?.length ? grupo.idsImoveis.map((idImovel) => novaLinha(idImovel)) : [novaLinha()],
  );
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState(null);
  // Imóveis que estão saindo com contrato ativo: o usuário decide o destino de cada contrato (nunca se assume).
  const [pendentes, setPendentes] = useState([]);
  const [escolhas, setEscolhas] = useState({});
  const [dataRescisao, setDataRescisao] = useState(hojeIso());

  const elegiveis = imoveis.filter((imovel) => imovel.idGrupo === null || imovel.idGrupo === undefined || imovel.idGrupo === grupo?.id);

  const opcoesDaLinha = (linhaAtual) => {
    const escolhidosEmOutras = new Set(
      linhas.filter((linha) => linha.chave !== linhaAtual.chave && linha.idImovel).map((linha) => linha.idImovel),
    );

    return elegiveis
      .filter((imovel) => !escolhidosEmOutras.has(String(imovel.id)))
      .map((imovel) => ({
        id: imovel.id,
        rotulo: `${formatarPalavra(imovel.tipologia)} — ${enderecoDoImovel(imovel)}`,
      }));
  };

  const alterarLinha = (chave, idImovel) =>
    setLinhas((atuais) => atuais.map((linha) => (linha.chave === chave ? { ...linha, idImovel } : linha)));

  const removerLinha = (chave) =>
    setLinhas((atuais) => {
      const restantes = atuais.filter((linha) => linha.chave !== chave);
      return restantes.length > 0 ? restantes : [novaLinha()];
    });

  const idsEscolhidos = linhas.filter((linha) => linha.idImovel).map((linha) => Number(linha.idImovel));

  const enderecoDoPendente = (idImovel) => {
    const imovel = imoveis.find((candidato) => candidato.id === idImovel);
    return imovel ? enderecoDoImovel(imovel) : `Imóvel #${idImovel}`;
  };

  const algumaEscolhaEncerra = Object.values(escolhas).includes("ENCERRAR_CONTRATO");

  const handleSubmit = async (evento) => {
    evento.preventDefault();
    setErro(null);

    if (!nome.trim()) {
      setErro("Informe um nome para o grupo.");
      return;
    }

    if (pendentes.some((pendente) => !escolhas[pendente.idImovel])) {
      setErro("Escolha o que fazer com o contrato de cada imóvel que está saindo do grupo.");
      return;
    }

    setSalvando(true);
    try {
      const dados = { nome: nome.trim(), idsImoveis: idsEscolhidos };
      if (grupo) {
        await atualizarGrupo(grupo.id, {
          ...dados,
          ...(pendentes.length > 0 && { decisoesDeSaida: escolhas, ...(algumaEscolhaEncerra && { dataRescisao }) }),
        });
      } else {
        await criarGrupo(dados);
      }
      onSuccess();
    } catch (falha) {
      // O backend recusa (409) uma saída que deixaria um contrato ativo sem decisão e diz quais imóveis são
      const imoveisSemDecisao = decisoesPendentes(falha);
      if (imoveisSemDecisao) {
        setPendentes(imoveisSemDecisao);
        setEscolhas((atuais) => ({ ...Object.fromEntries(imoveisSemDecisao.map((i) => [i.idImovel, ""])), ...atuais }));
        return;
      }

      console.error("Erro ao salvar o grupo:", falha);
      setErro(mensagemDeErro(falha, "Erro ao salvar o grupo. Tente novamente."));
    } finally {
      setSalvando(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">
          Nome do grupo <span className="text-red-500">*</span>
        </label>
        <input
          type="text"
          value={nome}
          onChange={(e) => setNome(e.target.value)}
          maxLength={150}
          placeholder="Ex: Lojas Centro"
          className="w-full p-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-brand-500 outline-none"
        />
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-2">Imóveis do grupo (opcional)</label>
        <div className="space-y-2">
          {linhas.map((linha) => (
            <div key={linha.chave} className="flex items-center gap-2">
              <SeletorDeImovel
                valor={linha.idImovel}
                opcoes={opcoesDaLinha(linha)}
                onChange={(idImovel) => alterarLinha(linha.chave, idImovel)}
              />
              <button
                type="button"
                onClick={() => removerLinha(linha.chave)}
                title="Remover este imóvel"
                aria-label="Remover este imóvel"
                className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
              >
                <Trash2 size={16} />
              </button>
            </div>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setLinhas((atuais) => [...atuais, novaLinha()])}
          className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-brand-600 hover:text-brand-800"
        >
          <Plus size={14} /> Adicionar outro imóvel
        </button>
      </div>

      {idsEscolhidos.length < 2 && (
        <div className="flex items-start gap-2 p-3 rounded-xl border border-amber-200 bg-amber-50 text-sm text-amber-800">
          <AlertTriangle size={16} className="shrink-0 mt-0.5" />
          <p>
            Um grupo costuma reunir 2 ou mais imóveis. Você pode salvar assim mesmo e adicionar os demais depois, em
            Editar.
          </p>
        </div>
      )}

      {pendentes.length > 0 && (
        <div className="space-y-3 p-4 rounded-xl border border-amber-200 bg-amber-50 text-sm text-amber-900">
          <p className="font-medium">
            {pendentes.length === 1 ? "Este imóvel está saindo do grupo com contrato ativo." : "Estes imóveis estão saindo do grupo com contrato ativo."} O que fazer com o contrato?
          </p>
          {pendentes.map((pendente) => (
            <fieldset key={pendente.idImovel} className="space-y-1">
              <legend className="font-medium text-gray-900">
                {enderecoDoPendente(pendente.idImovel)}
                {pendente.nomeContrato && <span className="font-normal text-gray-600"> — {pendente.nomeContrato}</span>}
              </legend>
              <label className="flex items-start gap-2 cursor-pointer">
                <input
                  type="radio"
                  name={`decisao-${pendente.idImovel}`}
                  className="mt-1"
                  checked={escolhas[pendente.idImovel] === "MANTER_CONTRATO"}
                  onChange={() => setEscolhas((atuais) => ({ ...atuais, [pendente.idImovel]: "MANTER_CONTRATO" }))}
                />
                <span>Manter o contrato ativo (sai do grupo e continua alugado)</span>
              </label>
              <label className="flex items-start gap-2 cursor-pointer">
                <input
                  type="radio"
                  name={`decisao-${pendente.idImovel}`}
                  className="mt-1"
                  checked={escolhas[pendente.idImovel] === "ENCERRAR_CONTRATO"}
                  onChange={() => setEscolhas((atuais) => ({ ...atuais, [pendente.idImovel]: "ENCERRAR_CONTRATO" }))}
                />
                <span>
                  Encerrar o contrato (o imóvel fica disponível)
                  {pendente.compartilhado && <span className="block text-xs text-gray-600">O contrato é compartilhado: só este imóvel sai dele; os demais continuam.</span>}
                </span>
              </label>
            </fieldset>
          ))}
          {algumaEscolhaEncerra && (
            <label className="flex items-center gap-2">
              Data de encerramento
              <input type="date" value={dataRescisao} onChange={(e) => setDataRescisao(e.target.value)} className="p-1 border border-gray-300 rounded-md text-sm" />
            </label>
          )}
        </div>
      )}

      {erro && (
        <div className="flex items-start gap-2 p-3 rounded-xl border border-red-200 bg-red-50 text-sm text-red-800">
          <AlertTriangle size={16} className="shrink-0 mt-0.5" />
          <p>{erro}</p>
        </div>
      )}

      <div className="pt-2 flex justify-end gap-3">
        <Button variant="secondary" onClick={onClose}>
          Cancelar
        </Button>
        <Button variant="primary" type="submit" disabled={salvando}>
          {grupo ? "Salvar alterações" : "Criar grupo"}
        </Button>
      </div>
    </form>
  );
}

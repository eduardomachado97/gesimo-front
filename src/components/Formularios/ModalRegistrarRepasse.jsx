import { useState } from "react";
import Button from "../Button";
import CampoDecimal from "../CampoDecimal";
import { criarRepasse, atualizarRepasse } from "../../services/repasses";
import { competenciaParaData, dataParaCompetencia } from "../../utils/memoriaCalculo";
import { formatarMoeda, numeroParaCampo, paraNumero } from "../../utils/formatacao";
import { mensagemDeErro } from "../../utils/erros";
import { enderecoDoImovel } from "../../utils/posse";

const classeCampo = "w-full p-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-brand-500 outline-none bg-white";

// Registra (ou edita) um repasse (locador recebeu o valor líquido do aluguel de um mês). Três modos:
// - "valoresIniciais" informado, sem "repasseId" (atalho pós-Recibo de Aluguel): imóvel/mês/valores já
//   vêm calculados e ficam fixos — só falta confirmar a data do repasse e a forma de pagamento.
// - "repasseId" informado (editar um repasse já existente, ADMIN): imóvel/mês continuam fixos (a API
//   não aceita mudá-los — ver AtualizarRepasseDto), mas os valores/data/forma/observação são editáveis.
// - nem um nem outro (tela de Repasses, registro manual): tudo é digitado, inclusive o imóvel.
export default function ModalRegistrarRepasse({ locadorId, imoveis = [], valoresIniciais, repasseId, onClose, onSuccess }) {
  const editando = Boolean(repasseId);
  const identidadeFixa = Boolean(valoresIniciais); // imóvel/mês não mudam nem no atalho pós-recibo nem na edição
  const valoresFixos = identidadeFixa && !editando; // só o atalho pós-recibo trava os 3 valores

  const [idImovel, setIdImovel] = useState(valoresIniciais?.idImovel ? String(valoresIniciais.idImovel) : imoveis.length === 1 ? String(imoveis[0].id) : "");
  const [competencia, setCompetencia] = useState(
    valoresIniciais?.competencia ? dataParaCompetencia(valoresIniciais.competencia) : new Date().toISOString().slice(0, 7),
  );
  const [valorAluguelBruto, setValorAluguelBruto] = useState(numeroParaCampo(valoresIniciais?.valorAluguelBruto ?? ""));
  const [valorComissao, setValorComissao] = useState(numeroParaCampo(valoresIniciais?.valorComissao ?? ""));
  const [valorRepassado, setValorRepassado] = useState(numeroParaCampo(valoresIniciais?.valorRepassado ?? ""));
  const [dataRepasse, setDataRepasse] = useState(valoresIniciais?.dataRepasse ?? new Date().toISOString().slice(0, 10));
  const [formaPagamento, setFormaPagamento] = useState(valoresIniciais?.formaPagamento ?? "");
  const [observacao, setObservacao] = useState(valoresIniciais?.observacao ?? "");
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();

    const bruto = paraNumero(valorAluguelBruto);
    const comissao = paraNumero(valorComissao);
    const repassado = paraNumero(valorRepassado);

    if (!idImovel || !dataRepasse || !Number.isFinite(bruto) || !Number.isFinite(comissao) || !Number.isFinite(repassado)) {
      setErro("Preencha o imóvel, o mês, os valores e a data do repasse.");
      return;
    }

    setErro(null);
    setSalvando(true);
    try {
      if (editando) {
        await atualizarRepasse(repasseId, {
          valorAluguelBruto: bruto,
          valorComissao: comissao,
          valorRepassado: repassado,
          dataRepasse,
          formaPagamento: formaPagamento || undefined,
          observacao: observacao || undefined,
        });
      } else {
        await criarRepasse({
          idLocador: locadorId,
          idImovel: Number(idImovel),
          idContrato: valoresIniciais?.idContrato ?? undefined,
          competencia: competenciaParaData(competencia),
          valorAluguelBruto: bruto,
          valorComissao: comissao,
          valorRepassado: repassado,
          dataRepasse,
          formaPagamento: formaPagamento || undefined,
          observacao: observacao || undefined,
        });
      }
      onSuccess();
    } catch (erroRequisicao) {
      console.error("Erro ao salvar o repasse:", erroRequisicao);
      setErro(mensagemDeErro(erroRequisicao, "Erro ao salvar o repasse."));
    } finally {
      setSalvando(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="p-6 space-y-4">
      {valoresFixos && (
        <p className="text-sm text-gray-500">
          Os valores abaixo já foram calculados a partir do Recibo de Aluguel gerado. Confirme a data em
          que o repasse foi feito (e, se quiser, a forma de pagamento).
        </p>
      )}
      {editando && (
        <p className="text-sm text-gray-500">
          Imóvel e mês de referência não podem ser alterados — para corrigi-los, exclua este repasse e
          registre um novo.
        </p>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label htmlFor="repasse-imovel" className="block text-sm text-gray-700 mb-1">Imóvel</label>
          {identidadeFixa ? (
            <div className="px-3 py-2 border border-gray-200 bg-gray-50 rounded-lg text-sm text-gray-700">
              {imoveis.find((i) => String(i.id) === idImovel) ? enderecoDoImovel(imoveis.find((i) => String(i.id) === idImovel)) : `Imóvel #${idImovel}`}
            </div>
          ) : (
            <select id="repasse-imovel" value={idImovel} onChange={(e) => setIdImovel(e.target.value)} className={classeCampo}>
              <option value="">Selecione um imóvel...</option>
              {imoveis.map((imovel) => (
                <option key={imovel.id} value={String(imovel.id)}>{enderecoDoImovel(imovel)}</option>
              ))}
            </select>
          )}
        </div>

        <div>
          <label htmlFor="repasse-competencia" className="block text-sm text-gray-700 mb-1">Mês de referência</label>
          {identidadeFixa ? (
            <div className="px-3 py-2 border border-gray-200 bg-gray-50 rounded-lg text-sm text-gray-700">{competencia}</div>
          ) : (
            <input id="repasse-competencia" type="month" value={competencia} onChange={(e) => setCompetencia(e.target.value)} className={classeCampo} />
          )}
        </div>

        <div>
          <label htmlFor="repasse-bruto" className="block text-sm text-gray-700 mb-1">Valor do aluguel (bruto)</label>
          {valoresFixos ? (
            <div className="px-3 py-2 border border-gray-200 bg-gray-50 rounded-lg text-sm text-gray-700">{formatarMoeda(valorAluguelBruto)}</div>
          ) : (
            <CampoDecimal id="repasse-bruto" prefixo="R$" placeholder="0,00" value={valorAluguelBruto} onChange={setValorAluguelBruto} />
          )}
        </div>

        <div>
          <label htmlFor="repasse-comissao" className="block text-sm text-gray-700 mb-1">Comissão retida</label>
          {valoresFixos ? (
            <div className="px-3 py-2 border border-gray-200 bg-gray-50 rounded-lg text-sm text-gray-700">{formatarMoeda(valorComissao)}</div>
          ) : (
            <CampoDecimal id="repasse-comissao" prefixo="R$" placeholder="0,00" value={valorComissao} onChange={setValorComissao} />
          )}
        </div>

        <div>
          <label htmlFor="repasse-liquido" className="block text-sm text-gray-700 mb-1">Valor repassado (líquido)</label>
          {valoresFixos ? (
            <div className="px-3 py-2 border border-gray-200 bg-emerald-50 rounded-lg text-sm font-semibold text-emerald-800">{formatarMoeda(valorRepassado)}</div>
          ) : (
            <CampoDecimal id="repasse-liquido" prefixo="R$" placeholder="0,00" value={valorRepassado} onChange={setValorRepassado} />
          )}
        </div>

        <div>
          <label htmlFor="repasse-data" className="block text-sm text-gray-700 mb-1">Data do repasse</label>
          <input id="repasse-data" type="date" value={dataRepasse} onChange={(e) => setDataRepasse(e.target.value)} className={classeCampo} />
        </div>

        <div className="md:col-span-2">
          <label htmlFor="repasse-forma" className="block text-sm text-gray-700 mb-1">Forma de pagamento <span className="text-gray-400">(opcional)</span></label>
          <input
            id="repasse-forma"
            type="text"
            placeholder="PIX, TED, dinheiro..."
            value={formaPagamento}
            onChange={(e) => setFormaPagamento(e.target.value)}
            className={classeCampo}
          />
        </div>

        <div className="md:col-span-2">
          <label htmlFor="repasse-observacao" className="block text-sm text-gray-700 mb-1">Observação <span className="text-gray-400">(opcional)</span></label>
          <input id="repasse-observacao" type="text" value={observacao} onChange={(e) => setObservacao(e.target.value)} className={classeCampo} />
        </div>
      </div>

      {erro && <p className="text-sm text-red-700">{erro}</p>}

      <div className="pt-4 flex justify-end gap-3 border-t">
        <Button variant="secondary" type="button" onClick={onClose} disabled={salvando}>
          Cancelar
        </Button>
        <Button variant="primary" type="submit" disabled={salvando}>
          {salvando ? "Salvando..." : editando ? "Salvar alterações" : "Registrar repasse"}
        </Button>
      </div>
    </form>
  );
}

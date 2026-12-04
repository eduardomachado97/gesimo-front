import { useState } from "react";
import { AlertTriangle } from "lucide-react";
import Button from "../Button";
import CampoDecimal from "../CampoDecimal";
import { criarDespesaDoGrupo } from "../../services/despesas";
import { enderecoDoImovel } from "../../utils/posse";
import { paraNumero } from "../../utils/formatacao";
import { mensagemDeErro } from "../../utils/erros";
import { TIPOS_DESPESA_EXTRA } from "../../utils/memoriaCalculo";
import SeletorProprietario from "../SeletorProprietario";
import { campoDeProprietario } from "../../utils/proprietarioDaDespesa";

const classeCampo = "w-full p-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-brand-500 outline-none bg-white";

// Lança UMA vez uma despesa comum a várias lojas do grupo (ex.: um "Rateio" que cada loja paga igual). O sistema
// cria uma despesa por loja, todas com o MESMO valor (não é um total dividido), cada uma no contrato ativo que
// cobre a loja. Depois elas seguem independentes: cada uma é editada, paga e excluída sozinha.
// "imoveis": imóveis do grupo; "idsComContrato": os que têm contrato ativo (só esses podem receber a despesa).
export default function FormularioDespesaGrupo({ grupoId, imoveis, idsComContrato, onClose, onSuccess }) {
  const [formData, setFormData] = useState({ descricao: "", tipo: "OUTRA", valor: "", dataVencimento: "", competencia: "" });
  const [idsEscolhidos, setIdsEscolhidos] = useState(() => new Set(idsComContrato));
  const [idLocadorDestino, setIdLocadorDestino] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState(null);

  const atualizar = (campo, valor) => setFormData((atual) => ({ ...atual, [campo]: valor }));

  const alternarLoja = (idImovel) =>
    setIdsEscolhidos((atuais) => {
      const novos = new Set(atuais);
      if (novos.has(idImovel)) novos.delete(idImovel);
      else novos.add(idImovel);
      return novos;
    });

  const salvar = async (evento) => {
    evento.preventDefault();
    setErro(null);

    const valor = paraNumero(formData.valor);
    if (!formData.descricao.trim()) return setErro("Informe a descrição da despesa.");
    if (!(valor > 0)) return setErro("Informe um valor maior que zero.");
    if (!formData.dataVencimento) return setErro("Informe o vencimento.");
    if (idsEscolhidos.size === 0) return setErro("Escolha ao menos uma loja para receber a despesa.");

    setSalvando(true);
    try {
      await criarDespesaDoGrupo({
        idGrupo: Number(grupoId),
        idsImoveis: [...idsEscolhidos],
        descricao: formData.descricao.trim(),
        tipo: formData.tipo,
        ...campoDeProprietario(formData.tipo, idLocadorDestino),
        valor,
        dataVencimento: formData.dataVencimento,
        ...(formData.competencia && { competencia: `${formData.competencia}-01` }),
      });
      onSuccess(idsEscolhidos.size);
    } catch (falha) {
      console.error("Erro ao lançar a despesa do grupo:", falha);
      setErro(mensagemDeErro(falha, "Erro ao lançar a despesa do grupo."));
    } finally {
      setSalvando(false);
    }
  };

  return (
    <form onSubmit={salvar} className="space-y-5">
      <p className="text-sm text-gray-500">
        A despesa é criada uma vez em cada loja escolhida, <strong>com o mesmo valor</strong> (cada loja paga o valor
        informado; ele não é dividido entre elas).
      </p>

      <div>
        <label htmlFor="despesa-grupo-descricao" className="block text-sm text-gray-700 mb-1">Descrição</label>
        <input
          id="despesa-grupo-descricao"
          type="text"
          value={formData.descricao}
          onChange={(e) => atualizar("descricao", e.target.value)}
          maxLength={255}
          placeholder="Ex.: Rateio do shopping"
          className={classeCampo}
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor="despesa-grupo-tipo" className="block text-sm text-gray-700 mb-1">Tipo</label>
          <select id="despesa-grupo-tipo" value={formData.tipo} onChange={(e) => atualizar("tipo", e.target.value)} className={classeCampo}>
            {TIPOS_DESPESA_EXTRA.map((tipo) => <option key={tipo.value} value={tipo.value}>{tipo.label}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="despesa-grupo-valor" className="block text-sm text-gray-700 mb-1">Valor de cada loja</label>
          <CampoDecimal id="despesa-grupo-valor" prefixo="R$" value={formData.valor} onChange={(v) => atualizar("valor", v)} />
        </div>
        <div>
          <label htmlFor="despesa-grupo-vencimento" className="block text-sm text-gray-700 mb-1">Vencimento</label>
          <input id="despesa-grupo-vencimento" type="date" value={formData.dataVencimento} onChange={(e) => atualizar("dataVencimento", e.target.value)} className={classeCampo} />
        </div>
        <div>
          <label htmlFor="despesa-grupo-competencia" className="block text-sm text-gray-700 mb-1">Mês de referência (opcional)</label>
          <input id="despesa-grupo-competencia" type="month" value={formData.competencia} onChange={(e) => atualizar("competencia", e.target.value)} className={classeCampo} />
        </div>
      </div>

      <SeletorProprietario tipo={formData.tipo} idLocadorDestino={idLocadorDestino} idImovel={[...idsEscolhidos][0]} onChange={setIdLocadorDestino} />

      <fieldset>
        <legend className="block text-sm font-medium text-gray-700 mb-2">Lojas que recebem a despesa</legend>
        <div className="space-y-2">
          {imoveis.map((imovel) => {
            const temContrato = idsComContrato.includes(imovel.id);
            return (
              <label key={imovel.id} className={`flex items-center gap-2 text-sm ${temContrato ? "cursor-pointer" : "text-gray-400 cursor-not-allowed"}`}>
                <input type="checkbox" checked={idsEscolhidos.has(imovel.id)} disabled={!temContrato} onChange={() => alternarLoja(imovel.id)} />
                {enderecoDoImovel(imovel)}
                {!temContrato && <span className="text-xs">(sem contrato ativo)</span>}
              </label>
            );
          })}
        </div>
      </fieldset>

      {erro && (
        <div role="alert" className="flex items-start gap-2 p-3 rounded-xl border border-red-200 bg-red-50 text-sm text-red-800">
          <AlertTriangle size={16} className="shrink-0 mt-0.5" />
          <p>{erro}</p>
        </div>
      )}

      <div className="pt-2 flex justify-end gap-3 border-t">
        <Button variant="secondary" type="button" onClick={onClose} disabled={salvando}>Cancelar</Button>
        <Button variant="primary" type="submit" disabled={salvando}>{salvando ? "Lançando..." : "Lançar em cada loja"}</Button>
      </div>
    </form>
  );
}

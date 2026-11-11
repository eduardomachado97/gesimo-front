import React, { useState } from "react";
import { AlertTriangle } from "lucide-react";
import Button from "../Button";
import SeletorProprietarios, {
  calcularTotalPercentual,
  proprietariosSaoValidos,
} from "./SeletorProprietarios";
import ModalConfirmacaoPosse from "./ModalConfirmacaoPosse";
import { mensagemDeErro, salvarProprietarios } from "../../utils/posse";

// Edita só a lista de proprietários (posse partilhada) de um imóvel e salva com PATCH /imoveis/:id.
// Regras: soma > 100% é barrada; soma < 100% pede confirmação; o backend valida de novo — inclusive
// a regra nova de não deixar um contrato ATIVO sem nenhum proprietário pra representá-lo (ver
// reatribuirRepresentanteSeNecessario no microsservico-imoveis). Esse erro específico vem como 400
// do backend e precisa aparecer como um aviso claro na tela (não um alert()/tooltip) — por isso vira
// um banner, não o alert() nativo usado antes aqui.
export default function EditorPosseImovel({
  imovelId,
  proprietariosIniciais,
  idsTravados = [],
  textoConfirmar = "Salvar posse",
  onClose,
  onSuccess,
}) {
  const [proprietarios, setProprietarios] = useState(proprietariosIniciais);
  const [modalPosseAberto, setModalPosseAberto] = useState(false);
  const [loading, setLoading] = useState(false);
  const [erro, setErro] = useState(null);

  const total = Math.round(calcularTotalPercentual(proprietarios) * 100) / 100;

  const salvar = async () => {
    setLoading(true);
    setErro(null);
    try {
      await salvarProprietarios(imovelId, proprietarios);
      onSuccess();
    } catch (erro) {
      console.error("Erro ao salvar proprietários do imóvel:", erro);
      setErro(mensagemDeErro(erro, "Erro ao salvar a posse do imóvel. Tente novamente."));
      setModalPosseAberto(false);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErro(null);

    if (!proprietariosSaoValidos(proprietarios)) {
      setErro(
        "Cada proprietário adicionado precisa ter um locador escolhido na lista e um percentual de participação maior que zero.",
      );
      return;
    }

    if (total > 100) {
      setErro("A soma dos percentuais de participação não pode exceder 100%. Ajuste os valores para continuar.");
      return;
    }

    if (proprietarios.length > 0 && total < 100) {
      setModalPosseAberto(true);
      return;
    }

    await salvar();
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <SeletorProprietarios
        proprietarios={proprietarios}
        onChange={setProprietarios}
        idsTravados={idsTravados}
      />

      {erro && (
        <div className="flex items-start gap-3 p-3 rounded-xl border border-red-200 bg-red-50 text-sm text-red-800">
          <AlertTriangle size={18} className="shrink-0 mt-0.5" />
          <p>{erro}</p>
        </div>
      )}

      <div className="pt-4 flex justify-end gap-3 border-t">
        <Button variant="secondary" onClick={onClose} type="button" disabled={loading}>
          Cancelar
        </Button>
        <Button variant="primary" type="submit" disabled={loading}>
          {loading ? "Salvando..." : textoConfirmar}
        </Button>
      </div>

      <ModalConfirmacaoPosse
        isOpen={modalPosseAberto}
        totalPercentual={total}
        loading={loading}
        onCancelar={() => setModalPosseAberto(false)}
        onConfirmar={salvar}
      />
    </form>
  );
}

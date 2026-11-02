import { useEffect, useState } from "react";
import { DownloadCloud, UploadCloud, AlertTriangle } from "lucide-react";
import LayoutPagina from "../../components/LayoutPagina";
import Button from "../../components/Button";
import ModalContainer from "../../components/ModalContainer";
import { ITEM_DASHBOARD } from "../../utils/breadcrumbs";

const FRASE_CONFIRMACAO = "RESTAURAR";

// Só existe dentro do executável desktop (ver preload.js) — a rota e o item de menu já filtram por
// window.gesimoDesktop, mas a página confere de novo caso seja aberta por URL direta.
export default function Backup() {
  const [mensagem, setMensagem] = useState(null);
  const [carregando, setCarregando] = useState(false);
  const [modalRestaurarAberto, setModalRestaurarAberto] = useState(false);
  const [confirmacaoDigitada, setConfirmacaoDigitada] = useState("");
  const [backupsAutomaticos, setBackupsAutomaticos] = useState([]);

  useEffect(() => {
    if (window.gesimoBackup) {
      window.gesimoBackup.listarAutomaticos().then(setBackupsAutomaticos);
    }
  }, []);

  if (!window.gesimoDesktop) {
    return (
      <LayoutPagina titulo="Backup" trilha={[ITEM_DASHBOARD, { label: "Backup" }]}>
        <p className="text-gray-600">
          Esta funcionalidade só está disponível na versão instalada (desktop) do GesImo.
        </p>
      </LayoutPagina>
    );
  }

  if (window.gesimoModo !== "servidor") {
    return (
      <LayoutPagina titulo="Backup" trilha={[ITEM_DASHBOARD, { label: "Backup" }]}>
        <p className="text-gray-600">
          Esta instalação é um cliente, conectado ao computador servidor pela rede — o backup é
          feito a partir de lá, onde os dados realmente ficam armazenados.
        </p>
      </LayoutPagina>
    );
  }

  async function handleGerarBackup() {
    setCarregando(true);
    setMensagem(null);
    const resultado = await window.gesimoBackup.gerar();
    setCarregando(false);
    if (resultado.sucesso) {
      setMensagem({ tipo: "sucesso", texto: `Backup salvo em: ${resultado.caminho}` });
    } else {
      setMensagem({ tipo: "erro", texto: resultado.mensagem });
    }
  }

  async function handleConfirmarRestauracao() {
    setModalRestaurarAberto(false);
    setConfirmacaoDigitada("");
    setCarregando(true);
    setMensagem(null);
    const resultado = await window.gesimoBackup.restaurar();
    setCarregando(false);
    if (resultado.sucesso) {
      setMensagem({ tipo: "sucesso", texto: "Backup restaurado com sucesso." });
    } else {
      setMensagem({ tipo: "erro", texto: resultado.mensagem });
    }
  }

  return (
    <LayoutPagina
      titulo="Backup e Restauração"
      descricao="Gere uma cópia de segurança dos dados a qualquer momento e guarde-a em outro lugar (pendrive, HD externo, pasta sincronizada com a nuvem)."
      trilha={[ITEM_DASHBOARD, { label: "Backup" }]}
    >
      <div className="bg-white rounded-xl border border-gray-200 p-6 mb-6">
        <h2 className="text-lg font-semibold text-gray-800 mb-2">Fazer backup agora</h2>
        <p className="text-sm text-gray-600 mb-4">
          Gera um arquivo .zip com todos os dados cadastrados e deixa você escolher onde salvá-lo.
        </p>
        <Button icon={DownloadCloud} onClick={handleGerarBackup} disabled={carregando}>
          {carregando ? "Gerando..." : "Fazer backup agora"}
        </Button>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 p-6 mb-6">
        <h2 className="text-lg font-semibold text-gray-800 mb-2">Restaurar backup</h2>
        <p className="text-sm text-gray-600 mb-4">
          <AlertTriangle className="inline-block mr-1 text-amber-600" size={16} />
          Substitui todos os dados atuais pelos do arquivo escolhido. Não pode ser desfeito.
        </p>
        <Button
          icon={UploadCloud}
          variant="danger"
          onClick={() => setModalRestaurarAberto(true)}
          disabled={carregando}
        >
          Restaurar backup
        </Button>
      </div>

      {mensagem && (
        <div
          className={`p-4 rounded-lg text-sm mb-6 ${
            mensagem.tipo === "sucesso" ? "bg-green-50 text-green-800" : "bg-red-50 text-red-800"
          }`}
        >
          {mensagem.texto}
        </div>
      )}

      <div className="bg-white rounded-xl border border-gray-200 p-6">
        <h2 className="text-lg font-semibold text-gray-800 mb-2">Backups automáticos</h2>
        <p className="text-sm text-gray-600 mb-4">
          Gerados diariamente neste computador, como rede de segurança — não substituem o backup
          manual guardado em outro lugar.
        </p>
        {backupsAutomaticos.length === 0 ? (
          <p className="text-sm text-gray-400">Nenhum backup automático ainda.</p>
        ) : (
          <ul className="text-sm text-gray-700 space-y-1">
            {backupsAutomaticos.map((b) => (
              <li key={b.nome}>{b.nome}</li>
            ))}
          </ul>
        )}
      </div>

      <ModalContainer
        isOpen={modalRestaurarAberto}
        title="Confirmar restauração"
        onClose={() => setModalRestaurarAberto(false)}
      >
        <p className="text-sm text-gray-700 mb-4">
          Esta ação apaga todos os dados atuais e os substitui pelos do backup escolhido. Para
          confirmar, digite <strong>{FRASE_CONFIRMACAO}</strong> abaixo.
        </p>
        <input
          type="text"
          value={confirmacaoDigitada}
          onChange={(e) => setConfirmacaoDigitada(e.target.value)}
          className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm mb-4"
          placeholder={FRASE_CONFIRMACAO}
        />
        <div className="flex justify-end gap-3">
          <Button variant="secondary" onClick={() => setModalRestaurarAberto(false)}>
            Cancelar
          </Button>
          <Button
            variant="danger"
            disabled={confirmacaoDigitada !== FRASE_CONFIRMACAO}
            onClick={handleConfirmarRestauracao}
          >
            Restaurar
          </Button>
        </div>
      </ModalContainer>
    </LayoutPagina>
  );
}

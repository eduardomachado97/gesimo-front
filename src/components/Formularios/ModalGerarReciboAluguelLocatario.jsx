import { useState, useEffect } from "react";
import Button from "../Button";
import { api } from "../../services/api";
import { prepararReciboAluguelLocatario, baixarReciboAluguelLocatarioPdf } from "../../services/recibos";
import { baixarBlob } from "../../utils/download";
import { mensagemDeErro } from "../../utils/erros";
import { enderecoDoImovel, nomeDoLocador, documentoDoLocador } from "../../utils/posse";
import { mesAtual } from "../../utils/memoriaCalculo";

const classeCampo = "w-full p-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-brand-500 outline-none bg-white";

// Modal da tela do Locatário: escolhe QUAL imóvel (entre os contratos ativos dele, se houver mais de
// um) e o mês de referência, e gera o Recibo de Aluguel — comprovante de que ELE quitou o aluguel
// daquele mês com a imobiliária. Mesmo leiaute visual do recibo gerado na página do Locador, mas sem
// rateio por posse partilhada e sem o bloco de comissão/repasse (assunto entre corretor e locador,
// que não é da conta do locatário). Nunca bloqueia por "aluguel ainda não pago": o próprio PDF mostra
// o que está pendente (mesma filosofia do recibo do locador).
export default function ModalGerarReciboAluguelLocatario({ locatarioId, locatarioNome, locatarioDocumento, contratosAtivos = [], onClose }) {
  const [imovelEscolhido, setImovelEscolhido] = useState(contratosAtivos.length === 1 ? String(contratosAtivos[0].idImovel) : "");
  const [competencia, setCompetencia] = useState(mesAtual());
  const [gerando, setGerando] = useState(false);
  const [erro, setErro] = useState(null);
  // Proprietário(s) do imóvel escolhido (idLocador + nome + documento) — exibidos no recibo só para
  // transparência de quem é o dono do imóvel; recarrega sempre que o imóvel escolhido muda.
  const [locadoresDoImovel, setLocadoresDoImovel] = useState([]);

  useEffect(() => {
    if (!imovelEscolhido) {
      setLocadoresDoImovel([]);
      return;
    }

    let cancelado = false;
    (async () => {
      try {
        const respostaImovel = await api.get(`/imoveis/${imovelEscolhido}`);
        const imovel = respostaImovel.data?.data ?? respostaImovel.data;
        const proprietarios = imovel?.propriedadeimovel || [];

        const locadores = await Promise.all(
          proprietarios.map(async (p) => {
            try {
              const respostaLocador = await api.get(`/locadores/${p.idLocador}`);
              const locador = respostaLocador.data?.data ?? respostaLocador.data;
              return { idLocador: Number(p.idLocador), nome: nomeDoLocador(locador), documento: documentoDoLocador(locador) };
            } catch {
              return { idLocador: Number(p.idLocador), nome: "", documento: "" };
            }
          }),
        );

        if (!cancelado) setLocadoresDoImovel(locadores);
      } catch {
        if (!cancelado) setLocadoresDoImovel([]);
      }
    })();

    return () => { cancelado = true; };
  }, [imovelEscolhido]);

  const gerarEBaixar = async (e) => {
    e.preventDefault();

    if (!imovelEscolhido) {
      setErro("Selecione o imóvel.");
      return;
    }

    setErro(null);
    setGerando(true);
    try {
      const competenciaData = `${competencia}-01`;

      await prepararReciboAluguelLocatario({ idImovel: imovelEscolhido, idLocatario: locatarioId, competencia: competenciaData });

      const { blob, nomeArquivo } = await baixarReciboAluguelLocatarioPdf({
        idImovel: imovelEscolhido,
        idLocatario: locatarioId,
        competencia: competenciaData,
        nomeLocatario: locatarioNome,
        documentoLocatario: locatarioDocumento,
        locadores: locadoresDoImovel,
      });

      baixarBlob(blob, nomeArquivo);
      onClose();
    } catch (erroRequisicao) {
      console.error("Erro ao gerar o recibo de aluguel:", erroRequisicao);
      setErro(mensagemDeErro(erroRequisicao, "Erro ao gerar o recibo de aluguel."));
    } finally {
      setGerando(false);
    }
  };

  return (
    <form onSubmit={gerarEBaixar} className="p-6 space-y-4">
      <p className="text-sm text-gray-500">
        Gera o Recibo de Aluguel: comprova que você quitou o aluguel do mês escolhido com a imobiliária.
      </p>

      <div>
        <label htmlFor="recibo-locatario-imovel" className="block text-sm text-gray-700 mb-1">Imóvel</label>
        <select id="recibo-locatario-imovel" value={imovelEscolhido} onChange={(e) => setImovelEscolhido(e.target.value)} className={classeCampo}>
          <option value="">Selecione um imóvel...</option>
          {contratosAtivos.map((contrato) => (
            <option key={contrato.idImovel} value={String(contrato.idImovel)}>
              {enderecoDoImovel(contrato.imovel || { id: contrato.idImovel })}
            </option>
          ))}
        </select>
        {contratosAtivos.length === 0 && (
          <p className="text-xs text-gray-500 mt-1">Este locatário não tem nenhum contrato ativo.</p>
        )}
      </div>

      <div>
        <label htmlFor="recibo-locatario-mes" className="block text-sm text-gray-700 mb-1">Mês de referência</label>
        <input
          id="recibo-locatario-mes"
          type="month"
          value={competencia}
          onChange={(e) => setCompetencia(e.target.value)}
          className={classeCampo}
        />
      </div>

      {erro && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {erro}
        </div>
      )}

      <div className="pt-4 flex justify-end gap-3 border-t">
        <Button variant="secondary" type="button" onClick={onClose} disabled={gerando}>
          Cancelar
        </Button>
        <Button variant="primary" type="submit" disabled={gerando}>
          {gerando ? "Gerando..." : "Gerar e baixar PDF"}
        </Button>
      </div>
    </form>
  );
}

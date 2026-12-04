import { useEffect, useState } from "react";
import Button from "../Button";
import { api } from "../../services/api";
import { prepararReciboAluguel, baixarReciboAluguelPdf } from "../../services/recibos";
import { buscarContaBancariaPadrao } from "../../services/contaBancaria";
import { baixarBlob } from "../../utils/download";
import { mensagemDeErro } from "../../utils/erros";
import { nomeDoLocatario, documentoDoLocatario, enderecoDoImovel } from "../../utils/posse";
import { mesAtual } from "../../utils/memoriaCalculo";
import ModalRegistrarRepasse from "./ModalRegistrarRepasse";
import SelecaoPrestacaoContas from "../SelecaoPrestacaoContas";
import { parametrosDaSelecao, selecaoPadrao } from "../../utils/prestacaoContas";

const classeCampo = "w-full p-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-brand-500 outline-none bg-white";

// Modal da tela do Locador: escolhe QUAL imóvel (se o locador tiver mais de um) e o mês de referência,
// e gera a Prestação de Contas de Aluguel (= "Recibo de Aluguel do Locador", mesmo documento) —
// comprovante de que o corretor recebeu o aluguel do locatário e está repassando ao locador o valor
// líquido, descontada a comissão. Nunca bloqueia por "aluguel ainda não pago": o próprio PDF mostra
// claramente o que está pendente (mesma filosofia da Memória de Cálculo e do Informe de Rendimentos).
export default function ModalGerarReciboAluguel({ locadorId, locadorNome, locadorDocumento, imoveis = [], onClose }) {
  const [imovelEscolhido, setImovelEscolhido] = useState(imoveis.length === 1 ? String(imoveis[0].id) : "");
  const [competencia, setCompetencia] = useState(mesAtual());
  const [gerando, setGerando] = useState(false);
  const [erro, setErro] = useState(null);
  // Depois do download, se o mês não estiver pendente, oferece registrar o repasse na hora — os valores
  // já calculados pela prévia ficam guardados aqui para pré-preencher ModalRegistrarRepasse.
  const [reciboGerado, setReciboGerado] = useState(null); // previa da API, só quando repasse.pendente === false
  const [registrandoRepasse, setRegistrandoRepasse] = useState(false);

  // Prévia do imóvel/mês escolhidos (com o que pode entrar) e o que o usuário marcou
  const [previaDoMes, setPreviaDoMes] = useState(null);
  const [selecao, setSelecao] = useState(null);

  useEffect(() => {
    if (!imovelEscolhido || !competencia) return undefined;
    let cancelado = false;

    prepararReciboAluguel({ idImovel: imovelEscolhido, idLocador: locadorId, competencia: `${competencia}-01` })
      .then((previa) => {
        if (cancelado) return;
        setErro(null);
        setPreviaDoMes({ chave: `${imovelEscolhido}|${competencia}`, ...previa });
        setSelecao(selecaoPadrao(previa));
      })
      .catch((falha) => {
        if (cancelado) return;
        setPreviaDoMes(null);
        setErro(mensagemDeErro(falha, "Erro ao carregar os dados da prestação de contas."));
      });

    return () => {
      cancelado = true;
    };
  }, [imovelEscolhido, competencia, locadorId]);

  // Só vale a prévia do imóvel e mês que estão na tela agora
  const previaAtual = previaDoMes?.chave === `${imovelEscolhido}|${competencia}` ? previaDoMes : null;

  // nomeLocador/documentoLocador já vêm prontos da tela do locador (que sempre os fornece)
  const nomeLocador = locadorNome;
  const documentoLocador = locadorDocumento;

  const gerarEBaixar = async (e) => {
    e.preventDefault();

    if (!imovelEscolhido) {
      setErro("Selecione o imóvel.");
      return;
    }

    if (!previaAtual) return;

    setErro(null);
    setGerando(true);
    try {
      const competenciaData = `${competencia}-01`;

      // A prévia diz qual é o locatário atual do imóvel — só se sabe isso depois de consultar o
      // contrato ativo (mesmo padrão em 2 passos já usado no Informe de Rendimentos).
      const escolhas = parametrosDaSelecao(selecao);
      const previa = await prepararReciboAluguel({ idImovel: imovelEscolhido, idLocador: locadorId, competencia: competenciaData, ...escolhas });

      let nomeLocatario;
      let documentoLocatario;
      if (previa.contrato?.idLocatario) {
        const resposta = await api.get(`/locatarios/${previa.contrato.idLocatario}`);
        const locatario = resposta.data?.data ?? resposta.data;
        nomeLocatario = nomeDoLocatario(locatario);
        documentoLocatario = documentoDoLocatario(locatario);
      }

      const contaPadrao = await buscarContaBancariaPadrao();

      const { blob, nomeArquivo } = await baixarReciboAluguelPdf({
        idImovel: imovelEscolhido,
        idLocador: locadorId,
        competencia: competenciaData,
        ...escolhas,
        nomeLocador,
        documentoLocador,
        ...(nomeLocatario && { nomeLocatario, documentoLocatario }),
        ...(contaPadrao && { nomeAdministradora: contaPadrao.titular, documentoAdministradora: contaPadrao.documentoTitular }),
      });

      baixarBlob(blob, nomeArquivo);

      // Sem líquido positivo não há repasse a registrar
      if (!previa.repasse.pendente && previa.repasse.valorLiquido >= 0) {
        setReciboGerado({ ...previa, selecao });
      } else {
        onClose();
      }
    } catch (erroRequisicao) {
      console.error("Erro ao gerar o recibo de aluguel:", erroRequisicao);
      setErro(mensagemDeErro(erroRequisicao, "Erro ao gerar o recibo de aluguel."));
    } finally {
      setGerando(false);
    }
  };

  if (registrandoRepasse) {
    return (
      <ModalRegistrarRepasse
        locadorId={locadorId}
        imoveis={imoveis}
        valoresIniciais={{
          idImovel: reciboGerado.idImovel,
          idContrato: reciboGerado.contrato?.id,
          competencia: reciboGerado.competencia,
          // O repasse abre com as mesmas escolhas do documento recém-gerado
          selecao: reciboGerado.selecao,
        }}
        onClose={onClose}
        onSuccess={onClose}
      />
    );
  }

  if (reciboGerado) {
    return (
      <div className="p-6 space-y-4">
        <p className="text-sm text-gray-700">
          Prestação de Contas de Aluguel gerada e baixada com sucesso. Gostaria de registrar este repasse agora?
        </p>

        <div className="pt-4 flex justify-end gap-3 border-t">
          <Button variant="secondary" type="button" onClick={onClose}>
            Não, fechar
          </Button>
          <Button variant="primary" type="button" onClick={() => setRegistrandoRepasse(true)}>
            Registrar repasse
          </Button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={gerarEBaixar} className="p-6 space-y-4">
      <p className="text-sm text-gray-500">
        Gera a Prestação de Contas de Aluguel: comprova o valor recebido do locatário, a comissão retida
        e o valor líquido repassado a este locador no mês escolhido.
      </p>

      <div>
        <label htmlFor="recibo-imovel" className="block text-sm text-gray-700 mb-1">Imóvel</label>
        <select id="recibo-imovel" value={imovelEscolhido} onChange={(e) => setImovelEscolhido(e.target.value)} className={classeCampo}>
          <option value="">Selecione um imóvel...</option>
          {imoveis.map((imovel) => (
            <option key={imovel.id} value={String(imovel.id)}>{enderecoDoImovel(imovel)}</option>
          ))}
        </select>
        {imoveis.length === 0 && (
          <p className="text-xs text-gray-500 mt-1">Este locador não está vinculado a nenhum imóvel.</p>
        )}
      </div>

      <div>
        <label htmlFor="recibo-mes" className="block text-sm text-gray-700 mb-1">Mês de referência</label>
        <input
          id="recibo-mes"
          type="month"
          value={competencia}
          onChange={(e) => setCompetencia(e.target.value)}
          className={classeCampo}
        />
      </div>

      {previaAtual && selecao && <SelecaoPrestacaoContas previa={previaAtual} selecao={selecao} onChange={setSelecao} />}
      {imovelEscolhido && !previaAtual && !erro && <p className="text-sm text-gray-500">Carregando os itens do mês...</p>}

      {erro && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {erro}
        </div>
      )}

      <div className="pt-4 flex justify-end gap-3 border-t">
        <Button variant="secondary" type="button" onClick={onClose} disabled={gerando}>
          Cancelar
        </Button>
        <Button variant="primary" type="submit" disabled={gerando || !previaAtual}>
          {gerando ? "Gerando..." : "Gerar e baixar PDF"}
        </Button>
      </div>
    </form>
  );
}

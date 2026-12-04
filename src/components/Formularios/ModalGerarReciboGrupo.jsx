import { useEffect, useState } from "react";
import Button from "../Button";
import { api } from "../../services/api";
import { prepararMemoriaGrupo } from "../../services/memoriaGrupo";
import { prepararReciboGrupo, baixarReciboGrupoPdf } from "../../services/recibos";
import { buscarContaBancariaPadrao } from "../../services/contaBancaria";
import { baixarBlob } from "../../utils/download";
import { mensagemDeErro } from "../../utils/erros";
import { nomeDoLocador, documentoDoLocador, nomeDoLocatario, documentoDoLocatario } from "../../utils/posse";
import { mesAtual } from "../../utils/memoriaCalculo";
import ModalRegistrarRepasse from "./ModalRegistrarRepasse";
import SelecaoPrestacaoContas from "../SelecaoPrestacaoContas";
import { parametrosDaSelecao, selecaoPadrao } from "../../utils/prestacaoContas";

const classeCampo = "w-full p-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-brand-500 outline-none bg-white";

// Prestação de Contas (recibo do locador) de um GRUPO: escolhe o locador e o mês e baixa UM documento que soma
// todas as lojas do grupo (cada contrato com a sua comissão). Nunca bloqueia por "aluguel ainda não pago": o PDF
// mostra o que está pendente.
export default function ModalGerarReciboGrupo({ grupoId, onClose }) {
  const [competencia, setCompetencia] = useState(mesAtual());
  const [locadores, setLocadores] = useState([]);
  const [locadorEscolhido, setLocadorEscolhido] = useState("");
  const [carregando, setCarregando] = useState(true);
  const [gerando, setGerando] = useState(false);
  const [erro, setErro] = useState(null);
  // Depois do download, se algum contrato já foi pago, oferece registrar o repasse do grupo na hora (um registro por
  // locador e mês, com o total): a prévia já traz os valores calculados
  const [reciboGerado, setReciboGerado] = useState(null);
  const [registrandoRepasse, setRegistrandoRepasse] = useState(false);

  // Os locadores que recebem em alguma loja do grupo (a preparação da memória já os lista)
  useEffect(() => {
    let montado = true;

    prepararMemoriaGrupo(grupoId, `${mesAtual()}-01`)
      .then(async (preparacao) => {
        const lista = await Promise.all(
          (preparacao.proprietarios ?? []).map(async ({ idLocador }) => {
            try {
              const resposta = await api.get(`/locadores/${idLocador}`);
              const locador = resposta.data?.data ?? resposta.data;
              return { id: String(idLocador), nome: nomeDoLocador(locador), documento: documentoDoLocador(locador) };
            } catch {
              return { id: String(idLocador), nome: `Locador #${idLocador}`, documento: undefined };
            }
          }),
        );
        if (montado) setLocadores(lista);
      })
      .catch((falha) => montado && setErro(mensagemDeErro(falha, "Erro ao carregar os locadores do grupo.")))
      .finally(() => montado && setCarregando(false));

    return () => {
      montado = false;
    };
  }, [grupoId]);

  // Prévia do locador/mês escolhidos (com o que pode entrar) e o que o usuário marcou
  const [previaDoMes, setPreviaDoMes] = useState(null);
  const [selecao, setSelecao] = useState(null);

  useEffect(() => {
    if (!locadorEscolhido || !competencia) return undefined;
    let cancelado = false;

    prepararReciboGrupo({ idGrupo: grupoId, idLocador: locadorEscolhido, competencia: `${competencia}-01` })
      .then((previa) => {
        if (cancelado) return;
        setErro(null);
        setPreviaDoMes({ chave: `${locadorEscolhido}|${competencia}`, ...previa });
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
  }, [grupoId, locadorEscolhido, competencia]);

  const previaAtual = previaDoMes?.chave === `${locadorEscolhido}|${competencia}` ? previaDoMes : null;

  const gerarEBaixar = async (evento) => {
    evento.preventDefault();
    const locador = locadores.find((candidato) => candidato.id === locadorEscolhido);
    if (!locador) return setErro("Selecione o locador.");
    if (!previaAtual) return undefined;

    setErro(null);
    setGerando(true);
    try {
      const competenciaData = `${competencia}-01`;
      const escolhas = parametrosDaSelecao(selecao);
      const previa = await prepararReciboGrupo({ idGrupo: grupoId, idLocador: locador.id, competencia: competenciaData, ...escolhas });

      // O locatário do grupo é o do contrato (o primeiro bloco basta: o usuário confirmou que é sempre o mesmo)
      let nomeLocatario;
      let documentoLocatario;
      const idLocatario = previa.blocos?.[0]?.idLocatario;
      if (idLocatario) {
        const resposta = await api.get(`/locatarios/${idLocatario}`);
        const locatario = resposta.data?.data ?? resposta.data;
        nomeLocatario = nomeDoLocatario(locatario);
        documentoLocatario = documentoDoLocatario(locatario);
      }

      const contaPadrao = await buscarContaBancariaPadrao();

      const { blob, nomeArquivo } = await baixarReciboGrupoPdf({
        idGrupo: grupoId,
        idLocador: locador.id,
        competencia: competenciaData,
        ...escolhas,
        nomeLocador: locador.nome,
        documentoLocador: locador.documento,
        ...(nomeLocatario && { nomeLocatario, documentoLocatario }),
        ...(contaPadrao && { nomeAdministradora: contaPadrao.titular, documentoAdministradora: contaPadrao.documentoTitular }),
      });

      baixarBlob(blob, nomeArquivo);

      // Sem líquido positivo não há repasse a registrar
      if (previa.pendente || previa.total.valorLiquido < 0) onClose();
      else setReciboGerado({ ...previa, locador, selecao });
    } catch (falha) {
      console.error("Erro ao gerar a prestação de contas do grupo:", falha);
      setErro(mensagemDeErro(falha, "Erro ao gerar a prestação de contas do grupo."));
    } finally {
      setGerando(false);
    }
  };

  if (carregando) return <p className="text-gray-500 py-6 text-center">Carregando...</p>;

  if (registrandoRepasse) {
    return (
      <ModalRegistrarRepasse
        locadorId={reciboGerado.locador.id}
        imovelFixo={{ id: reciboGerado.idImovelAncora, endereco: `Grupo ${reciboGerado.grupo.nome} (soma das lojas)` }}
        valoresIniciais={{
          idImovel: reciboGerado.idImovelAncora,
          idGrupo: grupoId,
          nomeGrupo: reciboGerado.grupo.nome,
          competencia: reciboGerado.competencia,
          selecao: reciboGerado.selecao,
        }}
        onClose={onClose}
        onSuccess={onClose}
      />
    );
  }

  if (reciboGerado) {
    return (
      <div className="p-2 space-y-4">
        <p className="text-sm text-gray-700">
          Prestação de contas do grupo gerada e baixada. Gostaria de registrar agora o repasse a este locador, com o total
          de todas as lojas ({reciboGerado.total.valorLiquido.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })})?
        </p>
        <div className="pt-4 flex justify-end gap-3 border-t">
          <Button variant="secondary" type="button" onClick={onClose}>Não, fechar</Button>
          <Button variant="primary" type="button" onClick={() => setRegistrandoRepasse(true)}>Registrar repasse</Button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={gerarEBaixar} className="p-2 space-y-4">
      <p className="text-sm text-gray-500">
        Gera um único documento por locador, somando todas as lojas do grupo: o aluguel recebido, a comissão retida de
        cada contrato e o valor líquido repassado.
      </p>

      <div>
        <label htmlFor="recibo-grupo-locador" className="block text-sm text-gray-700 mb-1">Locador</label>
        <select id="recibo-grupo-locador" value={locadorEscolhido} onChange={(e) => setLocadorEscolhido(e.target.value)} className={classeCampo}>
          <option value="">Selecione o locador...</option>
          {locadores.map((locador) => <option key={locador.id} value={locador.id}>{locador.nome}</option>)}
        </select>
        {locadores.length === 0 && <p className="text-xs text-gray-500 mt-1">Nenhuma loja deste grupo tem contrato ativo com proprietário cadastrado.</p>}
      </div>

      <div>
        <label htmlFor="recibo-grupo-mes" className="block text-sm text-gray-700 mb-1">Mês de referência</label>
        <input id="recibo-grupo-mes" type="month" value={competencia} onChange={(e) => setCompetencia(e.target.value)} className={classeCampo} required />
      </div>

      {previaAtual && selecao && <SelecaoPrestacaoContas previa={previaAtual} selecao={selecao} onChange={setSelecao} />}
      {locadorEscolhido && !previaAtual && !erro && <p className="text-sm text-gray-500">Carregando os itens do mês...</p>}

      {erro && <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{erro}</div>}

      <div className="pt-4 flex justify-end gap-3 border-t">
        <Button variant="secondary" type="button" onClick={onClose} disabled={gerando}>Cancelar</Button>
        <Button variant="primary" type="submit" disabled={gerando || !previaAtual}>
          {gerando ? "Gerando..." : "Gerar e baixar PDF"}
        </Button>
      </div>
    </form>
  );
}

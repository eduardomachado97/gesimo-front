import { useEffect, useState } from "react";
import { api } from "../../services/api";
import { nomeDoLocador } from "../../utils/posse";
import { tipoAbateDoLocador } from "../../utils/proprietarioDaDespesa";

// Os donos do imóvel, com nome
async function carregarProprietarios(idImovel) {
  const resposta = await api.get(`/imoveis/${idImovel}`);
  const imovel = resposta.data?.data ?? resposta.data;

  return Promise.all(
    (imovel.propriedadeimovel ?? []).map(async (propriedade) => {
      const id = String(propriedade.idLocador);
      try {
        const retorno = await api.get(`/locadores/${id}`);
        return { id, nome: nomeDoLocador(retorno.data?.data ?? retorno.data) };
      } catch {
        return { id, nome: `Locador #${id}` };
      }
    }),
  );
}

// Num imóvel com mais de um dono, diz de quem a despesa será abatida na prestação de contas e no repasse: de todos
// (dividida pela posse) ou de um só (valor cheio). Não aparece em aluguel/acréscimo nem em imóvel de um dono.
export default function SeletorProprietario({ tipo, idLocadorDestino, idImovel, onChange }) {
  const [donos, setDonos] = useState({ idImovel: null, lista: [] });
  const abate = tipoAbateDoLocador(tipo) && Boolean(idImovel);

  useEffect(() => {
    if (!abate) return undefined;
    let cancelado = false;

    carregarProprietarios(idImovel)
      .then((lista) => !cancelado && setDonos({ idImovel, lista }))
      .catch((erro) => console.error("Erro ao carregar os proprietários do imóvel:", erro));

    return () => {
      cancelado = true;
    };
  }, [abate, idImovel]);

  if (!abate || donos.idImovel !== idImovel || donos.lista.length < 2) return null;

  return (
    <div>
      <label htmlFor="despesa-proprietario" className="block text-sm text-gray-700 mb-1">Abatida de qual proprietário?</label>
      <select
        id="despesa-proprietario"
        value={idLocadorDestino ?? ""}
        onChange={(e) => onChange(e.target.value)}
        className="w-full p-2 border border-gray-300 rounded-lg text-sm bg-white focus:ring-2 focus:ring-brand-500 outline-none"
      >
        <option value="">Todos (dividida pela posse)</option>
        {donos.lista.map((dono) => (
          <option key={dono.id} value={dono.id}>Só {dono.nome} (valor cheio)</option>
        ))}
      </select>
    </div>
  );
}

import { useCallback, useEffect, useState } from "react";
import { listarIndices } from "../services/indices";
import { mensagemDeErro } from "../utils/erros";

// Carrega os índices econômicos (IGP-M/IPCA) cadastrados. "recarregar" busca de novo (ex.: depois de
// cadastrar/editar/excluir), mantendo a lista atual na tela até a resposta chegar.
export default function useIndices() {
  const [estado, setEstado] = useState({ indices: [], carregando: true, erro: null });
  const [tentativa, setTentativa] = useState(0);

  useEffect(() => {
    let ativo = true;

    listarIndices()
      .then((indices) => {
        if (ativo) setEstado({ indices: Array.isArray(indices) ? indices : [], carregando: false, erro: null });
      })
      .catch((erro) => {
        console.error("Erro ao carregar os índices econômicos:", erro);
        if (ativo) {
          setEstado((atual) => ({
            ...atual,
            carregando: false,
            erro: mensagemDeErro(erro, "Não foi possível carregar os índices econômicos."),
          }));
        }
      });

    return () => {
      ativo = false;
    };
  }, [tentativa]);

  const recarregar = useCallback(() => setTentativa((n) => n + 1), []);

  return { ...estado, recarregar };
}

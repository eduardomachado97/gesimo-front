import { useCallback, useEffect, useState } from "react";
import { listarUsuarios } from "../services/usuarios";
import { mensagemDeErro } from "../utils/erros";

// Carrega a lista de usuários. "recarregar" busca de novo (ex.: depois de resetar uma senha),
// mantendo a lista atual na tela até a resposta chegar.
export default function useUsuarios() {
  const [estado, setEstado] = useState({ usuarios: [], carregando: true, erro: null });
  const [tentativa, setTentativa] = useState(0);

  useEffect(() => {
    let ativo = true;

    listarUsuarios()
      .then((usuarios) => {
        if (ativo) setEstado({ usuarios: Array.isArray(usuarios) ? usuarios : [], carregando: false, erro: null });
      })
      .catch((erro) => {
        console.error("Erro ao carregar os usuários:", erro);
        if (ativo) {
          setEstado((atual) => ({
            ...atual,
            carregando: false,
            erro: mensagemDeErro(erro, "Não foi possível carregar os usuários."),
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

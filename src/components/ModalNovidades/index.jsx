import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import Button from "../Button";
import ModalContainer from "../ModalContainer";
import { TIPOS_DE_NOVIDADE, aoPedirNovidades, listarVersoes, listarVersoesNaoVistas, marcarNovidadesComoVistas } from "../../utils/novidades";

const TELAS_SEM_LOGIN = ["/", "/cadastro"];

const formatarDia = (data) => (data ? data.split("-").reverse().join("/") : "");

function Versao({ versao }) {
  return (
    <section>
      <h3 className="text-sm font-semibold text-gray-900 mb-2">
        Versão {versao.versao}
        {versao.data && <span className="ml-2 font-normal text-gray-500">{formatarDia(versao.data)}</span>}
      </h3>
      <ul className="space-y-3">
        {versao.itens.map((item) => {
          const tipo = TIPOS_DE_NOVIDADE[item.tipo] ?? TIPOS_DE_NOVIDADE.melhoria;
          return (
            <li key={item.texto} className="flex items-start gap-3 text-sm text-gray-700">
              <span className={`shrink-0 w-20 text-center px-2 py-0.5 rounded-full text-xs font-semibold border ${tipo.classe}`}>{tipo.rotulo}</span>
              <span>{item.texto}</span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

// Abre sozinha, depois do login, na primeira vez que o programa roda numa versão nova; pelo menu do usuário
// ("Novidades") mostra o histórico inteiro.
export default function ModalNovidades() {
  const { pathname } = useLocation();
  const [naoVistas, setNaoVistas] = useState(listarVersoesNaoVistas);
  const [mostrarHistorico, setMostrarHistorico] = useState(false);

  useEffect(() => aoPedirNovidades(() => setMostrarHistorico(true)), []);

  const logado = !TELAS_SEM_LOGIN.includes(pathname);
  const versoes = mostrarHistorico ? listarVersoes() : naoVistas;
  const aberta = logado && (mostrarHistorico || naoVistas.length > 0);

  const fechar = () => {
    marcarNovidadesComoVistas();
    setNaoVistas([]);
    setMostrarHistorico(false);
  };

  return (
    <ModalContainer isOpen={aberta} onClose={fechar} title={mostrarHistorico ? "Novidades do GesImo" : "O GesImo foi atualizado"}>
      <div className="space-y-6">
        {versoes.length === 0 ? (
          <p className="text-sm text-gray-500">Nenhuma novidade registrada ainda.</p>
        ) : (
          versoes.map((versao) => <Versao key={versao.versao} versao={versao} />)
        )}
        <div className="pt-4 flex justify-end border-t">
          <Button variant="primary" type="button" onClick={fechar}>Entendi</Button>
        </div>
      </div>
    </ModalContainer>
  );
}

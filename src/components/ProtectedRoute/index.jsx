import React, { useEffect, useReducer, useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { getAccessToken, getRole, isTokenValid, limparSessao } from '../../utils/auth';
import { renovarSessao, sessaoFoiEncerrada } from '../../services/api';

// "role" é opcional: quando informado (ex.: role="ADMIN"), só esse papel acessa a rota.
// Isso apenas evita que o usuário veja uma tela que o servidor recusaria de qualquer forma.
export default function ProtectedRoute({ children, role }) {
  const location = useLocation();

  // Resultado da última tentativa de renovar a sessão, quando o access token (vida curta) venceu:
  //  - 'recusada': o servidor recusou o refresh token (expirou/foi revogado) — aí sim vai ao login;
  //  - 'sem-conexao': rede/servidor fora — o usuário continua logado e só precisa tentar de novo.
  const [situacaoDaRenovacao, setSituacaoDaRenovacao] = useState(null);
  const [tentativa, setTentativa] = useState(0);
  const [, forcarNovaRenderizacao] = useReducer((contador) => contador + 1, 0);

  // Reavalia a cada troca de localização (location.key) e não só ao montar: o React Router reaproveita
  // este componente ao navegar entre telas da mesma rota (ex.: /imoveis/1 -> /imoveis/2), e o access
  // token pode ter vencido enquanto a pessoa estava parada na tela. Antes, essa renderização via o
  // token vencido e mandava ao login SEM tentar renovar, derrubando uma sessão ainda válida.
  useEffect(() => {
    if (isTokenValid(getAccessToken())) return;

    renovarSessao()
      .then(() => setSituacaoDaRenovacao(null))
      .catch((erro) => {
        const sessaoEncerrada = sessaoFoiEncerrada(erro);
        // Descarta o access token vencido da memória: sem isso o Login o enxergaria como "já logado",
        // devolveria o usuário a esta rota, e as duas telas se alternariam sem parar.
        if (sessaoEncerrada) limparSessao();
        setSituacaoDaRenovacao(sessaoEncerrada ? 'recusada' : 'sem-conexao');
      })
      .finally(forcarNovaRenderizacao);
  }, [tentativa, location.key]);

  if (situacaoDaRenovacao === 'sem-conexao') {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center gap-3 bg-white text-sm text-gray-600">
        <p>Não foi possível conectar ao servidor. Você continua conectado.</p>
        <button
          type="button"
          onClick={() => {
            setSituacaoDaRenovacao(null);
            setTentativa((atual) => atual + 1);
          }}
          className="rounded-lg bg-brand-600 px-4 py-2 font-semibold text-white hover:bg-brand-700"
        >
          Tentar novamente
        </button>
      </div>
    );
  }

  if (situacaoDaRenovacao === 'recusada') {
    // "destino" lembra a página pedida: o Login volta para ela depois de autenticar.
    return (
      <Navigate
        to="/"
        state={{ mensagem: "Por favor efetue o login", destino: `${location.pathname}${location.search}` }}
        replace
      />
    );
  }

  // Token vencido e a renovação ainda em andamento (o efeito acima acabou de disparar): não mostra a
  // tela nem decide nada ainda.
  if (!isTokenValid(getAccessToken())) {
    return null;
  }

  if (role && getRole() !== role) {
    return <Navigate to="/dashboard" replace />;
  }

  return children;
}

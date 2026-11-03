import React, { useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { getAccessToken, getRole, isTokenValid } from '../../utils/auth';
import { renovarSessao } from '../../services/api';

// "role" é opcional: quando informado (ex.: role="ADMIN"), só esse papel acessa a rota.
// Isso apenas evita que o usuário veja uma tela que o servidor recusaria de qualquer forma.
export default function ProtectedRoute({ children, role }) {
  // O App.jsx já tenta renovar a sessão uma vez ao carregar a página inteira; esta segunda tentativa
  // cobre o caso de o access token (vida curta) expirar enquanto o usuário já está navegando dentro
  // do app e entra numa nova rota protegida sem passar por uma chamada de API antes (que é o que
  // normalmente aciona a renovação automática do interceptor em services/api.js).
  const [verificandoSessao, setVerificandoSessao] = useState(!isTokenValid(getAccessToken()));

  useEffect(() => {
    if (isTokenValid(getAccessToken())) return;

    renovarSessao().catch(() => {}).finally(() => setVerificandoSessao(false));
  }, []);

  if (verificandoSessao) {
    return null;
  }

  const token = getAccessToken();
  if (!token || !isTokenValid(token)) {
    return <Navigate to="/" state={{ mensagem: "Por favor efetue o login" }} replace />;
  }

  if (role && getRole() !== role) {
    return <Navigate to="/dashboard" replace />;
  }

  return children;
}

import React, { useEffect, useState } from 'react';
import { BrowserRouter, HashRouter, Routes, Route } from 'react-router-dom';
import { renovarSessao } from './services/api';
import Login from './pages/Login';
import Cadastro from './pages/Cadastro';
import Dashboard from './pages/Dashboard'; 
import Locadores from './pages/Locadores';
import Locatarios from './pages/Locatarios';
import DetalhesLocatario from './pages/Locatarios/detalhes';
import Imoveis from './pages/Imoveis';
import DetalhesImovel from './pages/Imoveis/detalhes';
import DetalhesLocador from './pages/Locadores/detalhes';
import Agendamentos from './pages/Agendamentos';
import Irrf from './pages/Irrf';
import GerenciarIrrf from './pages/Irrf/gerenciar';
import ContasBancarias from './pages/ContasBancarias';
import MemoriasCalculo from './pages/MemoriasCalculo';
import Backup from './pages/Backup';
import Usuarios from './pages/Usuarios';
import ProtectedRoute from './components/ProtectedRoute';
import BarraDeTitulo from './components/BarraDeTitulo';

export default function App() {
  // O access token vive só em memória e se perde a cada reload — por isso, antes de decidir se
  // alguém está logado, tentamos renovar a sessão usando o refresh token do cookie httpOnly (presente
  // só quando o usuário marcou "Manter-se conectado" no login). Sem isso, qualquer F5 deslogaria todo
  // mundo, mesmo quem pediu para ser mantido conectado por 15 dias.
  const [verificandoSessao, setVerificandoSessao] = useState(true);

  useEffect(() => {
    // "tentarNovamente: false" — essa é só a checagem silenciosa de abertura, não deve herdar o
    // retry de 3 tentativas/20s do axios (ver a nota longa em services/api.js): falha rápido e cai
    // no login, em vez de deixar a tela em branco presa por até 90s.
    renovarSessao({ tentarNovamente: false })
      .catch(() => {}) // sem refresh token válido: segue como "deslogado", tratado pelas rotas abaixo
      .finally(() => setVerificandoSessao(false));
  }, []);

  // BrowserRouter usa a History API (caminho "limpo", ex. /dashboard) — funciona bem servido por
  // http:// (nuvem/Docker), mas quebra dentro do executável Electron: ali a página é carregada via
  // file://, cujo "pathname" é o caminho inteiro do arquivo no disco, não "/" — nenhuma rota bate,
  // tela fica em branco mesmo com os assets carregando certo. HashRouter guarda o caminho depois de
  // um "#" (ex. file:///.../index.html#/dashboard), independente de onde o arquivo está no disco —
  // por isso só é usado dentro do Electron (window.gesimoDesktop, exposto pelo preload.js).
  const Router = window.gesimoDesktop ? HashRouter : BrowserRouter;

  // Wrapper com altura de viewport de verdade (h-screen) nos dois contextos — a titlebar (só dentro
  // do Electron, ver BarraDeTitulo) ocupa uma faixa fixa no topo, e o resto do conteúdo usa o espaço
  // que sobra (flex-1 min-h-0). Páginas internas usam h-full (não h-screen) pra caber exatamente
  // nesse espaço — ver nota em index.css sobre html/body/#root precisarem de altura resolvível.
  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden">
      <BarraDeTitulo />
      <div className="min-h-0 flex-1">
        {verificandoSessao ? (
          // Tela mínima em vez de branca pura — mesmo os poucos segundos que essa checagem leva não
          // devem parecer "o programa travou".
          <div className="flex h-full w-full items-center justify-center bg-white text-sm text-gray-400">
            Carregando...
          </div>
        ) : (
          <Router>
            <Routes>
              {/* <!-- Rota raiz (/) renderiza o Login --> */}
              <Route path="/" element={<Login />} />

              {/* <!-- Rota /cadastro renderiza o Cadastro --> */}
              <Route path="/cadastro" element={<Cadastro />} />

              {/* <!-- Rota /dashboard renderiza o Dashboard --> */}
              <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />

              {/* <!-- Rota /locadores renderiza o Locadores --> */}
              <Route path="/locadores" element={<ProtectedRoute><Locadores /></ProtectedRoute>} />
              <Route path="/locadores/:id" element={<ProtectedRoute><DetalhesLocador/></ProtectedRoute>} />

              {/* <!-- Rota /locatarios renderiza o Locatários --> */}
              <Route path="/locatarios" element={<ProtectedRoute><Locatarios /></ProtectedRoute>} />
              <Route path="/locatarios/:id" element={<ProtectedRoute><DetalhesLocatario/></ProtectedRoute>} />

              {/* <!-- Rota /imoveis renderiza o Imóveis --> */}
              <Route path="/imoveis" element={<ProtectedRoute><Imoveis /></ProtectedRoute>} />
              <Route path="/imoveis/:id" element={<ProtectedRoute><DetalhesImovel/></ProtectedRoute>} />

              {/* <!-- Rota /agendamentos renderiza o Agendamento --> */}
              <Route path="/agendamentos" element={<ProtectedRoute><Agendamentos /></ProtectedRoute>} />

              {/* <!-- Tabelas IR: consulta para todos; edição só para ADMIN --> */}
              <Route path="/irrf" element={<ProtectedRoute><Irrf /></ProtectedRoute>} />
              <Route path="/irrf/gerenciar" element={<ProtectedRoute role="ADMIN"><GerenciarIrrf /></ProtectedRoute>} />

              {/* <!-- Contas bancárias: CRUD aberto a qualquer usuário autenticado --> */}
              <Route path="/contas-bancarias" element={<ProtectedRoute><ContasBancarias /></ProtectedRoute>} />

              {/* <!-- Consulta geral das memórias de cálculo já geradas --> */}
              <Route path="/memorias-calculo" element={<ProtectedRoute><MemoriasCalculo /></ProtectedRoute>} />

              {/* <!-- Backup/restauração: só existe de verdade dentro do executável desktop --> */}
              <Route path="/backup" element={<ProtectedRoute role="ADMIN"><Backup /></ProtectedRoute>} />

              {/* <!-- Usuários: gerenciar contas, incluindo resetar senha de quem esqueceu --> */}
              <Route path="/usuarios" element={<ProtectedRoute role="ADMIN"><Usuarios /></ProtectedRoute>} />
            </Routes>
          </Router>
        )}
      </div>
    </div>
  );
}
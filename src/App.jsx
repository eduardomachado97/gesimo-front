import React, { Suspense, lazy, useEffect, useState } from 'react';
import { BrowserRouter, HashRouter, Routes, Route } from 'react-router-dom';
import { renovarSessao } from './services/api';
import ProtectedRoute from './components/ProtectedRoute';
import BarraDeTitulo from './components/BarraDeTitulo';
import ModalNovidades from './components/ModalNovidades';
import { aoPedirAtualizacao } from './utils/atualizarPagina';

// Login é carregado de forma eager: é a tela que todo mundo vê primeiro, então não faz sentido
// atrasá-la com o overhead de um chunk extra. Todo o resto só é necessário depois do login, então
// vira um chunk próprio via lazy() — o bundle inicial deixa de carregar recharts/lucide-react/
// date-fns de páginas que talvez nunca sejam abertas, o que importa especialmente no cliente
// desktop (Electron carregando via file://, sem cache de CDN entre sessões).
import Login from './pages/Login';
const Cadastro = lazy(() => import('./pages/Cadastro'));
const Dashboard = lazy(() => import('./pages/Dashboard'));
const Locadores = lazy(() => import('./pages/Locadores'));
const Locatarios = lazy(() => import('./pages/Locatarios'));
const DetalhesLocatario = lazy(() => import('./pages/Locatarios/detalhes'));
const Imoveis = lazy(() => import('./pages/Imoveis'));
const DetalhesImovel = lazy(() => import('./pages/Imoveis/detalhes'));
const DetalhesGrupo = lazy(() => import('./pages/Imoveis/grupo'));
const DetalhesLocador = lazy(() => import('./pages/Locadores/detalhes'));
const Agendamentos = lazy(() => import('./pages/Agendamentos'));
const Irrf = lazy(() => import('./pages/Irrf'));
const GerenciarIrrf = lazy(() => import('./pages/Irrf/gerenciar'));
const ContasBancarias = lazy(() => import('./pages/ContasBancarias'));
const MemoriasCalculo = lazy(() => import('./pages/MemoriasCalculo'));
const Repasses = lazy(() => import('./pages/Repasses'));
const Backup = lazy(() => import('./pages/Backup'));
const Usuarios = lazy(() => import('./pages/Usuarios'));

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

  // Trocar essa chave remonta a rota atual e refaz as buscas de dados, sem recarregar o documento.
  const [versaoDaPagina, setVersaoDaPagina] = useState(0);

  useEffect(() => aoPedirAtualizacao(() => setVersaoDaPagina((atual) => atual + 1)), []);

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
            <ModalNovidades />
            {/* Suspense cobre só as rotas que são lazy — Login (acima) nunca passa por aqui, então
                a tela inicial não mostra esse fallback nem por um instante. */}
            <Suspense
              key={versaoDaPagina}
              fallback={
                <div className="flex h-full w-full items-center justify-center bg-white text-sm text-gray-400">
                  Carregando...
                </div>
              }
            >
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
              <Route path="/imoveis/grupos/:id" element={<ProtectedRoute><DetalhesGrupo /></ProtectedRoute>} />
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
              <Route path="/repasses" element={<ProtectedRoute><Repasses /></ProtectedRoute>} />

              {/* <!-- Backup/restauração: só existe de verdade dentro do executável desktop --> */}
              <Route path="/backup" element={<ProtectedRoute role="ADMIN"><Backup /></ProtectedRoute>} />

              {/* <!-- Usuários: gerenciar contas, incluindo resetar senha de quem esqueceu --> */}
              <Route path="/usuarios" element={<ProtectedRoute role="ADMIN"><Usuarios /></ProtectedRoute>} />
              </Routes>
            </Suspense>
          </Router>
        )}
      </div>
    </div>
  );
}
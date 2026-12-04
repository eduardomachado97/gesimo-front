// src/pages/Login/index.jsx
import React, { useEffect, useState } from "react";
import { useNavigate, Link, useLocation } from "react-router-dom"; // Ferramenta para mudar de página
import { Eye, EyeOff } from "lucide-react"; // Ícones minimalistas para a senha
import { api } from "../../services/api";
import { getAccessToken, isTokenValid, setAccessToken } from "../../utils/auth";
import estilos from "./login.module.css";
import logo from "../../assets/logo-estilo-imoveis.jpg";

export default function Login() {
  const navegar = useNavigate();
  const location = useLocation();

  // Achado real: "manter conectado" renovava a sessão certinho no bootstrap (App.jsx chama
  // renovarSessao() antes de qualquer rota renderizar — ver services/api.js), mas a rota "/" sempre
  // renderiza este componente incondicionalmente, sem nada checando se já havia um access token
  // válido renovado — o usuário via a tela de login de novo mesmo logado de verdade por baixo. Como
  // este componente só monta DEPOIS daquela renovação terminar (verificandoSessao em App.jsx), por
  // aqui getAccessToken() já reflete o resultado real: se deu certo, pula a tela de login.
  // "replace: true" evita que esse flash de login fique no histórico (botão Voltar não cai nele).
  // "destino": página que o usuário tentou abrir quando a sessão caiu (ver ProtectedRoute) — depois
  // do login ele volta para ela, em vez de ser sempre levado ao Dashboard.
  const destinoAposLogin = location.state?.destino || "/dashboard";

  useEffect(() => {
    // isTokenValid (e não só "existe token"): um token vencido na memória não é sessão ativa, e tratá-lo
    // como tal faz Login e ProtectedRoute se redirecionarem um ao outro em laço.
    if (isTokenValid(getAccessToken())) navegar(destinoAposLogin, { replace: true });
  }, [navegar, destinoAposLogin]);

  // Estados do formulário
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState(location.state?.mensagem || "");
  const [carregando, setCarregando] = useState(false);

  // Estado para controlar se a senha está visível ou oculta
  const [mostrarSenha, setMostrarSenha] = useState(false);

  // Controla se o backend deve emitir um refresh token de 15 dias (cookie httpOnly) além do access
  // token normal — sem marcar, a sessão termina no fim do access token de vida curta, como antes.
  const [manterConectado, setManterConectado] = useState(true);

  // Função disparada ao clicar no botão Entrar
  const realizarLogin = async (evento) => {
    evento.preventDefault();
    setErro("");
    setCarregando(true);

    try {
      // Faz a chamada real para o Gateway rodando na porta 4000
      // Nota para a equipe: O backend do Eduardo precisa estar rodando para isso funcionar!
      const resposta = await api.post("/auth/login", {
        email: email,
        senha: senha,
        manterConectado: manterConectado,
      });

      console.log("DADOS RECEBIDOS DO BACKEND:", resposta.data);
      // Extrai o token gerado pelo backend do Eduardo
      const token = resposta.data.token || resposta.data.accessToken || resposta.data.access_token;

      if (token) {
        // NOVO: Tentamos pegar o nome do usuário do payload do backend.
        const nomeUsuario = resposta.data.user?.nome || resposta.data.nome || 'Usuário';
        const roleUsuario = resposta.data.user?.role || resposta.data.role || 'USER';

        localStorage.setItem('@gesimo:nome', nomeUsuario);
        localStorage.setItem('@gesimo:role', roleUsuario);

        // Guarda o access token só em memória (nunca em localStorage) e sobrescreve nome/papel acima
        // com os valores reais do payload do token, que prevalecem sobre os padrões.
        setAccessToken(token);

        // Desktop + "manter conectado": o cookie httpOnly normal não sobrevive dentro do Electron
        // (ver services/api.js) — o gateway manda o refresh token no corpo só nesse caso, e é o
        // próprio Electron (não este JS) quem guarda ele, criptografado (ver electron/sessao.js).
        if (window.gesimoDesktop && resposta.data.refresh_token) {
          await window.gesimoSessao.salvarRefreshToken(resposta.data.refresh_token);
        }

        // Diagnóstico de "deslogou sozinho": registra se este login realmente gerou uma sessão renovável.
        // Sem refresh token a sessão acaba sozinha no fim do access token (15 min), por desenho.
        if (window.gesimoDesktop) {
          window.gesimoSessao.registrarDiagnostico(
            `login(): manterConectado=${manterConectado}, refresh token ${resposta.data.refresh_token ? 'RECEBIDO e salvo' : 'AUSENTE (a sessão não será renovada)'}`,
          );
        }

        // Autoriza e redireciona (para a página que o usuário tentava abrir, ou o Dashboard)
        navegar(destinoAposLogin, { replace: true });
      } else {
        setErro("Token não retornado pelo servidor.");
      }
    } catch (error) {
      console.error("Erro no login:", error);
      // Tratamento de erro elegante para o usuário
      if (error.response && error.response.status === 401) {
        setErro("E-mail ou senha incorretos. Tente novamente.");
      } else {
        setErro(
          "Erro ao conectar com o servidor. Verifique se o back-end está rodando.",
        );
      }
    } finally {
      setCarregando(false);
    }
  };

  return (
    <div className="relative flex h-full w-screen bg-cream">
      {/* Coluna Esquerda: Imagem */}
      <div className={`w-1/2 h-full ${estilos.fundoImagem}`}></div>

      {/* Coluna Direita: Formulário */}
      <div className="w-1/2 h-full flex flex-col justify-center items-center">
        <div className="w-full max-w-md px-8">
          <div className="flex flex-col items-center mb-10">
            <img src={logo} alt="Estilo Imóveis" className="w-40 mb-6" />
            <h1 className="text-3xl font-bold text-gray-900 mb-2">
              Bem-vindo de volta
            </h1>
            <p className="text-gray-500">Faça login para continuar</p>
          </div>

          <form onSubmit={realizarLogin} className="flex flex-col gap-5">
            {/* Input E-mail */}
            <div className="flex flex-col">
              <label
                htmlFor="email"
                className="text-sm font-medium text-gray-900 mb-1"
              >
                Email
              </label>
              <input
                id="email"
                type="email"
                placeholder="admin@gesimo.com.br"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="px-4 py-3 border border-gray-300 rounded-md outline-none focus:ring-2 focus:ring-brand-600 focus:border-transparent transition-all"
              />
            </div>

            {/* Input Senha com o Ícone (Olhinho) */}
            <div className="flex flex-col relative">
              <label
                htmlFor="senha"
                className="text-sm font-medium text-gray-900 mb-1"
              >
                Senha<span className="text-red-500">*</span>
              </label>

              <div className="relative flex items-center">
                <input
                  id="senha"
                  // Alterna o tipo do input baseado no estado
                  type={mostrarSenha ? "text" : "password"}
                  placeholder="••••••••••••"
                  value={senha}
                  onChange={(e) => setSenha(e.target.value)}
                  required
                  className="w-full px-4 py-3 border border-gray-300 rounded-md outline-none focus:ring-2 focus:ring-brand-600 focus:border-transparent transition-all pr-12"
                />
                {/* Botão de revelar a senha posicionado de forma absoluta dentro do input */}
                <button
                  type="button"
                  onClick={() => setMostrarSenha(!mostrarSenha)}
                  className="absolute right-3 text-gray-400 hover:text-gray-600 transition-colors focus:outline-none"
                  aria-label={mostrarSenha ? "Ocultar senha" : "Mostrar senha"}
                >
                  {mostrarSenha ? <EyeOff size={20} /> : <Eye size={20} />}
                </button>
              </div>
            </div>

            {/* Opções extras */}
            <div className="flex justify-between items-center mb-2">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={manterConectado}
                  onChange={(e) => setManterConectado(e.target.checked)}
                  className="w-4 h-4 text-brand-600 rounded border-gray-300 focus:ring-brand-600"
                />
                <span className="text-sm text-gray-700">
                  Manter-se conectado
                </span>
              </label>
              <button
                type="button"
                className="text-sm text-brand-600 hover:underline"
              >
                Esqueceu sua senha?
              </button>
            </div>

            {/* Mensagem de Erro Dinâmica */}
            {erro && (
              <div className="bg-red-50 text-red-600 text-sm p-3 rounded-md border border-red-200 text-center">
                {erro}
              </div>
            )}

            {/* Botão de Submit */}
            <button
              type="submit"
              disabled={carregando}
              className={`w-full bg-brand-600 text-white font-medium py-3 rounded-md hover:bg-brand-700 disabled:bg-brand-400 ${estilos.botaoEntrar}`}
            >
              {carregando ? "Validando..." : "Entrar"}
            </button>

            {/* Link para Cadastro */}
            <div className="mt-4 text-center">
              <p className="text-sm text-gray-600">
                Ainda não tem uma conta?{" "}
                <Link to="/cadastro" className="text-brand-600 font-medium hover:underline">
                  Cadastre-se
                </Link>
              </p>
            </div>
          </form>
        </div>
      </div>

      {window.gesimoDesktop && window.gesimoVersao && (
        <span className="absolute bottom-3 right-4 text-xs text-gray-400">
          Versão {window.gesimoVersao}
        </span>
      )}
    </div>
  );
}

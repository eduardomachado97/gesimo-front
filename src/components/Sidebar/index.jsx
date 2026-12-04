import React, { useEffect, useState } from "react";
import { LayoutDashboard, Users, LogOut, Menu, Home, Calendar, Percent, Settings, Landmark, FileSpreadsheet, DownloadCloud, UserCog, Banknote } from "lucide-react";
import { useLocation, useNavigate, Link } from "react-router-dom";
import { isAdmin } from "../../utils/auth";
import { encerrarSessao } from "../../services/api";
import logo from "../../assets/logo-estilo-imoveis-transparente.png";

// Abaixo disto (a classe "xl" do Tailwind) a janela é pequena demais para sobrar espaço às tabelas
// com a sidebar de 256px aberta: ela vira só ícones, sem depender da preferência salva do usuário.
const LARGURA_MINIMA_PARA_MENU_ABERTO_PX = 1280;

function useJanelaEstreita() {
  const consulta = `(max-width: ${LARGURA_MINIMA_PARA_MENU_ABERTO_PX - 1}px)`;
  const [estreita, setEstreita] = useState(() => window.matchMedia(consulta).matches);

  useEffect(() => {
    const lista = window.matchMedia(consulta);
    const aoMudar = (evento) => setEstreita(evento.matches);
    lista.addEventListener("change", aoMudar);
    return () => lista.removeEventListener("change", aoMudar);
  }, [consulta]);

  return estreita;
}

export default function Sidebar({ menuAberto: menuAbertoPreferido, setMenuAberto, nome }) {
  // Em janela estreita o menu fica sempre recolhido (a preferência do usuário volta a valer ao alargar).
  const janelaEstreita = useJanelaEstreita();
  const menuAberto = menuAbertoPreferido && !janelaEstreita;

  const location = useLocation();
  const rotaAtual = location.pathname;

  // CORREÇÃO 1: Faltava inicializar o hook de navegação aqui!
  const navigate = useNavigate();

  const handleLogout = async () => {
    // Revoga a sessão de 15 dias no servidor e só então limpa os dados locais.
    await encerrarSessao();
    navigate("/");
  };

  // "adminOnly: true" esconde o item de quem não é ADMIN (a rota também é protegida em App.jsx)
  const navLinks = [
    { icon: LayoutDashboard, label: "Dashboard", path: "/dashboard" },
    { icon: Users, label: "Locadores", path: "/locadores" },
    { icon: Users, label: "Locatários", path: "/locatarios" },
    { icon: Home, label: "Imóveis", path: "/imoveis" },
    { icon: FileSpreadsheet, label: "Memórias de Cálculo", path: "/memorias-calculo" },
    { icon: Banknote, label: "Repasses", path: "/repasses" },
    { icon: Calendar, label: "Agenda", path: "/agendamentos"},
    { icon: Percent, label: "Índices e Tabelas IR", path: "/irrf" },
    { icon: Settings, label: "Gerenciar Índices e IR", path: "/irrf/gerenciar", adminOnly: true },
    { icon: Landmark, label: "Contas Bancárias", path: "/contas-bancarias" },
    // "desktopOnly": só aparece dentro do executável (window.gesimoDesktop, exposto pelo preload.js
    // do gesimo-desktop) — no navegador/nuvem a opção nem existe, pois a feature é nativa do app.
    // Além disso, só no modo servidor (window.gesimoModo) — é onde o dado de verdade mora; o modo
    // cliente (pai/mãe acessando pela rede) não tem banco local nenhum pra fazer backup.
    { icon: DownloadCloud, label: "Backup", path: "/backup", adminOnly: true, desktopOnly: true },
    { icon: UserCog, label: "Usuários", path: "/usuarios", adminOnly: true },
  ]
    .filter((link) => !link.adminOnly || isAdmin())
    .filter((link) => !link.desktopOnly || (window.gesimoDesktop && window.gesimoModo === "servidor"));

  return (
    <aside
      className={`${menuAberto ? "w-64" : "w-20"} bg-brand-accent-900 text-brand-accent-100 transition-all duration-300 flex flex-col justify-between shrink-0`}
    >
      <div>
        {/* Topo da Sidebar (Logo e Botão Toggle) */}
        <div className="p-4 flex items-center justify-between h-20 border-b border-brand-accent-800">
          {menuAberto && (
            // Logo sem fundo (PNG transparente, ver scripts de geração em docs) — fica direto sobre
            // o painel escuro, sem a caixa branca que ficava estranha sobre um JPG com fundo branco.
            <img src={logo} alt="Estilo Imóveis" className="h-11 w-auto" />
          )}
          <button
            onClick={() => setMenuAberto(!menuAbertoPreferido)}
            disabled={janelaEstreita}
            title={janelaEstreita ? "Menu recolhido: a janela está estreita" : undefined}
            className="p-2 hover:bg-brand-accent-800 rounded-md transition-colors"
          >
            <Menu size={24} color="white" />
          </button>
        </div>

        {/* Links de Navegação */}
        <nav className="px-3 py-6 flex flex-col gap-2">
          {navLinks.map((link, index) => {
            const Icon = link.icon;
            const isActive = rotaAtual === link.path;

            return (
              <Link
                key={index}
                to={link.path}
                title={link.label}
                className={`flex items-center gap-3 p-3 rounded-md transition-colors ${isActive ? "bg-brand-600 text-white font-medium" : "hover:bg-brand-accent-800 text-brand-accent-100"}`}
              >
                <Icon size={20} />
                {menuAberto && <span>{link.label}</span>}
              </Link>
            );
          })}
        </nav>
      </div>

      {/* CORREÇÃO 2: Rodapé da Sidebar - Transformamos a div inteira em um botão de área ampla */}
      <div className="p-4 border-t border-brand-accent-800">
        <button
          onClick={handleLogout}
          className="w-full flex items-center gap-3 p-2 hover:bg-red-50 text-brand-accent-100 hover:text-red-600 rounded transition-colors"
        >
          <LogOut size={20} />
          {menuAberto && <span className="font-medium">Sair</span>}
        </button>
      </div>
    </aside>
  );
}
import React, { useState, useEffect } from 'react';
import Sidebar from '../../components/Sidebar';
import Header from '../../components/Header';
import Footer from '../../components/Footer';

// Importações do Recharts para o Gráfico
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from "recharts";
// Importações dos ícones
import { Home, UserCheck, Calendar, Users } from 'lucide-react';
// Configuração da API
import { api } from '../../services/api';
import { parseJwt } from '../../utils/auth';
import { useNavigate } from 'react-router-dom';

const SITUACAO_CONTADOR = {
  CARREGANDO: 'carregando',
  PRONTO: 'pronto',
  FALHOU: 'falhou',
};

const CONTADORES_INICIAIS = {
  imoveis: { situacao: SITUACAO_CONTADOR.CARREGANDO, total: 0 },
  locadores: { situacao: SITUACAO_CONTADOR.CARREGANDO, total: 0 },
  locatarios: { situacao: SITUACAO_CONTADOR.CARREGANDO, total: 0 },
  compromissos: { situacao: SITUACAO_CONTADOR.CARREGANDO, total: 0 },
};

// Mesmas cores do Badge de status em components/Badge. INATIVO fica de fora do gráfico porque a
// listagem de imóveis já esconde os inativados por padrão (exclusão lógica).
const STATUS_DO_GRAFICO_DE_IMOVEIS = [
  { status: 'DISPONIVEL', rotulo: 'Disponível', cor: '#3b82f6' },
  { status: 'ALUGADO', rotulo: 'Alugado', cor: '#10b981' },
  { status: 'VENDIDO', rotulo: 'Vendido', cor: '#9ca3af' },
];

// As listagens chegam como array puro (gateway atual) ou como { data: [...] } (formato paginado).
function extrairLista(resposta) {
  const corpo = resposta.data?.data ?? resposta.data;
  return Array.isArray(corpo) ? corpo : [];
}

function montarGraficoDeImoveisPorStatus(imoveis) {
  return STATUS_DO_GRAFICO_DE_IMOVEIS
    .map(({ status, rotulo, cor }) => ({
      name: rotulo,
      color: cor,
      value: imoveis.filter((imovel) => imovel.status === status).length,
    }))
    .filter((fatia) => fatia.value > 0);
}

// "…" enquanto carrega e "—" se falhou: antes os dois casos apareciam como "0", o que escondia
// uma falha de backend atrás de um número que parecia legítimo.
function textoDoContador({ situacao, total }) {
  if (situacao === SITUACAO_CONTADOR.CARREGANDO) return '…';
  if (situacao === SITUACAO_CONTADOR.FALHOU) return '—';
  return total;
}

export default function Dashboard() {
  const navigate = useNavigate();

  // --- ESTADOS GLOBAIS DO DASHBOARD ---
  const [menuAberto, setMenuAberto] = useState(() => {
    const preferenciaSalva = localStorage.getItem('@gesimo:menuAberto');
    return preferenciaSalva !== null ? JSON.parse(preferenciaSalva) : true;
  });

  const [nome, setNome] = useState('');
  const [ehAdmin, setEhAdmin] = useState(false);

  const [contadores, setContadores] = useState(CONTADORES_INICIAIS);
  const [graficoDeImoveis, setGraficoDeImoveis] = useState([]);

  // Ainda não existe endpoint que alimente estas duas seções (o antigo /dashboard/resumo nunca
  // foi implementado no gateway); ficam vazias, com a mensagem de "nenhum dado", até existir.
  const contratosPorVencimento = [];
  const agendaDeHoje = [];

  // --- EFEITOS ---
  useEffect(() => {
    setNome(localStorage.getItem('@gesimo:nome') || 'Usuário');

    let telaAindaMontada = true;

    // Cada contador busca e atualiza por conta própria: antes o Dashboard esperava as 4 chamadas
    // (e mais uma em sequência) para preencher qualquer card, então um endpoint lento ou com
    // retentativas atrasava todos. O token é anexado pelo interceptor do axios (services/api.js).
    //
    // "opcoes.lerTotalNaResposta": para rotas paginadas (hoje só /locatarios), a lista traz apenas a
    // página, então o total real vem de outro campo da resposta (meta.total); sem isso o contador
    // mostraria o tamanho da página (10), não o de cadastros.
    const carregarContador = async (chave, rota, aoReceberLista, opcoes = {}) => {
      try {
        const resposta = await api.get(rota, { params: opcoes.parametros });
        const lista = extrairLista(resposta);
        const total = opcoes.lerTotalNaResposta ? opcoes.lerTotalNaResposta(resposta) : lista.length;
        if (!Number.isInteger(total)) throw new Error('A resposta não trouxe o total de registros.');
        if (!telaAindaMontada) return;

        setContadores((anteriores) => ({
          ...anteriores,
          [chave]: { situacao: SITUACAO_CONTADOR.PRONTO, total },
        }));
        aoReceberLista?.(lista);
      } catch (erro) {
        console.error(`Erro ao carregar o contador "${chave}" (${rota}):`, erro);
        if (!telaAindaMontada) return;

        setContadores((anteriores) => ({
          ...anteriores,
          [chave]: { situacao: SITUACAO_CONTADOR.FALHOU, total: 0 },
        }));
      }
    };

    carregarContador('imoveis', '/imoveis', (imoveis) =>
      setGraficoDeImoveis(montarGraficoDeImoveisPorStatus(imoveis)),
    );
    carregarContador('locadores', '/locadores');
    // Só o total interessa: limit=1 evita trazer uma página inteira de locatários para contar
    carregarContador('locatarios', '/locatarios', undefined, {
      parametros: { limit: 1 },
      lerTotalNaResposta: (resposta) => resposta.data?.meta?.total,
    });
    carregarContador('compromissos', '/agendamentos');

    return () => {
      telaAindaMontada = false;
    };
  }, []);

  // Persiste a preferência do menu
  useEffect(() => {
    localStorage.setItem('@gesimo:menuAberto', JSON.stringify(menuAberto));
  }, [menuAberto]);


  return (
    <div className="flex h-full w-full bg-cream overflow-hidden font-sans">
      
      <Sidebar menuAberto={menuAberto} setMenuAberto={setMenuAberto} nome={nome} />

      <div className="min-w-0 flex-1 flex flex-col overflow-y-auto">
        <Header nome={nome} />

        <main className="p-4 sm:p-6 xl:p-8 max-w-7xl mx-auto w-full">
          
          {/* Saudação Dinâmica */}
          <div className="mb-8">
            <h1 className="text-3xl font-bold text-gray-900 mb-1 tracking-tight">Olá, {nome.split(' ')[0]}{ehAdmin ? ' (ADMIN)' : ''}.</h1>
            <p className="text-gray-500">Aqui está um resumo da sua carteira hoje.</p>
          </div>

          {/* CARDS DE KPI (Agora conectados ao banco) */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-10">
            {[ { title: "Imóveis", contador: contadores.imoveis, icon: Home, path: "/imoveis" }, { title: "Locadores", contador: contadores.locadores, icon: Users, path: "/locadores" },
               { title: "Locatários", contador: contadores.locatarios, icon: UserCheck, path: "/locatarios" }, { title: "Compromissos", contador: contadores.compromissos, icon: Calendar, path: "/agendamentos" }
            ].map((card, index) => {
              const Icon = card.icon;
              return (
                <div key={index} onClick={() => navigate(card.path)} className="bg-white p-6 rounded-xl border border-gray-100 flex flex-col group shadow-sm hover:shadow-md transition-shadow duration-300 cursor-pointer">
                  <div className="w-10 h-10 rounded-lg bg-gray-50 flex items-center justify-center mb-4 border border-gray-100 group-hover:bg-brand-50 transition-colors">
                    <Icon size={20} className="text-gray-600 group-hover:text-brand-700 transition-colors" />
                  </div>
                  <span className="text-sm text-gray-500 font-medium mb-1">{card.title}</span>
                  <span className="text-4xl font-bold text-gray-900 tracking-tight">{textoDoContador(card.contador)}</span>
                </div>
              );
            })}
          </div>

          {/* SESSÃO CENTRAL: Grid com Contratos e Gráfico Lado a Lado */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
            
            {/* CARD DE CONTRATOS POR VENCIMENTO */}
            <div className="bg-white p-6 rounded-xl border border-gray-100 shadow-sm flex flex-col justify-between">
              <h2 className="text-lg font-bold text-gray-900 mb-6">Contratos por Vencimento</h2>
              
              <div className="flex flex-col gap-4">
                {contratosPorVencimento.map((item, index) => (
                  <div key={index} className="flex items-center justify-between border-b border-gray-50 pb-4 last:border-0 last:pb-0">
                    <span className="text-sm text-gray-600 font-medium">{item.label}</span>
                    <span className={`text-sm font-bold ${item.color}`}>{item.value}</span>
                  </div>
                ))}

                {contratosPorVencimento.length === 0 && (
                  <p className="text-sm text-gray-400 text-center py-4">Nenhum dado de contrato encontrado.</p>
                )}
              </div>
            </div>

            {/* GRÁFICO DE STATUS */}
            <div className="bg-white p-6 rounded-xl border border-gray-100 shadow-sm flex flex-col">
              <h2 className="text-lg font-bold text-gray-900 mb-4 text-left">Imóveis por Status</h2>
              
              <div className="relative w-full h-48 mt-2 flex items-center justify-center">
                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                  <span className="text-3xl font-bold text-gray-900">{textoDoContador(contadores.imoveis)}</span>
                  <span className="text-xs text-gray-400 font-medium">Total</span>
                </div>
                
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={graficoDeImoveis} innerRadius={60} outerRadius={80} paddingAngle={2} dataKey="value" stroke="none">
                      {graficoDeImoveis.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              <div className="flex gap-6 mt-4 justify-center">
                {graficoDeImoveis.map((item, index) => (
                  <div key={index} className="flex items-center gap-2">
                    <span className="w-3 h-3 rounded-full" style={{ backgroundColor: item.color }}></span>
                    <span className="text-xs text-gray-600 font-medium">{item.name}</span>
                  </div>
                ))}
              </div>
            </div>

          </div>

          {/* AGENDA DE HOJE */}
          <div className="bg-white p-6 rounded-xl border border-gray-100 shadow-sm mb-8">
            <h2 className="text-lg font-bold text-gray-900 mb-6">Agenda de Hoje</h2>
            
            <div className="flex flex-col">
              {agendaDeHoje.map((item, index) => (
                <div key={index} className="flex items-center justify-between border-b border-gray-50 py-4 first:pt-0 last:border-0 last:pb-0 group">
                  
                  {/* Horário */}
                  <div className="w-24 shrink-0 text-sm font-medium text-gray-500">
                    {item.time}
                  </div>
                  
                  {/* Descrição e Cliente */}
                  <div className="flex-1">
                    <p className="text-sm font-bold text-gray-900">{item.description}</p>
                    <p className="text-xs text-gray-500 mt-0.5">{item.client}</p>
                  </div>
                  
                  {/* Badge de Status */}
                  <div className="shrink-0 ml-4">
                    <span className={`px-3 py-1 rounded-full text-xs font-semibold ${item.badgeClass}`}>
                      {item.badge}
                    </span>
                  </div>

                </div>
              ))}

              {agendaDeHoje.length === 0 && (
                <p className="text-sm text-gray-400 py-6 text-center">Você não tem compromissos agendados para hoje.</p>
              )}
            </div>
          </div>

          <Footer />

        </main>
      </div>

    </div>
  );
}
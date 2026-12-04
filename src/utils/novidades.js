// Novidades de cada versão (changelog). O conteúdo fica em src/changelog.json:
//  - "pendente": o que mudou desde a última versão gerada (é aqui que se escreve);
//  - "versoes": versões já geradas, da mais nova para a mais antiga. Quem move "pendente" para cá, com o número e a
//    data, é o empacotamento (gesimo-desktop/scripts/carimbar-changelog.js).
import changelog from "../changelog.json";

const CHAVE_VERSAO_VISTA = "@gesimo:novidadesVistas";
const EVENTO_ABRIR = "gesimo:abrirNovidades";

export const TIPOS_DE_NOVIDADE = {
  novo: { rotulo: "Novo", classe: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  melhoria: { rotulo: "Melhoria", classe: "bg-blue-50 text-blue-700 border-blue-200" },
  correcao: { rotulo: "Correção", classe: "bg-amber-50 text-amber-700 border-amber-200" },
  atencao: { rotulo: "Atenção", classe: "bg-red-50 text-red-700 border-red-200" },
  removido: { rotulo: "Removido", classe: "bg-gray-100 text-gray-700 border-gray-200" },
};

// Em desenvolvimento nada foi carimbado ainda: os pendentes aparecem para dar para conferir o texto
export const listarVersoes = () => {
  const emPreparacao = import.meta.env.DEV && changelog.pendente.length > 0;
  return emPreparacao ? [{ versao: "em preparação", itens: changelog.pendente }, ...changelog.versoes] : changelog.versoes;
};

const lerVersaoVista = () => {
  try {
    return localStorage.getItem(CHAVE_VERSAO_VISTA);
  } catch (erro) {
    console.error("Não foi possível ler a versão das novidades já vista:", erro);
    return null;
  }
};

// O que ainda não foi mostrado neste computador. Na primeira vez (ou se a versão vista sumiu), só a mais nova.
export const listarVersoesNaoVistas = () => {
  const versoes = listarVersoes();
  const posicaoDaVista = versoes.findIndex((item) => item.versao === lerVersaoVista());

  return posicaoDaVista === -1 ? versoes.slice(0, 1) : versoes.slice(0, posicaoDaVista);
};

export const marcarNovidadesComoVistas = () => {
  const maisNova = listarVersoes()[0];
  if (!maisNova) return;

  try {
    localStorage.setItem(CHAVE_VERSAO_VISTA, maisNova.versao);
  } catch (erro) {
    console.error("Não foi possível guardar a versão das novidades vista:", erro);
  }
};

export const pedirNovidades = () => window.dispatchEvent(new Event(EVENTO_ABRIR));

export const aoPedirNovidades = (acao) => {
  window.addEventListener(EVENTO_ABRIR, acao);
  return () => window.removeEventListener(EVENTO_ABRIR, acao);
};

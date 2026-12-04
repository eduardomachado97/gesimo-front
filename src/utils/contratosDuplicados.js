// "Manter separados" do aviso de contratos duplicados: guarda, por grupo, quais conjuntos de contratos o usuário já
// decidiu que são contratos de verdade distintos, para o aviso não reabrir sozinho a cada visita. É só uma
// conveniência deste computador (localStorage): sem ele o aviso apenas reaparece.

const chaveDoGrupo = (idGrupo) => `@gesimo:duplicadosMantidosSeparados:${idGrupo}`;

// Identifica um conjunto pelos IDs dos contratos: entrar mais um contrato suspeito muda a assinatura e o aviso volta.
export const assinaturaDoConjunto = (conjunto) =>
  conjunto.contratos
    .map((contrato) => contrato.id)
    .sort()
    .join("-");

const lerAssinaturasMantidasSeparadas = (idGrupo) => {
  try {
    const valorSalvo = localStorage.getItem(chaveDoGrupo(idGrupo));
    const assinaturas = valorSalvo ? JSON.parse(valorSalvo) : [];
    return Array.isArray(assinaturas) ? assinaturas : [];
  } catch (erro) {
    console.error("Não foi possível ler os contratos mantidos separados:", erro);
    return [];
  }
};

export const manterConjuntosSeparados = (idGrupo, conjuntos) => {
  const assinaturas = new Set([...lerAssinaturasMantidasSeparadas(idGrupo), ...conjuntos.map(assinaturaDoConjunto)]);

  try {
    localStorage.setItem(chaveDoGrupo(idGrupo), JSON.stringify([...assinaturas]));
  } catch (erro) {
    console.error("Não foi possível guardar os contratos mantidos separados:", erro);
  }
};

// Há algum conjunto suspeito que o usuário ainda não decidiu manter separado? Só então o aviso abre sozinho.
export const haSuspeitaNaoDecidida = (idGrupo, conjuntos = []) => {
  const mantidos = new Set(lerAssinaturasMantidasSeparadas(idGrupo));
  return conjuntos.some((conjunto) => !mantidos.has(assinaturaDoConjunto(conjunto)));
};

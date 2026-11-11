// Campo de valor monetário no padrão "centavos crescendo da direita pra esquerda" (pedido do
// usuário): o campo sempre mostra um valor formatado ("0,00", "12,34", "1.234,56"...) e nunca entra
// em modo de edição livre — cada tecla/colagem é interpretada como dígitos que viram centavos, e o
// campo reformata do zero a cada mudança (mesmo padrão de CampoCpfCnpj/CampoCep). Isso também é o
// que faz colar um valor já formatado "simplesmente funcionar", sem tratamento especial: remover a
// pontuação de "1.234,56" e reinterpretar como centavos reconstrói exatamente os mesmos 1.234,56 —
// não há vírgula "do usuário" pra entrar em conflito com vírgula nenhuma do campo.
const APENAS_DIGITOS = /\D/g;

function paraCentavos(valorEmReais) {
  return Math.round((Number(valorEmReais) || 0) * 100);
}

export function formatarValorMonetario(valorEmReais) {
  return (paraCentavos(valorEmReais) / 100).toLocaleString("pt-BR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

// Converte o texto bruto do campo (depois de digitar/colar) de volta pro valor em reais (number).
function textoParaReais(texto) {
  const digitos = String(texto ?? "").replace(APENAS_DIGITOS, "");
  return Number(digitos || "0") / 100;
}

export default function CampoValorMonetario({ value, onChange, className = "", ...resto }) {
  return (
    <div className="relative">
      <span className="absolute left-3 top-2.5 text-xs text-gray-400 pointer-events-none">R$</span>
      <input
        type="text"
        inputMode="decimal"
        autoComplete="off"
        value={formatarValorMonetario(value)}
        onChange={(e) => onChange(textoParaReais(e.target.value))}
        className={`w-full pl-9 pr-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-brand-500 outline-none disabled:bg-gray-50 disabled:text-gray-400 ${className}`}
        {...resto}
      />
    </div>
  );
}

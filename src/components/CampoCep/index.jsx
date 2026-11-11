// Campo de texto para CEP: a cada mudança (digitação OU colar) reaplica a máscara do zero a partir
// só dos dígitos — mesmo padrão de CampoCpfCnpj. Por isso não importa se o usuário colou com ou sem
// hífen, ou digitou mais dígitos do que cabe: o resultado final é sempre "00000-000", nunca estoura
// o tamanho que o backend valida.
const APENAS_DIGITOS = /\D/g;

export function formatarCep(valor) {
  const digitos = String(valor ?? "").replace(APENAS_DIGITOS, "").slice(0, 8);
  return digitos.replace(/(\d{5})(\d{1,3})$/, "$1-$2");
}

export default function CampoCep({ value, onChange, className = "", ...resto }) {
  return (
    <input
      type="text"
      inputMode="numeric"
      autoComplete="off"
      value={value}
      onChange={(e) => onChange(formatarCep(e.target.value))}
      className={`px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-brand-500 transition-colors bg-white disabled:bg-gray-100 disabled:text-gray-500 disabled:cursor-not-allowed ${className}`}
      {...resto}
    />
  );
}

// Campo de texto para CPF ou CNPJ: a cada mudança (digitação OU colar — ambos passam pelo mesmo
// onChange de um input controlado), reaplica a máscara do zero a partir só dos dígitos. Por isso
// não importa se o usuário digitou pontuação certa, errada, ou colou já formatado — o resultado
// final é sempre consistente. Até 11 dígitos usa a máscara de CPF; de 12 em diante, CNPJ.
const APENAS_DIGITOS = /\D/g;

export function formatarCpfCnpj(valor) {
  const digitos = String(valor ?? "").replace(APENAS_DIGITOS, "").slice(0, 14);

  if (digitos.length <= 11) {
    return digitos
      .replace(/(\d{3})(\d)/, "$1.$2")
      .replace(/(\d{3})(\d)/, "$1.$2")
      .replace(/(\d{3})(\d{1,2})$/, "$1-$2");
  }

  return digitos
    .replace(/(\d{2})(\d)/, "$1.$2")
    .replace(/(\d{3})(\d)/, "$1.$2")
    .replace(/(\d{3})(\d)/, "$1/$2")
    .replace(/(\d{4})(\d{1,2})$/, "$1-$2");
}

export default function CampoCpfCnpj({ value, onChange, className = "", ...resto }) {
  return (
    <input
      type="text"
      inputMode="numeric"
      autoComplete="off"
      value={value}
      onChange={(e) => onChange(formatarCpfCnpj(e.target.value))}
      className={`w-full p-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-brand-500 outline-none disabled:bg-gray-50 disabled:text-gray-400 ${className}`}
      {...resto}
    />
  );
}

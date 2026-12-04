import React, { useState } from "react";
import { ChevronDown } from "lucide-react";
import { correspondeABusca } from "../../utils/busca";

// Campo que serve de autocompletar (digite para filtrar) e de dropdown (a seta abre a lista toda).
// "opcoes": [{ id, rotulo }] já limitadas ao que essa linha pode escolher; "valor": id escolhido ou "".
export default function SeletorDeImovel({ valor, opcoes, onChange, placeholder = "Digite ou escolha um imóvel..." }) {
  const [texto, setTexto] = useState("");
  const [aberto, setAberto] = useState(false);
  const [digitando, setDigitando] = useState(false);

  const opcaoEscolhida = opcoes.find((opcao) => String(opcao.id) === String(valor));

  // Enquanto não digitou nada, mostra o imóvel escolhido; ao digitar, o texto manda.
  const textoExibido = digitando ? texto : (opcaoEscolhida?.rotulo ?? "");

  // Lista completa quando o campo só exibe a escolha atual; filtrada assim que a pessoa digita.
  const opcoesVisiveis = digitando && texto.trim() ? opcoes.filter((opcao) => correspondeABusca(texto, [opcao.rotulo])) : opcoes;

  const escolher = (opcao) => {
    onChange(String(opcao.id));
    setDigitando(false);
    setTexto("");
    setAberto(false);
  };

  return (
    <div className="relative flex-1">
      <input
        type="text"
        value={textoExibido}
        placeholder={placeholder}
        onFocus={() => setAberto(true)}
        // Atraso para o clique numa opção chegar antes de a lista fechar.
        onBlur={() =>
          setTimeout(() => {
            setAberto(false);
            setDigitando(false);
            setTexto("");
          }, 200)
        }
        onChange={(e) => {
          setDigitando(true);
          setTexto(e.target.value);
          setAberto(true);
          // Mexer no texto desfaz a escolha anterior; só vale de novo ao clicar numa opção.
          if (valor) onChange("");
        }}
        className="w-full p-2 pr-9 border border-gray-300 rounded-lg focus:ring-2 focus:ring-brand-500 outline-none text-sm"
      />
      <button
        type="button"
        tabIndex={-1}
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => setAberto((atual) => !atual)}
        aria-label="Mostrar todos os imóveis"
        className="absolute inset-y-0 right-0 px-3 text-gray-400 hover:text-gray-600"
      >
        <ChevronDown size={16} />
      </button>

      {aberto && (
        <ul className="absolute z-10 w-full mt-1 bg-white border border-gray-200 rounded-lg shadow-lg max-h-48 overflow-y-auto">
          {opcoesVisiveis.length === 0 ? (
            <li className="p-2 text-sm text-gray-400 italic">Nenhum imóvel disponível.</li>
          ) : (
            opcoesVisiveis.map((opcao) => (
              <li
                key={opcao.id}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => escolher(opcao)}
                className="p-2 hover:bg-brand-50 cursor-pointer text-sm text-gray-700 border-b border-gray-50 last:border-0"
              >
                {opcao.rotulo}
              </li>
            ))
          )}
        </ul>
      )}
    </div>
  );
}

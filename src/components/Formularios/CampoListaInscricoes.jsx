import React from "react";
import { Plus, Trash2 } from "lucide-react";

// Alguns imóveis têm mais de uma inscrição de IPTU/Bombeiro (ex. lote desmembrado que a prefeitura
// ainda não unificou) — este campo substitui o input único de texto por uma lista de campos, com
// botões para adicionar uma nova inscrição ou remover uma já existente (ex. quando a prefeitura
// unifica duas inscrições em uma só). Reutilizado tanto no cadastro quanto na edição de imóvel.
export default function CampoListaInscricoes({ label, placeholder, valores, onChange }) {
  const adicionar = () => {
    onChange([...valores, ""]);
  };

  const remover = (index) => {
    onChange(valores.filter((_, i) => i !== index));
  };

  const atualizar = (index, valor) => {
    onChange(valores.map((v, i) => (i === index ? valor : v)));
  };

  return (
    <div className="flex flex-col">
      <label className="text-sm font-medium text-gray-700 mb-1">{label}</label>

      <div className="flex flex-col gap-2">
        {valores.length === 0 && (
          <p className="text-sm text-gray-400 italic">Nenhuma inscrição cadastrada.</p>
        )}

        {valores.map((valor, index) => (
          <div key={index} className="flex items-center gap-2">
            <input
              type="text"
              value={valor}
              onChange={(e) => atualizar(index, e.target.value)}
              placeholder={placeholder}
              className="flex-1 px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-brand-500 bg-white"
            />
            <button
              type="button"
              onClick={() => remover(index)}
              className="p-2 text-gray-400 hover:text-red-500 transition-colors"
              title="Remover inscrição"
            >
              <Trash2 size={18} />
            </button>
          </div>
        ))}
      </div>

      <button
        type="button"
        onClick={adicionar}
        className="mt-2 inline-flex items-center gap-1.5 self-start text-sm font-medium text-brand-600 hover:text-brand-800 transition-colors"
      >
        <Plus size={16} /> Adicionar inscrição
      </button>
    </div>
  );
}

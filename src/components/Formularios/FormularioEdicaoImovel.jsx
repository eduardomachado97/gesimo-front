import React, { useState } from "react";
import { api } from "../../services/api";
import Button from "../Button";
import SeletorProprietarios, {
  calcularTotalPercentual,
  proprietariosSaoValidos,
} from "./SeletorProprietarios";
import ModalConfirmacaoPosse from "./ModalConfirmacaoPosse";
import CampoCep from "../CampoCep";
import { mensagemDeErro, separarRuaEComplemento } from "../../utils/posse";

// Mesmas opções usadas no cadastro (FormularioImovel.jsx) — mantenha as duas listas em sincronia.
const OPCOES_CLASSIFICACAO = [
  { value: "RESIDENCIAL", label: "Residencial" },
  { value: "COMERCIAL", label: "Comercial" },
  { value: "RURAL", label: "Rural" },
  { value: "INDUSTRIAL", label: "Industrial" },
];
const OPCOES_TIPOLOGIA = [
  { value: "CASA", label: "Casa" },
  { value: "APARTAMENTO", label: "Apartamento" },
  { value: "TERRENO", label: "Terreno" },
  { value: "SALA_COMERCIAL", label: "Sala Comercial" },
  { value: "GALPAO", label: "Galpão" },
  { value: "LOJA", label: "Loja" },
];
const OPCOES_STATUS = [
  { value: "DISPONIVEL", label: "Disponível" },
  { value: "ALUGADO", label: "Alugado" },
  { value: "VENDIDO", label: "Vendido" },
  { value: "INATIVO", label: "Inativo" },
];

export default function FormularioEdicaoImovel({ imovel, onClose, onSuccess }) {
  // Endereço, assim como cadastro (FormularioImovel.jsx): o complemento vem embutido dentro de
  // "rua" (não existe coluna própria no banco), então separa pra editar os dois campos de verdade.
  const { rua: ruaInicial, complemento: complementoInicial } = separarRuaEComplemento(imovel?.endereco?.rua);

  const [formData, setFormData] = useState({
    metragem: imovel?.metragem || '',
    inscricaoIPTU: imovel?.inscricaoIPTU || '',
    inscricaoBombeiro: imovel?.inscricaoBombeiro || '',
    classificacao: imovel?.classificacao || '',
    tipologia: imovel?.tipologia || '',
    status: imovel?.status || 'DISPONIVEL',
    // Endereço — pedido do usuário: CEP/Rua/Número/Complemento/Bairro mudam com alguma frequência
    // (reforma, troca de numeração, etc.), diferente de Cidade/Estado, mantidos só leitura abaixo.
    cep: imovel?.endereco?.cep || '',
    rua: ruaInicial,
    numero: imovel?.endereco?.numero !== 'S/N' ? imovel?.endereco?.numero || '' : '',
    complemento: complementoInicial,
    bairro: imovel?.endereco?.bairro || '',
    cidade: imovel?.endereco?.cidade || '',
    estado: imovel?.endereco?.estado || '',
  });

  const handleBuscarCep = async (cep) => {
    const cepLimpo = cep.replace(/\D/g, '');
    if (cepLimpo.length !== 8) return;

    try {
      const resposta = await fetch(`https://viacep.com.br/ws/${cepLimpo}/json/`);
      const dados = await resposta.json();
      if (dados.erro) return;

      // Só preenche o que a ViaCEP devolveu — nunca apaga o que o usuário já tinha digitado se
      // algum campo vier vazio na resposta (ex. CEPs de área rural, sem logradouro definido).
      setFormData((prev) => ({
        ...prev,
        rua: dados.logradouro || prev.rua,
        bairro: dados.bairro || prev.bairro,
        cidade: dados.localidade || prev.cidade,
        estado: dados.uf || prev.estado,
      }));
    } catch (erro) {
      console.error('Erro ao buscar CEP:', erro);
    }
  };

  const [proprietarios, setProprietarios] = useState(
    Array.isArray(imovel?.propriedadeimovel)
      ? imovel.propriedadeimovel.map((p) => ({
          idLocador: p.idLocador,
          nomeLocador: "",
          percentualParticipacao: String(p.percentualParticipacao),
        }))
      : [],
  );
  const [modalPosseAberto, setModalPosseAberto] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const salvar = async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem("@gesimo:token");

      // Mesmo truque do cadastro (FormularioImovel.jsx/montarPayload): sem coluna própria pro
      // complemento, ele vai embutido dentro da própria "rua".
      const ruaFormatada = formData.complemento ? `${formData.rua} - ${formData.complemento}` : formData.rua;

      // O Payload exato como o Swagger exige (tudo como String)
      const payload = {
        metragem: formData.metragem ? String(formData.metragem) : null,
        inscricaoIPTU: formData.inscricaoIPTU ? String(formData.inscricaoIPTU) : null,
        inscricaoBombeiro: formData.inscricaoBombeiro ? String(formData.inscricaoBombeiro) : null,
        classificacao: formData.classificacao,
        tipologia: formData.tipologia,
        status: formData.status,
        endereco: {
          rua: ruaFormatada,
          numero: formData.numero || "S/N",
          bairro: formData.bairro,
          cidade: formData.cidade,
          estado: formData.estado,
          cep: formData.cep,
        },
        proprietarios: proprietarios.map((p) => ({
          idLocador: Number(p.idLocador),
          percentualParticipacao: Number(String(p.percentualParticipacao).replace(",", ".")),
        })),
      };

      await api.patch(`/imoveis/${imovel.id}`, payload, {
        headers: { Authorization: `Bearer ${token}` }
      });

      onSuccess();
      onClose();
    } catch (erro) {
      console.error("Erro ao atualizar imóvel:", erro);
      alert(mensagemDeErro(erro, "Erro ao salvar as informações. Tente novamente."));
    } finally {
      setLoading(false);
      setModalPosseAberto(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!proprietariosSaoValidos(proprietarios)) {
      alert(
        "Cada proprietário adicionado precisa ter um locador escolhido na lista e um percentual de participação maior que zero.",
      );
      return;
    }

    const totalPosse = Math.round(calcularTotalPercentual(proprietarios) * 100) / 100;

    if (totalPosse > 100) {
      alert("A soma dos percentuais de participação não pode exceder 100%. Ajuste os valores para continuar.");
      return;
    }

    if (proprietarios.length > 0 && totalPosse < 100) {
      setModalPosseAberto(true);
      return;
    }

    await salvar();
  };

  return (
    <form onSubmit={handleSubmit} className="p-6 space-y-4">
      <div className="grid grid-cols-3 gap-4">
        <div>
          <label className="block text-sm text-gray-700 mb-1">Classificação</label>
          <select
            name="classificacao"
            value={formData.classificacao}
            onChange={handleChange}
            required
            className="w-full p-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-brand-500 outline-none bg-white"
          >
            <option value="" disabled>Selecione...</option>
            {OPCOES_CLASSIFICACAO.map((opt) => (
              <option key={opt.value} value={opt.value}>{opt.label}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-sm text-gray-700 mb-1">Tipologia</label>
          <select
            name="tipologia"
            value={formData.tipologia}
            onChange={handleChange}
            required
            className="w-full p-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-brand-500 outline-none bg-white"
          >
            <option value="" disabled>Selecione...</option>
            {OPCOES_TIPOLOGIA.map((opt) => (
              <option key={opt.value} value={opt.value}>{opt.label}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-sm text-gray-700 mb-1">Status</label>
          <select
            name="status"
            value={formData.status}
            onChange={handleChange}
            required
            className="w-full p-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-brand-500 outline-none bg-white"
          >
            {OPCOES_STATUS.map((opt) => (
              <option key={opt.value} value={opt.value}>{opt.label}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Endereço — CEP/Rua/Número/Complemento/Bairro mudam com alguma frequência (reforma, troca
          de numeração etc.); Cidade/Estado ficam só leitura (mudam raríssimo, e mudar o CEP já
          atualiza os dois automaticamente via ViaCEP). */}
      <div>
        <h3 className="text-sm font-bold text-gray-900 mb-3 border-b pb-2">Endereço</h3>
        <div className="grid grid-cols-12 gap-4">
          <div className="col-span-3">
            <label className="block text-sm text-gray-700 mb-1">CEP</label>
            <CampoCep
              name="cep"
              value={formData.cep}
              onChange={(valor) => setFormData((prev) => ({ ...prev, cep: valor }))}
              onBlur={(e) => handleBuscarCep(e.target.value)}
              required
              placeholder="00000-000"
              className="w-full"
            />
          </div>
          <div className="col-span-9">
            <label className="block text-sm text-gray-700 mb-1">Rua / Logradouro</label>
            <input
              type="text"
              name="rua"
              value={formData.rua}
              onChange={handleChange}
              required
              className="w-full p-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-brand-500 outline-none"
            />
          </div>
          <div className="col-span-3">
            <label className="block text-sm text-gray-700 mb-1">Número</label>
            <input
              type="text"
              name="numero"
              value={formData.numero}
              onChange={handleChange}
              placeholder="S/N"
              className="w-full p-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-brand-500 outline-none"
            />
          </div>
          <div className="col-span-4">
            <label className="block text-sm text-gray-700 mb-1">Complemento</label>
            <input
              type="text"
              name="complemento"
              value={formData.complemento}
              onChange={handleChange}
              placeholder="Apto 101, Bloco B"
              className="w-full p-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-brand-500 outline-none"
            />
          </div>
          <div className="col-span-5">
            <label className="block text-sm text-gray-700 mb-1">Bairro</label>
            <input
              type="text"
              name="bairro"
              value={formData.bairro}
              onChange={handleChange}
              required
              className="w-full p-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-brand-500 outline-none"
            />
          </div>
          <div className="col-span-3">
            <label className="block text-sm text-gray-700 mb-1">Cidade</label>
            <input
              type="text"
              value={formData.cidade}
              disabled
              title="Mudar o CEP atualiza a cidade automaticamente."
              className="w-full p-2 border border-gray-300 rounded-lg bg-gray-100 text-gray-500 cursor-not-allowed"
            />
          </div>
          <div className="col-span-3">
            <label className="block text-sm text-gray-700 mb-1">Estado (UF)</label>
            <input
              type="text"
              value={formData.estado}
              disabled
              title="Mudar o CEP atualiza o estado automaticamente."
              className="w-full p-2 border border-gray-300 rounded-lg bg-gray-100 text-gray-500 cursor-not-allowed"
            />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4">
        <div>
          {/* Note que mudei o type para "text" pois o Swagger aceita coisas como "150m2" */}
          <label className="block text-sm text-gray-700 mb-1">Metragem</label>
          <input 
            type="text" 
            name="metragem" 
            value={formData.metragem} 
            onChange={handleChange} 
            placeholder="Ex: 150m2"
            className="w-full p-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-brand-500 outline-none" 
          />
        </div>
        <div>
          <label className="block text-sm text-gray-700 mb-1">Inscrição IPTU</label>
          <input 
            type="text" 
            name="inscricaoIPTU" 
            value={formData.inscricaoIPTU} 
            onChange={handleChange} 
            placeholder="Ex: IPTU-999888"
            className="w-full p-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-brand-500 outline-none" 
          />
        </div>
        <div>
          <label className="block text-sm text-gray-700 mb-1">Inscrição Bombeiros</label>
          <input 
            type="text" 
            name="inscricaoBombeiro" 
            value={formData.inscricaoBombeiro} 
            onChange={handleChange} 
            placeholder="Ex: BOMB-123"
            className="w-full p-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-brand-500 outline-none" 
          />
        </div>
      </div>

      <div className="pt-2">
        <SeletorProprietarios proprietarios={proprietarios} onChange={setProprietarios} />
      </div>

      <div className="pt-6 flex justify-end gap-3 border-t">
        <Button variant="secondary" onClick={onClose} type="button" disabled={loading}>Cancelar</Button>
        <Button variant="primary" type="submit" disabled={loading}>
          {loading ? "Salvando..." : "Salvar Alterações"}
        </Button>
      </div>

      <ModalConfirmacaoPosse
        isOpen={modalPosseAberto}
        totalPercentual={Math.round(calcularTotalPercentual(proprietarios) * 100) / 100}
        loading={loading}
        onCancelar={() => setModalPosseAberto(false)}
        onConfirmar={salvar}
      />
    </form>
  );
}
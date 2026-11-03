import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import Button from "../Button";
import { resetarSenhaUsuario } from "../../services/usuarios";
import { mensagemDeErro } from "../../utils/erros";

const classeInput = "w-full px-3 py-2 pr-12 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-brand-500 outline-none";

// Mesma regra de senha do cadastro (ver auth-api/src/usuarios/dto/create-usuario.dto.ts) — valida
// aqui só para dar feedback imediato; o backend confere de novo e é quem decide de verdade.
function validarSenha(senha) {
  if (senha.length < 8) return "A senha deve ter no mínimo 8 caracteres.";
  if (!/(?=.*[A-Z])/.test(senha)) return "A senha deve conter pelo menos uma letra maiúscula.";
  if (!/(?=.*[^a-zA-Z0-9])/.test(senha)) return "A senha deve conter pelo menos um caractere especial.";
  return null;
}

// Define uma senha nova para "usuario" (ADMIN resetando por outra pessoa) — não pede a senha atual,
// já que quem está esquecido não tem como informá-la; é por isso que esta ação é restrita a ADMIN
// tanto aqui (rota/menu) quanto no backend (ver usuarios.controller.ts).
export default function FormularioResetarSenha({ usuario, onClose, onSuccess }) {
  const [senha, setSenha] = useState("");
  const [confirmarSenha, setConfirmarSenha] = useState("");
  const [mostrarSenha, setMostrarSenha] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (senha !== confirmarSenha) {
      setErro("As senhas não coincidem.");
      return;
    }
    const erroValidacao = validarSenha(senha);
    if (erroValidacao) {
      setErro(erroValidacao);
      return;
    }

    setErro(null);
    setSalvando(true);
    try {
      await resetarSenhaUsuario(usuario.id, senha);
      onSuccess();
    } catch (e) {
      console.error("Erro ao resetar a senha do usuário:", e);
      setErro(mensagemDeErro(e, "Erro ao resetar a senha. Tente novamente."));
    } finally {
      setSalvando(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      <p className="text-sm text-gray-600">
        Definindo uma nova senha para <span className="font-medium text-gray-900">{usuario.nome}</span> ({usuario.email}).
        Avise a pessoa da nova senha por um canal seguro — ela não é enviada automaticamente.
      </p>

      <div>
        <label htmlFor="nova-senha" className="block text-sm text-gray-700 mb-1">Nova senha</label>
        <div className="relative">
          <input
            id="nova-senha"
            type={mostrarSenha ? "text" : "password"}
            placeholder="••••••••••••"
            value={senha}
            onChange={(e) => setSenha(e.target.value)}
            className={classeInput}
            autoFocus
          />
          <button
            type="button"
            onClick={() => setMostrarSenha(!mostrarSenha)}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
            aria-label={mostrarSenha ? "Ocultar senha" : "Mostrar senha"}
          >
            {mostrarSenha ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        </div>
        <p className="mt-1 text-xs text-gray-500">Mínimo de 8 caracteres, uma letra maiúscula e um caractere especial.</p>
      </div>

      <div>
        <label htmlFor="confirmar-nova-senha" className="block text-sm text-gray-700 mb-1">Confirmar nova senha</label>
        <input
          id="confirmar-nova-senha"
          type={mostrarSenha ? "text" : "password"}
          placeholder="••••••••••••"
          value={confirmarSenha}
          onChange={(e) => setConfirmarSenha(e.target.value)}
          className={classeInput}
        />
      </div>

      {erro && <p className="text-sm text-red-700">{erro}</p>}

      <div className="pt-4 flex justify-end gap-3 border-t">
        <Button variant="secondary" type="button" onClick={onClose} disabled={salvando}>
          Cancelar
        </Button>
        <Button variant="primary" type="submit" disabled={salvando}>
          {salvando ? "Salvando..." : "Salvar nova senha"}
        </Button>
      </div>
    </form>
  );
}

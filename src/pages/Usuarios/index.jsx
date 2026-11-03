import { useState } from "react";
import { KeyRound } from "lucide-react";
import LayoutPagina from "../../components/LayoutPagina";
import { ITEM_DASHBOARD } from "../../utils/breadcrumbs";
import Badge from "../../components/Badge";
import ModalContainer from "../../components/ModalContainer";
import FormularioResetarSenha from "../../components/Formularios/FormularioResetarSenha";
import useUsuarios from "../../hooks/useUsuarios";

// Gerenciamento de usuários — por enquanto só a ação de resetar senha (somente ADMIN; a rota e o
// menu já filtram, e o servidor confere de novo). Não existe recuperação de senha por e-mail nesta
// versão: o app roda numa rede fechada (Tailscale) sem serviço de e-mail configurado, então quem
// esquece a senha pede para um ADMIN definir uma nova por aqui.
export default function Usuarios() {
  const { usuarios, carregando, erro, recarregar } = useUsuarios();
  const [usuarioParaResetar, setUsuarioParaResetar] = useState(null);

  const fecharModal = () => setUsuarioParaResetar(null);
  const resetou = () => {
    fecharModal();
    recarregar();
  };

  return (
    <LayoutPagina
      titulo="Usuários"
      descricao="Gerencie os usuários do sistema. Quem esquecer a senha pode ter uma nova definida aqui."
      trilha={[ITEM_DASHBOARD, { label: "Usuários" }]}
    >
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-6">Usuários cadastrados</h2>

        {carregando && <p className="text-gray-500">Carregando usuários...</p>}

        {!carregando && erro && (
          <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {erro}
          </div>
        )}

        {!carregando && !erro && (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="text-xs text-gray-500 uppercase bg-gray-50/50 border-b border-gray-100">
                <tr>
                  <th scope="col" className="px-4 py-3 font-medium">Nome</th>
                  <th scope="col" className="px-4 py-3 font-medium">E-mail</th>
                  <th scope="col" className="px-4 py-3 font-medium">Papel</th>
                  <th scope="col" className="px-4 py-3 font-medium">Status</th>
                  <th scope="col" className="px-4 py-3 font-medium text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {usuarios.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-gray-500">
                      Nenhum usuário cadastrado.
                    </td>
                  </tr>
                )}

                {usuarios.map((usuario) => (
                  <tr key={usuario.id} className="hover:bg-gray-50/50 transition-colors">
                    <td className="px-4 py-4 font-medium text-gray-900">{usuario.nome}</td>
                    <td className="px-4 py-4 text-gray-500">{usuario.email}</td>
                    <td className="px-4 py-4">
                      <Badge variant={usuario.role?.role}>{usuario.role?.role || "—"}</Badge>
                    </td>
                    <td className="px-4 py-4">
                      <Badge variant={usuario.status === 1 ? "ATIVO" : "INATIVO"}>
                        {usuario.status === 1 ? "Ativo" : "Inativo"}
                      </Badge>
                    </td>
                    <td className="px-4 py-4">
                      <div className="flex justify-end">
                        <button
                          type="button"
                          onClick={() => setUsuarioParaResetar(usuario)}
                          title="Resetar senha"
                          aria-label={`Resetar a senha de ${usuario.nome}`}
                          className="p-2 text-gray-400 hover:text-brand-600 hover:bg-gray-100 rounded-full transition-colors"
                        >
                          <KeyRound size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {usuarioParaResetar && (
        <ModalContainer isOpen onClose={fecharModal} title="Resetar senha">
          <FormularioResetarSenha usuario={usuarioParaResetar} onClose={fecharModal} onSuccess={resetou} />
        </ModalContainer>
      )}
    </LayoutPagina>
  );
}

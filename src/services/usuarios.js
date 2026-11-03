import { api } from "./api";

// Acesso à API de usuários (via gateway, auth-api). O token é anexado pelo interceptor de api.js.
// O backend já restringe estas rotas a ADMIN (ver usuarios.controller.ts do auth-api) — esta
// camada não reforça isso de novo, só evita repetir a URL pelo resto do front.
export const listarUsuarios = async () => (await api.get("/usuarios")).data;

export const resetarSenhaUsuario = async (id, novaSenha) =>
  (await api.patch(`/usuarios/${id}`, { senha: novaSenha })).data;

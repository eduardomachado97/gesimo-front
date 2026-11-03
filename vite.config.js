import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // "./" em vez do padrão "/": o build do Electron (gesimo-desktop) carrega este index.html via
  // file://, não http://, e caminhos absolutos ("/assets/...") resolvem contra a raiz do disco
  // nesse protocolo, não contra a pasta do index.html — a página some em branco, sem nenhum erro
  // visível (só dá pra ver no DevTools, que não abre sozinho). Caminho relativo funciona nos dois
  // casos: file:// (Electron) e http:// (nuvem/Docker).
  base: './',
})

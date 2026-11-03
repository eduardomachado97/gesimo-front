/** @type {import('tailwindcss').Config} */
// Este projeto usa Tailwind v4 (ver postcss.config.js: "@tailwindcss/postcss") — "content" e
// "theme.extend" deste arquivo, do padrão v3, NÃO são mais lidos automaticamente. As cores da marca
// (Estilo Imóveis) vivem num bloco @theme em src/index.css, não aqui. Mantido só para o caso de
// alguma ferramenta ainda procurar por ele; sem efeito real na build.
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  plugins: [],
}

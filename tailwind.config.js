/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // Identidade visual da Estilo Imóveis (ver src/assets/logo-estilo-imoveis.jpg) — "brand"
        // substitui o azul genérico como cor primária (botões, links, foco); "brand-accent" é o
        // verde-oliva do logo, usado com moderação como destaque secundário.
        brand: {
          50: '#fdf4f1',
          100: '#fbe3dc',
          200: '#f5c5b4',
          300: '#eca184',
          400: '#dd7a57',
          500: '#c65d39',
          600: '#b04a2a',
          700: '#923c22',
          800: '#77311d',
          900: '#622a1b',
        },
        'brand-accent': {
          50: '#f5f6ee',
          100: '#e7ebd6',
          200: '#ccd6ad',
          300: '#afbd85',
          400: '#93a665',
          500: '#79904e',
          600: '#64763e',
          700: '#505e32',
          800: '#414b29',
          900: '#373f24',
        },
      },
    },
  },
  plugins: [],
}
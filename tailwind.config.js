/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Plus Jakarta Sans', 'system-ui', 'sans-serif'],
        mono: ['IBM Plex Mono', 'ui-monospace', 'monospace'],
      },
      borderRadius: {
        // cantos mais contidos: 12px nos cartões, 8px nos itens internos
        xl: '0.5rem',
        '2xl': '0.75rem',
        '3xl': '1rem',
      },
      boxShadow: {
        // luz vinda de cima + sombra de contato curta + sombra de queda longa
        '2xs': '0 1px 1px rgba(11,17,14,.05), inset 0 1px 0 rgba(255,255,255,.9)',
        xs: '0 1px 1px rgba(11,17,14,.06), 0 6px 16px -4px rgba(11,17,14,.08), inset 0 1px 0 rgba(255,255,255,.9)',
        raised: '0 1px 1px rgba(11,17,14,.08), 0 14px 28px -8px rgba(11,17,14,.18), inset 0 1px 0 rgba(255,255,255,1)',
        inset: 'inset 0 1px 2px rgba(11,17,14,.08)',
        hero: '0 1px 1px rgba(0,30,16,.3), 0 18px 36px -12px rgba(0,50,28,.55), inset 0 1px 0 rgba(255,255,255,.16)',
      },
      scale: {
        '98': '0.98',
      },
      colors: {
        // neutros com um fio de verde, no lugar do cinza-azulado padrão
        slate: {
          50: '#f6f8f6',
          100: '#eceeea',
          200: '#d6ddd8',
          300: '#bcc6bf',
          400: '#8c9a91',
          500: '#66756b',
          600: '#4e5d54',
          700: '#37443c',
          800: '#1f2a24',
          900: '#111a15',
        },
        canvas: '#ecefe9',
        palmeiras: {
          50: '#f0f7f3',
          100: '#dcf0e4',
          200: '#bde1cc',
          300: '#8ec9a6',
          400: '#4da674',
          500: '#008348',
          600: '#006437', // Verde Palestra / Oficial
          700: '#00502c',
          800: '#003e22',
          900: '#002a17',
        },
        gold: {
          50: '#fdfbf2',
          100: '#f9f4dd',
          500: '#d4a017',
          600: '#b8860b',
          700: '#946c0d',
        },
      }
    },
  },
  plugins: [],
}

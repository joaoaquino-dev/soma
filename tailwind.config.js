/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['IBM Plex Sans', 'system-ui', 'sans-serif'],
        serif: ['Newsreader', 'Georgia', 'serif'],
        mono: ['IBM Plex Mono', 'ui-monospace', 'monospace'],
      },
      borderRadius: {
        // cantos mais contidos: 12px nos cartões, 8px nos itens internos
        xl: '0.5rem',
        '2xl': '0.75rem',
        '3xl': '1rem',
      },
      transitionDuration: { 120: '120ms', 200: '200ms', 320: '320ms' },
      transitionTimingFunction: { soma: 'cubic-bezier(.22,1,.36,1)' },
      boxShadow: {
        // luz vinda de cima + sombra de contato curta + sombra de queda longa
        '2xs': '0 1px 1px rgba(22,22,20,.05), inset 0 1px 0 rgba(255,255,255,.9)',
        xs: '0 1px 1px rgba(22,22,20,.06), 0 6px 16px -4px rgba(22,22,20,.08), inset 0 1px 0 rgba(255,255,255,.9)',
        raised: '0 1px 1px rgba(22,22,20,.08), 0 14px 28px -8px rgba(22,22,20,.18), inset 0 1px 0 rgba(255,255,255,1)',
        inset: 'inset 0 1px 2px rgba(22,22,20,.08)',
        hero: '0 1px 1px rgba(0,0,0,.4), 0 18px 36px -12px rgba(22,22,20,.6), inset 0 1px 0 rgba(255,255,255,.16)',
      },
      scale: {
        '98': '0.98',
      },
      colors: {
        // neutros quentes de papel e tinta
        slate: {
          50: '#faf9f5',
          100: '#f0eee8',
          200: '#e5e1d8',
          300: '#cfcabe',
          400: '#9a958a',
          500: '#6e6a61',
          600: '#55524a',
          700: '#3d3b36',
          800: '#26251f',
          900: '#161614',
        },
        canvas: '#f6f4ef',
        // marca: grafite de nanquim (cartão focal e ação principal)
        brand: {
          50: '#f3f1ec',
          100: '#e8e5de',
          200: '#d3cfc5',
          300: '#aeaaa0',
          400: '#85827a',
          500: '#5c5a54',
          600: '#3a3935',
          700: '#2a2926',
          800: '#1f1e1c',
          900: '#161614',
        },
        // acento: latão fosco, só em microdetalhes
        accent: {
          50: '#faf5ea',
          100: '#f3ead9',
          500: '#9a6b32',
          600: '#82592a',
          700: '#6a4822',
        },
        // dinheiro que entra / confirmações
        positive: {
          50: '#eef6f1',
          100: '#dcede3',
          200: '#bcdac9',
          500: '#2a8560',
          600: '#1e6b4b',
          700: '#17543b',
          800: '#103d2b',
        },
        // dinheiro que sai / erros: tijolo, não rosa
        rose: {
          50: '#fbf1ef',
          100: '#f6dfdb',
          200: '#ecc3bc',
          300: '#dd9b91',
          400: '#c96e61',
          500: '#b94d3f',
          600: '#a9352a',
          700: '#8f2c23',
          800: '#74241d',
          900: '#5a1d18',
        },
      }
    },
  },
  plugins: [],
}

/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        obsidian: {
          950: '#0a0a0d',
          900: '#111218',
          850: '#14161f',
          800: '#171922',
          700: '#1e2130',
        },
        champagne: {
          300: '#f3d497',
          400: '#e5b869',
          500: '#d4a04a',
          600: '#b28132',
        },
        crimson: {
          400: '#fb7185',
          500: '#f43f5e',
          600: '#e11d48',
        },
      },
      fontFamily: {
        display: ['"Fraunces"', 'Georgia', 'serif'],
        sans: ['"Plus Jakarta Sans"', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      boxShadow: {
        editorial: '0 20px 50px -24px rgba(0, 0, 0, 0.85), 0 0 0 1px rgba(255, 255, 255, 0.06)',
        gold: '0 0 28px -10px rgba(229, 184, 105, 0.35)',
        crimson: '0 0 24px -10px rgba(225, 29, 72, 0.45)',
      },
    },
  },
  plugins: [],
};

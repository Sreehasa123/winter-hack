import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: ['class'],
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        festive: {
          red: '#B3202A',
          'red-dark': '#87161E',
          green: '#0F5132',
          'green-light': '#198754',
          gold: '#F5C542',
          snow: '#F8FAFC',
          midnight: '#0B132B',
          slate: '#1C2541',
        },
      },
      fontFamily: {
        display: ['"Fredoka"', 'ui-rounded', 'system-ui', 'sans-serif'],
        sans: ['"Inter"', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        glow: '0 0 30px rgba(245, 197, 66, 0.25)',
      },
    },
  },
  plugins: [],
};

export default config;

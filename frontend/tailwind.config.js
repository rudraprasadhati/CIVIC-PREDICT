/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: {
          DEFAULT: '#172B4D',
          light: '#243B61',
          dark: '#0F1D36',
        },
        saffron: {
          DEFAULT: '#F28C28',
          hover: '#DE7A1A',
          light: '#FFF4E8',
        },
        ivory: {
          DEFAULT: '#F8F7F2',
          card: '#FFFFFF',
          muted: '#EFECE4',
        },
        civicgreen: {
          DEFAULT: '#16845B',
          light: '#E7F5EF',
        },
        civicteal: {
          DEFAULT: '#168C91',
          light: '#E6F4F5',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        display: ['Plus Jakarta Sans', 'Inter', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'monospace'],
      },
    },
  },
  plugins: [],
};


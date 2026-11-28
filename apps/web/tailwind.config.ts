import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: ['class'],
  content: [
    './app/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        background: '#09090B',
        'background-secondary': '#111114',
        card: '#18181B',
        'card-hover': '#202024',
        border: '#27272A',
        primary: {
          DEFAULT: '#8B5CF6',
          hover: '#7C3AED',
          accent: '#6366F1',
        },
        muted: '#A1A1AA',
        foreground: '#FAFAFA',
      },
      fontFamily: {
        sans: ['var(--font-inter)', 'sans-serif'],
      },
    },
  },
  plugins: [],
};

export default config;


import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}', './lib/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        bg: '#0F141E',
        panel: '#131926',
        surface: '#1A2233',
        line: '#2A354D',
        ink: '#F1F5F9',
        muted: '#94A3B8',
        accent: '#38BDF8',
        accent2: '#60A5FA',
      },
      fontFamily: {
        sans: ['var(--font-inter)', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        script: ['var(--font-dancing)', 'cursive'],
        mono: ['var(--font-jetbrains)', 'ui-monospace', 'monospace'],
      },
      boxShadow: {
        glow: '0 0 28px rgba(56, 189, 248, 0.18)',
        phone: '0 0 80px rgba(0, 0, 0, 0.55)',
      },
    },
  },
  plugins: [],
};

export default config;

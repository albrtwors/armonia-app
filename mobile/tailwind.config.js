module.exports = {
  presets: [require('nativewind/preset')],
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
        sans: ['System', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        titleSerif: ['Iowan Old Style', 'Georgia', 'serif'],
        mono: ['Courier', 'ui-monospace', 'monospace'],
      },
      boxShadow: {
        glow: '0 0 28px rgba(56, 189, 248, 0.18)',
      },
    },
  },
  plugins: [],
};

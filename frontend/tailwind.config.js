/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        apex: {
          bg: '#080b10',
          sidebar: '#0b1018',
          surface: '#101722',
          surfaceAlt: '#151e2a',
          hover: '#1b2636',
          border: 'rgba(255, 255, 255, 0.10)',
          borderStrong: 'rgba(255, 255, 255, 0.18)',
          red: '#e10600',
          redBright: '#ff3030',
          redSoft: 'rgba(225, 6, 0, 0.16)',
          cyan: '#22d3ee',
          amber: '#f59e0b',
          emerald: '#10b981',
          text: '#f2f4f7',
          textSecondary: '#9ba5b4',
          muted: '#6e7b8f',
          ok: '#10b981',
          warn: '#f59e0b',
          err: '#ff3030',
        },
        compound: {
          soft: '#ff3030',
          medium: '#fbbf24',
          hard: '#e2e8f0',
          inter: '#10b981',
          wet: '#38bdf8',
        },
      },
      fontFamily: {
        display: ['"Space Grotesk"', 'Inter', 'Segoe UI', 'system-ui', 'sans-serif'],
        sans: ['Inter', 'Segoe UI', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'Consolas', 'monospace'],
      },
      animation: {
        'fade-in': 'fadeIn 0.2s ease-out',
        'slide-in': 'slideIn 0.2s ease-out',
        'slide-up': 'slideUp 0.2s ease-out',
        'pulse-soft': 'pulseSoft 2s ease-in-out infinite',
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        slideIn: {
          '0%': { transform: 'translateX(-100%)' },
          '100%': { transform: 'translateX(0)' },
        },
        slideUp: {
          '0%': { transform: 'translateY(10px)', opacity: '0' },
          '100%': { transform: 'translateY(0)', opacity: '1' },
        },
        pulseSoft: {
          '0%, 100%': { opacity: '0.5' },
          '50%': { opacity: '1' },
        },
      },
    },
  },
  plugins: [],
};

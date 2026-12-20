/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        apex: {
          bg: '#090b0f',
          sidebar: '#0c0e14',
          surface: '#12151e',
          surfaceAlt: '#171b26',
          hover: '#1e2331',
          sidebarTop: '#18090d',
          sidebarMid: '#0e0c12',
          sidebarBottom: '#090b0f',
          navActive: '#261016',
          border: 'rgba(255, 255, 255, 0.08)',
          borderStrong: 'rgba(255, 255, 255, 0.16)',
          red: '#ff1e2d',
          redSoft: 'rgba(255, 30, 45, 0.14)',
          cyan: '#22d3ee',
          amber: '#f59e0b',
          emerald: '#10b981',
          text: '#f8fafc',
          textSecondary: '#94a3b8',
          muted: '#64748b',
          ok: '#10b981',
          warn: '#f59e0b',
          err: '#ff4d5a',
        },
        compound: {
          soft: '#ff2a3a',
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

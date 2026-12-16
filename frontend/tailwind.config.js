/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        apex: {
          bg: '#0b0c10',
          surface: '#14161c',
          surfaceAlt: '#101218',
          sidebarTop: '#1a0709',
          sidebarMid: '#110709',
          sidebarBottom: '#0b0b0e',
          navActive: '#2a0d10',
          border: '#242731',
          borderSubtle: '#1e212b',
          red: '#e10600',
          redSoft: 'rgba(225, 6, 0, 0.14)',
          text: '#f3f4f6',
          textSecondary: '#c5c9d3',
          muted: '#8b909c',
          ok: '#3fb950',
          warn: '#d29922',
          err: '#ff7b72',
        },
        compound: {
          soft: '#e10600',
          medium: '#d29922',
          hard: '#e5e7eb',
        },
      },
      fontFamily: {
        sans: ['Inter', 'Segoe UI', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'Consolas', 'monospace'],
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
/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './client/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: {
          DEFAULT: '#191631',
          soft: '#4b4769',
          faint: '#6f6b8a',
        },
        lavender: {
          50: '#f8f6ff',
          100: '#f0ecff',
          200: '#e4dcff',
          300: '#d3c7ff',
        },
      },
      fontFamily: {
        sans: [
          'Inter',
          'ui-sans-serif',
          'system-ui',
          '-apple-system',
          'Segoe UI',
          'Roboto',
          'Helvetica Neue',
          'Arial',
          'sans-serif',
        ],
        display: ['Sora', 'Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        card: '0 18px 50px -32px rgba(49, 34, 130, 0.45)',
        lift: '0 28px 70px -40px rgba(49, 34, 130, 0.55)',
        mic: '0 24px 60px -22px rgba(79, 70, 229, 0.65)',
      },
      keyframes: {
        pulseRing: {
          '0%': { transform: 'scale(0.92)', opacity: '0.55' },
          '70%': { transform: 'scale(1.35)', opacity: '0' },
          '100%': { transform: 'scale(1.35)', opacity: '0' },
        },
        wave: {
          '0%, 100%': { transform: 'scaleY(0.35)' },
          '50%': { transform: 'scaleY(1)' },
        },
      },
      animation: {
        pulseRing: 'pulseRing 2.4s cubic-bezier(0.2, 0.7, 0.4, 1) infinite',
        wave: 'wave 1.1s ease-in-out infinite',
      },
    },
  },
  plugins: [],
};

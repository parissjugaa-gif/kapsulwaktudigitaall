/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: {
          DEFAULT: '#080D18',
          2: '#101827',
          3: '#172234',
          border: '#1E2B42',
          borderSoft: '#182236',
        },
        ivory: {
          DEFAULT: '#F1EBDD',
          dim: '#D8D2C4',
        },
        gold: {
          DEFAULT: '#C5A46D',
          muted: '#8D7651',
          soft: '#E2CF9F',
          faint: 'rgba(197, 164, 109, 0.14)',
          90: 'rgba(197, 164, 109, 0.9)',
        },
        steel: {
          DEFAULT: '#A6ADBA',
          dim: '#6B7382',
        },
        success: '#6FA97C',
        danger: '#C4675E',
      },
      fontFamily: {
        serif: ['"Cormorant Garamond"', 'Georgia', 'serif'],
        sans: ['"Manrope"', 'system-ui', 'sans-serif'],
      },
      letterSpacing: {
        widest2: '0.28em',
      },
      animation: {
        'fade-in': 'fadeIn 0.9s ease both',
        'fade-in-slow': 'fadeIn 1.8s ease both',
        'rise-in': 'riseIn 1s cubic-bezier(0.22, 1, 0.36, 1) both',
        'twinkle': 'twinkle 4s ease-in-out infinite',
        'drift': 'drift 60s linear infinite',
        'seal-pulse': 'sealPulse 2.4s ease-in-out infinite',
        'shimmer': 'shimmer 3.2s ease-in-out infinite',
      },
      keyframes: {
        fadeIn: {
          from: { opacity: '0' },
          to: { opacity: '1' },
        },
        riseIn: {
          from: { opacity: '0', transform: 'translateY(22px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
        twinkle: {
          '0%, 100%': { opacity: '0.15' },
          '50%': { opacity: '0.9' },
        },
        drift: {
          from: { transform: 'translateY(0px)' },
          to: { transform: 'translateY(-120px)' },
        },
        sealPulse: {
          '0%, 100%': { transform: 'scale(1)', opacity: '1' },
          '50%': { transform: 'scale(1.04)', opacity: '0.85' },
        },
        shimmer: {
          '0%, 100%': { opacity: '0.55' },
          '50%': { opacity: '1' },
        },
      },
    },
  },
  plugins: [],
};

/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        alabaster: '#F8F7F4',
        civicSlate: '#111827',
        saffron: '#D97706',
        emeraldVerified: '#059669',
        crimsonAlert: '#DC2626',
      },
      fontFamily: {
        sans: [
          '"Noto Sans"',
          '"Noto Sans Devanagari"',
          '"Noto Sans Kannada"',
          'system-ui',
          'sans-serif',
        ],
      },
    },
  },
  plugins: [],
};

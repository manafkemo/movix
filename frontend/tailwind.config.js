/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        movix: {
          50: '#eef6ff',
          100: '#d9ebff',
          200: '#bbdbff',
          300: '#8bc3ff',
          400: '#53a0ff',
          500: '#2579f5',
          600: '#135ae8',
          700: '#0f47c4',
          800: '#133d9d',
          900: '#15367d',
          950: '#0d224f',
        },
        slatebg: '#f5f7fb',
      },
      fontFamily: {
        sans: ['"IBM Plex Sans Arabic"', '"Cairo"', 'Tahoma', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        soft: '0 8px 28px -12px rgba(15, 23, 42, 0.12)',
      },
    },
  },
  plugins: [],
};

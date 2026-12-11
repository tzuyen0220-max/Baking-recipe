/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        primary: {
          50: '#fdf8f2',
          100: '#faeedd',
          200: '#f3d9ba',
          300: '#eabd8e',
          400: '#df9c62',
          500: '#d38140',
          600: '#c26831',
          700: '#a1512a',
          800: '#834227',
          900: '#6d3823',
        },
      },
    },
  },
  plugins: [],
};

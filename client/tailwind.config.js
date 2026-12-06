/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        pending: '#64748b',
        processing: '#2563eb',
        done: '#16a34a',
      },
    },
  },
  plugins: [],
};

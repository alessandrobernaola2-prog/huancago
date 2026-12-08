/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          green: '#00C853',      // Verde principal tipo Colecti
          light: '#E8F8F0',      // Fondo verde muy suave para iconos
          dark: '#059669',       // Hover verde
          blueLight: '#EBF5FF',  // Fondo celeste para icono de pasajero
          blueIcon: '#0284C7',   // Azul icono pasajero
        }
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
      }
    },
  },
  plugins: [],
}
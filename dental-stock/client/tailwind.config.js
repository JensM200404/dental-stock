/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        display: ["Fraunces", "ui-serif", "Georgia", "serif"],
        sans: ["'Hanken Grotesk'", "ui-sans-serif", "system-ui", "sans-serif"],
        mono: ["'JetBrains Mono'", "ui-monospace", "monospace"],
      },
      colors: {
        // Warm bone-paper canvas
        paper: {
          DEFAULT: "#F3EEE3",
          soft: "#FBF8F1",
          card: "#FFFEFB",
        },
        // Deep teal-ink — sidebar rail & primary text
        ink: {
          DEFAULT: "#0C2B28",
          900: "#0A2421",
          800: "#103632",
          700: "#17443F",
          600: "#225853",
          500: "#3A6B65",
          400: "#5E7B76",
          300: "#8BA29C",
        },
        // Jade — primary accent
        jade: {
          50: "#E8F7F0",
          100: "#CBEFE0",
          200: "#9FE2C8",
          300: "#62CFA8",
          400: "#2FB489",
          500: "#149A74",
          600: "#0E7D60",
          700: "#0B634C",
          800: "#0A4F3D",
        },
        // Coral — danger / out of stock
        coral: {
          50: "#FCEEEA",
          100: "#F8D9D1",
          200: "#F1B6A8",
          400: "#E97C66",
          500: "#DF5C44",
          600: "#C5452F",
          700: "#9F3422",
        },
        // Amber — warning / low stock
        gold: {
          50: "#FBF2DE",
          100: "#F6E3B6",
          200: "#EFCE82",
          400: "#DDA63A",
          500: "#C9881C",
          600: "#A66B15",
        },
        // Warm neutral ramp (replaces slate)
        sand: {
          50: "#FAF7F0",
          100: "#F1ECE0",
          200: "#E4DCCB",
          300: "#D2C7B0",
          400: "#AEA48E",
          500: "#857C68",
          600: "#615A4B",
          700: "#46412F",
          800: "#2E2A1F",
        },
      },
      boxShadow: {
        soft: "0 1px 2px rgba(46, 42, 31, 0.04), 0 6px 20px -8px rgba(46, 42, 31, 0.10)",
        lift: "0 2px 4px rgba(46, 42, 31, 0.05), 0 18px 40px -16px rgba(46, 42, 31, 0.22)",
        jade: "0 6px 18px -6px rgba(14, 125, 96, 0.45)",
        rail: "0 24px 60px -20px rgba(10, 36, 33, 0.55)",
      },
      borderRadius: {
        "2.5xl": "1.25rem",
      },
    },
  },
  plugins: [],
};

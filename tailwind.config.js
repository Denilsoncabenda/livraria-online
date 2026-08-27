/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: ["class"],
  content: [
    './pages/**/*.{ts,tsx}',
    './components/**/*.{ts,tsx}',
    './app/**/*.{ts,tsx}',
    './src/**/*.{ts,tsx}',
  ],
  prefix: "",
  theme: {
    container: {
      center: true,
      padding: "2rem",
      screens: {
        "2xl": "1400px",
      },
    },
    extend: {
      // ── Paleta da Identidade Editorial ──────────────────
      colors: {
        border:      "hsl(var(--border))",
        input:       "hsl(var(--input))",
        ring:        "hsl(var(--ring))",
        background:  "hsl(var(--background))",
        foreground:  "hsl(var(--foreground))",
        surface:     "hsl(var(--surface))",

        primary: {
          DEFAULT:    "hsl(var(--primary))",
          foreground: "hsl(var(--primary-foreground))",
        },
        secondary: {
          DEFAULT:    "hsl(var(--secondary))",
          foreground: "hsl(var(--secondary-foreground))",
        },
        destructive: {
          DEFAULT:    "hsl(var(--destructive))",
          foreground: "hsl(var(--destructive-foreground))",
        },
        muted: {
          DEFAULT:    "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))",
        },
        // Acento = Dourado editorial
        accent: {
          DEFAULT:    "hsl(var(--accent))",
          foreground: "hsl(var(--accent-foreground))",
        },
        popover: {
          DEFAULT:    "hsl(var(--popover))",
          foreground: "hsl(var(--popover-foreground))",
        },
        card: {
          DEFAULT:    "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))",
        },
        // Cabeçalho editorial
        header: {
          bg:   "hsl(var(--header-bg))",
          text: "hsl(var(--header-text))",
        },

        // Azul Petróleo directo
        petroleum: {
          50:  "#e8f0f8",
          100: "#c5d8ed",
          200: "#9dbddf",
          300: "#74a1d1",
          400: "#558dc7",
          500: "#3679bd",
          600: "#3070b5",
          700: "#2964ab",
          800: "#215b9f",
          900: "#1F4E79", // Base claro
          950: "#14212E", // Base escuro (header escuro)
        },

        // Dourado editorial
        gold: {
          200: "#f0dbb0",
          300: "#e8cb8d",
          400: "#d8ae72", // modo escuro
          500: "#c49d64",
          600: "#b08d57", // modo claro
          700: "#9a7a47",
          800: "#7d6239",
        },
      },

      // ── Tipografia ─────────────────────────────────────
      fontFamily: {
        display: ["Lora", "Georgia", "serif"],
        sans:    ["Inter", "system-ui", "sans-serif"],
        reader:  ["Literata", "Georgia", "serif"],
      },

      // ── Raios de borda ─────────────────────────────────
      borderRadius: {
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
      },

      // ── Sombras com cor da identidade ──────────────────
      boxShadow: {
        "petroleum-sm": "0 1px 3px 0 hsl(210 59% 30% / 0.20)",
        "petroleum-md": "0 4px 12px -2px hsl(210 59% 30% / 0.25)",
        "petroleum-lg": "0 10px 30px -5px hsl(210 59% 30% / 0.30)",
        "gold-sm":      "0 1px 3px 0 hsl(37 33% 52% / 0.25)",
        "gold-md":      "0 4px 12px -2px hsl(37 33% 52% / 0.30)",
        "card-hover":   "0 8px 24px -4px hsl(210 59% 30% / 0.18)",
      },

      // ── Animações ──────────────────────────────────────
      keyframes: {
        "accordion-down": {
          from: { height: "0" },
          to:   { height: "var(--radix-accordion-content-height)" },
        },
        "accordion-up": {
          from: { height: "var(--radix-accordion-content-height)" },
          to:   { height: "0" },
        },
        "fade-in": {
          from: { opacity: "0", transform: "translateY(8px)" },
          to:   { opacity: "1", transform: "translateY(0)" },
        },
        "slide-up": {
          from: { opacity: "0", transform: "translateY(16px)" },
          to:   { opacity: "1", transform: "translateY(0)" },
        },
        "scale-in": {
          from: { opacity: "0", transform: "scale(0.95)" },
          to:   { opacity: "1", transform: "scale(1)" },
        },
      },
      animation: {
        "accordion-down": "accordion-down 0.2s ease-out",
        "accordion-up":   "accordion-up 0.2s ease-out",
        "fade-in":        "fade-in 0.35s ease forwards",
        "slide-up":       "slide-up 0.4s ease forwards",
        "scale-in":       "scale-in 0.25s ease forwards",
      },
    },
  },
  plugins: [],
}

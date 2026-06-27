/** @type {import('tailwindcss').Config} */
export default {
  darkMode: ["class"],
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
    // Tremor module for tree-shaking
    "./node_modules/@tremor/**/*.{js,ts,jsx,tsx}",
  ],
  // Safelist for Tremor chart colors - ensures fill classes are generated
  safelist: [
    {
      pattern: /^(bg|fill|stroke|text)-(slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-(50|100|200|300|400|500|600|700|800|900|950)$/,
    },
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter Variable', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
      colors: {
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        primary: {
          DEFAULT: "hsl(var(--primary))",
          foreground: "hsl(var(--primary-foreground))",
        },
        secondary: {
          DEFAULT: "hsl(var(--secondary))",
          foreground: "hsl(var(--secondary-foreground))",
        },
        destructive: {
          DEFAULT: "hsl(var(--destructive))",
          foreground: "hsl(var(--destructive-foreground))",
        },
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))",
        },
        accent: {
          DEFAULT: "hsl(var(--accent))",
          foreground: "hsl(var(--accent-foreground))",
        },
        popover: {
          DEFAULT: "hsl(var(--popover))",
          foreground: "hsl(var(--popover-foreground))",
        },
        card: {
          DEFAULT: "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))",
        },
        sidebar: {
          DEFAULT: "hsl(var(--sidebar-background))",
          foreground: "hsl(var(--sidebar-foreground))",
          primary: "hsl(var(--sidebar-primary))",
          "primary-foreground": "hsl(var(--sidebar-primary-foreground))",
          accent: "hsl(var(--sidebar-accent))",
          "accent-foreground": "hsl(var(--sidebar-accent-foreground))",
          border: "hsl(var(--sidebar-border))",
          ring: "hsl(var(--sidebar-ring))",
        },
        // Semantic colors for data visualization
        success: {
          DEFAULT: "hsl(var(--success))",
          foreground: "hsl(var(--success-foreground))",
        },
        warning: {
          DEFAULT: "hsl(var(--warning))",
          foreground: "hsl(var(--warning-foreground))",
        },
        info: {
          DEFAULT: "hsl(var(--info))",
          foreground: "hsl(var(--info-foreground))",
        },
        // Chart colors mapped from CSS variables
        chart: {
          1: "hsl(var(--chart-1))",
          2: "hsl(var(--chart-2))",
          3: "hsl(var(--chart-3))",
          4: "hsl(var(--chart-4))",
          5: "hsl(var(--chart-5))",
        },
        // Tremor color mappings (uses our theme colors)
        tremor: {
          brand: {
            faint: "hsl(var(--accent))",
            muted: "hsl(var(--muted))",
            subtle: "hsl(var(--secondary))",
            DEFAULT: "hsl(var(--primary))",
            emphasis: "hsl(var(--primary))",
            inverted: "hsl(var(--primary-foreground))",
          },
          background: {
            muted: "hsl(var(--muted))",
            subtle: "hsl(var(--secondary))",
            DEFAULT: "hsl(var(--background))",
            emphasis: "hsl(var(--accent))",
          },
          border: {
            DEFAULT: "hsl(var(--border))",
          },
          ring: {
            DEFAULT: "hsl(var(--ring))",
          },
          content: {
            subtle: "hsl(var(--muted-foreground))",
            DEFAULT: "hsl(var(--foreground))",
            emphasis: "hsl(var(--foreground))",
            strong: "hsl(var(--foreground))",
            inverted: "hsl(var(--background))",
          },
        },
      },
      // Tremor box shadow
      boxShadow: {
        "tremor-input": "0 1px 2px 0 rgb(0 0 0 / 0.05)",
        "tremor-card": "0 1px 3px 0 rgb(0 0 0 / 0.1), 0 1px 2px -1px rgb(0 0 0 / 0.1)",
        "tremor-dropdown": "0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1)",
      },
      borderRadius: {
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
        "tremor-small": "calc(var(--radius) - 2px)",
        "tremor-default": "var(--radius)",
        "tremor-full": "9999px",
      },
      // Tremor font size
      fontSize: {
        "tremor-label": ["0.75rem", { lineHeight: "1rem" }],
        "tremor-default": ["0.875rem", { lineHeight: "1.25rem" }],
        "tremor-title": ["1.125rem", { lineHeight: "1.75rem" }],
        "tremor-metric": ["1.875rem", { lineHeight: "2.25rem" }],
      },
      // Custom easing curves for professional animations
      transitionTimingFunction: {
        "spring": "cubic-bezier(0.34, 1.56, 0.64, 1)",
        "smooth": "cubic-bezier(0.4, 0, 0.2, 1)",
        "bounce": "cubic-bezier(0.68, -0.55, 0.265, 1.55)",
      },
      keyframes: {
        "accordion-down": {
          from: { height: "0" },
          to: { height: "var(--radix-accordion-content-height)" },
        },
        "accordion-up": {
          from: { height: "var(--radix-accordion-content-height)" },
          to: { height: "0" },
        },
        "message-pop-in": {
          "0%": {
            opacity: "0",
            transform: "scale(0.95) translateY(4px)",
          },
          "100%": {
            opacity: "1",
            transform: "scale(1) translateY(0)",
          },
        },
        // Sidebar icon hover animations (0% -> 100%, hold end state with forwards)
        "icon-pulse": {
          "0%": { transform: "scale(1)" },
          "100%": { transform: "scale(1.12)" },
        },
        "icon-wiggle": {
          "0%": { transform: "rotate(0deg)" },
          "100%": { transform: "rotate(-8deg)" },
        },
        "icon-bounce": {
          "0%": { transform: "translateY(0)" },
          "100%": { transform: "translateY(-2px)" },
        },
        "icon-shake": {
          "0%": { transform: "translateX(0)" },
          "100%": { transform: "translateX(1px)" },
        },
        "icon-ring": {
          "0%": { transform: "rotate(0deg)" },
          "100%": { transform: "rotate(-12deg)" },
        },
        "icon-drive": {
          "0%": { transform: "translateX(0)" },
          "100%": { transform: "translateX(2px)" },
        },
        "icon-bars": {
          "0%": { transform: "scaleY(1)", transformOrigin: "bottom" },
          "100%": { transform: "scaleY(1.15)", transformOrigin: "bottom" },
        },
        "icon-spin": {
          "0%": { transform: "rotate(0deg)" },
          "100%": { transform: "rotate(45deg)" },
        },
        "icon-flip": {
          "0%": { transform: "rotateY(0deg)" },
          "100%": { transform: "rotateY(-15deg)" },
        },
        "icon-zap": {
          "0%": { transform: "scale(1)", filter: "brightness(1)" },
          "100%": { transform: "scale(1.15)", filter: "brightness(1.2)" },
        },
        "icon-slide-up": {
          "0%": { transform: "translateY(0)" },
          "100%": { transform: "translateY(-2px)" },
        },
        "icon-nod": {
          "0%": { transform: "translateY(0) rotate(0deg)" },
          "100%": { transform: "translateY(-1px) rotate(-5deg)" },
        },
        "icon-swing": {
          "0%": { transform: "rotate(0deg)", transformOrigin: "top center" },
          "100%": { transform: "rotate(10deg)", transformOrigin: "top center" },
        },
        "icon-data-pulse": {
          "0%": { transform: "scale(1)" },
          "100%": { transform: "scale(1.08)" },
        },
      },
      animation: {
        "accordion-down": "accordion-down 0.2s ease-out",
        "accordion-up": "accordion-up 0.2s ease-out",
        "message-pop-in": "message-pop-in 200ms ease-out forwards",
        // Sidebar icon hover animations (forwards = hold end state while hovered)
        "icon-pulse": "icon-pulse 150ms ease-out forwards",
        "icon-wiggle": "icon-wiggle 150ms ease-out forwards",
        "icon-bounce": "icon-bounce 150ms ease-out forwards",
        "icon-shake": "icon-shake 150ms ease-out forwards",
        "icon-ring": "icon-ring 150ms ease-out forwards",
        "icon-drive": "icon-drive 150ms ease-out forwards",
        "icon-bars": "icon-bars 150ms ease-out forwards",
        "icon-spin": "icon-spin 200ms ease-out forwards",
        "icon-flip": "icon-flip 150ms ease-out forwards",
        "icon-zap": "icon-zap 150ms ease-out forwards",
        "icon-slide-up": "icon-slide-up 150ms ease-out forwards",
        "icon-nod": "icon-nod 150ms ease-out forwards",
        "icon-swing": "icon-swing 150ms ease-out forwards",
        "icon-data-pulse": "icon-data-pulse 150ms ease-out forwards",
      },
    },
  },
  plugins: [require("tailwindcss-animate")],
}

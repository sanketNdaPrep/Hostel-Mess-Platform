import type { Config } from 'tailwindcss'
import defaultTheme from 'tailwindcss/defaultTheme'
import motion from 'tailwindcss-motion'

const config: Config = {
  darkMode: ['class'],
  content: [
    './app/**/*.{ts,tsx}',
    './components/**/*.{ts,tsx}',
    './utils/**/*.{ts,tsx}',
    './lib/**/*.{ts,tsx}',
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['var(--font-inter)', 'var(--font-inter-ext)', ...defaultTheme.fontFamily.sans],
        display: ['var(--font-jakarta)', 'var(--font-inter)', 'var(--font-inter-ext)', ...defaultTheme.fontFamily.sans],
      },
      colors: {
        canvas: '#FAF7F2',
        warmborder: '#E7E0D6',
        ink: {
          400: '#A8A29E',
          500: '#6B645E',
          700: '#44403C',
          900: '#1C1917',
          950: '#181411',
        },
        brand: {
          50: '#FFF5F0',
          100: '#FFE6D9',
          200: '#FDCAB2',
          400: '#F97316',
          500: '#D95D24',
          600: '#C2410C',
          700: '#9A3412',
          800: '#7C2D12',
        },
        leaf: { 50: '#F0FDF4', 100: '#DCFCE7', 200: '#BBF7D0', 700: '#15803D', 800: '#166534' },
        turmeric: { 50: '#FFFBEB', 100: '#FEF3C7', 200: '#FDE68A', 700: '#B45309', 800: '#92400E' },
        border: 'hsl(var(--border))',
        input: 'hsl(var(--input))',
        ring: 'hsl(var(--ring))',
        background: 'hsl(var(--background))',
        foreground: 'hsl(var(--foreground))',
        primary: {
          DEFAULT: 'hsl(var(--primary))',
          foreground: 'hsl(var(--primary-foreground))',
        },
        secondary: {
          DEFAULT: 'hsl(var(--secondary))',
          foreground: 'hsl(var(--secondary-foreground))',
        },
        destructive: {
          DEFAULT: 'hsl(var(--destructive))',
          foreground: 'hsl(var(--destructive-foreground))',
        },
        muted: {
          DEFAULT: 'hsl(var(--muted))',
          foreground: 'hsl(var(--muted-foreground))',
        },
        accent: {
          DEFAULT: 'hsl(var(--accent))',
          foreground: 'hsl(var(--accent-foreground))',
        },
        card: {
          DEFAULT: 'hsl(var(--card))',
          foreground: 'hsl(var(--card-foreground))',
        },
        popover: {
          DEFAULT: 'hsl(var(--popover))',
          foreground: 'hsl(var(--popover-foreground))',
        },
      },
      borderRadius: {
        lg: 'var(--radius)',
        md: 'calc(var(--radius) - 2px)',
        sm: 'calc(var(--radius) - 4px)',
      },
      boxShadow: {
        soft: '0 18px 50px rgba(28, 25, 23, 0.07)',
        card: '0 1px 2px rgba(28,25,23,.04), 0 8px 24px -6px rgba(28,25,23,.07)',
        'card-hover': '0 1px 2px rgba(28,25,23,.05), 0 16px 32px -8px rgba(28,25,23,.12)',
        auth: '0 24px 48px -16px rgba(28,25,23,.16)',
      },
    },
  },
  plugins: [motion],
}

export default config

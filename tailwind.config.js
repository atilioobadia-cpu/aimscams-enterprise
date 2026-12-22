/** @type {import('tailwindcss').Config} */
export default {
  darkMode: ["class"],
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  corePlugins: {
    preflight: false,
  },
  theme: {
  	extend: {
  		colors: {
  			border: 'hsl(var(--border))',
  			input: 'hsl(var(--input))',
  			ring: 'hsl(var(--ring))',
  			background: 'hsl(var(--background))',
  			foreground: 'hsl(var(--foreground))',
  			primary: {
  				DEFAULT: 'hsl(var(--primary))',
  				foreground: 'hsl(var(--primary-foreground))'
  			},
  			secondary: {
  				DEFAULT: 'hsl(var(--secondary))',
  				foreground: 'hsl(var(--secondary-foreground))'
  			},
  			destructive: {
  				DEFAULT: 'hsl(var(--destructive))',
  				foreground: 'hsl(var(--destructive-foreground))'
  			},
  			muted: {
  				DEFAULT: 'hsl(var(--muted))',
  				foreground: 'hsl(var(--muted-foreground))'
  			},
  			accent: {
  				DEFAULT: 'hsl(var(--accent))',
  				foreground: 'hsl(var(--accent-foreground))'
  			},
  			popover: {
  				DEFAULT: 'hsl(var(--popover))',
  				foreground: 'hsl(var(--popover-foreground))'
  			},
  			card: {
  				DEFAULT: 'hsl(var(--card))',
  				foreground: 'hsl(var(--card-foreground))'
  			},
  			sidebar: {
  				DEFAULT: 'hsl(var(--sidebar-background))',
  				foreground: 'hsl(var(--sidebar-foreground))',
  				primary: 'hsl(var(--sidebar-primary))',
  				'primary-foreground': 'hsl(var(--sidebar-primary-foreground))',
  				accent: 'hsl(var(--sidebar-accent))',
  				'accent-foreground': 'hsl(var(--sidebar-accent-foreground))',
  				border: 'hsl(var(--sidebar-border))',
  				ring: 'hsl(var(--sidebar-ring))'
  			}
  		},
  		borderRadius: {
  			lg: 'var(--radius)',
  			md: 'calc(var(--radius) - 2px)',
  			sm: 'calc(var(--radius) - 4px)'
  		},
  		fontFamily: {
  			sans: [
				'Inter Variable',
				'InterVariable',
				'Inter',
  				'sans-serif'
  			]
  		},
		fontSize: {
			'2xs': ['12px', { lineHeight: '1.25' }],
			xs: ['12px', { lineHeight: '1.25' }],
			sm: ['13px', { lineHeight: '1.4' }],
			base: ['14px', { lineHeight: '1.5' }],
			lg: ['16px', { lineHeight: '1.4' }],
			xl: ['18px', { lineHeight: '1.35' }],
			'2xl': ['20px', { lineHeight: '1.3' }],
			'3xl': ['24px', { lineHeight: '1.25' }],
			'4xl': ['26px', { lineHeight: '1.2' }],
			'5xl': ['28px', { lineHeight: '1.2' }],
			'6xl': ['32px', { lineHeight: '1.15' }],
			'7xl': ['40px', { lineHeight: '1.4' }],
			'8xl': ['44px', { lineHeight: '1.4' }],
			'9xl': ['48px', { lineHeight: '1.3' }],
			'10xl': ['52px', { lineHeight: '1.3' }],
			'11xl': ['56px', { lineHeight: '1.3' }],
			'12xl': ['64px', { lineHeight: '1.3' }]
		},
		fontWeight: {
			normal: '420',
			medium: '500',
			semibold: '600',
			bold: '700',
			extrabold: '800'
		},
  		keyframes: {
  			'accordion-down': {
  				from: {
  					height: '0'
  				},
  				to: {
  					height: 'var(--radix-accordion-content-height)'
  				}
  			},
  			'accordion-up': {
  				from: {
  					height: 'var(--radix-accordion-content-height)'
  				},
  				to: {
  					height: '0'
  				}
  			}
  		},
  		animation: {
  			'accordion-down': 'accordion-down 0.2s ease-out',
  			'accordion-up': 'accordion-up 0.2s ease-out'
  		}
  	}
  },
  plugins: [],
}

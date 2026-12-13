import type { Config } from 'tailwindcss';

const token = (name: string) => `hsl(var(--${name}) / <alpha-value>)`;
const prim = (name: string) => `hsl(var(--p-${name}) / <alpha-value>)`;

/* Legacy utility palettes (slate/teal) are remapped onto brand primitives so
   un-migrated markup inherits the MHealth navy/teal identity. New code must
   use semantic tokens (bg-surface, text-muted-foreground, bg-primary, ...). */
const slate = Object.fromEntries(
  ['50', '100', '150', '200', '300', '400', '500', '600', '700', '800', '850', '900', '950'].map((k) => [k, prim(`ink-${k}`)]),
);
const teal = Object.fromEntries(
  ['50', '100', '200', '300', '400', '500', '600', '700', '800', '900', '950'].map((k) => [k, prim(`teal-${k}`)]),
);

const config: Config = {
  darkMode: 'class',
  content: ['./src/**/*.{js,ts,jsx,tsx,mdx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['var(--font-vazirmatn)', 'var(--font-inter)', 'system-ui', 'sans-serif'],
        mono: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'Consolas', 'monospace'],
      },
      colors: {
        slate,
        teal,
        background: token('background'),
        foreground: token('foreground'),
        surface: {
          DEFAULT: token('surface'),
          elevated: token('surface-elevated'),
          muted: token('surface-muted'),
          sunken: token('surface-sunken'),
        },
        sidebar: { DEFAULT: token('sidebar'), foreground: token('sidebar-foreground') },
        muted: { foreground: token('muted-foreground') },
        subtle: { foreground: token('subtle-foreground') },
        border: { DEFAULT: token('border'), strong: token('border-strong') },
        input: token('input'),
        ring: token('ring'),
        overlay: token('overlay'),
        primary: {
          DEFAULT: token('primary'),
          hover: token('primary-hover'),
          foreground: token('primary-foreground'),
          soft: token('primary-soft'),
          'soft-foreground': token('primary-soft-foreground'),
        },
        secondary: {
          DEFAULT: token('secondary'),
          hover: token('secondary-hover'),
          foreground: token('secondary-foreground'),
        },
        accent: { DEFAULT: token('accent'), foreground: token('accent-foreground') },
        success: { DEFAULT: token('success'), soft: token('success-soft') },
        warning: { DEFAULT: token('warning'), soft: token('warning-soft') },
        danger: { DEFAULT: token('danger'), solid: token('danger-solid'), soft: token('danger-soft') },
        info: { DEFAULT: token('info'), soft: token('info-soft') },
        disabled: { DEFAULT: token('disabled'), foreground: token('disabled-foreground') },
        chart: {
          1: token('chart-1'),
          2: token('chart-2'),
          3: token('chart-3'),
          4: token('chart-4'),
          5: token('chart-5'),
          6: token('chart-6'),
          grid: token('chart-grid'),
        },
      },
      borderRadius: {
        xs: 'var(--radius-xs)',
        sm: 'var(--radius-sm)',
        DEFAULT: 'var(--radius-md)',
        md: 'var(--radius-md)',
        lg: 'var(--radius-lg)',
        xl: 'var(--radius-xl)',
      },
      boxShadow: {
        xs: 'var(--shadow-xs)',
        sm: 'var(--shadow-sm)',
        md: 'var(--shadow-md)',
        lg: 'var(--shadow-lg)',
      },
      height: {
        'control-sm': 'var(--control-h-sm)',
        'control-md': 'var(--control-h-md)',
        'control-lg': 'var(--control-h-lg)',
        topbar: 'var(--topbar-height)',
      },
      maxWidth: { content: 'var(--content-max)' },
      transitionTimingFunction: { standard: 'var(--ease-standard)', out: 'var(--ease-out)' },
      transitionDuration: { fast: '120ms', base: '180ms', slow: '260ms' },
      zIndex: { sticky: '20', sidebar: '30', overlay: '40', modal: '50', toast: '60' },
      animation: {
        'fade-in': 'ds-fade-in 160ms var(--ease-out)',
        'pop-in': 'ds-pop-in 180ms var(--ease-out)',
        'sheet-in': 'ds-sheet-in 240ms var(--ease-out)',
      },
    },
  },
  plugins: [],
};

export default config;

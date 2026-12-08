import type { Config } from 'tailwindcss';

const NEUTRAL_STEPS = [0, 50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950];
const ACCENT_STEPS = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950];

const scale = (name: string, steps: number[]) =>
  Object.fromEntries(steps.map((s) => [s, `rgb(var(--color-${name}-${s}) / <alpha-value>)`]));

export default {
  content: ['./index.html', './src/**/*.{vue,ts}'],
  darkMode: ['class', '.dark-mode'],
  theme: {
    // Replace (not extend) the palette: Tailwind's grays, white, blue… are not
    // available at all, so they can't bypass the token system by accident.
    colors: {
      transparent: 'transparent',
      current: 'currentColor',
      inherit: 'inherit',
      surface: scale('surface', NEUTRAL_STEPS),
      content: scale('content', NEUTRAL_STEPS),
      primary: scale('primary', ACCENT_STEPS),
      error: scale('error', ACCENT_STEPS),
      warning: scale('warning', ACCENT_STEPS),
      success: scale('success', ACCENT_STEPS),
      info: scale('info', ACCENT_STEPS),
    },
    extend: {
      aria: { current: 'current="page"' },
      ringColor: { DEFAULT: 'rgb(var(--color-primary-600) / <alpha-value>)' },
      ringOffsetColor: { DEFAULT: 'rgb(var(--color-surface-0))' },
    },
  },
  plugins: [],
} satisfies Config;

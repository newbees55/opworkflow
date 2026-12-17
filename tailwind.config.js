/** @type {import('tailwindcss').Config} */
const c = (name) => `rgb(var(--${name}) / <alpha-value>)`;

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        bg: c('bg'),
        sidebar: c('sidebar'),
        card: c('card'),
        elevated: c('elevated'),
        primary: c('primary'),
        secondary: c('secondary'),
        success: c('success'),
        warning: c('warning'),
        danger: c('danger'),
        fg: c('fg'),
        muted: c('muted'),
        line: c('line'),
      },
      fontFamily: { sans: ['Inter', 'system-ui', 'sans-serif'] },
      borderRadius: { xl: '12px', '2xl': '16px' },
      boxShadow: { card: '0 1px 2px rgb(0 0 0 / 0.25), 0 4px 16px rgb(0 0 0 / 0.12)' },
    },
  },
  plugins: [],
};

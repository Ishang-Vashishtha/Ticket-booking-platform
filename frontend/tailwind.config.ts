import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./index.html', './src/**/*.{ts,tsx,scss}'],
  theme: {
    extend: {
      colors: {
        obsidian: '#0B0D14',
        charcoal: {
          DEFAULT: '#141824',
          elevated: '#1B2131',
        },
        ivory: '#F6F4EE',
        coral: '#FF5A3C',
        amber: '#F5B942',
        mint: '#2EE59D',
        violet: '#8B5CF6',
      },
      fontFamily: {
        display: ['"Space Grotesk"', 'system-ui', 'sans-serif'],
        sans: ['"IBM Plex Sans"', 'system-ui', 'sans-serif'],
        mono: ['"IBM Plex Mono"', 'monospace'],
      },
    },
  },
  plugins: [],
};

export default config;

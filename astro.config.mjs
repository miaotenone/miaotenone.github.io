import { defineConfig } from 'astro/config';

export default defineConfig({
  output: 'static',
  base: process.env.BASE_PATH || '/',
  markdown: {
    shikiConfig: { langAlias: { JavaScript: 'javascript', Shell: 'shellscript' } },
  },
});

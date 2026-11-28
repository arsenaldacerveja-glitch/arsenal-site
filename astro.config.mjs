// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  site: 'https://arsenaldacerveja.com',
  integrations: [sitemap()],
  trailingSlash: 'never',
  build: {
    // arquivo por página (degustacao.html): o Cloudflare Pages serve em /degustacao sem redirecionar
    format: 'file',
    inlineStylesheets: 'auto',
  },
});

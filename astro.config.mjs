// @ts-check
import { readdirSync, readFileSync } from 'node:fs';
import { relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import pagefind from 'astro-pagefind';
import { markdownFigurePlugin } from './src/utils/markdown-figures.mjs';
import { markdownKatexPlugin } from './src/utils/markdown-katex.mjs';
import { markdownVideoPlugin } from './src/utils/markdown-videos.mjs';
import { markdownTablePlugin } from './src/utils/markdown-tables.mjs';

/** @returns {Set<string>} */
function getUnlistedBlogPaths() {
  const collections = [
    { directory: fileURLToPath(new URL('./src/content/blog/', import.meta.url)), route: '/blog/' },
    { directory: fileURLToPath(new URL('./src/content/blog-cs/', import.meta.url)), route: '/cs/blog/' },
  ];
  /** @type {Set<string>} */
  const paths = new Set();

  for (const { directory, route } of collections) {
    /** @param {string} currentDirectory */
    const visit = (currentDirectory) => {
      for (const entry of readdirSync(currentDirectory, { withFileTypes: true })) {
        const absolutePath = resolve(currentDirectory, entry.name);
        if (entry.isDirectory()) {
          visit(absolutePath);
        } else if (/\.(?:md|mdx)$/i.test(entry.name)) {
          const contents = readFileSync(absolutePath, 'utf8').replace(/^\uFEFF/, '');
          const frontmatter = contents.match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/)?.[1];
          if (/^unlisted:\s*true\s*(?:#.*)?$/im.test(frontmatter ?? '')) {
            const slug = relative(directory, absolutePath).replace(/\\/g, '/').replace(/\.mdx?$/i, '');
            const encodedSlug = slug.split('/').map(encodeURIComponent).join('/');
            paths.add(new URL(`${route}${encodedSlug}/`, 'https://3dtweets.com').pathname.replace(/\/+$/, ''));
          }
        }
      }
    };

    visit(directory);
  }

  return paths;
}

const unlistedBlogPaths = getUnlistedBlogPaths();

/** @type {import('astro').AstroIntegration} */
const markdownFigures = {
  name: 'markdown-figures',
  hooks: {
    'astro:config:setup': ({ config }) => {
      const processor = config.markdown.processor;
      if (
        processor.name !== 'satteri' ||
        !('hastPlugins' in processor.options) ||
        !Array.isArray(processor.options.hastPlugins) ||
        !('features' in processor.options)
      ) {
        throw new Error('Markdown content transformations require Astro’s Sätteri processor.');
      }
      Object.assign(processor.options, {
        features: {
          ...(typeof processor.options.features === 'object' &&
          processor.options.features !== null
            ? processor.options.features
            : {}),
          math: true,
        },
      });
      processor.options.hastPlugins.unshift(markdownKatexPlugin);
      processor.options.hastPlugins.push(markdownVideoPlugin, markdownFigurePlugin, markdownTablePlugin);
    },
  },
};

// https://astro.build/config
export default defineConfig({
  site: 'https://3dtweets.com',

  markdown: {
    syntaxHighlight: false,
  },

  i18n: {
    defaultLocale: 'en',
    locales: ['en', 'cs'],
    routing: {
      prefixDefaultLocale: false,
    },
  },
  integrations: [
    markdownFigures,
    sitemap({
      filter: (page) => {
        const pathname = new URL(page).pathname.replace(/\/+$/, '') || '/';
        return !unlistedBlogPaths.has(pathname);
      },
      i18n: {
        defaultLocale: 'en',
        locales: { en: 'en', cs: 'cs' },
      },
    }),
    pagefind(),
  ],
  vite: {
    server: {
      watch: {
        usePolling: true,
        interval: 1000,
        ignored: ['**/node_modules/**', '**/.git/**', '**/dist/**', '**/.astro/**'],
      },
    },
    css: {
      preprocessorOptions: {
        scss: {
          silenceDeprecations: ['if-function'],
        },
      },
    },
  },
});
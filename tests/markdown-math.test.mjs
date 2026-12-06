import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';
import { pathToFileURL } from 'node:url';
import { markdownFigurePlugin } from '../src/utils/markdown-figures.mjs';
import { markdownKatexPlugin } from '../src/utils/markdown-katex.mjs';
import { markdownTablePlugin } from '../src/utils/markdown-tables.mjs';
import { markdownVideoPlugin } from '../src/utils/markdown-videos.mjs';

const astroRequire = createRequire(import.meta.resolve('astro/package.json'));
const { createSatteriMarkdownProcessor } = await import(
  pathToFileURL(astroRequire.resolve('@astrojs/markdown-satteri')).href
);
const processor = await createSatteriMarkdownProcessor({
  syntaxHighlight: false,
  features: { math: true },
  hastPlugins: [
    markdownKatexPlugin,
    markdownVideoPlugin,
    markdownFigurePlugin,
    markdownTablePlugin,
  ],
});
const render = async (markdown) => (await processor.render(markdown)).code;

test('renders inline and display math while leaving fenced code untouched', async () => {
  const html = await render(
    'Inline $t_{\\max}$.\n\n$$\nt_{\\max} = 2\n$$\n\n```text\n$t_{\\max}$\n```',
  );

  assert.match(html, /<span class="katex">/);
  assert.match(html, /<span class="katex-display">/);
  assert.match(html, /<pre><code class="language-text">\$t_\{\\max\}\$\s*<\/code>\s*<\/pre>/);
});

test('renders math without disrupting figure, video, and table transforms', async () => {
  const html = await render(
    '$x + y$\n\n![Photo](https://example.com/photo.webp "Example photo")\n\nhttps://youtu.be/TXev-ikeR5w\n\n| A | B |\n| --- | --- |\n| 1 | 2 |',
  );

  assert.match(html, /<span class="katex">/);
  assert.match(html, /<figure class="aw-markdown-figure">/);
  assert.match(html, /<figcaption>Example photo<\/figcaption>/);
  assert.match(html, /<figure class="aw-markdown-figure aw-video">/);
  assert.match(html, /class="article-table-wrapper" tabindex="0"/);
});

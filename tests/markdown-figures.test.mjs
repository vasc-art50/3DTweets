import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';
import { pathToFileURL } from 'node:url';
import { markdownFigurePlugin } from '../src/utils/markdown-figures.mjs';
import { markdownVideoPlugin } from '../src/utils/markdown-videos.mjs';

const astroRequire = createRequire(import.meta.resolve('astro/package.json'));
const { createSatteriMarkdownProcessor } = await import(
  pathToFileURL(astroRequire.resolve('@astrojs/markdown-satteri')).href
);
const processor = await createSatteriMarkdownProcessor({
  syntaxHighlight: false,
  hastPlugins: [markdownVideoPlugin, markdownFigurePlugin],
});
const render = async (markdown) => (await processor.render(markdown)).code;

test('marks standalone and mixed paragraph images for keyboard-accessible previews', async () => {
  const html = await render('Before ![Photo](https://example.com/a.jpg "Caption") after\n\n![](https://example.com/b.jpg "Title only")');
  assert.match(html, /<p>Before<\/p>/);
  assert.match(html, /<p>after<\/p>/);
  assert.equal((html.match(/data-lightbox-article/g) ?? []).length, 2);
  assert.match(html, /tabindex="0" role="button" aria-label="Photo"/);
  assert.match(html, /tabindex="0" role="button" aria-label="Title only"/);
  assert.match(html, /<figcaption>Caption<\/figcaption>/);
  assert.match(html, /<figcaption>Title only<\/figcaption>/);
});

test('keeps literal data and ARIA attribute names for Astro image optimization', () => {
  const image = { type: 'element', tagName: 'img', properties: { src: '/photo.jpg', alt: 'Photo' }, children: [] };
  const paragraph = { type: 'element', tagName: 'p', properties: {}, children: [image] };
  let replacement;
  markdownFigurePlugin.element[0].visit(paragraph, {
    replaceNode(_node, nodes) { replacement = nodes; },
  });
  const properties = replacement[0].children[0].properties;
  assert.ok(Object.hasOwn(properties, 'data-lightbox-article'));
  assert.equal(properties['aria-label'], 'Photo');
});

test('retains explicit image links without making them lightbox triggers', async () => {
  for (const markdown of [
    '[![Photo](https://example.com/a.jpg "Caption")](https://example.com/destination)',
    '- [![Photo](https://example.com/a.jpg)](https://example.com/destination)',
  ]) {
    const html = await render(markdown);
    assert.match(html, /<a href="https:\/\/example.com\/destination">.*<img[^>]*>.*<\/a>/);
    assert.doesNotMatch(html, /data-lightbox-article|role="button"/);
  }
});

test('does not turn video thumbnails into lightbox triggers', async () => {
  const html = await render('https://youtu.be/TXev-ikeR5w');
  assert.match(html, /aw-video__thumbnail/);
  assert.doesNotMatch(html, /data-lightbox-article/);
});

test('groups consecutive figures while retaining every caption and image', async () => {
  for (const count of [2, 3, 5]) {
    const markdown = Array.from({ length: count }, (_, index) =>
      `![Photo ${index}](https://example.com/${index}.jpg "Caption ${index}")`,
    ).join('\n\n');
    const html = await render(markdown);
    assert.match(html, new RegExp(`<div class="aw-markdown-figure-group" data-figure-count="${count}">`));
    assert.equal((html.match(/<figure class="aw-markdown-figure">/g) ?? []).length, count);
    assert.equal((html.match(/data-lightbox-article/g) ?? []).length, count);
    for (let index = 0; index < count; index += 1) {
      assert.match(html, new RegExp(`<figcaption>Caption ${index}</figcaption>`));
    }
  }
  const sameParagraph = await render('![A](https://example.com/a.jpg)\n![B](https://example.com/b.jpg)');
  assert.match(sameParagraph, /data-figure-count="2"/);
});

test('leaves isolated figures and figures separated by text or video outside groups', async () => {
  const html = await render('![A](https://example.com/a.jpg)\n\nText between.\n\n![B](https://example.com/b.jpg)\n\nhttps://youtu.be/TXev-ikeR5w\n\n![C](https://example.com/c.jpg)');
  assert.doesNotMatch(html, /aw-markdown-figure-group/);
  assert.equal((html.match(/data-lightbox-article/g) ?? []).length, 3);
  assert.match(html, /aw-video__thumbnail/);
});

test('groups figures inside nested containers without crossing their boundaries', async () => {
  const html = await render('> ![A](https://example.com/a.jpg)\n>\n> ![B](https://example.com/b.jpg)\n\n![C](https://example.com/c.jpg)');
  assert.match(html, /<blockquote>\s*<div class="aw-markdown-figure-group" data-figure-count="2">/);
  assert.equal((html.match(/aw-markdown-figure-group/g) ?? []).length, 1);
});

test('preserves image links in a group without adding them to the lightbox', async () => {
  const html = await render('![A](https://example.com/a.jpg)\n\n[![B](https://example.com/b.jpg)](https://example.com/destination)');
  assert.match(html, /data-figure-count="2"/);
  assert.equal((html.match(/data-lightbox-article/g) ?? []).length, 1);
  assert.match(html, /<a href="https:\/\/example.com\/destination"><img/);
});

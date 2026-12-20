import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import vm from 'node:vm';

const source = await readFile(new URL('../src/components/blog/CategoryFilter.astro', import.meta.url), 'utf8');
const script = source.match(/<script is:inline>([\s\S]*?)<\/script>/)?.[1];
assert.ok(script, 'category filter script must exist');

function setup(url = 'https://example.com/blog/', categories = ['projects', 'TweetONE', 'our-models', 'TweetONE']) {
  class Element {
    constructor(dataset) {
      this.dataset = dataset;
      this.attributes = {};
      this.classList = { toggle() {} };
    }
    closest() { return this; }
    setAttribute(name, value) { this.attributes[name] = value; }
  }

  const buttons = ['all', 'projects', 'our-models', 'TweetONE']
    .map((filterBtn) => new Element({ filterBtn }));
  const createItems = () => categories.map((category) => new Element({ category }));
  let items = createItems();
  const documentEvents = new Map();
  const windowEvents = new Map();
  const location = { href: url };
  const document = {
    documentElement: { dataset: {} },
    readyState: 'complete',
    querySelectorAll: (selector) => selector === '[data-filter-btn]' ? buttons : items,
    addEventListener: (type, handler) => documentEvents.set(type, handler),
  };
  const window = {
    location,
    history: { state: {}, replaceState: (_state, _title, url) => { location.href = url.href; } },
    addEventListener: (type, handler) => windowEvents.set(type, handler),
  };
  vm.runInNewContext(script, { document, window, Element, URL });

  return {
    buttons,
    items: () => items,
    href: () => location.href,
    click: (id) => documentEvents.get('click')({ target: buttons.find((button) => button.dataset.filterBtn === id) }),
    navigate: (href) => {
      location.href = href;
      items = createItems();
      documentEvents.get('astro:page-load')();
    },
    popstate: (href) => {
      location.href = href;
      windowEvents.get('popstate')();
    },
  };
}

const visibleLayouts = (ui) => ui.items().filter((item) => !item.hidden)
  .map((item) => `${item.dataset.category}:${item.dataset.storyLayout}`);

test('selects the first visible story on initial query and category changes', () => {
  const ui = setup('https://example.com/blog/?category=TweetONE&other=1');
  assert.deepEqual(visibleLayouts(ui), ['TweetONE:lead', 'TweetONE:compact']);
  ui.click('our-models');
  assert.deepEqual(visibleLayouts(ui), ['our-models:lead']);
  assert.equal(new URL(ui.href()).searchParams.get('category'), 'our-models');
  ui.click('all');
  assert.deepEqual(visibleLayouts(ui), ['projects:lead', 'TweetONE:compact', 'our-models:compact', 'TweetONE:compact']);
  assert.equal(new URL(ui.href()).searchParams.get('category'), null);
  assert.equal(new URL(ui.href()).searchParams.get('other'), '1');
});

test('recalculates after SPA navigation and popstate, including invalid categories', () => {
  const ui = setup();
  ui.navigate('https://example.com/cs/blog/?category=TweetONE');
  assert.deepEqual(visibleLayouts(ui), ['TweetONE:lead', 'TweetONE:compact']);
  ui.popstate('https://example.com/cs/blog/?category=projects');
  assert.deepEqual(visibleLayouts(ui), ['projects:lead']);
  ui.popstate('https://example.com/cs/blog/?category=unknown');
  assert.equal(visibleLayouts(ui)[0], 'projects:lead');
  assert.equal(ui.buttons[0].attributes['aria-pressed'], 'true');
});

test('handles a category with no matching stories without retaining a stale lead', () => {
  const ui = setup('https://example.com/blog/', ['projects']);
  ui.click('TweetONE');
  assert.deepEqual(visibleLayouts(ui), []);
  assert.equal(ui.items()[0].dataset.storyLayout, 'compact');
  ui.click('all');
  assert.deepEqual(visibleLayouts(ui), ['projects:lead']);
});

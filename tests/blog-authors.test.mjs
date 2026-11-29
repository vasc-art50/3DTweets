import assert from 'node:assert/strict';
import test from 'node:test';
import { getBlogAuthor, getBlogAuthors } from '../src/utils/blog.ts';

test('splits author names on commas, ampersands and plus signs', () => {
  assert.deepEqual(getBlogAuthors(' Václav, Frank & Tweet219 + Other '), [
    'Václav', 'Frank', 'Tweet219', 'Other',
  ]);
});

test('preserves unknown names and uses the existing default for empty authors', () => {
  assert.deepEqual(getBlogAuthors('3DTweet team'), ['3DTweet team']);
  assert.deepEqual(getBlogAuthors(' Václav, , Unknown '), ['Václav', 'Unknown']);
  assert.deepEqual(getBlogAuthors('  '), ['3DTweet team']);
  assert.deepEqual(getBlogAuthors(', & +'), [', & +']);
});

test('normalizes team aliases regardless of case, including within a list', () => {
  assert.equal(getBlogAuthor('3dtweet team'), '3DTweet team');
  assert.equal(getBlogAuthor('3DTweets team'), '3DTweet team');
  assert.deepEqual(getBlogAuthors('Václav & 3dTWEETS Team'), ['Václav', '3DTweet team']);
});

export const DEFAULT_BLOG_AUTHOR = '3DTweet team';

export const BLOG_CATEGORIES = ['projects', 'our-models', 'TweetONE'] as const;

export type BlogCategory = (typeof BLOG_CATEGORIES)[number];

function normalizeBlogAuthor(author: string): string {
  return /^3dtweets? team$/i.test(author) ? DEFAULT_BLOG_AUTHOR : author;
}

export function getBlogAuthor(author?: string): string {
  return normalizeBlogAuthor(author?.trim() || DEFAULT_BLOG_AUTHOR);
}

export function getBlogAuthors(author?: string): string[] {
  const value = getBlogAuthor(author);
  const names = value.split(/[,&+]/).map((name) => name.trim()).filter(Boolean).map(normalizeBlogAuthor);
  return names.length ? names : [value];
}

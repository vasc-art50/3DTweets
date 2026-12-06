import rss from '@astrojs/rss';
import type { APIContext } from 'astro';
import { getCollection } from 'astro:content';
import { site } from '../data/site';
import { isPostPubliclyListed } from '../utils/blog';

export async function GET(context: APIContext) {
  const posts = (await getCollection('blog')).filter(isPostPubliclyListed);

  return rss({
    title: `${site.name} Blog`,
    description: site.description,
    site: context.site ?? site.url,
    items: posts.map((post) => ({
      title: post.data.title,
      description: post.data.description,
      pubDate: post.data.pubDate,
      link: `/blog/${post.id}/`,
    })),
  });
}

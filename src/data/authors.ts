import type { ImageMetadata } from 'astro';
import vaclavAvatar from '../assets/team/vaclav-avatar.webp';
import tweet219Avatar from '../assets/team/Tweet219.webp';
import teamAvatar from '../assets/team/3dtweetTeam.webp';
import type { Locale } from '../i18n/ui';
import { DEFAULT_BLOG_AUTHOR, getBlogAuthors } from '../utils/blog';

interface AuthorProfile {
  name: string;
  avatar: ImageMetadata;
  profileUrl?: string;
  localizedProfileUrls?: Record<Locale, string>;
  external?: boolean;
  profileLabel?: string;
  bio: Record<Locale, string>;
}

export const vaclav: AuthorProfile = {
  name: 'Václav',
  avatar: vaclavAvatar,
  // profileUrl: 'https://www.printables.com/@Vaclav_757444',
  // external: true,
  // profileLabel: '@Vaclav_757444',
  bio: {
    en: 'Founder and project lead focused on 3D design, functional printing, and the TweetONE build.',
    cs: 'Zakladatel a vedoucí projektu se zaměřením na 3D návrh, funkční tisk a stavbu TweetONE.',
  },
};

export const frank: AuthorProfile = {
  name: 'Frank',
  avatar: tweet219Avatar,
  // profileUrl: 'https://www.printables.com/@Tweet219_1149341',
  // external: true,
  // profileLabel: '@Tweet219_1149341',
  bio: {
    en: 'Maker and contributor to the TweetONE project.',
    cs: 'Tvůrce a spolupracovník na projektu TweetONE.',
  },
};

const team: AuthorProfile = {
  name: DEFAULT_BLOG_AUTHOR,
  avatar: teamAvatar,
  // profileUrl: '/about/',
  // localizedProfileUrls: { en: '/about/', cs: '/cs/about/' },
  // profileLabel: DEFAULT_BLOG_AUTHOR,
  bio: {
    en: 'The 3DTweet team.',
    cs: 'Tým 3DTweet.',
  },
};

const authors = new Map<string, AuthorProfile>([
  [vaclav.name.toLowerCase(), vaclav],
  [frank.name.toLowerCase(), frank],
  ['tweet219', frank],
  [team.name.toLowerCase(), team],
]);

export function resolveAuthors(author?: string) {
  return getBlogAuthors(author).map((name) => ({ name, profile: authors.get(name.toLowerCase()) }));
}

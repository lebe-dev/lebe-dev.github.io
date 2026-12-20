/**
 * Pure helpers for the translated articles section (/articles/). Loading the
 * entries lives in blog.ts (`getArticles`), next to the same draft filter the
 * blog uses, so this module stays importable from unit tests.
 */
import { formatDateRu, formatDateSpoken, toDateAttr } from './subtitles';

export interface ArticleDates {
  /** The original's publication date or month (YYYY-MM). */
  publishedAt: Date | string;
  /** When the translation was published here. */
  translatedAt: Date;
}

/**
 * Newest translation first; two translations published the same day are
 * ordered by the originals' dates, newest first.
 */
export const sortArticles = <T extends { data: ArticleDates }>(entries: T[]): T[] =>
  [...entries].sort(
    (a, b) =>
      b.data.translatedAt.valueOf() - a.data.translatedAt.valueOf() ||
      new Date(b.data.publishedAt).valueOf() - new Date(a.data.publishedAt).valueOf(),
  );

export const articleHref = (slug: string): string => `/articles/${slug}/`;

const monthFormat = new Intl.DateTimeFormat('ru', { month: 'long', timeZone: 'UTC' });

export const articlePublicationDate = (publishedAt: ArticleDates['publishedAt']) => {
  if (typeof publishedAt === 'string') {
    const date = new Date(publishedAt);
    const text = `${monthFormat.format(date)} ${date.getUTCFullYear()}`;
    return { attr: publishedAt, text, spoken: `${text} года` };
  }

  return {
    attr: toDateAttr(publishedAt),
    text: formatDateRu(publishedAt),
    spoken: formatDateSpoken(publishedAt),
  };
};

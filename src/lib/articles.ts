/**
 * Pure helpers for the translated articles section (/articles/). Loading the
 * entries lives in blog.ts (`getArticles`), next to the same draft filter the
 * blog uses, so this module stays importable from unit tests.
 */

export interface ArticleDates {
  /** The original's own publication date. */
  publishedAt: Date;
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
      b.data.publishedAt.valueOf() - a.data.publishedAt.valueOf(),
  );

export const articleHref = (slug: string): string => `/articles/${slug}/`;

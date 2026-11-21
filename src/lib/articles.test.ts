import { describe, expect, it } from 'vitest';
import { articleHref, sortArticles } from './articles';

const entry = (id: string, translatedAt: string, publishedAt: string) => ({
  id,
  data: { translatedAt: new Date(translatedAt), publishedAt: new Date(publishedAt) },
});

describe('sortArticles', () => {
  it('puts the newest translation first', () => {
    const sorted = sortArticles([
      entry('old', '2026-01-01', '2025-12-01'),
      entry('new', '2026-11-21', '2020-01-01'),
    ]);
    expect(sorted.map((e) => e.id)).toEqual(['new', 'old']);
  });

  it('breaks a tie by the original publication date, newest first', () => {
    const sorted = sortArticles([
      entry('older-original', '2026-11-21', '2024-01-01'),
      entry('newer-original', '2026-11-21', '2026-05-03'),
    ]);
    expect(sorted.map((e) => e.id)).toEqual(['newer-original', 'older-original']);
  });

  it('does not reorder the array it was given', () => {
    const input = [entry('a', '2026-01-01', '2026-01-01'), entry('b', '2026-02-01', '2026-01-01')];
    sortArticles(input);
    expect(input.map((e) => e.id)).toEqual(['a', 'b']);
  });
});

describe('articleHref', () => {
  it('builds the page URL with a trailing slash', () => {
    expect(articleHref('what-makes-art-great')).toBe('/articles/what-makes-art-great/');
  });
});

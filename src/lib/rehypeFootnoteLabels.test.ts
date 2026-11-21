import { describe, expect, it } from 'vitest';
import { unified } from 'unified';
import remarkParse from 'remark-parse';
import remarkGfm from 'remark-gfm';
import remarkRehype from 'remark-rehype';
import rehypeStringify from 'rehype-stringify';
import { VFile } from 'vfile';
import { rehypeFootnoteLabels } from './rehypeFootnoteLabels';

const render = async (markdown: string, lang?: string): Promise<string> => {
  const file = new VFile(markdown);
  file.data.astro = { frontmatter: lang ? { lang } : {} };
  const out = await unified()
    .use(remarkParse)
    .use(remarkGfm)
    .use(remarkRehype)
    .use(rehypeFootnoteLabels)
    .use(rehypeStringify)
    .process(file);
  return String(out);
};

const SOURCE = 'Text.[^1] More.[^tr]\n\n[^1]: Author note.\n\n[^tr]: Translator note.\n';

describe('rehypeFootnoteLabels', () => {
  it('heads the notes in the page language and makes the heading visible', async () => {
    const html = await render(SOURCE, 'ru');
    expect(html).toContain('<h2 class="footnotes-title" id="footnote-label">Примечания</h2>');
    expect(html).not.toContain('Footnotes');
    expect(html).not.toContain('sr-only');
  });

  it('numbers the back links by position, even for a named note', async () => {
    const html = await render(SOURCE, 'ru');
    expect(html).toContain('aria-label="Вернуться к тексту, сноска 1"');
    expect(html).toContain('aria-label="Вернуться к тексту, сноска 2"');
    expect(html).not.toContain('Back to reference');
  });

  it('falls back to English without a known language', async () => {
    const html = await render(SOURCE, 'xx');
    expect(html).toContain('>Notes</h2>');
    expect(html).toContain('aria-label="Back to reference 2"');
  });

  it('leaves a text without footnotes alone', async () => {
    expect(await render('Just text.', 'ru')).toBe('<p>Just text.</p>');
  });
});

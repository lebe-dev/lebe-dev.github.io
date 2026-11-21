import { visit } from 'unist-util-visit';
import type { Element, Root } from 'hast';
import type { VFile } from 'vfile';
import { ui, defaultLang, type Lang } from '../i18n/ui';

const isLang = (value: unknown): value is Lang => typeof value === 'string' && value in ui;

const hasClass = (node: Element, name: string): boolean => {
  const value = node.properties?.className;
  return Array.isArray(value) && value.includes(name);
};

/**
 * Localizes the footnotes section that GFM Markdown produces. Out of the box it
 * is headed by a visually hidden English "Footnotes" and every back link reads
 * "Back to reference 1" to a screen reader, whatever the page's language. The
 * language comes from the entry's `lang` frontmatter, like rehypePromptBlocks.
 *
 * The heading is also made visible: a Russian reader expects a "Примечания"
 * heading above the notes, and without one the list hangs after the text
 * unexplained.
 */
export function rehypeFootnoteLabels() {
  return (tree: Root, file: VFile) => {
    const frontmatterLang = (file.data as { astro?: { frontmatter?: { lang?: unknown } } })?.astro
      ?.frontmatter?.lang;
    const lang: Lang = isLang(frontmatterLang) ? frontmatterLang : defaultLang;
    const strings = ui[lang] as Record<string, string>;
    const fallback = ui[defaultLang] as Record<string, string>;
    const label = strings['footnotes.label'] ?? fallback['footnotes.label'];
    const back = strings['footnotes.back'] ?? fallback['footnotes.back'];

    visit(tree, 'element', (section: Element) => {
      if (section.tagName !== 'section' || section.properties?.dataFootnotes === undefined) return;

      for (const child of section.children) {
        if (child.type !== 'element') continue;

        if (child.tagName === 'h2') {
          child.children = [{ type: 'text', value: label }];
          child.properties.className = ['footnotes-title'];
          continue;
        }

        if (child.tagName !== 'ol') continue;

        // Numbered by position, as GFM numbers them — a note's label may be a
        // name (`[^tr]`) rather than its number.
        let number = 0;
        for (const item of child.children) {
          if (item.type !== 'element' || item.tagName !== 'li') continue;
          number += 1;
          const n = number;
          visit(item, 'element', (link: Element) => {
            if (link.tagName !== 'a' || !hasClass(link, 'data-footnote-backref')) return;
            link.properties.ariaLabel = back.replace('{n}', String(n));
          });
        }
      }
    });
  };
}

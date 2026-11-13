// @vitest-environment happy-dom
/**
 * Every Markdown post must stay fully manageable in the writing studio (/viet-bai/): listed as Markdown,
 * read and written back by post-file.ts without changes, previewable, and opened + saved by the visual
 * editor without losing anything. Runs on the real files in src/content/posts, so a post the studio
 * would damage fails here (MDX posts are view-only in the studio and are skipped).
 */
import { createMarkdownProcessor } from '@astrojs/markdown-remark';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { isBlock } from '../../src/lib/blocks';
import rehypeFigure from '../../src/lib/rehype-figure.mjs';
import remarkBlocks from '../../src/lib/remark-blocks';
import { parsePostFile, postsFromTree, serializePostFile } from '../../src/studio/post-file';
import { renderMarkdown } from '../../src/studio/preview';

const ROOT = join(__dirname, '../../src/content/posts');
const posts = readdirSync(ROOT, { withFileTypes: true })
  .filter((d) => d.isDirectory() && readdirSync(join(ROOT, d.name)).includes('index.md'))
  .map((d) => ({ slug: d.name, path: `src/content/posts/${d.name}/index.md`, text: readFileSync(join(ROOT, d.name, 'index.md'), 'utf8').replace(/\r\n/g, '\n') }));
const cases = posts.map((p) => [p.slug, p] as const);

describe('Markdown posts in the writing studio', () => {
  it('finds the posts', () => {
    expect(posts.length).toBeGreaterThan(0);
  });

  it('lists every post folder as an editable Markdown post', () => {
    const entries = postsFromTree(posts.map((p, i) => ({ path: p.path, sha: String(i) })));
    expect(entries.map((e) => [e.slug, e.format]).sort()).toEqual(posts.map((p) => [p.slug, 'md']).sort());
  });

  it.each(cases)('%s: frontmatter + body survive parse → serialize unchanged', (_slug, p) => {
    const parsed = parsePostFile(p.text);
    expect(parsed.meta.title).toBeTruthy();
    expect(serializePostFile(parsed)).toBe(p.text);
  });

  it.each(cases)('%s: hiding (draft) changes only the draft flag', (_slug, p) => {
    const parsed = parsePostFile(p.text);
    const hidden = parsePostFile(serializePostFile({ ...parsed, meta: { ...parsed.meta, draft: true } }));
    expect(hidden.meta.draft).toBe(true);
    expect({ ...hidden.meta, draft: parsed.meta.draft }).toEqual(parsed.meta);
    expect(hidden.body).toBe(parsed.body);
  });

  it.each(cases)('%s: the studio preview renders every block', (_slug, p) => {
    const { body } = parsePostFile(p.text);
    const html = renderMarkdown(body);
    const blocks = [...body.matchAll(/^`{3,}(\S+)/gm)].filter((m) => isBlock(m[1])).length;
    expect(html.match(/<[a-z]+\b[^>]*?\sclass="nb nb-/g)?.length ?? 0).toBe(blocks);
    expect(html).not.toContain('nb-empty');
  });
});

describe('the visual editor (Milkdown Crepe) keeps every post intact', async () => {
  const blog = await createMarkdownProcessor({ syntaxHighlight: false, remarkPlugins: [remarkBlocks], rehypePlugins: [rehypeFigure] });
  // Alt text is the one known loss: the editor's image block replaces it with a ratio, and rehype-figure
  // then falls back to the caption. Everything else must render byte-for-byte the same.
  const html = async (md: string) => (await blog.render(md)).code.replace(/\salt="[^"]*"/g, '').replace(/>\s+</g, '><');

  it.each(cases)('%s: open + save without edits renders the same post', async (_slug, p) => {
    const { createEditor } = await import('../../src/studio/editor');
    const { body } = parsePostFile(p.text);
    const root = document.createElement('div');
    document.body.append(root);
    const editor = await createEditor({
      root,
      markdown: body,
      onUpload: async () => './anh.webp',
      resolveImage: (url) => url,
      onChange: () => {},
      onEditBlock: () => {},
    });
    const saved = editor.getMarkdown();
    await editor.destroy();
    root.remove();
    expect(await html(saved)).toBe(await html(body));
  }, 30_000);
});

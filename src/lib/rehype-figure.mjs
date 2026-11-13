/**
 * rehype plugin: an image on its own line WITH a title becomes a figure with a visible caption.
 *
 *   ![Mô tả cho trình đọc màn hình](./so-do.svg "Chú thích hiện dưới ảnh")
 *   → <figure><img alt="Mô tả…" src="./so-do.svg"><figcaption>Chú thích hiện dưới ảnh</figcaption></figure>
 *
 * This is also exactly what the writing studio writes for an image with a caption: its editor (Milkdown
 * Crepe's image block) keeps the caption in the title and overwrites the alt text with the image's display
 * ratio ("1.00"). A bare number is never a description, so it falls back to the caption (or "" = decorative).
 * Runs before Astro's own image step, which reads the final alt/title from these properties.
 */

const RATIO = /^\d+(?:\.\d+)?$/;
const blank = (node) => node.type === 'text' && !node.value.trim();
const text = (value) => (typeof value === 'string' ? value.trim() : '');

/** The single <img> of a paragraph that holds nothing else, or null. */
function soleImage(node) {
  if (node.type !== 'element' || node.tagName !== 'p') return null;
  const kids = node.children.filter((c) => !blank(c));
  return kids.length === 1 && kids[0].type === 'element' && kids[0].tagName === 'img' ? kids[0] : null;
}

function walk(node) {
  if (!Array.isArray(node.children)) return;
  node.children = node.children.map((child) => {
    const img = soleImage(child);
    if (!img) {
      walk(child);
      return child;
    }
    const props = (img.properties ??= {});
    const caption = text(props.title);
    if (RATIO.test(text(props.alt))) props.alt = caption;
    if (!caption) return child;
    delete props.title;
    return {
      type: 'element',
      tagName: 'figure',
      properties: {},
      children: [img, { type: 'element', tagName: 'figcaption', properties: {}, children: [{ type: 'text', value: caption }] }],
    };
  });
}

export default function rehypeFigure() {
  return (tree) => walk(tree);
}

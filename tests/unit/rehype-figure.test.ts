import rehypeStringify from 'rehype-stringify';
import remarkParse from 'remark-parse';
import remarkRehype from 'remark-rehype';
import { unified } from 'unified';
import { describe, expect, it } from 'vitest';
import rehypeFigure from '../../src/lib/rehype-figure.mjs';

const render = (md: string) =>
  String(unified().use(remarkParse).use(remarkRehype).use(rehypeFigure).use(rehypeStringify).processSync(md));

describe('rehype-figure', () => {
  it('turns an image with a title into a figure with a caption', () => {
    expect(render('![Sơ đồ hai cột](./so-do.svg "Hai giai đoạn của RAG.")')).toBe(
      '<figure><img src="./so-do.svg" alt="Sơ đồ hai cột"><figcaption>Hai giai đoạn của RAG.</figcaption></figure>',
    );
  });

  it('reads what the writing studio writes: ratio in alt, caption in title', () => {
    // Milkdown Crepe's image block stores its display ratio in the alt text.
    expect(render('![1.00](./anh.webp "Ảnh chụp màn hình trang cài đặt")')).toBe(
      '<figure><img src="./anh.webp" alt="Ảnh chụp màn hình trang cài đặt"><figcaption>Ảnh chụp màn hình trang cài đặt</figcaption></figure>',
    );
    // No caption: a bare number is not a description, so the image becomes decorative.
    expect(render('![0.75](./anh.webp)')).toBe('<p><img src="./anh.webp" alt=""></p>');
  });

  it('leaves other images alone', () => {
    expect(render('![Ảnh](./a.png)')).toBe('<p><img src="./a.png" alt="Ảnh"></p>');
    expect(render('Chữ ![Ảnh](./a.png "Tiêu đề") chữ')).toBe('<p>Chữ <img src="./a.png" alt="Ảnh" title="Tiêu đề"> chữ</p>');
    expect(render('![1](./a.png "x")\n*chú thích*')).toContain('title="x"');
  });
});

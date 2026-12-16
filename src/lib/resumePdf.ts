import { sectionKeys, sections, templates, type Draft } from './resume';

export async function extractResume(file: Blob) {
  if (file.size > 2 * 1024 * 1024 || !file.size || (file.type && file.type !== 'application/pdf'))
    throw new Error('Choose a PDF up to 2 MB.');
  const pdfjs = await import('pdfjs-dist');
  pdfjs.GlobalWorkerOptions.workerSrc = new URL(
    'pdfjs-dist/build/pdf.worker.min.mjs',
    import.meta.url
  ).toString();
  const task = pdfjs.getDocument({
    data: new Uint8Array(await file.arrayBuffer()),
    useSystemFonts: true,
  });
  try {
    const doc = await task.promise;
    if (doc.numPages > 12) throw new RangeError();
    const lines: string[] = [];
    let count = 0;
    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i);
      const { items } = await page.getTextContent();
      let row = '',
        lastY = 0,
        endX = 0;
      for (const item of items) {
        if (!('str' in item)) continue;
        const x = item.transform[4],
          y = item.transform[5];
        if (row && Math.abs(y - lastY) > Math.max(3, item.height * 0.45)) {
          lines.push(row);
          row = '';
        }
        if (row && x - endX > 1.6 && !row.endsWith(' ')) row += ' ';
        row += item.str;
        lastY = y;
        endX = x + item.width;
        count += item.str.length;
        if (count > 48000) throw new RangeError();
        if (item.hasEOL) {
          lines.push(row);
          row = '';
        }
      }
      if (row) lines.push(row);
      page.cleanup();
    }
    return lines.join('\n').replaceAll('\u0000', '').trim();
  } catch (e) {
    if (e instanceof RangeError)
      throw new Error('Use a shorter résumé of up to 12 pages and 48,000 characters.');
    throw new Error(
      'Unable to read this PDF. Choose an unlocked text PDF or copy your content into the editor.'
    );
  } finally {
    await task.destroy();
  }
}

const regular = new URL(
  '@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin-400-normal.woff',
  import.meta.url
);
const bold = new URL(
  '@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin-600-normal.woff',
  import.meta.url
);

async function fontData(url: URL) {
  const r = await fetch(url);
  if (!r.ok) throw new Error('Could not load the PDF fonts. Please retry.');
  return r.arrayBuffer();
}
export async function buildResume(draft: Draft) {
  if (!draft.name.trim() || !draft.contact.trim() || !sectionKeys.some((k) => draft[k].trim()))
    throw new Error('Add your name, contact details and at least one section before exporting.');
  const [lib, kit, normalData, strongData] = await Promise.all([
    import('pdf-lib'),
    import('@pdf-lib/fontkit'),
    fontData(regular),
    fontData(bold),
  ]);
  const { PDFDocument, rgb } = lib;
  const doc = await PDFDocument.create();
  doc.registerFontkit(kit.default);
  doc.setTitle(draft.name.trim() + ' — Résumé');
  const [body, heading] = await Promise.all([
    doc.embedFont(normalData, { subset: true }),
    doc.embedFont(strongData, { subset: true }),
  ]);
  const charset = new Set(body.getCharacterSet());
  const { margin, size, leading, accent } = templates[draft.template];
  const color = rgb(
    parseInt(accent.slice(1, 3), 16) / 255,
    parseInt(accent.slice(3, 5), 16) / 255,
    parseInt(accent.slice(5), 16) / 255
  );
  const ink = rgb(0.09, 0.15, 0.24);
  const width = 595.28,
    height = 841.89;
  const available = width - 2 * margin;
  let page = doc.addPage([width, height]);
  let y = height - margin;
  function room(amount: number) {
    if (y - amount >= margin) return;
    if (doc.getPageCount() >= 12)
      throw new Error('Your résumé exceeds 12 pages. Shorten the text or use Compact.');
    page = doc.addPage([width, height]);
    y = height - margin;
  }
  function paragraph(value: string, pt = size, strong = false, step = leading) {
    const font = strong ? heading : body;
    function draw(line: string) {
      room(step);
      page.drawText(line, { x: margin, y: y - pt, font, size: pt, color: strong ? color : ink });
      y -= step;
    }
    // The embedded Latin font lacks the rupee sign and some common list markers.
    const printable = value
      .normalize('NFC')
      .replaceAll('₹', 'INR ')
      .replace(/^[ \t]*[✓✔➢►▪●]/gm, '• ');
    for (const raw of printable.trim().split(/\r?\n/)) {
      let line = '';
      for (const word of raw
        .trim()
        .replace(/\u00ad/g, '')
        .split(/\s+/)) {
        for (const c of word)
          if (!charset.has(c.codePointAt(0)!))
            throw new Error(
              'The PDF font does not contain “' +
                c +
                '”. Replace that character to export without losing text.'
            );
        const next = line ? line + ' ' + word : word;
        if (font.widthOfTextAtSize(next, pt) <= available) {
          line = next;
          continue;
        }
        if (line) draw(line);
        line = '';
        for (const c of word) {
          if (font.widthOfTextAtSize(line + c, pt) > available) {
            draw(line);
            line = '';
          }
          line += c;
        }
      }
      if (line) draw(line);
      else if (!raw.trim()) y -= step / 2;
    }
  }
  const compact = draft.template === 'compact',
    modern = draft.template === 'modern';
  if (modern) {
    page.drawRectangle({ x: 0, y: height - 9, width, height: 9, color });
    page.drawRectangle({ x: 0, y: 0, width: 7, height, color });
  }
  paragraph(draft.name, compact ? 19 : 25, true, compact ? 24 : 32);
  if (draft.title.trim()) paragraph(draft.title, size + 2, true, leading + 3);
  paragraph(draft.contact, size - 1, false, leading);
  if (!compact) {
    y -= 6;
    page.drawLine({
      start: { x: margin, y },
      end: { x: width - margin, y },
      thickness: modern ? 1.6 : 0.6,
      color,
    });
  }
  for (const key of sectionKeys) {
    if (!draft[key].trim()) continue;
    room(leading * 3 + 15);
    y -= compact ? 8 : 13;
    paragraph(
      modern ? sections[key].toUpperCase() : sections[key],
      compact ? 11 : 13,
      true,
      leading + 4
    );
    paragraph(draft[key]);
  }
  return new File([new Uint8Array(await doc.save())], 'resume.pdf', { type: 'application/pdf' });
}

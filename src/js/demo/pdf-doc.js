// pdf-doc.js — small layout helper over pdf-lib for the demo forms.
// Every document is built in the browser and stamped "DEMO" on each page;
// nothing is uploaded, emailed or stored. pdf-lib is loaded on demand so the
// forms page stays light until someone actually asks for a PDF.

const PAGE_W = 612; // US Letter
const PAGE_H = 792;
const MARGIN = 50;
const CONTENT_W = PAGE_W - 2 * MARGIN;
const BOTTOM = MARGIN + 34;

export const money = (n) =>
  '$' + Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// Standard Helvetica is WinAnsi-only: fold smart punctuation to ASCII and drop
// anything still unencodable rather than throwing mid-document.
const san = (s) =>
  String(s ?? '')
    .replace(/[‘’‚′]/g, "'")
    .replace(/[“”„″]/g, '"')
    .replace(/[–—―]/g, '-')
    .replace(/…/g, '...')
    .replace(/[•·]/g, '-')
    .replace(/ /g, ' ')
    .replace(/[^\x20-\xFF]/g, '');

export async function createPdf({ title, subtitle, issuer }) {
  const { PDFDocument, StandardFonts, rgb } = await import('pdf-lib');
  const INK = rgb(0.106, 0.122, 0.165);
  const MUTED = rgb(0.32, 0.35, 0.4);
  const RULE = rgb(0.8, 0.8, 0.82);
  const DEMO = rgb(0.71, 0.4, 0.02);
  const WHITE = rgb(1, 1, 1);

  const doc = await PDFDocument.create();
  doc.setTitle(san(`${title} (demo)`));
  doc.setAuthor(san(issuer));
  doc.setSubject('Demo document generated in the browser');
  doc.setCreator('Quiles Studio forms demo');
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const italic = await doc.embedFont(StandardFonts.HelveticaOblique);

  let page;
  let y;

  const text = (s, x, yy, size = 10, f = font, color = INK) =>
    page.drawText(san(s), { x, y: yy, size, font: f, color });
  const rightText = (s, xRight, yy, size = 10, f = font, color = INK) => {
    const str = san(s);
    page.drawText(str, { x: xRight - f.widthOfTextAtSize(str, size), y: yy, size, font: f, color });
  };
  // Split on newlines before sanitizing: san() drops control characters.
  const wrap = (s, f, size, width) => {
    const lines = [];
    for (const para of String(s ?? '').split('\n').map(san)) {
      let line = '';
      for (const w of para.split(/\s+/).filter(Boolean)) {
        const test = line ? `${line} ${w}` : w;
        if (f.widthOfTextAtSize(test, size) > width && line) {
          lines.push(line);
          line = w;
        } else line = test;
      }
      lines.push(line);
    }
    return lines;
  };

  let pageTitle = title;
  let pageSubtitle = subtitle;
  const header = () => {
    text(issuer, MARGIN, y - 4, 9, bold, MUTED);
    rightText('DEMO - SAMPLE DOCUMENT', PAGE_W - MARGIN, y - 4, 9, bold, DEMO);
    text(pageTitle, MARGIN, y - 26, 17, bold, INK);
    if (pageSubtitle) text(pageSubtitle, MARGIN, y - 42, 10, font, MUTED);
    y -= pageSubtitle ? 56 : 40;
    page.drawLine({ start: { x: MARGIN, y }, end: { x: PAGE_W - MARGIN, y }, thickness: 1.2, color: INK });
    y -= 20;
  };

  // Optional heading switch: a later section (e.g. a receipt) gets its own title.
  const newPage = (nextTitle, nextSubtitle) => {
    if (nextTitle) {
      pageTitle = nextTitle;
      pageSubtitle = nextSubtitle;
    }
    page = doc.addPage([PAGE_W, PAGE_H]);
    y = PAGE_H - MARGIN;
    header();
  };
  const ensure = (h) => {
    if (y - h < BOTTOM) newPage();
  };

  newPage();

  const api = {
    newPage,

    rows(pairs) {
      for (const [label, value] of pairs) {
        const lines = wrap(value || '-', font, 10.5, CONTENT_W - 130);
        ensure(lines.length * 13 + 4);
        text(label.toUpperCase(), MARGIN, y, 8, bold, MUTED);
        lines.forEach((ln, i) => text(ln, MARGIN + 130, y - i * 13, 10.5));
        y -= Math.max(17, lines.length * 13 + 4);
      }
      y -= 6;
    },

    /** keepWith: height of the content that must share the page with the band. */
    band(title, keepWith = 0) {
      ensure(30 + keepWith);
      page.drawRectangle({ x: MARGIN, y: y - 18, width: CONTENT_W, height: 18, color: INK });
      text(title.toUpperCase(), MARGIN + 8, y - 13, 9, bold, WHITE);
      y -= 28;
    },

    para(s, { size = 9.5, color = MUTED, f = font } = {}) {
      for (const ln of wrap(s, f, size, CONTENT_W)) {
        ensure(size + 3);
        text(ln, MARGIN, y, size, f, color);
        y -= size + 3;
      }
      y -= 6;
    },

    /** Line items with a ticked box and a right-aligned amount. */
    items(list) {
      for (const it of list) {
        const lines = wrap(it.desc, font, 10, CONTENT_W - 110);
        const h = Math.max(15, lines.length * 12.5 + 3);
        ensure(h);
        page.drawRectangle({ x: MARGIN, y: y - 2, width: 9, height: 9, borderColor: INK, borderWidth: 0.8 });
        text('x', MARGIN + 2.2, y - 0.5, 8, bold);
        lines.forEach((ln, i) => text(ln, MARGIN + 18, y - i * 12.5, 10));
        if (it.qty) text(`x ${it.qty}`, PAGE_W - MARGIN - 130, y, 10, font, MUTED);
        rightText(it.amount, PAGE_W - MARGIN, y, 10, bold);
        y -= h;
      }
      y -= 4;
    },

    /** Checklist results: label left, result right. */
    checklist(list) {
      for (const it of list) {
        ensure(16);
        text(it.label, MARGIN, y, 10);
        rightText(it.result, PAGE_W - MARGIN, y, 10, bold, it.flag ? DEMO : INK);
        page.drawLine({ start: { x: MARGIN, y: y - 5 }, end: { x: PAGE_W - MARGIN, y: y - 5 }, thickness: 0.4, color: RULE });
        y -= 17;
      }
      y -= 6;
    },

    totals(list) {
      ensure(10);
      page.drawLine({ start: { x: MARGIN, y }, end: { x: PAGE_W - MARGIN, y }, thickness: 0.8, color: INK });
      y -= 6;
      for (const [label, value, big] of list) {
        ensure(22);
        if (big) {
          page.drawRectangle({ x: MARGIN, y: y - 17, width: CONTENT_W, height: 19, color: INK });
          text(label, MARGIN + 8, y - 11.5, 10.5, bold, WHITE);
          rightText(value, PAGE_W - MARGIN - 8, y - 11.5, 11, bold, WHITE);
          y -= 24;
        } else {
          text(label, MARGIN + 8, y - 10, 9.5, font, MUTED);
          rightText(value, PAGE_W - MARGIN - 8, y - 10, 9.5);
          y -= 16;
        }
      }
      y -= 8;
    },

    /** Up to two signature blocks side by side. A drawn signature is embedded;
     *  otherwise the typed name is set as an /s/ signature. */
    async signatures(list, title) {
      if (title) api.band(title, 110);
      ensure(110);
      const colW = (CONTENT_W - 30) / 2;
      const lineY = y - 50;
      for (const [i, s] of list.entries()) {
        const x = MARGIN + i * (colW + 30);
        if (s.png) {
          const img = await doc.embedPng(s.png);
          const scale = Math.min((colW - 8) / img.width, 44 / img.height);
          page.drawImage(img, { x: x + 2, y: lineY + 3, width: img.width * scale, height: img.height * scale });
        } else if (s.name) {
          text(`/s/ ${s.name}`, x + 4, lineY + 8, 15, italic);
        }
        page.drawLine({ start: { x, y: lineY }, end: { x: x + colW, y: lineY }, thickness: 0.8, color: INK });
        text(s.role.toUpperCase(), x, lineY - 12, 7.5, bold, MUTED);
        text(s.name || '', x, lineY - 26, 10.5);
        text(`Signed: ${s.date || '-'}`, x, lineY - 40, 9, font, MUTED);
      }
      y = lineY - 58;
    },

    /** A JPEG photo scaled to fit the content width (max 260pt tall). */
    async photo(jpegBytes, caption, title) {
      const img = await doc.embedJpg(jpegBytes);
      const scale = Math.min(CONTENT_W / img.width, 260 / img.height);
      const w = img.width * scale;
      const h = img.height * scale;
      if (title) api.band(title, h + 24);
      ensure(h + 24);
      page.drawImage(img, { x: MARGIN, y: y - h, width: w, height: h });
      y -= h + 12;
      if (caption) api.para(caption, { size: 8.5 });
    },

    async save() {
      const pages = doc.getPages();
      pages.forEach((pg, i) => {
        const note = 'Demo document built in your browser. Nothing was sent or stored. Fictional business and data.';
        pg.drawText(san(note), { x: MARGIN, y: MARGIN - 16, size: 7.5, font, color: MUTED });
        const label = `Page ${i + 1} of ${pages.length}`;
        pg.drawText(label, { x: PAGE_W - MARGIN - font.widthOfTextAtSize(label, 7.5), y: MARGIN - 16, size: 7.5, font, color: MUTED });
      });
      return doc.save();
    },
  };
  return api;
}

/** Hand the PDF to the browser as a download. The object URL is local to this
 *  tab and revoked shortly after; no network request is made. */
export function downloadPdf(bytes, filename) {
  const url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

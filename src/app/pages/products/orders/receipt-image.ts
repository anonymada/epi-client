import { Capacitor, registerPlugin } from '@capacitor/core';

interface ReceiptImagePlugin {
  save(options: { name: string; data: string }): Promise<void>;
  share(options: { name: string; data: string }): Promise<void>;
}

const nativeImage = registerPlugin<ReceiptImagePlugin>('ReceiptImage');
const mimeType = 'image/png';

function wrapText(context: CanvasRenderingContext2D, text: string, width: number): string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(/\s+/)) {
    const next = line ? line + ' ' + word : word;
    if (context.measureText(next).width <= width) {
      line = next;
      continue;
    }

    if (line) lines.push(line);
    line = '';
    for (const character of word) {
      if (line && context.measureText(line + character).width > width) {
        lines.push(line);
        line = '';
      }
      line += character;
    }
  }
  lines.push(line);
  return lines;
}

function renderPng(receipt: HTMLElement): string {
  const canvas = receipt.ownerDocument.createElement('canvas');
  const context = canvas.getContext('2d');
  const table = receipt.querySelector('table');
  if (!context || !table) throw new Error('Receipt is unavailable');

  const width = 800;
  const margin = 36;
  const columnWidths = [290, 85, 167, 186];
  const lineHeight = 26;
  const padding = 12;
  const font = (size: number, bold = false) => `${bold ? '700' : '400'} ${size}px Arial, sans-serif`;
  const text = (element: Element) => element.textContent?.trim() ?? '';
  const logo = receipt.querySelector<HTMLImageElement>('.receipt-logo');
  const logoScale = logo?.naturalWidth
    ? Math.min(140 / logo.naturalWidth, 64 / logo.naturalHeight, 1)
    : 0;
  const logoHeight = logo && logoScale ? logo.naturalHeight * logoScale + 12 : 0;
  const headings = Array.from(receipt.querySelectorAll('.receipt-header h1, .receipt-header p'), element => {
    const style = element.tagName === 'H1' ? font(32, true) : font(20, element.classList.contains('receipt-company-name'));
    context.font = style;
    return { style, lines: wrapText(context, text(element), width - margin * 2), isTitle: element.tagName === 'H1' };
  });

  const rows = Array.from(table.rows, row => {
    const section = row.parentElement?.tagName;
    const style = font(20, section !== 'TBODY');
    context.font = style;
    let column = 0;
    let x = margin;
    const cells = Array.from(row.cells, cell => {
      const cellWidth = columnWidths.slice(column, column + cell.colSpan).reduce((sum, value) => sum + value, 0);
      const result = {
        x,
        width: cellWidth,
        rightAligned: column !== 0,
        lines: wrapText(context, text(cell), cellWidth - padding * 2),
      };
      column += cell.colSpan;
      x += cellWidth;
      return result;
    });
    const height = Math.max(1, ...cells.map(cell => cell.lines.length)) * lineHeight + padding * 2;
    return { cells, height, style, section };
  });

  const headerHeight = headings.reduce((height, heading) => height + heading.lines.length * (heading.isTitle ? 40 : lineHeight), 0);
  const height = margin * 2 + logoHeight + headerHeight + 24 + rows.reduce((sum, row) => sum + row.height, 0);
  const scale = Math.min(2, 16384 / height, Math.sqrt(16000000 / (width * height)));
  canvas.width = Math.ceil(width * scale);
  canvas.height = Math.ceil(height * scale);
  context.scale(scale, scale);
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, canvas.width / scale, canvas.height / scale);
  context.textBaseline = 'top';

  let y = margin;
  if (logo && logoScale) {
    context.drawImage(logo, margin, y, logo.naturalWidth * logoScale, logo.naturalHeight * logoScale);
    y += logoHeight;
  }
  context.fillStyle = '#0f172a';
  for (const heading of headings) {
    context.font = heading.style;
    for (const line of heading.lines) {
      context.fillText(line, margin, y);
      y += heading.isTitle ? 40 : lineHeight;
    }
  }
  y += 24;

  for (const row of rows) {
    if (row.section !== 'TBODY') {
      context.fillStyle = '#eef2f7';
      context.fillRect(margin, y, width - margin * 2, row.height);
    }
    context.font = row.style;
    context.fillStyle = '#0f172a';
    for (const cell of row.cells) {
      context.textAlign = cell.rightAligned ? 'right' : 'left';
      const x = cell.rightAligned ? cell.x + cell.width - padding : cell.x + padding;
      cell.lines.forEach((line, index) => context.fillText(line, x, y + padding + index * lineHeight));
    }
    y += row.height;
    context.fillStyle = '#cbd5e1';
    context.fillRect(margin, y - 1, width - margin * 2, 1);
  }

  const dataUrl = canvas.toDataURL(mimeType);
  if (!dataUrl.startsWith('data:image/png;base64,')) throw new Error('PNG export failed');
  return dataUrl;
}

export type ReceiptImageResult = 'done' | 'unsupported';

export async function exportReceiptImage(
  receipt: HTMLElement,
  reference: string,
  action: 'save' | 'share'
): Promise<ReceiptImageResult> {
  const platform = Capacitor.getPlatform();
  if (action === 'share' && platform !== 'android' && (!navigator.share || !navigator.canShare)) {
    return 'unsupported';
  }

  const name = `facture-${reference.replace(/[^a-z0-9_-]/gi, '_').slice(0, 80)}.png`;
  const logo = receipt.querySelector<HTMLImageElement>('.receipt-logo');
  if (logo && !logo.complete) await logo.decode();
  const dataUrl = renderPng(receipt);
  const data = dataUrl.slice(dataUrl.indexOf(',') + 1);
  if (platform === 'android') {
    await nativeImage[action]({ name, data });
    return 'done';
  }

  const bytes = Uint8Array.from(atob(data), character => character.charCodeAt(0));
  const file = new File([bytes], name, { type: mimeType });
  if (action === 'share') {
    const payload = { files: [file] };
    if (!navigator.canShare(payload)) return 'unsupported';
    await navigator.share(payload);
    return 'done';
  }

  const url = URL.createObjectURL(file);
  const link = receipt.ownerDocument.createElement('a');
  link.href = url;
  link.download = name;
  receipt.ownerDocument.body.append(link);
  try {
    link.click();
  } finally {
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return 'done';
}

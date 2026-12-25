const receiptStyles = `
  @page { size: auto; margin: 15mm; }
  body { margin: 24px auto; max-width: 720px; padding: 0 16px; color: #111; font: 12pt Arial, sans-serif; }
  h1 { margin: 0 0 8px; font-size: 20pt; }
  p { margin: 4px 0; overflow-wrap: anywhere; }
  .receipt-logo { display: block; max-width: 140px; max-height: 64px; margin-bottom: 8px; }
  .receipt-company-name { font-weight: bold; }
  table { width: 100%; margin-top: 24px; border-collapse: collapse; }
  th, td { padding: 8px 4px; border-bottom: 1px solid #bbb; text-align: right; }
  th:first-child { text-align: left; overflow-wrap: anywhere; }
  tr { break-inside: avoid; }
  tfoot { display: table-row-group; font-weight: bold; }
  @media print { body { max-width: none; margin: 0; padding: 0; } }
`;

export function printReceipt(receipt: HTMLElement): boolean {
  const ownerDocument = receipt.ownerDocument;
  // Keep the invoice outside Ionic's scroll containers without opening a browser tab.
  ownerDocument.querySelector('iframe[data-receipt-print]')?.remove();
  const frame = ownerDocument.createElement('iframe');
  frame.setAttribute('data-receipt-print', '');
  frame.setAttribute('aria-hidden', 'true');
  frame.tabIndex = -1;
  frame.style.cssText = 'position:fixed;left:-10000px;top:0;width:800px;height:1px;border:0';
  ownerDocument.body.append(frame);

  const printWindow = frame.contentWindow;
  const printDocument = frame.contentDocument;
  if (!printWindow || !printDocument) {
    frame.remove();
    return false;
  }

  printDocument.title = receipt.querySelector('h1')?.textContent?.trim() || '';
  printDocument.documentElement.lang = ownerDocument.documentElement.lang;
  const style = printDocument.createElement('style');
  style.textContent = receiptStyles;
  printDocument.head.append(style);
  printDocument.body.append(printDocument.importNode(receipt, true));

  printWindow.addEventListener('afterprint', () => frame.remove(), { once: true });
  const print = () => {
    printWindow.focus();
    printWindow.print();
  };
  const logo = printDocument.querySelector<HTMLImageElement>('.receipt-logo');
  if (logo && !logo.complete) {
    void logo.decode().then(print, print);
  } else {
    print();
  }
  return true;
}

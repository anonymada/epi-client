const receiptStyles = `
  @page { size: auto; margin: 15mm; }
  body { margin: 24px auto; max-width: 720px; padding: 0 16px; color: #111; font: 12pt Arial, sans-serif; }
  h1 { margin: 0 0 8px; font-size: 20pt; }
  p { margin: 4px 0; }
  table { width: 100%; margin-top: 24px; border-collapse: collapse; }
  th, td { padding: 8px 4px; border-bottom: 1px solid #bbb; text-align: right; }
  th:first-child { text-align: left; overflow-wrap: anywhere; }
  tr { break-inside: avoid; }
  tfoot { display: table-row-group; font-weight: bold; }
  @media print { body { max-width: none; margin: 0; padding: 0; } }
`;

export function printReceipt(receipt: HTMLElement): boolean {
  // Use a separate document so Ionic's fixed and scrolling containers cannot clip the invoice.
  const printWindow = window.open('', '_blank');
  if (!printWindow) return false;

  printWindow.opener = null;
  const document = printWindow.document;
  document.title =
    receipt.getAttribute('aria-label') || receipt.querySelector('h1')?.textContent?.trim() || '';
  document.documentElement.lang = receipt.closest('[lang]')?.getAttribute('lang') || '';
  const style = document.createElement('style');
  style.textContent = receiptStyles;
  document.head.append(style);
  document.body.append(document.importNode(receipt, true));

  printWindow.setTimeout(() => {
    if (printWindow.closed) return;
    printWindow.focus();
    printWindow.print();
  }, 0);
  return true;
}

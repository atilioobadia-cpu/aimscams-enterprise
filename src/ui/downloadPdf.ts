export async function downloadPdf(fileName: string, headers: readonly string[], rows: ReadonlyArray<ReadonlyArray<unknown>>) {
  const { jsPDF } = await import('jspdf');
  const landscape = headers.length > 5;
  const doc = new jsPDF({ orientation: landscape ? 'landscape' : 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = landscape ? 297 : 210;
  const margin = 10;
  const usableWidth = pageWidth - margin * 2;
  const colWidth = usableWidth / headers.length;
  const rowHeight = 6;
  let y = 15;

  // Title
  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.text(fileName, pageWidth / 2, y, { align: 'center' });
  y += 8;

  // Header row
  doc.setFontSize(8);
  doc.setFont('helvetica', 'bold');
  doc.setFillColor(0, 109, 163);
  doc.setTextColor(255, 255, 255);
  headers.forEach((header, i) => {
    doc.rect(margin + i * colWidth, y, colWidth, rowHeight, 'F');
    doc.text(String(header), margin + i * colWidth + 1, y + 4, { maxWidth: colWidth - 2 });
  });
  y += rowHeight;

  // Data rows
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(0, 0, 0);
  rows.forEach((row, rowIndex) => {
    if (y + rowHeight > (landscape ? 210 : 297) - margin) {
      doc.addPage();
      y = 15;
    }
    if (rowIndex % 2 === 1) {
      doc.setFillColor(245, 247, 250);
      doc.rect(margin, y, usableWidth, rowHeight, 'F');
    }
    row.forEach((cell, i) => {
      const text = cell === null || cell === undefined ? '' : String(cell);
      doc.text(text, margin + i * colWidth + 1, y + 4, { maxWidth: colWidth - 2 });
    });
    y += rowHeight;
  });

  doc.save(`${fileName}.pdf`);
}

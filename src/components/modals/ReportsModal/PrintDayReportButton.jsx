"use client";

import { Button } from "@/components/ui";

const printStyles = `
  .payment-editor, .payment-pencil { display: none; }
  .day-report-operations button { border: 0; padding: 0; font: inherit; background: transparent; color: inherit; }
  @page { size: A5 landscape; margin: 10mm; }
  * { box-sizing: border-box; }
  body { margin: 0; color: #000; }
  .day-report-print-content {
    padding: 3mm;
    line-height: 1.15;
    -webkit-box-decoration-break: clone;
    box-decoration-break: clone;
  }
  h1, h2, h3, p, ul { margin: 0; }
  ul { padding: 0; list-style: none; }
  .day-report-heading { font-size: 16px; font-weight: bold; margin-bottom: 2mm; }
  .day-report-summary { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 2mm; margin-bottom: 2mm; }
  .day-report-summary > div > span { display: block; font-size: 11px; }
  .day-report-modal-header { display: flex; align-items: center; justify-content: space-between; gap: 1mm; margin-bottom: 0; text-align: center; }
  .day-report-date { font-size: 19px; font-weight: 600; white-space: nowrap; }
  .day-report-modal-header section { min-width: 0; padding: 0.5mm 1mm; border: 1px solid #ddd; border-radius: 8px; font-size: 10px; line-height: 1.1; overflow-wrap: anywhere; }
  .day-report-modal-header h3 { font-size: inherit; font-weight: 600; margin-bottom: 0; }
  .day-report-modal-header li { display: flex; justify-content: space-between; align-items: start; gap: 1mm; }
  .day-report-expense-detail { font-size: 9px; }
  .day-report-totals { font-size: 14px; font-weight: 600; }
  .day-report-section { font-size: 14px; font-weight: bold; margin: 2mm 0 1mm; break-after: avoid; }
  .day-report-operations-title { display: none; }
  table { width: 100%; border-collapse: collapse; font-size: 14px; }
  table.day-report-operations { table-layout: fixed; font-size: 9px; line-height: 1.12; margin: 0; }
  .day-report-operations th, .day-report-operations td { border: 0; padding: 0 0.5px; }
  .day-report-operations th:not(.day-report-sizes),
  .day-report-operations td:not(.day-report-sizes) {
    white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
  }
  .day-report-operations thead { display: table-row-group; }
  .day-report-photo { position: relative; width: 100%; height: 12mm; }
  .day-report-photo img { object-fit: contain; }
  .day-report-stock { margin: 1mm 0; border-top: 1px solid #bbb; }
  .day-report-stock span { display: inline-block; margin-left: 1mm; }
  .with-stock sub { font-size: 0.75em; line-height: 0; vertical-align: sub; margin-left: 1px; }
  tr { break-inside: avoid; }
  tr.day-report-group { break-after: avoid; }
  th, td { border: 0.2mm solid #aaa; padding: 0.6mm; text-align: left; vertical-align: top; overflow-wrap: anywhere; }
  th { font-weight: bold; }
`;

export default function PrintDayReportButton({ reportRef }) {
  const print = () => {
    if (!reportRef.current) return;
    const { fontFamily, fontSize, lineHeight } = getComputedStyle(reportRef.current);
    const report = reportRef.current.cloneNode(true);
    report.classList.add("day-report-print-content");

    const frame = document.createElement("iframe");
    frame.title = "Друк звіту за день";
    frame.setAttribute("aria-hidden", "true");
    Object.assign(frame.style, { position: "fixed", width: "0", height: "0", border: "0" });
    frame.addEventListener("load", async () => {
      const printWindow = frame.contentWindow;
      const printDocument = frame.contentDocument;
      const style = printDocument.createElement("style");
      style.textContent = printStyles;
      printDocument.documentElement.lang = "uk";
      printDocument.title = "Звіт за день";
      printDocument.head.append(style);
      Object.assign(printDocument.body.style, { fontFamily, fontSize, lineHeight });
      printDocument.body.append(printDocument.adoptNode(report));
      await Promise.allSettled(Array.from(printDocument.images, image => {
        image.loading = "eager";
        return image.decode();
      }));
      printWindow.addEventListener("afterprint", () => frame.remove(), { once: true });
      printWindow.focus();
      printWindow.print();
    }, { once: true });
    frame.src = "about:blank";
    document.body.append(frame);
  };

  return <Button type="button" onClick={print}>Друк</Button>;
}

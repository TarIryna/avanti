"use client";

import { Button } from "@/components/ui";

const printStyles = `
  @page { size: A5 landscape; margin: 10mm; }
  * { box-sizing: border-box; }
  body { margin: 0; color: #000; }
  .day-report-print-content {
    padding: 5mm;
    -webkit-box-decoration-break: clone;
    box-decoration-break: clone;
  }
  h1, h2, h3, p, ul { margin: 0; }
  ul { padding: 0; list-style: none; }
  .day-report-heading { font-size: 20px; font-weight: bold; margin-bottom: 2mm; }
  .day-report-summary { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 2mm; margin-bottom: 2mm; }
  .day-report-summary > div > span { display: block; font-size: 13px; }
  .day-report-modal-header { display: flex; align-items: center; justify-content: space-between; gap: 2mm; margin-bottom: 2mm; text-align: center; }
  .day-report-date { font-size: 30px; font-weight: 600; white-space: nowrap; }
  .day-report-modal-header section { min-width: 0; padding: 2mm; border: 1px solid #ddd; border-radius: 8px; font-size: 14px; overflow-wrap: anywhere; }
  .day-report-modal-header h3 { font-size: inherit; font-weight: 600; margin-bottom: 1mm; }
  .day-report-modal-header li { display: flex; justify-content: space-between; align-items: start; gap: 1mm; }
  .day-report-expense-detail { font-size: 12px; }
  .day-report-totals { font-size: 20px; font-weight: 600; }
  .day-report-section { font-size: 17px; font-weight: bold; margin: 2mm 0 1mm; break-after: avoid; }
  .day-report-operations-title { font-size: 14px; text-align: center; }
  table { width: 100%; border-collapse: collapse; font-size: 14px; }
  table.day-report-operations { font-size: 12px; }
  thead { display: table-header-group; }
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
    frame.addEventListener("load", () => {
      const printWindow = frame.contentWindow;
      const printDocument = frame.contentDocument;
      const style = printDocument.createElement("style");
      style.textContent = printStyles;
      printDocument.documentElement.lang = "uk";
      printDocument.title = "Звіт за день";
      printDocument.head.append(style);
      Object.assign(printDocument.body.style, { fontFamily, fontSize, lineHeight });
      printDocument.body.append(printDocument.adoptNode(report));
      printWindow.addEventListener("afterprint", () => frame.remove(), { once: true });
      printWindow.focus();
      printWindow.print();
    }, { once: true });
    frame.src = "about:blank";
    document.body.append(frame);
  };

  return <Button type="button" onClick={print}>Друк</Button>;
}

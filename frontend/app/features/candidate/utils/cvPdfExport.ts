/**
 * @file cvPdfExport.ts
 * @description Trình xuất và tạo file PDF chất lượng cao từ DOM phần tử CV.
 * Sử dụng `html2canvas-pro` (hỗ trợ hoàn toàn CSS OKLCH / modern CSS của Tailwind v4)
 * kết hợp `jspdf` để tạo file PDF chuẩn A4 siêu nét.
 */

import html2canvas from "html2canvas-pro";
import { jsPDF } from "jspdf";

export interface GenerateCvPdfOptions {
  filename?: string;
  marginMm?: number;
}

export interface GeneratedCvPdf {
  blob: Blob;
  file: File;
  pdf: jsPDF;
}

/** Chuyển đổi tên tiếng Việt có dấu thành tên file ASCII chuẩn không dấu để tránh lỗi URL / CDN */
export function sanitizePdfFilename(name: string): string {
  const base = (name || "UngVien")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, "_")
    .replace(/_+/g, "_")
    .replace(/^_+|_+$/g, "");
  return `${base || "UngVien"}_CV.pdf`;
}

/**
 * Kết xuất phần tử DOM của CV thành PDF chuẩn A4 (210 x 297 mm).
 */
export async function generateCvPdf(
  element: HTMLElement,
  options?: GenerateCvPdfOptions
): Promise<GeneratedCvPdf> {
  const filename = options?.filename || sanitizePdfFilename("UngVien");

  // Kết xuất Canvas với độ phân giải cao (scale: 2)
  const canvas = await html2canvas(element, {
    scale: 2,
    useCORS: true,
    logging: false,
    scrollX: 0,
    scrollY: 0,
    backgroundColor: "#ffffff",
  });

  const imgData = canvas.toDataURL("image/jpeg", 0.98);

  const pdf = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
  });

  const pdfPageWidth = pdf.internal.pageSize.getWidth(); // 210mm
  const pdfPageHeight = pdf.internal.pageSize.getHeight(); // 297mm

  // Tỉ lệ kích thước ảnh
  const imgWidth = pdfPageWidth;
  const imgHeight = (canvas.height * pdfPageWidth) / canvas.width;

  if (imgHeight <= pdfPageHeight) {
    // Vừa trọn 1 trang A4
    pdf.addImage(imgData, "JPEG", 0, 0, imgWidth, imgHeight);
  } else {
    // Nếu nội dung vượt quá 1 trang, tự động phân trang
    let heightLeft = imgHeight;
    let position = 0;

    pdf.addImage(imgData, "JPEG", 0, position, imgWidth, imgHeight);
    heightLeft -= pdfPageHeight;

    while (heightLeft > 5) {
      position -= pdfPageHeight;
      pdf.addPage();
      pdf.addImage(imgData, "JPEG", 0, position, imgWidth, imgHeight);
      heightLeft -= pdfPageHeight;
    }
  }

  const blob = pdf.output("blob");
  const file = new File([blob], filename, { type: "application/pdf" });

  return { blob, file, pdf };
}

/**
 * Fallback: mở hộp thoại In qua iframe cách ly chỉ chứa tờ CV chuẩn A4.
 */
export function printCvViaIframe(paperEl: HTMLElement, filename: string): void {
  const oldIframe = document.getElementById("cv-builder-print-iframe");
  if (oldIframe) {
    oldIframe.remove();
  }

  const iframe = document.createElement("iframe");
  iframe.id = "cv-builder-print-iframe";
  iframe.style.position = "fixed";
  iframe.style.right = "0";
  iframe.style.bottom = "0";
  iframe.style.width = "0";
  iframe.style.height = "0";
  iframe.style.border = "none";
  document.body.appendChild(iframe);

  const doc = iframe.contentWindow?.document;
  if (!doc) {
    iframe.remove();
    window.print();
    return;
  }

  const styleTags = Array.from(
    document.querySelectorAll('link[rel="stylesheet"], style')
  )
    .map((el) => el.outerHTML)
    .join("\n");

  doc.open();
  doc.write(`
      <!DOCTYPE html>
      <html lang="vi">
        <head>
          <meta charset="utf-8" />
          <title>${filename}</title>
          ${styleTags}
          <style>
            @page {
              size: A4 portrait;
              margin: 8mm 0;
            }
            *, *::before, *::after {
              box-sizing: border-box;
              -webkit-print-color-adjust: exact !important;
              print-color-adjust: exact !important;
              color-adjust: exact !important;
            }
            html, body {
              margin: 0 !important;
              padding: 0 !important;
              background: #ffffff !important;
              -webkit-print-color-adjust: exact !important;
              print-color-adjust: exact !important;
            }
            .print-paper-wrapper {
              width: 100%;
              max-width: 680px;
              margin: 0 auto;
              padding: 8mm 10mm;
              background: #ffffff;
            }
            #cv-preview-paper {
              box-shadow: none !important;
              border-left: none !important;
              border-right: none !important;
              border-bottom: none !important;
              width: 100% !important;
              max-width: 100% !important;
              padding: 0 !important;
            }
            .no-print, [data-no-print="true"] {
              display: none !important;
            }
          </style>
        </head>
        <body>
          <div class="print-paper-wrapper">
            ${paperEl.outerHTML}
          </div>
        </body>
      </html>
    `);
  doc.close();

  setTimeout(() => {
    iframe.contentWindow?.focus();
    iframe.contentWindow?.print();
    setTimeout(() => {
      iframe.remove();
    }, 2000);
  }, 300);
}

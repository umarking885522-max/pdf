import * as pdfjsLib from 'pdfjs-dist';
import { PDFDocument, rgb, StandardFonts } from 'pdf-lib';
import { Annotation, PageMetadata, StickyColorTheme, TextAnnotation, DrawingAnnotation, ShapeAnnotation, StickyNoteAnnotation } from '../types';

/**
 * Robustly sanitizes text strings so they can be safely encoded by pdf-lib's StandardFonts
 * without throwing "WinAnsi cannot encode..." exceptions.
 */
export function sanitizeTextForPdf(text: string): string {
  if (!text) return '';
  return text
    // Replace smart quotes and apostrophes
    .replace(/[\u2018\u2019\u201A\u201B]/g, "'")
    .replace(/[\u201C\u201D\u201E\u201F]/g, '"')
    // Replace dashes and hyphens
    .replace(/[\u2013\u2014\u2015]/g, '-')
    // Replace ellipsis
    .replace(/\u2026/g, '...')
    // Replace bullets
    .replace(/[\u2022\u2023\u25E6\u2043\u2219]/g, '*')
    // Replace non-breaking and special spaces
    .replace(/[\u00A0\u2000-\u200B\u202F\u205F\u3000]/g, ' ')
    // Replace common symbols
    .replace(/[\u2713\u2714]/g, '[v]')
    .replace(/[\u2717\u2718]/g, '[x]')
    .replace(/[\u2020\u2021]/g, '+')
    // Strip or replace all other non-Latin1 / non-WinAnsi characters (including emojis)
    .replace(/[^\x00-\x7F\xA0-\xFF]/g, '');
}

/**
 * Converts a hex color string (#RRGGBB) to pdf-lib rgb(r, g, b) normalized [0, 1]
 */
export function hexToRgb(hex: string) {
  if (!hex || hex === 'transparent') {
    return rgb(0, 0, 0);
  }
  let cleanHex = hex.replace('#', '');
  if (cleanHex.length === 3) {
    cleanHex = cleanHex.split('').map((c) => c + c).join('');
  }
  const r = parseInt(cleanHex.substring(0, 2), 16) / 255;
  const g = parseInt(cleanHex.substring(2, 4), 16) / 255;
  const b = parseInt(cleanHex.substring(4, 6), 16) / 255;
  return rgb(isNaN(r) ? 0 : r, isNaN(g) ? 0 : g, isNaN(b) ? 0 : b);
}

/**
 * Maps sticky note color theme to RGB colors for PDF export
 */
function getStickyNoteColors(theme: StickyColorTheme): { bg: ReturnType<typeof rgb>; border: ReturnType<typeof rgb>; text: ReturnType<typeof rgb> } {
  switch (theme) {
    case 'warm-paper':
      return { bg: rgb(0.99, 0.96, 0.89), border: rgb(0.92, 0.88, 0.78), text: rgb(0.15, 0.15, 0.15) };
    case 'soft-amber':
      return { bg: rgb(0.99, 0.94, 0.54), border: rgb(0.95, 0.88, 0.4), text: rgb(0.2, 0.18, 0.05) };
    case 'muted-coral':
      return { bg: rgb(1.0, 0.87, 0.82), border: rgb(0.96, 0.78, 0.7), text: rgb(0.25, 0.15, 0.1) };
    case 'pale-lavender':
      return { bg: rgb(0.93, 0.88, 0.98), border: rgb(0.85, 0.78, 0.92), text: rgb(0.2, 0.15, 0.3) };
    case 'soft-mint':
      return { bg: rgb(0.85, 0.96, 0.88), border: rgb(0.75, 0.9, 0.78), text: rgb(0.1, 0.25, 0.15) };
    case 'cool-blue':
      return { bg: rgb(0.85, 0.92, 0.98), border: rgb(0.75, 0.85, 0.94), text: rgb(0.1, 0.2, 0.3) };
    default:
      return { bg: rgb(0.99, 0.96, 0.89), border: rgb(0.92, 0.88, 0.78), text: rgb(0.15, 0.15, 0.15) };
  }
}

/**
 * Wraps text into lines that fit within a maximum width in PDF points
 */
function wrapText(text: string, maxWidth: number, fontSize: number): string[] {
  const clean = sanitizeTextForPdf(text);
  if (!clean) return [''];
  const words = clean.split(/\s+/);
  const lines: string[] = [];
  let currentLine = '';
  const avgCharWidth = fontSize * 0.52;

  for (const word of words) {
    const testLine = currentLine ? `${currentLine} ${word}` : word;
    const testWidth = testLine.length * avgCharWidth;
    if (testWidth > maxWidth && currentLine) {
      lines.push(currentLine);
      currentLine = word;
    } else {
      currentLine = testLine;
    }
  }
  if (currentLine) {
    lines.push(currentLine);
  }
  return lines.length > 0 ? lines : [''];
}

export interface ExportOptions {
  fileName: string;
  sourcePdfBytes: Uint8Array | null;
  pages: PageMetadata[];
  annotations: Record<number, Annotation[]>;
  pdfDoc?: pdfjsLib.PDFDocumentProxy | null;
}

/**
 * Draws all annotations onto a target PDF page in pdf-lib
 */
async function drawAnnotationsOnPage(
  targetPage: any,
  pageAnnots: Annotation[],
  fonts: {
    fontHelvetica: any;
    fontHelveticaBold: any;
    fontHelveticaOblique: any;
    fontCourier: any;
    fontTimes: any;
  }
) {
  const { width: pageWidth, height: pageHeight } = targetPage.getSize();
  const sortedAnnots = [...pageAnnots].sort((a, b) => (a.zIndex || 0) - (b.zIndex || 0));

  for (const annot of sortedAnnots) {
    const pdfX = Math.max(0, annot.x);
    const pdfY = pageHeight - annot.y - annot.height;

    switch (annot.type) {
      case 'text': {
        const textAnnot = annot as TextAnnotation;
        const cleanFullText = sanitizeTextForPdf(textAnnot.text || '');
        if (!cleanFullText.trim()) break;

        let selectedFont = fonts.fontHelvetica;
        if (textAnnot.fontFamily === 'serif') selectedFont = fonts.fontTimes;
        else if (textAnnot.fontFamily === 'mono') selectedFont = fonts.fontCourier;
        else if (textAnnot.fontWeight === 'bold' || textAnnot.fontWeight === '600') selectedFont = fonts.fontHelveticaBold;
        else if (textAnnot.fontStyle === 'italic') selectedFont = fonts.fontHelveticaOblique;

        const fontSize = Math.max(6, textAnnot.fontSize || 14);
        const lineHeight = fontSize * 1.3;
        const textColor = hexToRgb(textAnnot.color || '#18181B');
        const lines = cleanFullText.split('\n');

        // White cover mask if replacing/overriding original text
        if (textAnnot.isOverride) {
          const coverWidth = Math.max(textAnnot.width + 6, 30);
          const coverHeight = Math.max(textAnnot.height + 4, lines.length * lineHeight + 6);
          targetPage.drawRectangle({
            x: Math.max(0, pdfX - 3),
            y: Math.max(0, pageHeight - textAnnot.y - coverHeight + 2),
            width: coverWidth,
            height: coverHeight,
            color: rgb(1, 1, 1),
            opacity: 1,
          });
        }

        for (let l = 0; l < lines.length; l++) {
          const line = lines[l];
          if (!line) continue;

          const textBaselineY = pageHeight - textAnnot.y - (l + 1) * lineHeight + (lineHeight - fontSize) * 0.5;

          try {
            targetPage.drawText(line, {
              x: pdfX,
              y: Math.max(0, textBaselineY),
              size: fontSize,
              font: selectedFont,
              color: textColor,
              opacity: textAnnot.opacity !== undefined ? textAnnot.opacity : 1,
            });

            if (textAnnot.underline) {
              const textWidth = selectedFont.widthOfTextAtSize(line, fontSize);
              targetPage.drawLine({
                start: { x: pdfX, y: Math.max(0, textBaselineY - 2) },
                end: { x: pdfX + textWidth, y: Math.max(0, textBaselineY - 2) },
                thickness: Math.max(1, fontSize * 0.08),
                color: textColor,
                opacity: textAnnot.opacity !== undefined ? textAnnot.opacity : 1,
              });
            }
          } catch (drawTextErr) {
            console.warn('Failed to draw text line in PDF:', line, drawTextErr);
          }
        }
        break;
      }

      case 'drawing': {
        const drawAnnot = annot as DrawingAnnotation;
        if (drawAnnot.points && drawAnnot.points.length > 1) {
          const strokeColor = hexToRgb(drawAnnot.strokeColor || '#2563eb');
          const thickness = Math.max(1, drawAnnot.strokeWidth || 3);
          const opacity = drawAnnot.opacity !== undefined ? drawAnnot.opacity : (drawAnnot.isHighlight ? 0.45 : 1.0);

          for (let i = 0; i < drawAnnot.points.length - 1; i++) {
            const p1 = drawAnnot.points[i];
            const p2 = drawAnnot.points[i + 1];

            try {
              targetPage.drawLine({
                start: { x: p1.x, y: pageHeight - p1.y },
                end: { x: p2.x, y: pageHeight - p2.y },
                thickness: thickness,
                color: strokeColor,
                opacity: opacity,
              });
            } catch (strokeErr) {
              // Ignore point anomalies
            }
          }
        }
        break;
      }

      case 'shape': {
        const shapeAnnot = annot as ShapeAnnotation;
        const strokeColor = hexToRgb(shapeAnnot.strokeColor || '#18181B');
        const hasFill = shapeAnnot.fillColor && shapeAnnot.fillColor !== 'transparent';
        const fillColor = hasFill ? hexToRgb(shapeAnnot.fillColor) : undefined;
        const opacity = shapeAnnot.opacity !== undefined ? shapeAnnot.opacity : 1;
        const strokeWidth = Math.max(1, shapeAnnot.strokeWidth || 2);

        try {
          if (shapeAnnot.shapeType === 'rectangle' || shapeAnnot.shapeType === 'rounded-rect') {
            targetPage.drawRectangle({
              x: pdfX,
              y: pdfY,
              width: Math.max(shapeAnnot.width, 2),
              height: Math.max(shapeAnnot.height, 2),
              borderColor: strokeColor,
              borderWidth: strokeWidth,
              color: fillColor,
              opacity: opacity,
            });
          } else if (shapeAnnot.shapeType === 'circle') {
            const xRadius = Math.max(Math.abs(shapeAnnot.width) / 2, 2);
            const yRadius = Math.max(Math.abs(shapeAnnot.height) / 2, 2);
            targetPage.drawEllipse({
              x: pdfX + xRadius,
              y: pdfY + yRadius,
              xScale: xRadius,
              yScale: yRadius,
              borderColor: strokeColor,
              borderWidth: strokeWidth,
              color: fillColor,
              opacity: opacity,
            });
          } else if (shapeAnnot.shapeType === 'line') {
            targetPage.drawLine({
              start: { x: shapeAnnot.x, y: pageHeight - shapeAnnot.y },
              end: { x: shapeAnnot.x + shapeAnnot.width, y: pageHeight - (shapeAnnot.y + shapeAnnot.height) },
              thickness: strokeWidth,
              color: strokeColor,
              opacity: opacity,
            });
          } else if (shapeAnnot.shapeType === 'arrow') {
            const startX = shapeAnnot.x;
            const startY = pageHeight - shapeAnnot.y;
            const endX = shapeAnnot.x + shapeAnnot.width;
            const endY = pageHeight - (shapeAnnot.y + shapeAnnot.height);

            targetPage.drawLine({
              start: { x: startX, y: startY },
              end: { x: endX, y: endY },
              thickness: strokeWidth,
              color: strokeColor,
              opacity: opacity,
            });

            const angle = Math.atan2(endY - startY, endX - startX);
            const headLen = Math.min(18, Math.max(8, strokeWidth * 3.5));
            const head1X = endX - headLen * Math.cos(angle - Math.PI / 6);
            const head1Y = endY - headLen * Math.sin(angle - Math.PI / 6);
            const head2X = endX - headLen * Math.cos(angle + Math.PI / 6);
            const head2Y = endY - headLen * Math.sin(angle + Math.PI / 6);

            targetPage.drawLine({
              start: { x: endX, y: endY },
              end: { x: head1X, y: head1Y },
              thickness: strokeWidth,
              color: strokeColor,
              opacity: opacity,
            });
            targetPage.drawLine({
              start: { x: endX, y: endY },
              end: { x: head2X, y: head2Y },
              thickness: strokeWidth,
              color: strokeColor,
              opacity: opacity,
            });
          }
        } catch (shapeErr) {
          console.warn('Failed to draw shape in PDF:', shapeErr);
        }
        break;
      }

      case 'sticky': {
        const stickyAnnot = annot as StickyNoteAnnotation;
        const colors = getStickyNoteColors(stickyAnnot.colorTheme);
        const noteWidth = Math.max(stickyAnnot.width || 170, 80);
        const noteHeight = Math.max(stickyAnnot.height || 140, 80);
        const notePdfY = pageHeight - stickyAnnot.y - noteHeight;

        try {
          targetPage.drawRectangle({
            x: stickyAnnot.x,
            y: notePdfY,
            width: noteWidth,
            height: noteHeight,
            color: colors.bg,
            borderColor: colors.border,
            borderWidth: 1,
            opacity: stickyAnnot.opacity !== undefined ? stickyAnnot.opacity : 0.96,
          });

          targetPage.drawRectangle({
            x: stickyAnnot.x,
            y: notePdfY + noteHeight - 8,
            width: noteWidth,
            height: 8,
            color: colors.border,
            opacity: 0.7,
          });

          const cleanNoteText = sanitizeTextForPdf(stickyAnnot.text || '');
          if (cleanNoteText.trim()) {
            const padding = 12;
            const usableWidth = noteWidth - padding * 2;
            const fontSize = Math.min(Math.max(8, stickyAnnot.fontSize || 12), 14);
            const lineHeight = fontSize * 1.35;

            const rawLines = cleanNoteText.split('\n');
            const wrappedLines: string[] = [];
            for (const rLine of rawLines) {
              wrappedLines.push(...wrapText(rLine, usableWidth, fontSize));
            }

            let textY = notePdfY + noteHeight - 22;
            for (const line of wrappedLines) {
              if (textY < notePdfY + padding) break;

              targetPage.drawText(line, {
                x: stickyAnnot.x + padding,
                y: textY,
                size: fontSize,
                font: fonts.fontHelvetica,
                color: colors.text,
                opacity: 1,
              });
              textY -= lineHeight;
            }
          }
        } catch (stickyErr) {
          console.warn('Failed to draw sticky note in PDF:', stickyErr);
        }
        break;
      }
    }
  }
}

/**
 * Builds and downloads the finalized PDF with all annotations, pages, drawings, shapes, and text embedded.
 */
export async function exportModifiedPdf(options: ExportOptions): Promise<{ success: boolean; blobUrl?: string; error?: string }> {
  try {
    const { fileName, sourcePdfBytes, pages, annotations, pdfDoc } = options;

    if (!pages || pages.length === 0) {
      throw new Error('Document has no pages to export.');
    }

    let sourceDoc: PDFDocument | null = null;
    if (sourcePdfBytes && sourcePdfBytes.length > 0) {
      try {
        sourceDoc = await PDFDocument.load(sourcePdfBytes, { ignoreEncryption: true });
      } catch (err) {
        console.warn('Could not load source document into pdf-lib directly, using rendering pipeline:', err);
      }
    }

    // Determine strategy:
    // If page order is strictly untouched and no custom blank pages added, modify sourceDoc in place!
    const isUnmodifiedStructure = 
      sourceDoc && 
      pages.length === sourceDoc.getPageCount() && 
      pages.every((p, idx) => p.originalPageIndex === idx && !p.isCustomAdded);

    let finalDoc: PDFDocument;

    if (isUnmodifiedStructure && sourceDoc) {
      finalDoc = sourceDoc;

      const fontHelvetica = await finalDoc.embedFont(StandardFonts.Helvetica);
      const fontHelveticaBold = await finalDoc.embedFont(StandardFonts.HelveticaBold);
      const fontHelveticaOblique = await finalDoc.embedFont(StandardFonts.HelveticaOblique);
      const fontCourier = await finalDoc.embedFont(StandardFonts.Courier);
      const fontTimes = await finalDoc.embedFont(StandardFonts.TimesRoman);
      const fonts = { fontHelvetica, fontHelveticaBold, fontHelveticaOblique, fontCourier, fontTimes };

      for (let idx = 0; idx < pages.length; idx++) {
        const page = finalDoc.getPage(idx);
        const pageAnnots = annotations[idx] || [];
        if (pageAnnots.length > 0) {
          await drawAnnotationsOnPage(page, pageAnnots, fonts);
        }
      }
    } else {
      // Reconstructed document (pages added, deleted, or reordered)
      finalDoc = await PDFDocument.create();

      const fontHelvetica = await finalDoc.embedFont(StandardFonts.Helvetica);
      const fontHelveticaBold = await finalDoc.embedFont(StandardFonts.HelveticaBold);
      const fontHelveticaOblique = await finalDoc.embedFont(StandardFonts.HelveticaOblique);
      const fontCourier = await finalDoc.embedFont(StandardFonts.Courier);
      const fontTimes = await finalDoc.embedFont(StandardFonts.TimesRoman);
      const fonts = { fontHelvetica, fontHelveticaBold, fontHelveticaOblique, fontCourier, fontTimes };

      for (let currentIdx = 0; currentIdx < pages.length; currentIdx++) {
        const pageMeta = pages[currentIdx];
        let targetPage: any;

        // Try copying original vector page
        if (sourceDoc && pageMeta.originalPageIndex >= 0 && pageMeta.originalPageIndex < sourceDoc.getPageCount()) {
          try {
            const [copiedPage] = await finalDoc.copyPages(sourceDoc, [pageMeta.originalPageIndex]);
            targetPage = finalDoc.addPage(copiedPage);
          } catch (copyErr) {
            console.warn(`Vector copy failed for page ${pageMeta.originalPageIndex}, falling back to high-res rendering:`, copyErr);
          }
        }

        // If page wasn't copied (e.g. sourceDoc was null or copyPages failed) and pdfDoc is available
        if (!targetPage && pdfDoc && pageMeta.originalPageIndex >= 0 && pageMeta.originalPageIndex < pdfDoc.numPages) {
          try {
            const page = await pdfDoc.getPage(pageMeta.originalPageIndex + 1);
            const scale = 2.0; // High-res 2x
            const viewport = page.getViewport({ scale });
            const offscreenCanvas = document.createElement('canvas');
            offscreenCanvas.width = viewport.width;
            offscreenCanvas.height = viewport.height;
            const ctx = offscreenCanvas.getContext('2d');
            if (ctx) {
              await page.render({ canvasContext: ctx, viewport: viewport } as any).promise;
              const pngBlob = await new Promise<Blob | null>((res) => offscreenCanvas.toBlob(res, 'image/png'));
              if (pngBlob) {
                const pngBytes = await pngBlob.arrayBuffer();
                const embeddedPng = await finalDoc.embedPng(pngBytes);
                targetPage = finalDoc.addPage([pageMeta.width || 595.28, pageMeta.height || 841.89]);
                targetPage.drawImage(embeddedPng, {
                  x: 0,
                  y: 0,
                  width: pageMeta.width || 595.28,
                  height: pageMeta.height || 841.89,
                });
              }
            }
          } catch (renderFallbackErr) {
            console.warn('PDF.js render fallback error:', renderFallbackErr);
          }
        }

        // Fallback to blank page if newly created
        if (!targetPage) {
          targetPage = finalDoc.addPage([pageMeta.width || 595.28, pageMeta.height || 841.89]);
        }

        const pageAnnots = annotations[currentIdx] || [];
        if (pageAnnots.length > 0) {
          await drawAnnotationsOnPage(targetPage, pageAnnots, fonts);
        }
      }
    }

    const exportedBytes = await finalDoc.save();
    const blob = new Blob([exportedBytes], { type: 'application/pdf' });
    const blobUrl = URL.createObjectURL(blob);

    const link = document.createElement('a');
    link.href = blobUrl;
    const cleanDocName = fileName.replace(/\.[^/.]+$/, '').replace(/[^a-zA-Z0-9_-]/g, '_');
    link.download = `MU-${cleanDocName || 'document'}.pdf`;
    document.body.appendChild(link);
    link.click();
    setTimeout(() => {
      document.body.removeChild(link);
    }, 150);

    return { success: true, blobUrl };
  } catch (error: any) {
    console.error('PDF Export Error:', error);
    return { success: false, error: error.message || 'Export failed' };
  }
}

export interface FlattenedImageExportOptions {
  fileName: string;
  pageIndex: number;
  pageWidth: number;
  pageHeight: number;
  pdfCanvas: HTMLCanvasElement | null;
  annotations: Annotation[];
}

/**
 * Renders the PDF page and all overlaid drawing paths, text, shapes, and sticky notes
 * to a high-resolution flattened image (PNG).
 */
export async function exportPageAsFlattenedImage(options: FlattenedImageExportOptions): Promise<{ success: boolean; blobUrl?: string; error?: string }> {
  try {
    const { fileName, pageIndex, pageWidth, pageHeight, pdfCanvas, annotations } = options;

    const scale = 2.0; // Hi-DPI 2x scale for crisp image export
    const exportCanvas = document.createElement('canvas');
    exportCanvas.width = Math.floor(pageWidth * scale);
    exportCanvas.height = Math.floor(pageHeight * scale);
    const ctx = exportCanvas.getContext('2d');

    if (!ctx) {
      throw new Error('Failed to create canvas context for image export');
    }

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, exportCanvas.width, exportCanvas.height);

    if (pdfCanvas && pdfCanvas.width > 0 && pdfCanvas.height > 0) {
      ctx.drawImage(pdfCanvas, 0, 0, exportCanvas.width, exportCanvas.height);
    }

    ctx.save();
    ctx.scale(scale, scale);

    const sorted = [...(annotations || [])].sort((a, b) => (a.zIndex || 0) - (b.zIndex || 0));

    for (const annot of sorted) {
      if (annot.type === 'drawing') {
        const drawAnnot = annot as DrawingAnnotation;
        if (drawAnnot.points && drawAnnot.points.length > 0) {
          ctx.save();
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.lineWidth = drawAnnot.strokeWidth;

          if (drawAnnot.isHighlight) {
            ctx.strokeStyle = drawAnnot.strokeColor;
            ctx.globalAlpha = drawAnnot.opacity || 0.45;
            ctx.globalCompositeOperation = 'multiply';
          } else {
            ctx.strokeStyle = drawAnnot.strokeColor;
            ctx.globalAlpha = drawAnnot.opacity || 1;
          }

          const pts = drawAnnot.points;
          ctx.beginPath();
          ctx.moveTo(pts[0].x, pts[0].y);
          for (let i = 1; i < pts.length; i++) {
            const xc = (pts[i - 1].x + pts[i].x) / 2;
            const yc = (pts[i - 1].y + pts[i].y) / 2;
            ctx.quadraticCurveTo(pts[i - 1].x, pts[i - 1].y, xc, yc);
          }
          ctx.stroke();
          ctx.restore();
        }
      } else if (annot.type === 'shape') {
        const shapeAnnot = annot as ShapeAnnotation;
        ctx.save();
        ctx.strokeStyle = shapeAnnot.strokeColor;
        ctx.lineWidth = shapeAnnot.strokeWidth;
        ctx.fillStyle = shapeAnnot.fillColor;
        ctx.globalAlpha = shapeAnnot.opacity || 1;

        if (shapeAnnot.shapeType === 'rectangle') {
          ctx.beginPath();
          ctx.rect(shapeAnnot.x, shapeAnnot.y, shapeAnnot.width, shapeAnnot.height);
          if (shapeAnnot.fillColor !== 'transparent') ctx.fill();
          ctx.stroke();
        } else if (shapeAnnot.shapeType === 'circle') {
          ctx.beginPath();
          const rx = Math.abs(shapeAnnot.width / 2);
          const ry = Math.abs(shapeAnnot.height / 2);
          ctx.ellipse(shapeAnnot.x + rx, shapeAnnot.y + ry, rx, ry, 0, 0, Math.PI * 2);
          if (shapeAnnot.fillColor !== 'transparent') ctx.fill();
          ctx.stroke();
        } else if (shapeAnnot.shapeType === 'line' || shapeAnnot.shapeType === 'arrow') {
          const startX = shapeAnnot.x;
          const startY = shapeAnnot.y;
          const endX = shapeAnnot.x + shapeAnnot.width;
          const endY = shapeAnnot.y + shapeAnnot.height;

          ctx.beginPath();
          ctx.moveTo(startX, startY);
          ctx.lineTo(endX, endY);
          ctx.stroke();

          if (shapeAnnot.shapeType === 'arrow') {
            const angle = Math.atan2(endY - startY, endX - startX);
            const headlen = 10 + shapeAnnot.strokeWidth * 2;
            ctx.beginPath();
            ctx.moveTo(endX, endY);
            ctx.lineTo(endX - headlen * Math.cos(angle - Math.PI / 6), endY - headlen * Math.sin(angle - Math.PI / 6));
            ctx.moveTo(endX, endY);
            ctx.lineTo(endX - headlen * Math.cos(angle + Math.PI / 6), endY - headlen * Math.sin(angle + Math.PI / 6));
            ctx.stroke();
          }
        }
        ctx.restore();
      } else if (annot.type === 'text') {
        const textAnnot = annot as TextAnnotation;
        if (textAnnot.text) {
          ctx.save();
          if (textAnnot.isOverride) {
            ctx.fillStyle = '#FFFFFF';
            ctx.fillRect(textAnnot.x - 2, textAnnot.y - 2, textAnnot.width + 4, textAnnot.height + 4);
          }

          const fontStyle = textAnnot.fontStyle === 'italic' ? 'italic ' : '';
          const fontWeight = textAnnot.fontWeight === 'bold' || textAnnot.fontWeight === '600' ? 'bold ' : '';
          const fontFamily =
            textAnnot.fontFamily === 'serif' ? 'Playfair Display, Georgia, serif' :
            textAnnot.fontFamily === 'mono' ? 'JetBrains Mono, monospace' :
            textAnnot.fontFamily === 'display' ? 'Syne, sans-serif' : 'Plus Jakarta Sans, sans-serif';

          ctx.font = `${fontStyle}${fontWeight}${textAnnot.fontSize}px ${fontFamily}`;
          ctx.fillStyle = textAnnot.color || '#18181B';
          ctx.globalAlpha = textAnnot.opacity || 1;
          ctx.textBaseline = 'top';

          const lines = textAnnot.text.split('\n');
          const lineHeight = textAnnot.fontSize * 1.25;

          lines.forEach((line, idx) => {
            const lineY = textAnnot.y + idx * lineHeight;
            ctx.fillText(line, textAnnot.x, lineY);

            if (textAnnot.underline) {
              const textWidth = ctx.measureText(line).width;
              ctx.fillRect(textAnnot.x, lineY + textAnnot.fontSize + 1, textWidth, 1.5);
            }
          });
          ctx.restore();
        }
      } else if (annot.type === 'sticky') {
        const stickyAnnot = annot as StickyNoteAnnotation;
        ctx.save();
        const themeMap: Record<StickyColorTheme, { bg: string; border: string; header: string }> = {
          'warm-paper': { bg: '#FEF9C3', border: '#FDE047', header: '#FEF08A' },
          'soft-amber': { bg: '#FEF08A', border: '#FACC15', header: '#FDE047' },
          'muted-coral': { bg: '#FFEDD5', border: '#FDBA74', header: '#FED7AA' },
          'pale-lavender': { bg: '#F3E8FF', border: '#D8B4FE', header: '#E9D5FF' },
          'soft-mint': { bg: '#DCFCE7', border: '#86EFAC', header: '#BBF7D0' },
          'cool-blue': { bg: '#E0F2FE', border: '#7DD3FC', header: '#BAE6FD' },
        };
        const colors = themeMap[stickyAnnot.colorTheme] || themeMap['warm-paper'];

        ctx.fillStyle = colors.bg;
        ctx.strokeStyle = colors.border;
        ctx.lineWidth = 1;
        ctx.fillRect(stickyAnnot.x, stickyAnnot.y, stickyAnnot.width, stickyAnnot.height);
        ctx.strokeRect(stickyAnnot.x, stickyAnnot.y, stickyAnnot.width, stickyAnnot.height);

        ctx.fillStyle = colors.header;
        ctx.fillRect(stickyAnnot.x, stickyAnnot.y, stickyAnnot.width, 16);

        if (stickyAnnot.text) {
          ctx.font = `${stickyAnnot.fontSize || 12}px Plus Jakarta Sans, sans-serif`;
          ctx.fillStyle = '#18181B';
          ctx.textBaseline = 'top';
          const padding = 10;
          const lines = stickyAnnot.text.split('\n');
          const lineHeight = (stickyAnnot.fontSize || 12) * 1.35;
          lines.forEach((line, idx) => {
            ctx.fillText(line, stickyAnnot.x + padding, stickyAnnot.y + 22 + idx * lineHeight);
          });
        }
        ctx.restore();
      }
    }

    ctx.restore();

    const blob = await new Promise<Blob | null>((resolve) => exportCanvas.toBlob(resolve, 'image/png'));
    if (!blob) {
      throw new Error('Failed to generate PNG blob from canvas');
    }

    const blobUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = blobUrl;
    const cleanDocName = fileName.replace(/\.[^/.]+$/, '').replace(/[^a-zA-Z0-9_-]/g, '_');
    link.download = `MU-${cleanDocName || 'document'}-page-${pageIndex + 1}.png`;
    document.body.appendChild(link);
    link.click();
    setTimeout(() => {
      document.body.removeChild(link);
    }, 150);

    return { success: true, blobUrl };
  } catch (error: any) {
    console.error('Image Export Error:', error);
    return { success: false, error: error.message || 'Image export failed' };
  }
}

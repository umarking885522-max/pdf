import * as pdfjsLib from 'pdfjs-dist';
import { PDFDocument, rgb, StandardFonts } from 'pdf-lib';
import { PageMetadata, DetectedTextRegion } from '../types';

// Configure PDF.js worker
if (typeof window !== 'undefined') {
  try {
    const version = pdfjsLib.version || '4.10.38';
    pdfjsLib.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${version}/build/pdf.worker.min.mjs`;
  } catch (e) {
    console.warn('PDF.js worker setup fallback:', e);
  }
}

/**
 * Loads a PDF document from raw binary bytes
 */
export async function loadPdfDocument(data: Uint8Array | ArrayBuffer): Promise<pdfjsLib.PDFDocumentProxy> {
  const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
  const version = pdfjsLib.version || '4.10.38';

  const loadingTask = pdfjsLib.getDocument({
    data: bytes,
    cMapUrl: `https://unpkg.com/pdfjs-dist@${version}/cmaps/`,
    cMapPacked: true,
    standardFontDataUrl: `https://unpkg.com/pdfjs-dist@${version}/standard_fonts/`,
    useSystemFonts: true,
  });
  return await loadingTask.promise;
}

/**
 * Converts an uploaded image file (PNG, JPG, JPEG, WebP, etc.) into a valid PDF document
 */
export async function convertImageFileToPdfBytes(file: File): Promise<Uint8Array> {
  const arrayBuffer = await file.arrayBuffer();
  const pdfDoc = await PDFDocument.create();
  
  let image: any = null;
  const isPng = file.type.includes('png') || file.name.toLowerCase().endsWith('.png');
  const isJpg = file.type.includes('jpeg') || file.type.includes('jpg') || file.name.toLowerCase().endsWith('.jpg') || file.name.toLowerCase().endsWith('.jpeg');

  if (isPng) {
    try {
      image = await pdfDoc.embedPng(arrayBuffer);
    } catch {
      image = null;
    }
  } else if (isJpg) {
    try {
      image = await pdfDoc.embedJpg(arrayBuffer);
    } catch {
      image = null;
    }
  }

  // Fallback for WebP, HEIC, or non-standard JPEGs: convert via HTML ImageBitmap/Canvas to PNG
  if (!image) {
    const imgBitmap = await createImageBitmap(file);
    const tempCanvas = document.createElement('canvas');
    tempCanvas.width = imgBitmap.width;
    tempCanvas.height = imgBitmap.height;
    const ctx = tempCanvas.getContext('2d');
    if (!ctx) throw new Error('Failed to create canvas context for image conversion');
    ctx.drawImage(imgBitmap, 0, 0);

    const pngBlob = await new Promise<Blob | null>((resolve) => tempCanvas.toBlob(resolve, 'image/png'));
    if (!pngBlob) throw new Error('Failed to convert image to PNG blob');
    const pngBuffer = await pngBlob.arrayBuffer();
    image = await pdfDoc.embedPng(pngBuffer);
  }

  if (!image) {
    throw new Error('Unsupported image format');
  }

  const imgWidth = image.width;
  const imgHeight = image.height;

  // Add page matching image dimensions
  const page = pdfDoc.addPage([imgWidth, imgHeight]);
  page.drawImage(image, {
    x: 0,
    y: 0,
    width: imgWidth,
    height: imgHeight,
  });

  return await pdfDoc.save();
}

/**
 * Extracts page metadata for all pages in the PDF document
 */
export async function getPagesMetadata(pdfDoc: pdfjsLib.PDFDocumentProxy): Promise<PageMetadata[]> {
  const pages: PageMetadata[] = [];
  const numPages = pdfDoc.numPages;

  for (let i = 1; i <= numPages; i++) {
    const page = await pdfDoc.getPage(i);
    const viewport = page.getViewport({ scale: 1.0 });
    pages.push({
      pageIndex: i - 1,
      originalPageIndex: i - 1,
      width: viewport.width,
      height: viewport.height,
      rotation: viewport.rotation,
      isCustomAdded: false,
    });
  }

  return pages;
}

// Active render task tracker per HTMLCanvasElement
const activeCanvasRenderTasks = new WeakMap<HTMLCanvasElement, any>();

/**
 * Renders a specific PDF page to an HTML canvas element with high DPI crispness
 * Safely cancels any previous in-flight render task on the same canvas to avoid
 * "Cannot use the same canvas during multiple render() operations" errors.
 */
export async function renderPageToCanvas(
  pdfDoc: pdfjsLib.PDFDocumentProxy,
  pageNumber: number,
  canvas: HTMLCanvasElement,
  scale: number = 1.5
): Promise<{ width: number; height: number }> {
  // Cancel any prior in-progress render task on this canvas
  const previousTask = activeCanvasRenderTasks.get(canvas);
  if (previousTask) {
    try {
      previousTask.cancel();
    } catch (_) {}
    activeCanvasRenderTasks.delete(canvas);
  }

  try {
    const page = await pdfDoc.getPage(pageNumber);
    const viewport = page.getViewport({ scale });
    
    const context = canvas.getContext('2d', { alpha: false });
    if (!context) {
      throw new Error('Could not get 2D canvas context');
    }

    const outputScale = window.devicePixelRatio || 1;
    canvas.width = Math.floor(viewport.width * outputScale);
    canvas.height = Math.floor(viewport.height * outputScale);
    canvas.style.width = `${Math.floor(viewport.width)}px`;
    canvas.style.height = `${Math.floor(viewport.height)}px`;

    context.scale(outputScale, outputScale);

    // Clear with white
    context.fillStyle = '#FFFFFF';
    context.fillRect(0, 0, viewport.width, viewport.height);

    const renderContext = {
      canvasContext: context,
      viewport: viewport,
      canvas: canvas,
    } as any;

    const currentTask = page.render(renderContext);
    activeCanvasRenderTasks.set(canvas, currentTask);

    try {
      await currentTask.promise;
    } catch (renderError: any) {
      if (renderError?.name === 'RenderingCancelledException' || renderError?.message?.includes('cancelled')) {
        // Normal cancellation from quick zoom or page switch
        return { width: viewport.width, height: viewport.height };
      }
      throw renderError;
    } finally {
      if (activeCanvasRenderTasks.get(canvas) === currentTask) {
        activeCanvasRenderTasks.delete(canvas);
      }
    }

    return { width: viewport.width, height: viewport.height };
  } catch (error: any) {
    if (error?.name === 'RenderingCancelledException' || error?.message?.includes('cancelled')) {
      return { width: 0, height: 0 };
    }
    console.warn(`Render notice on page ${pageNumber}:`, error);
    return { width: 0, height: 0 };
  }
}

/**
 * Extracts text regions for interactive text selection and editing/overriding
 */
export async function extractTextRegions(
  pdfDoc: pdfjsLib.PDFDocumentProxy,
  pageNumber: number,
  pageWidth: number,
  pageHeight: number
): Promise<DetectedTextRegion[]> {
  try {
    const page = await pdfDoc.getPage(pageNumber);
    const textContent = await page.getTextContent();
    const regions: DetectedTextRegion[] = [];

    const viewport = page.getViewport({ scale: 1.0 });

    textContent.items.forEach((item: any, index: number) => {
      if (!item.str || !item.str.trim()) return;

      const transform = item.transform; // [scaleX, skewY, skewX, scaleY, tx, ty]
      const fontSize = Math.sqrt((transform[0] * transform[0]) + (transform[1] * transform[1])) || 12;
      
      const pdfX = transform[4];
      const pdfY = transform[5];

      // Convert PDF coordinate space (bottom-left) to Screen coordinate space (top-left)
      const x = pdfX;
      const y = viewport.height - pdfY - fontSize;
      const width = item.width || (item.str.length * fontSize * 0.55);
      const height = item.height || (fontSize * 1.2);

      regions.push({
        id: `pdf-text-${pageNumber}-${index}`,
        pageIndex: pageNumber - 1,
        text: item.str,
        x: Math.max(0, x),
        y: Math.max(0, y),
        width: Math.max(width, 10),
        height: Math.max(height, 8),
        fontSize: Math.round(fontSize),
        fontFamily: item.fontName || 'sans-serif',
      });
    });

    return regions;
  } catch (error) {
    console.warn('Could not extract text regions:', error);
    return [];
  }
}

/**
 * Generates an interactive starter PDF document
 */
export async function generateStarterPdf(): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();

  // Page 1: Welcome & Overview
  const page1 = pdfDoc.addPage([595.28, 841.89]); // A4 dimensions
  const fontHelveticaBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const fontHelvetica = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontHelveticaOblique = await pdfDoc.embedFont(StandardFonts.HelveticaOblique);

  // Background subtle tint
  page1.drawRectangle({
    x: 0,
    y: 0,
    width: 595.28,
    height: 841.89,
    color: rgb(0.98, 0.98, 0.97),
  });

  // Top header bar
  page1.drawRectangle({
    x: 40,
    y: 770,
    width: 515.28,
    height: 3,
    color: rgb(0.09, 0.09, 0.11),
  });

  // Monogram box
  page1.drawRectangle({
    x: 40,
    y: 710,
    width: 44,
    height: 44,
    color: rgb(0.09, 0.09, 0.11),
  });

  page1.drawText('MU', {
    x: 48,
    y: 722,
    size: 20,
    font: fontHelveticaBold,
    color: rgb(1, 1, 1),
  });

  page1.drawText('CREATIVE PDF WORKSPACE', {
    x: 95,
    y: 736,
    size: 10,
    font: fontHelveticaBold,
    color: rgb(0.3, 0.3, 0.35),
  });

  page1.drawText('Welcome to Your Editorial Canvas', {
    x: 95,
    y: 715,
    size: 16,
    font: fontHelveticaBold,
    color: rgb(0.09, 0.09, 0.11),
  });

  // Section 1: Introduction
  page1.drawText('WHAT IS MU?', {
    x: 40,
    y: 655,
    size: 11,
    font: fontHelveticaBold,
    color: rgb(0.2, 0.2, 0.25),
  });

  const introParagraph = [
    'MU is a fast, local-first web application designed for people who think with documents.',
    'Unlike traditional rigid PDF viewers, MU combines precise editorial tools with the fluidity',
    'of an endless creative workspace. Everything runs 100% in your browser—no uploads, no logins,',
    'and zero telemetry.',
  ];

  let currentY = 635;
  for (const line of introParagraph) {
    page1.drawText(line, {
      x: 40,
      y: currentY,
      size: 10.5,
      font: fontHelvetica,
      color: rgb(0.2, 0.2, 0.25),
    });
    currentY -= 16;
  }

  // Feature Cards Grid
  const cardY = 535;
  
  // Card 1
  page1.drawRectangle({
    x: 40,
    y: cardY - 90,
    width: 245,
    height: 90,
    color: rgb(1, 1, 1),
    borderColor: rgb(0.88, 0.88, 0.88),
    borderWidth: 1,
  });

  page1.drawText('1. Direct Text Editing & OCR', {
    x: 52,
    y: cardY - 24,
    size: 11,
    font: fontHelveticaBold,
    color: rgb(0.1, 0.1, 0.1),
  });

  page1.drawText('Click on detected text or scan images', {
    x: 52,
    y: cardY - 42,
    size: 9.5,
    font: fontHelvetica,
    color: rgb(0.4, 0.4, 0.45),
  });

  page1.drawText('to select, copy, or replace text directly.', {
    x: 52,
    y: cardY - 56,
    size: 9.5,
    font: fontHelvetica,
    color: rgb(0.4, 0.4, 0.45),
  });

  // Card 2
  page1.drawRectangle({
    x: 310,
    y: cardY - 90,
    width: 245,
    height: 90,
    color: rgb(1, 1, 1),
    borderColor: rgb(0.88, 0.88, 0.88),
    borderWidth: 1,
  });

  page1.drawText('2. Spatial Sticky Notes', {
    x: 322,
    y: cardY - 24,
    size: 11,
    font: fontHelveticaBold,
    color: rgb(0.1, 0.1, 0.1),
  });

  page1.drawText('Drop tactile sticky notes in 6 pastel themes.', {
    x: 322,
    y: cardY - 42,
    size: 9.5,
    font: fontHelvetica,
    color: rgb(0.4, 0.4, 0.45),
  });

  page1.drawText('Double-click to write annotations or ideas.', {
    x: 322,
    y: cardY - 56,
    size: 9.5,
    font: fontHelvetica,
    color: rgb(0.4, 0.4, 0.45),
  });

  // Card 3
  const cardY2 = 425;
  page1.drawRectangle({
    x: 40,
    y: cardY2 - 90,
    width: 245,
    height: 90,
    color: rgb(1, 1, 1),
    borderColor: rgb(0.88, 0.88, 0.88),
    borderWidth: 1,
  });

  page1.drawText('3. Freehand Sketching & Eraser', {
    x: 52,
    y: cardY2 - 24,
    size: 11,
    font: fontHelveticaBold,
    color: rgb(0.1, 0.1, 0.1),
  });

  page1.drawText('Use the Pen and Highlighter tools with', {
    x: 52,
    y: cardY2 - 42,
    size: 9.5,
    font: fontHelvetica,
    color: rgb(0.4, 0.4, 0.45),
  });

  page1.drawText('stroke-selective erasing support.', {
    x: 52,
    y: cardY2 - 56,
    size: 9.5,
    font: fontHelvetica,
    color: rgb(0.4, 0.4, 0.45),
  });

  // Card 4
  page1.drawRectangle({
    x: 310,
    y: cardY2 - 90,
    width: 245,
    height: 90,
    color: rgb(1, 1, 1),
    borderColor: rgb(0.88, 0.88, 0.88),
    borderWidth: 1,
  });

  page1.drawText('4. Page Curation & Export', {
    x: 322,
    y: cardY2 - 24,
    size: 11,
    font: fontHelveticaBold,
    color: rgb(0.1, 0.1, 0.1),
  });

  page1.drawText('Reorder, duplicate, add blank pages, and', {
    x: 322,
    y: cardY2 - 42,
    size: 9.5,
    font: fontHelvetica,
    color: rgb(0.4, 0.4, 0.45),
  });

  page1.drawText('export as crisp PDF or Flattened Image.', {
    x: 322,
    y: cardY2 - 56,
    size: 9.5,
    font: fontHelvetica,
    color: rgb(0.4, 0.4, 0.45),
  });

  // Bottom prompt box
  page1.drawRectangle({
    x: 40,
    y: 180,
    width: 515.28,
    height: 110,
    color: rgb(0.94, 0.96, 0.98),
    borderColor: rgb(0.8, 0.87, 0.94),
    borderWidth: 1,
  });

  page1.drawText('TRY IT NOW', {
    x: 56,
    y: 260,
    size: 10,
    font: fontHelveticaBold,
    color: rgb(0.15, 0.35, 0.65),
  });

  page1.drawText('• Select the "Text Selection" tool to copy text from any region or scanned document.', {
    x: 56,
    y: 240,
    size: 10,
    font: fontHelvetica,
    color: rgb(0.15, 0.25, 0.4),
  });

  page1.drawText('• Pick the Pen or Highlighter tool (P / Y) and sketch anywhere on this canvas.', {
    x: 56,
    y: 220,
    size: 10,
    font: fontHelvetica,
    color: rgb(0.15, 0.25, 0.4),
  });

  page1.drawText('• Press Spacebar + Drag to pan across your workspace.', {
    x: 56,
    y: 200,
    size: 10,
    font: fontHelvetica,
    color: rgb(0.15, 0.25, 0.4),
  });

  // Footer note
  page1.drawText('MU Creative Workspace • Page 1 of 2', {
    x: 40,
    y: 40,
    size: 9,
    font: fontHelveticaOblique,
    color: rgb(0.5, 0.5, 0.55),
  });

  // Page 2: Visual Ideation Playground
  const page2 = pdfDoc.addPage([595.28, 841.89]);

  page2.drawRectangle({
    x: 0,
    y: 0,
    width: 595.28,
    height: 841.89,
    color: rgb(0.99, 0.99, 0.99),
  });

  page2.drawText('Page 2 • Creative Ideation Grid', {
    x: 40,
    y: 780,
    size: 14,
    font: fontHelveticaBold,
    color: rgb(0.1, 0.1, 0.1),
  });

  page2.drawText('Use this blank space to test geometric shapes, arrows, custom sticky notes, and text formatting.', {
    x: 40,
    y: 760,
    size: 10,
    font: fontHelvetica,
    color: rgb(0.4, 0.4, 0.45),
  });

  // A light dashed border area
  page2.drawRectangle({
    x: 40,
    y: 100,
    width: 515.28,
    height: 630,
    color: rgb(0.98, 0.98, 0.99),
    borderColor: rgb(0.85, 0.85, 0.9),
    borderWidth: 1,
  });

  page2.drawText('Ideation Canvas Area', {
    x: 235,
    y: 420,
    size: 13,
    font: fontHelveticaOblique,
    color: rgb(0.7, 0.7, 0.75),
  });

  page2.drawText('MU Creative Workspace • Page 2 of 2', {
    x: 40,
    y: 40,
    size: 9,
    font: fontHelveticaOblique,
    color: rgb(0.5, 0.5, 0.55),
  });

  return await pdfDoc.save();
}

/**
 * Creates a single blank page PDF document
 */
export async function createBlankPagePdf(width: number = 595.28, height: number = 841.89): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  pdfDoc.addPage([width, height]);
  return await pdfDoc.save();
}

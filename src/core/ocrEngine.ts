import { createWorker, Worker } from 'tesseract.js';
import { OcrTextBlock } from '../types';

let tesseractWorker: Worker | null = null;
let isInitializing = false;

/**
 * Initializes and caches the Tesseract OCR Worker
 */
export async function getOcrWorker(onProgress?: (progress: number, status: string) => void): Promise<Worker> {
  if (tesseractWorker) {
    return tesseractWorker;
  }

  if (isInitializing) {
    // Wait until initialized
    while (isInitializing) {
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    if (tesseractWorker) return tesseractWorker;
  }

  isInitializing = true;
  try {
    const worker = await createWorker('eng', 1, {
      logger: (m) => {
        if (onProgress && m.status) {
          onProgress(m.progress || 0, m.status);
        }
      },
    });
    tesseractWorker = worker;
    return worker;
  } catch (error) {
    console.error('Failed to initialize Tesseract Worker:', error);
    throw error;
  } finally {
    isInitializing = false;
  }
}

export interface OcrRecognitionOptions {
  canvas: HTMLCanvasElement;
  pageWidth: number;
  pageHeight: number;
  region?: { x: number; y: number; width: number; height: number }; // In PDF points
  onProgress?: (progress: number, status: string) => void;
}

/**
 * Performs OCR text recognition on a canvas element or designated sub-region
 */
export async function recognizeTextFromCanvas(options: OcrRecognitionOptions): Promise<{
  fullText: string;
  blocks: OcrTextBlock[];
}> {
  const { canvas, pageWidth, pageHeight, region, onProgress } = options;
  const worker = await getOcrWorker(onProgress);

  let targetCanvas: HTMLCanvasElement = canvas;

  // If a specific region is requested, crop it out onto an offscreen canvas
  if (region && region.width > 5 && region.height > 5) {
    const scaleX = canvas.width / pageWidth;
    const scaleY = canvas.height / pageHeight;

    const cropX = Math.max(0, region.x * scaleX);
    const cropY = Math.max(0, region.y * scaleY);
    const cropW = Math.min(canvas.width - cropX, region.width * scaleX);
    const cropH = Math.min(canvas.height - cropY, region.height * scaleY);

    const offscreen = document.createElement('canvas');
    offscreen.width = cropW;
    offscreen.height = cropH;
    const offCtx = offscreen.getContext('2d');
    if (offCtx) {
      offCtx.drawImage(canvas, cropX, cropY, cropW, cropH, 0, 0, cropW, cropH);
      targetCanvas = offscreen;
    }
  }

  const result = await worker.recognize(targetCanvas);
  const data = result.data;
  const fullText = data.text || '';

  const scaleX = pageWidth / canvas.width;
  const scaleY = pageHeight / canvas.height;
  const offsetX = region ? region.x : 0;
  const offsetY = region ? region.y : 0;

  const blocks: OcrTextBlock[] = [];

  const pageData = data as any;
  const ocrLines: any[] = pageData.lines || [];

  // Extract lines and words with normalized PDF coordinates
  if (ocrLines.length > 0) {
    ocrLines.forEach((line: any, idx: number) => {
      if (line.text && line.text.trim()) {
        const bbox = line.bbox;
        const x = offsetX + (bbox?.x0 || 0) * scaleX;
        const y = offsetY + (bbox?.y0 || 0) * scaleY;
        const width = ((bbox?.x1 || 0) - (bbox?.x0 || 0)) * scaleX;
        const height = ((bbox?.y1 || 0) - (bbox?.y0 || 0)) * scaleY;

        blocks.push({
          id: `ocr-line-${idx}-${Date.now()}`,
          text: line.text.trim(),
          confidence: line.confidence || 90,
          x,
          y,
          width: Math.max(width, 20),
          height: Math.max(height, 12),
        });
      }
    });
  } else if (fullText.trim()) {
    // Fallback block
    blocks.push({
      id: `ocr-full-${Date.now()}`,
      text: fullText.trim(),
      confidence: 85,
      x: offsetX,
      y: offsetY,
      width: region ? region.width : pageWidth,
      height: region ? region.height : pageHeight,
    });
  }

  return { fullText, blocks };
}

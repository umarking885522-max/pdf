import React, { useEffect, useRef, useState, useCallback } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import { 
  Annotation, 
  ToolType, 
  ShapeType, 
  StickyColorTheme, 
  PageMetadata, 
  TextAnnotation, 
  DrawingAnnotation, 
  ShapeAnnotation, 
  StickyNoteAnnotation,
  DetectedTextRegion,
  OcrTextBlock,
  Point
} from '../../types';
import { renderPageToCanvas, extractTextRegions } from '../../core/pdfEngine';
import { recognizeTextFromCanvas } from '../../core/ocrEngine';
import { isPointNearStroke } from '../../utils/geometry';
import { 
  Copy, 
  Trash2, 
  Edit3, 
  ScanText, 
  Check, 
  PlusCircle, 
  X, 
  Loader2, 
  Sparkles 
} from 'lucide-react';

interface PdfWorkspaceProps {
  pdfDoc: pdfjsLib.PDFDocumentProxy | null;
  currentPageMeta: PageMetadata;
  activePageIndex: number;
  zoom: number;
  // Tools and options
  activeTool: ToolType;
  textColor: string;
  fontSize: number;
  fontFamily: 'sans' | 'serif' | 'mono' | 'display';
  fontWeight: 'normal' | 'bold' | '600';
  fontStyle: 'normal' | 'italic';
  textAlign: 'left' | 'center' | 'right';
  textUnderline: boolean;
  penColor: string;
  penWidth: number;
  highlightColor: string;
  highlightWidth: number;
  shapeType: ShapeType;
  shapeStrokeColor: string;
  shapeFillColor: string;
  shapeStrokeWidth: number;
  stickyTheme: StickyColorTheme;
  // Annotations Management
  annotations: Annotation[];
  onAddAnnotation: (annot: Annotation) => void;
  onUpdateAnnotation: (annot: Annotation) => void;
  onDeleteAnnotation: (id: string) => void;
  onDuplicateAnnotation: (annot: Annotation) => void;
  selectedAnnotationId: string | null;
  onSelectAnnotation: (id: string | null) => void;
  isDarkMode: boolean;
  onCanvasRef?: (canvas: HTMLCanvasElement | null) => void;
  // External OCR Hook
  onRegisterRunPageOcr?: (runner: () => Promise<void>) => void;
  isOcrRunning?: boolean;
  ocrProgress?: number;
  setIsOcrRunning?: (val: boolean) => void;
  setOcrProgress?: (val: number) => void;
}

export const PdfWorkspace: React.FC<PdfWorkspaceProps> = ({
  pdfDoc,
  currentPageMeta,
  activePageIndex,
  zoom,
  activeTool,
  textColor,
  fontSize,
  fontFamily,
  fontWeight,
  fontStyle,
  textAlign,
  textUnderline,
  penColor,
  penWidth,
  highlightColor,
  highlightWidth,
  shapeType,
  shapeStrokeColor,
  shapeFillColor,
  shapeStrokeWidth,
  stickyTheme,
  annotations,
  onAddAnnotation,
  onUpdateAnnotation,
  onDeleteAnnotation,
  onDuplicateAnnotation,
  selectedAnnotationId,
  onSelectAnnotation,
  isDarkMode,
  onCanvasRef,
  onRegisterRunPageOcr,
  isOcrRunning = false,
  ocrProgress = 0,
  setIsOcrRunning,
  setOcrProgress,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const pdfCanvasRef = useRef<HTMLCanvasElement>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement>(null);

  // Viewport Panning State
  const [panOffset, setPanOffset] = useState<Point>({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const [panStart, setPanStart] = useState<Point>({ x: 0, y: 0 });
  const [isSpacePressed, setIsSpacePressed] = useState(false);

  // Freehand Drawing State
  const [isDrawing, setIsDrawing] = useState(false);
  const [currentStrokePoints, setCurrentStrokePoints] = useState<Point[]>([]);

  // Selective Stroke Eraser State
  const [isErasingActive, setIsErasingActive] = useState(false);
  const [hoveredStrokeId, setHoveredStrokeId] = useState<string | null>(null);
  const [eraserCursorPos, setEraserCursorPos] = useState<Point | null>(null);

  // OCR & Text Selection State
  const [ocrBlocks, setOcrBlocks] = useState<OcrTextBlock[]>([]);
  const [isSelectingOcrArea, setIsSelectingOcrArea] = useState(false);
  const [ocrAreaStart, setOcrAreaStart] = useState<Point | null>(null);
  const [ocrAreaCurrent, setOcrAreaCurrent] = useState<Point | null>(null);
  const [selectedOcrText, setSelectedOcrText] = useState<{
    text: string;
    x: number;
    y: number;
    width: number;
    height: number;
  } | null>(null);
  const [copiedNotification, setCopiedNotification] = useState(false);

  // Shape creation state
  const [isCreatingShape, setIsCreatingShape] = useState(false);
  const [shapeStartPoint, setShapeStartPoint] = useState<Point | null>(null);
  const [shapeCurrentPoint, setShapeCurrentPoint] = useState<Point | null>(null);

  // Text editing state
  const [editingTextId, setEditingTextId] = useState<string | null>(null);

  // Moving / Resizing selected annotation
  const [isDraggingObject, setIsDraggingObject] = useState(false);
  const [dragStartPoint, setDragStartPoint] = useState<Point | null>(null);
  const [originalAnnotPos, setOriginalAnnotPos] = useState<{ x: number; y: number; width: number; height: number } | null>(null);
  const [isResizing, setIsResizing] = useState<string | null>(null);

  // Detected text regions from native PDF
  const [detectedTextRegions, setDetectedTextRegions] = useState<DetectedTextRegion[]>([]);

  // Page dimensions
  const pageWidth = currentPageMeta.width || 595.28;
  const pageHeight = currentPageMeta.height || 841.89;

  // Pass PDF canvas ref upstream for high-fidelity export
  useEffect(() => {
    if (onCanvasRef) {
      onCanvasRef(pdfCanvasRef.current);
    }
  }, [onCanvasRef, activePageIndex]);

  // Spacebar pan listener
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !['INPUT', 'TEXTAREA'].includes((e.target as HTMLElement)?.tagName)) {
        setIsSpacePressed(true);
      }
    };
    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        setIsSpacePressed(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, []);

  // Run OCR on entire page
  const runFullPageOcr = useCallback(async () => {
    if (!pdfCanvasRef.current) return;
    try {
      if (setIsOcrRunning) setIsOcrRunning(true);
      if (setOcrProgress) setOcrProgress(0);

      const result = await recognizeTextFromCanvas({
        canvas: pdfCanvasRef.current,
        pageWidth,
        pageHeight,
        onProgress: (p) => {
          if (setOcrProgress) setOcrProgress(p);
        },
      });

      setOcrBlocks(result.blocks);
      if (result.fullText.trim()) {
        setSelectedOcrText({
          text: result.fullText.trim(),
          x: 40,
          y: 40,
          width: pageWidth - 80,
          height: 100,
        });
      }
    } catch (err) {
      console.error('Page OCR failed:', err);
    } finally {
      if (setIsOcrRunning) setIsOcrRunning(false);
      if (setOcrProgress) setOcrProgress(1);
    }
  }, [pageWidth, pageHeight, setIsOcrRunning, setOcrProgress]);

  // Register OCR Runner with parent
  useEffect(() => {
    if (onRegisterRunPageOcr) {
      onRegisterRunPageOcr(runFullPageOcr);
    }
  }, [onRegisterRunPageOcr, runFullPageOcr]);

  // Render PDF Page to background canvas
  useEffect(() => {
    let isCancelled = false;

    async function renderPage() {
      if (!pdfCanvasRef.current) return;
      const canvas = pdfCanvasRef.current;

      if (!pdfDoc || currentPageMeta.isCustomAdded || currentPageMeta.originalPageIndex < 0) {
        // Blank page
        const dpr = window.devicePixelRatio || 1;
        canvas.width = Math.floor(pageWidth * zoom * dpr);
        canvas.height = Math.floor(pageHeight * zoom * dpr);
        canvas.style.width = `${Math.floor(pageWidth * zoom)}px`;
        canvas.style.height = `${Math.floor(pageHeight * zoom)}px`;

        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.scale(dpr, dpr);
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, pageWidth * zoom, pageHeight * zoom);
        }
        setDetectedTextRegions([]);
        return;
      }

      try {
        await renderPageToCanvas(
          pdfDoc,
          currentPageMeta.originalPageIndex + 1,
          canvas,
          zoom
        );

        if (!isCancelled) {
          const regions = await extractTextRegions(
            pdfDoc,
            currentPageMeta.originalPageIndex + 1,
            pageWidth,
            pageHeight
          );
          if (!isCancelled) {
            setDetectedTextRegions(regions);
          }
        }
      } catch (err) {
        console.error('Error rendering page:', err);
      }
    }

    renderPage();

    return () => {
      isCancelled = true;
    };
  }, [pdfDoc, currentPageMeta, zoom, pageWidth, pageHeight]);

  // Transform Screen Point (e.clientX, e.clientY) to PDF Point (0..pageWidth, 0..pageHeight)
  const getPdfCoordinates = useCallback((clientX: number, clientY: number): Point => {
    const canvas = pdfCanvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const rawX = clientX - rect.left;
    const rawY = clientY - rect.top;
    return {
      x: Math.max(0, Math.min(pageWidth, rawX / zoom)),
      y: Math.max(0, Math.min(pageHeight, rawY / zoom)),
    };
  }, [zoom, pageWidth, pageHeight]);

  // Find nearest stroke to pointer for eraser
  const findStrokeNearPoint = useCallback((pt: Point): DrawingAnnotation | null => {
    const drawingAnnots = annotations.filter((a) => a.type === 'drawing') as DrawingAnnotation[];
    for (let i = drawingAnnots.length - 1; i >= 0; i--) {
      const stroke = drawingAnnots[i];
      if (isPointNearStroke(pt, stroke.points, (stroke.strokeWidth || 3) + 6)) {
        return stroke;
      }
    }
    return null;
  }, [annotations]);

  // Render Vector Overlay Canvas (Freehand drawings, shapes, live strokes)
  useEffect(() => {
    const canvas = overlayCanvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.floor(pageWidth * zoom * dpr);
    canvas.height = Math.floor(pageHeight * zoom * dpr);
    canvas.style.width = `${Math.floor(pageWidth * zoom)}px`;
    canvas.style.height = `${Math.floor(pageHeight * zoom)}px`;

    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, pageWidth * zoom, pageHeight * zoom);

    // Sort annotations by zIndex
    const sorted = [...annotations].sort((a, b) => (a.zIndex || 0) - (b.zIndex || 0));

    sorted.forEach((annot) => {
      if (annot.type === 'drawing') {
        const isHovered = hoveredStrokeId === annot.id;
        ctx.save();
        ctx.scale(zoom, zoom);
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.lineWidth = annot.strokeWidth;

        if (isHovered) {
          ctx.strokeStyle = '#EF4444';
          ctx.globalAlpha = 0.9;
        } else if (annot.isHighlight) {
          ctx.strokeStyle = annot.strokeColor;
          ctx.globalAlpha = annot.opacity || 0.45;
          ctx.globalCompositeOperation = 'multiply';
        } else {
          ctx.strokeStyle = annot.strokeColor;
          ctx.globalAlpha = annot.opacity || 1;
        }

        const pts = annot.points;
        if (pts.length > 0) {
          ctx.beginPath();
          ctx.moveTo(pts[0].x, pts[0].y);
          for (let i = 1; i < pts.length; i++) {
            const xc = (pts[i - 1].x + pts[i].x) / 2;
            const yc = (pts[i - 1].y + pts[i].y) / 2;
            ctx.quadraticCurveTo(pts[i - 1].x, pts[i - 1].y, xc, yc);
          }
          ctx.stroke();
        }
        ctx.restore();
      }

      if (annot.type === 'shape') {
        ctx.save();
        ctx.scale(zoom, zoom);
        ctx.strokeStyle = annot.strokeColor;
        ctx.lineWidth = annot.strokeWidth;
        ctx.fillStyle = annot.fillColor;
        ctx.globalAlpha = annot.opacity || 1;

        if (annot.shapeType === 'rectangle') {
          ctx.beginPath();
          ctx.rect(annot.x, annot.y, annot.width, annot.height);
          if (annot.fillColor !== 'transparent') ctx.fill();
          ctx.stroke();
        } else if (annot.shapeType === 'circle') {
          ctx.beginPath();
          const rx = Math.abs(annot.width / 2);
          const ry = Math.abs(annot.height / 2);
          ctx.ellipse(annot.x + rx, annot.y + ry, rx, ry, 0, 0, Math.PI * 2);
          if (annot.fillColor !== 'transparent') ctx.fill();
          ctx.stroke();
        } else if (annot.shapeType === 'line' || annot.shapeType === 'arrow') {
          const startX = annot.x;
          const startY = annot.y;
          const endX = annot.x + annot.width;
          const endY = annot.y + annot.height;

          ctx.beginPath();
          ctx.moveTo(startX, startY);
          ctx.lineTo(endX, endY);
          ctx.stroke();

          if (annot.shapeType === 'arrow') {
            const angle = Math.atan2(endY - startY, endX - startX);
            const headlen = 10 + annot.strokeWidth * 2;
            ctx.beginPath();
            ctx.moveTo(endX, endY);
            ctx.lineTo(
              endX - headlen * Math.cos(angle - Math.PI / 6),
              endY - headlen * Math.sin(angle - Math.PI / 6)
            );
            ctx.moveTo(endX, endY);
            ctx.lineTo(
              endX - headlen * Math.cos(angle + Math.PI / 6),
              endY - headlen * Math.sin(angle + Math.PI / 6)
            );
            ctx.stroke();
          }
        }
        ctx.restore();
      }
    });

    // Draw Live In-Progress Freehand Stroke
    if (isDrawing && currentStrokePoints.length > 0) {
      const isHigh = activeTool === 'highlight';
      ctx.save();
      ctx.scale(zoom, zoom);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.lineWidth = isHigh ? highlightWidth : penWidth;

      if (isHigh) {
        ctx.strokeStyle = highlightColor;
        ctx.globalAlpha = 0.45;
        ctx.globalCompositeOperation = 'multiply';
      } else {
        ctx.strokeStyle = penColor;
        ctx.globalAlpha = 1;
      }

      ctx.beginPath();
      ctx.moveTo(currentStrokePoints[0].x, currentStrokePoints[0].y);
      for (let i = 1; i < currentStrokePoints.length; i++) {
        const xc = (currentStrokePoints[i - 1].x + currentStrokePoints[i].x) / 2;
        const yc = (currentStrokePoints[i - 1].y + currentStrokePoints[i].y) / 2;
        ctx.quadraticCurveTo(currentStrokePoints[i - 1].x, currentStrokePoints[i - 1].y, xc, yc);
      }
      ctx.stroke();
      ctx.restore();
    }

    // Draw Live In-Progress Shape
    if (isCreatingShape && shapeStartPoint && shapeCurrentPoint) {
      ctx.save();
      ctx.scale(zoom, zoom);
      ctx.strokeStyle = shapeStrokeColor;
      ctx.lineWidth = shapeStrokeWidth;
      ctx.fillStyle = shapeFillColor;
      ctx.setLineDash([4, 4]);

      const minX = Math.min(shapeStartPoint.x, shapeCurrentPoint.x);
      const minY = Math.min(shapeStartPoint.y, shapeCurrentPoint.y);
      const w = Math.abs(shapeCurrentPoint.x - shapeStartPoint.x);
      const h = Math.abs(shapeCurrentPoint.y - shapeStartPoint.y);

      if (shapeType === 'rectangle') {
        ctx.strokeRect(minX, minY, w, h);
      } else if (shapeType === 'circle') {
        ctx.beginPath();
        ctx.ellipse(minX + w / 2, minY + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
        ctx.stroke();
      } else if (shapeType === 'line' || shapeType === 'arrow') {
        ctx.beginPath();
        ctx.moveTo(shapeStartPoint.x, shapeStartPoint.y);
        ctx.lineTo(shapeCurrentPoint.x, shapeCurrentPoint.y);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Draw Live In-Progress OCR Box Selection
    if (isSelectingOcrArea && ocrAreaStart && ocrAreaCurrent) {
      ctx.save();
      ctx.scale(zoom, zoom);
      const minX = Math.min(ocrAreaStart.x, ocrAreaCurrent.x);
      const minY = Math.min(ocrAreaStart.y, ocrAreaCurrent.y);
      const w = Math.abs(ocrAreaCurrent.x - ocrAreaStart.x);
      const h = Math.abs(ocrAreaCurrent.y - ocrAreaStart.y);

      ctx.fillStyle = 'rgba(59, 130, 246, 0.15)';
      ctx.fillRect(minX, minY, w, h);
      ctx.strokeStyle = '#2563EB';
      ctx.lineWidth = 1.5 / zoom;
      ctx.setLineDash([4, 4]);
      ctx.strokeRect(minX, minY, w, h);
      ctx.restore();
    }

    // Draw Eraser Target Indicator Circle
    if (activeTool === 'eraser' && eraserCursorPos) {
      ctx.save();
      ctx.scale(zoom, zoom);
      ctx.beginPath();
      ctx.arc(eraserCursorPos.x, eraserCursorPos.y, 10, 0, Math.PI * 2);
      ctx.strokeStyle = hoveredStrokeId ? '#EF4444' : '#71717A';
      ctx.lineWidth = 1.5;
      ctx.fillStyle = hoveredStrokeId ? 'rgba(239, 68, 68, 0.2)' : 'rgba(113, 113, 122, 0.1)';
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }, [
    annotations,
    currentStrokePoints,
    isDrawing,
    isCreatingShape,
    shapeStartPoint,
    shapeCurrentPoint,
    hoveredStrokeId,
    eraserCursorPos,
    isSelectingOcrArea,
    ocrAreaStart,
    ocrAreaCurrent,
    zoom,
    pageWidth,
    pageHeight,
    activeTool,
    penColor,
    penWidth,
    highlightColor,
    highlightWidth,
    shapeType,
    shapeStrokeColor,
    shapeFillColor,
    shapeStrokeWidth,
  ]);

  // Copy recognized text to clipboard
  const handleCopyText = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedNotification(true);
    setTimeout(() => setCopiedNotification(false), 2000);
  };

  // Convert recognized OCR text to editable on-canvas Text Annotation
  const handleConvertOcrToAnnotation = (text: string, x: number, y: number) => {
    const newText: TextAnnotation = {
      id: `text-ocr-${Date.now()}`,
      type: 'text',
      pageIndex: activePageIndex,
      x,
      y,
      width: Math.max(160, Math.min(380, text.length * 8)),
      height: 40,
      text,
      fontSize: 14,
      fontFamily: 'sans',
      fontWeight: 'normal',
      fontStyle: 'normal',
      color: '#18181B',
      textAlign: 'left',
      opacity: 1,
      zIndex: annotations.length + 1,
    };
    onAddAnnotation(newText);
    onSelectAnnotation(newText.id);
    setSelectedOcrText(null);
  };

  // Pointer Down Handler
  const handlePointerDown = (e: React.PointerEvent) => {
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch (_) {}

    // Middle-click or Spacebar Pan
    if (e.button === 1 || isSpacePressed || activeTool === 'hand') {
      setIsPanning(true);
      setPanStart({
        x: e.clientX - panOffset.x,
        y: e.clientY - panOffset.y,
      });
      return;
    }

    if (e.button !== 0) return;

    const pt = getPdfCoordinates(e.clientX, e.clientY);

    // Text Selection (OCR) Mode Drag Box
    if (activeTool === 'text-select') {
      setIsSelectingOcrArea(true);
      setOcrAreaStart(pt);
      setOcrAreaCurrent(pt);
      setSelectedOcrText(null);
      return;
    }

    // Eraser Tool
    if (activeTool === 'eraser') {
      setIsErasingActive(true);
      const stroke = findStrokeNearPoint(pt);
      if (stroke) {
        onDeleteAnnotation(stroke.id);
        setHoveredStrokeId(null);
      }
      return;
    }

    // Freehand Pen / Highlighter
    if (activeTool === 'pen' || activeTool === 'highlight') {
      setIsDrawing(true);
      setCurrentStrokePoints([pt]);
      return;
    }

    // Geometric Shape Creation
    if (activeTool === 'shape') {
      setIsCreatingShape(true);
      setShapeStartPoint(pt);
      setShapeCurrentPoint(pt);
      return;
    }

    // Sticky Note Creation
    if (activeTool === 'sticky') {
      const newSticky: StickyNoteAnnotation = {
        id: `sticky-${Date.now()}`,
        type: 'sticky',
        pageIndex: activePageIndex,
        x: Math.max(10, Math.min(pageWidth - 180, pt.x)),
        y: Math.max(10, Math.min(pageHeight - 150, pt.y)),
        width: 170,
        height: 140,
        text: 'New thought...',
        colorTheme: stickyTheme,
        fontSize: 13,
        textColor: '#18181B',
        opacity: 0.95,
        zIndex: annotations.length + 1,
      };
      onAddAnnotation(newSticky);
      onSelectAnnotation(newSticky.id);
      setEditingTextId(newSticky.id);
      return;
    }

    // Text Creation
    if (activeTool === 'text') {
      const newText: TextAnnotation = {
        id: `text-${Date.now()}`,
        type: 'text',
        pageIndex: activePageIndex,
        x: Math.max(10, Math.min(pageWidth - 220, pt.x)),
        y: Math.max(10, Math.min(pageHeight - 50, pt.y)),
        width: 220,
        height: 38,
        text: 'Click and type text',
        fontSize: fontSize || 14,
        fontFamily: fontFamily,
        fontWeight: fontWeight,
        fontStyle: fontStyle,
        color: textColor || '#18181B',
        textAlign: textAlign,
        underline: textUnderline,
        opacity: 1,
        zIndex: annotations.length + 1,
      };
      onAddAnnotation(newText);
      onSelectAnnotation(newText.id);
      setEditingTextId(newText.id);
      return;
    }

    // Deselect if clicking blank canvas in select mode
    if (activeTool === 'select') {
      onSelectAnnotation(null);
      setEditingTextId(null);
    }
  };

  // Pointer Move Handler
  const handlePointerMove = (e: React.PointerEvent) => {
    if (isPanning) {
      setPanOffset({
        x: e.clientX - panStart.x,
        y: e.clientY - panStart.y,
      });
      return;
    }

    const pt = getPdfCoordinates(e.clientX, e.clientY);

    // Text Selection (OCR) Dragging Area
    if (isSelectingOcrArea) {
      setOcrAreaCurrent(pt);
      return;
    }

    // Eraser stroke tracking & selective removal
    if (activeTool === 'eraser') {
      setEraserCursorPos(pt);
      const stroke = findStrokeNearPoint(pt);
      setHoveredStrokeId(stroke ? stroke.id : null);

      if (isErasingActive && stroke) {
        onDeleteAnnotation(stroke.id);
        setHoveredStrokeId(null);
      }
      return;
    } else {
      setEraserCursorPos(null);
    }

    // Freehand Drawing Tracking
    if (isDrawing) {
      setCurrentStrokePoints((prev) => [...prev, pt]);
      return;
    }

    // Shape Dragging Tracking
    if (isCreatingShape) {
      setShapeCurrentPoint(pt);
      return;
    }

    // Resizing Selected Annotation
    if (isResizing && selectedAnnotationId && originalAnnotPos && dragStartPoint) {
      const annot = annotations.find((a) => a.id === selectedAnnotationId);
      if (!annot) return;

      const dx = pt.x - dragStartPoint.x;
      const dy = pt.y - dragStartPoint.y;

      const newWidth = Math.max(40, originalAnnotPos.width + dx);
      const newHeight = Math.max(24, originalAnnotPos.height + dy);

      onUpdateAnnotation({
        ...annot,
        width: newWidth,
        height: newHeight,
      });
      return;
    }

    // Dragging Selected Annotation
    if (isDraggingObject && selectedAnnotationId && originalAnnotPos && dragStartPoint) {
      const annot = annotations.find((a) => a.id === selectedAnnotationId);
      if (!annot) return;

      const dx = pt.x - dragStartPoint.x;
      const dy = pt.y - dragStartPoint.y;

      const newX = Math.max(0, Math.min(pageWidth - annot.width, originalAnnotPos.x + dx));
      const newY = Math.max(0, Math.min(pageHeight - annot.height, originalAnnotPos.y + dy));

      onUpdateAnnotation({
        ...annot,
        x: newX,
        y: newY,
      });
    }
  };

  // Pointer Up Handler
  const handlePointerUp = async (e: React.PointerEvent) => {
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch (_) {}

    setIsPanning(false);
    setIsErasingActive(false);
    setIsDraggingObject(false);
    setIsResizing(null);
    setDragStartPoint(null);
    setOriginalAnnotPos(null);

    // Finalize Freehand Drawing
    if (isDrawing) {
      setIsDrawing(false);
      if (currentStrokePoints.length > 1) {
        const isHigh = activeTool === 'highlight';
        const newDrawing: DrawingAnnotation = {
          id: `draw-${Date.now()}`,
          type: 'drawing',
          pageIndex: activePageIndex,
          points: currentStrokePoints,
          strokeColor: isHigh ? highlightColor : penColor,
          strokeWidth: isHigh ? highlightWidth : penWidth,
          opacity: isHigh ? 0.45 : 1,
          isHighlight: isHigh,
          zIndex: annotations.length + 1,
          x: 0,
          y: 0,
          width: pageWidth,
          height: pageHeight,
        };
        onAddAnnotation(newDrawing);
      }
      setCurrentStrokePoints([]);
    }

    // Finalize Shape Creation
    if (isCreatingShape && shapeStartPoint && shapeCurrentPoint) {
      setIsCreatingShape(false);
      const minX = Math.min(shapeStartPoint.x, shapeCurrentPoint.x);
      const minY = Math.min(shapeStartPoint.y, shapeCurrentPoint.y);
      const w = Math.abs(shapeCurrentPoint.x - shapeStartPoint.x);
      const h = Math.abs(shapeCurrentPoint.y - shapeStartPoint.y);

      if (w > 5 || h > 5) {
        const newShape: ShapeAnnotation = {
          id: `shape-${Date.now()}`,
          type: 'shape',
          pageIndex: activePageIndex,
          shapeType,
          strokeColor: shapeStrokeColor,
          fillColor: shapeFillColor,
          strokeWidth: shapeStrokeWidth,
          opacity: 1,
          zIndex: annotations.length + 1,
          x: minX,
          y: minY,
          width: Math.max(w, 10),
          height: Math.max(h, 10),
        };
        onAddAnnotation(newShape);
        onSelectAnnotation(newShape.id);
      }
      setShapeStartPoint(null);
      setShapeCurrentPoint(null);
    }

    // Finalize Text Selection OCR Area
    if (isSelectingOcrArea && ocrAreaStart && ocrAreaCurrent) {
      setIsSelectingOcrArea(false);
      const minX = Math.min(ocrAreaStart.x, ocrAreaCurrent.x);
      const minY = Math.min(ocrAreaStart.y, ocrAreaCurrent.y);
      const w = Math.abs(ocrAreaCurrent.x - ocrAreaStart.x);
      const h = Math.abs(ocrAreaCurrent.y - ocrAreaStart.y);

      if (w > 15 && h > 15 && pdfCanvasRef.current) {
        try {
          if (setIsOcrRunning) setIsOcrRunning(true);
          const result = await recognizeTextFromCanvas({
            canvas: pdfCanvasRef.current,
            pageWidth,
            pageHeight,
            region: { x: minX, y: minY, width: w, height: h },
            onProgress: (p) => {
              if (setOcrProgress) setOcrProgress(p);
            },
          });

          if (result.fullText.trim()) {
            setSelectedOcrText({
              text: result.fullText.trim(),
              x: minX,
              y: minY,
              width: w,
              height: h,
            });
          }
        } catch (err) {
          console.error('Regional OCR failed:', err);
        } finally {
          if (setIsOcrRunning) setIsOcrRunning(false);
        }
      }

      setOcrAreaStart(null);
      setOcrAreaCurrent(null);
    }
  };

  // Handle clicking a detected PDF text region to edit/replace directly
  const handleSelectDetectedText = (region: DetectedTextRegion) => {
    if (activeTool === 'text-select') {
      setSelectedOcrText({
        text: region.text,
        x: region.x,
        y: region.y,
        width: region.width,
        height: region.height,
      });
      return;
    }

    const existing = annotations.find(
      (a) => a.type === 'text' && (a as TextAnnotation).isOverride && Math.abs(a.x - region.x) < 5 && Math.abs(a.y - region.y) < 5
    );

    if (existing) {
      onSelectAnnotation(existing.id);
      setEditingTextId(existing.id);
      return;
    }

    const overrideText: TextAnnotation = {
      id: `text-override-${Date.now()}`,
      type: 'text',
      pageIndex: activePageIndex,
      x: region.x,
      y: region.y,
      width: Math.max(region.width, 60),
      height: Math.max(region.height, region.fontSize * 1.3),
      text: region.text,
      fontSize: region.fontSize || 13,
      fontFamily: 'sans',
      fontWeight: 'normal',
      fontStyle: 'normal',
      color: '#18181B',
      textAlign: 'left',
      opacity: 1,
      zIndex: annotations.length + 10,
      isOverride: true,
      originalText: region.text,
    };

    onAddAnnotation(overrideText);
    onSelectAnnotation(overrideText.id);
    setEditingTextId(overrideText.id);
  };

  const selectedAnnotation = annotations.find((a) => a.id === selectedAnnotationId);

  return (
    <div
      ref={containerRef}
      id="mu-pdf-workspace-container"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      className={`flex-1 h-full w-full relative overflow-hidden flex items-center justify-center select-none touch-none ${
        isDarkMode ? 'mu-canvas-grid-dark' : 'mu-canvas-grid-light'
      } ${
        isSpacePressed || activeTool === 'hand' 
          ? 'cursor-grab active:cursor-grabbing' 
          : activeTool === 'text-select'
          ? 'cursor-crosshair'
          : activeTool === 'pen' || activeTool === 'highlight' 
          ? 'cursor-crosshair' 
          : activeTool === 'eraser'
          ? 'cursor-none'
          : activeTool === 'text' 
          ? 'cursor-text' 
          : 'cursor-default'
      }`}
    >
      {/* Live OCR Scanning Indicator */}
      {isOcrRunning && (
        <div 
          id="mu-ocr-progress-banner"
          className="absolute top-4 z-50 bg-zinc-900/90 text-white border border-blue-500/40 px-3.5 py-1.5 rounded-full shadow-2xl backdrop-blur-md flex items-center gap-2 text-xs"
        >
          <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-400" />
          <span>Recognizing text from document... {Math.round(ocrProgress * 100)}%</span>
        </div>
      )}

      {/* Floating Canvas Transform Viewport */}
      <div
        id="mu-canvas-viewport"
        style={{
          transform: `translate(${panOffset.x}px, ${panOffset.y}px)`,
        }}
        className="transition-transform duration-75 ease-out relative"
      >
        <div
          id="mu-page-artboard"
          style={{
            width: `${pageWidth * zoom}px`,
            height: `${pageHeight * zoom}px`,
          }}
          className="relative bg-white shadow-2xl rounded-xs ring-1 ring-black/5"
        >
          {/* Base PDF Canvas Layer */}
          <canvas
            ref={pdfCanvasRef}
            id="pdf-render-canvas"
            className="absolute inset-0 w-full h-full pointer-events-none"
          />

          {/* Interactive OCR Detected Word Blocks Layer */}
          {ocrBlocks.length > 0 && activeTool === 'text-select' && (
            <div className="absolute inset-0 pointer-events-none z-20">
              {ocrBlocks.map((block) => (
                <div
                  key={block.id}
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedOcrText({
                      text: block.text,
                      x: block.x,
                      y: block.y,
                      width: block.width,
                      height: block.height,
                    });
                  }}
                  style={{
                    left: `${block.x * zoom}px`,
                    top: `${block.y * zoom}px`,
                    width: `${block.width * zoom}px`,
                    height: `${block.height * zoom}px`,
                  }}
                  className="absolute pointer-events-auto cursor-pointer rounded-xs bg-blue-500/10 hover:bg-blue-500/30 border border-blue-500/30 transition-colors"
                  title="Click to copy recognized text"
                />
              ))}
            </div>
          )}

          {/* Interactive Text Regions for Direct Replacement / Selection */}
          <div className="absolute inset-0 pointer-events-none z-10">
            {detectedTextRegions.map((region) => {
              const isOverridden = annotations.some(
                (a) => a.type === 'text' && (a as TextAnnotation).isOverride && Math.abs(a.x - region.x) < 5 && Math.abs(a.y - region.y) < 5
              );
              if (isOverridden) return null;

              return (
                <div
                  key={region.id}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleSelectDetectedText(region);
                  }}
                  style={{
                    left: `${region.x * zoom}px`,
                    top: `${region.y * zoom}px`,
                    width: `${region.width * zoom}px`,
                    height: `${region.height * zoom}px`,
                  }}
                  className={`absolute pointer-events-auto cursor-pointer transition-all rounded-xs ${
                    activeTool === 'text-select' 
                      ? 'hover:bg-blue-500/20 hover:ring-1 hover:ring-blue-500' 
                      : 'hover:bg-amber-400/20 hover:ring-1 hover:ring-amber-500/50'
                  }`}
                  title={activeTool === 'text-select' ? 'Click to select and copy text' : 'Click to edit and replace text directly'}
                />
              );
            })}
          </div>

          {/* HTML Overlay Annotations (Text, Sticky Notes) */}
          <div className="absolute inset-0 pointer-events-none z-20">
            {annotations.map((annot) => {
              const isSelected = selectedAnnotationId === annot.id;
              const isEditing = editingTextId === annot.id;

              // Render Text Annotation
              if (annot.type === 'text') {
                const textAnnot = annot as TextAnnotation;
                return (
                  <div
                    key={annot.id}
                    id={`annot-${annot.id}`}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      if (activeTool === 'eraser') {
                        onDeleteAnnotation(annot.id);
                        return;
                      }
                      onSelectAnnotation(annot.id);
                      if (activeTool === 'select') {
                        setIsDraggingObject(true);
                        setDragStartPoint(getPdfCoordinates(e.clientX, e.clientY));
                        setOriginalAnnotPos({
                          x: annot.x,
                          y: annot.y,
                          width: annot.width,
                          height: annot.height,
                        });
                      }
                    }}
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectAnnotation(annot.id);
                      if (activeTool === 'text' || activeTool === 'select') {
                        setEditingTextId(annot.id);
                      }
                    }}
                    onDoubleClick={(e) => {
                      e.stopPropagation();
                      setEditingTextId(annot.id);
                    }}
                    style={{
                      left: `${annot.x * zoom}px`,
                      top: `${annot.y * zoom}px`,
                      width: `${annot.width * zoom}px`,
                      minHeight: `${annot.height * zoom}px`,
                      color: textAnnot.color,
                      fontSize: `${textAnnot.fontSize * zoom}px`,
                      fontFamily: 
                        textAnnot.fontFamily === 'serif' ? 'Playfair Display, Georgia, serif' :
                        textAnnot.fontFamily === 'mono' ? 'JetBrains Mono, monospace' :
                        textAnnot.fontFamily === 'display' ? 'Syne, sans-serif' : 'Plus Jakarta Sans, sans-serif',
                      fontWeight: textAnnot.fontWeight === 'bold' ? 700 : textAnnot.fontWeight === '600' ? 600 : 400,
                      fontStyle: textAnnot.fontStyle,
                      textAlign: textAnnot.textAlign,
                      textDecoration: textAnnot.underline ? 'underline' : 'none',
                    }}
                    className={`absolute pointer-events-auto cursor-move flex items-center transition-all ${
                      textAnnot.isOverride ? 'bg-white shadow-2xs' : ''
                    } ${isSelected ? 'ring-2 ring-blue-500 rounded-sm z-30' : 'hover:ring-1 hover:ring-zinc-400'} ${
                      activeTool === 'eraser' ? 'hover:ring-2 hover:ring-red-500 cursor-pointer' : ''
                    }`}
                  >
                    {isEditing ? (
                      <textarea
                        autoFocus
                        rows={Math.max(1, textAnnot.text.split('\n').length)}
                        value={textAnnot.text}
                        placeholder="Type text here..."
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={(e) => e.stopPropagation()}
                        onFocus={(e) => {
                          if (textAnnot.text === 'Click and type text' || textAnnot.text === 'Type text here') {
                            e.target.select();
                          }
                        }}
                        onChange={(e) => {
                          const val = e.target.value;
                          const lines = val.split('\n');
                          const longestLine = lines.reduce((max, l) => Math.max(max, l.length), 0);
                          const computedWidth = Math.max(120, Math.min(pageWidth - textAnnot.x, (longestLine + 4) * (textAnnot.fontSize * 0.65)));
                          const computedHeight = Math.max(32, lines.length * (textAnnot.fontSize * 1.35) + 8);
                          
                          onUpdateAnnotation({
                            ...textAnnot,
                            text: val,
                            width: computedWidth,
                            height: computedHeight,
                          });
                        }}
                        onBlur={() => {
                          if (!textAnnot.text.trim()) {
                            onUpdateAnnotation({ ...textAnnot, text: 'Click to edit text' });
                          }
                          setEditingTextId(null);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Escape') {
                            setEditingTextId(null);
                          }
                        }}
                        className="w-full h-full bg-white/95 dark:bg-zinc-900/95 border border-blue-500 rounded p-1 outline-none resize-none font-inherit text-inherit leading-tight shadow-md"
                      />
                    ) : (
                      <div className="w-full whitespace-pre-wrap break-words select-text p-0.5 leading-tight">
                        {textAnnot.text || 'Click to edit text'}
                      </div>
                    )}
                  </div>
                );
              }

              // Render Sticky Note
              if (annot.type === 'sticky') {
                const stickyAnnot = annot as StickyNoteAnnotation;
                const themeColors: Record<StickyColorTheme, { bg: string; border: string; header: string }> = {
                  'warm-paper': { bg: 'bg-[#FEF9C3]', border: 'border-yellow-300', header: 'bg-yellow-200/80' },
                  'soft-amber': { bg: 'bg-[#FEF08A]', border: 'border-yellow-400', header: 'bg-yellow-300/80' },
                  'muted-coral': { bg: 'bg-[#FFEDD5]', border: 'border-orange-300', header: 'bg-orange-200/80' },
                  'pale-lavender': { bg: 'bg-[#F3E8FF]', border: 'border-purple-300', header: 'bg-purple-200/80' },
                  'soft-mint': { bg: 'bg-[#DCFCE7]', border: 'border-emerald-300', header: 'bg-emerald-200/80' },
                  'cool-blue': { bg: 'bg-[#E0F2FE]', border: 'border-sky-300', header: 'bg-sky-200/80' },
                };

                const colors = themeColors[stickyAnnot.colorTheme] || themeColors['warm-paper'];

                return (
                  <div
                    key={annot.id}
                    id={`annot-${annot.id}`}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      if (activeTool === 'eraser') {
                        onDeleteAnnotation(annot.id);
                        return;
                      }
                      onSelectAnnotation(annot.id);
                      if (activeTool === 'select') {
                        setIsDraggingObject(true);
                        setDragStartPoint(getPdfCoordinates(e.clientX, e.clientY));
                        setOriginalAnnotPos({
                          x: annot.x,
                          y: annot.y,
                          width: annot.width,
                          height: annot.height,
                        });
                      }
                    }}
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectAnnotation(annot.id);
                    }}
                    onDoubleClick={(e) => {
                      e.stopPropagation();
                      setEditingTextId(annot.id);
                    }}
                    style={{
                      left: `${annot.x * zoom}px`,
                      top: `${annot.y * zoom}px`,
                      width: `${annot.width * zoom}px`,
                      minHeight: `${annot.height * zoom}px`,
                    }}
                    className={`absolute pointer-events-auto cursor-move rounded-xl border ${colors.bg} ${colors.border} sticky-note-shadow transition-all flex flex-col overflow-hidden ${
                      isSelected ? 'ring-2 ring-zinc-900 dark:ring-white z-30 scale-102' : 'hover:shadow-lg'
                    } ${activeTool === 'eraser' ? 'hover:ring-2 hover:ring-red-500 cursor-pointer' : ''}`}
                  >
                    <div className={`h-4 w-full ${colors.header} shrink-0 flex items-center justify-between px-2 cursor-grab`}>
                      <div className="w-1.5 h-1.5 rounded-full bg-black/20" />
                    </div>

                    <div className="p-3 flex-1 flex flex-col">
                      {isEditing ? (
                        <textarea
                          autoFocus
                          value={stickyAnnot.text}
                          onPointerDown={(e) => e.stopPropagation()}
                          onClick={(e) => e.stopPropagation()}
                          onFocus={(e) => {
                            if (stickyAnnot.text === 'New thought...') {
                              e.target.select();
                            }
                          }}
                          onChange={(e) => onUpdateAnnotation({ ...stickyAnnot, text: e.target.value })}
                          onBlur={() => setEditingTextId(null)}
                          className="w-full h-full bg-transparent border-none resize-none focus:outline-none text-zinc-900 leading-relaxed font-sans"
                          style={{ fontSize: `${stickyAnnot.fontSize * zoom}px` }}
                        />
                      ) : (
                        <div 
                          className="text-zinc-900 whitespace-pre-wrap leading-relaxed select-text font-sans"
                          style={{ fontSize: `${stickyAnnot.fontSize * zoom}px` }}
                        >
                          {stickyAnnot.text}
                        </div>
                      )}
                    </div>
                  </div>
                );
              }

              return null;
            })}
          </div>

          {/* Active Freehand Drawing Canvas Overlay */}
          <canvas
            ref={overlayCanvasRef}
            id="pdf-overlay-canvas"
            className="absolute inset-0 pointer-events-none"
          />

          {/* OCR Recognized Text Floating Bubble Modal */}
          {selectedOcrText && (
            <div
              id="mu-ocr-selection-popover"
              style={{
                left: `${Math.max(10, Math.min(pageWidth * zoom - 320, selectedOcrText.x * zoom))}px`,
                top: `${Math.max(10, selectedOcrText.y * zoom - 80)}px`,
              }}
              className="absolute z-50 bg-zinc-900/95 text-white border border-zinc-700 rounded-2xl shadow-2xl p-3 max-w-sm backdrop-blur-md flex flex-col gap-2 pointer-events-auto animate-in fade-in zoom-in-95 duration-150"
            >
              <div className="flex items-center justify-between gap-2 border-b border-zinc-800 pb-1.5">
                <span className="text-[11px] font-semibold text-blue-400 flex items-center gap-1">
                  <ScanText className="w-3.5 h-3.5" />
                  Recognized Text
                </span>
                <button
                  onClick={() => setSelectedOcrText(null)}
                  className="p-0.5 text-zinc-400 hover:text-white rounded"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              <p className="text-xs text-zinc-200 font-sans max-h-24 overflow-y-auto leading-relaxed select-text bg-black/40 p-2 rounded-lg border border-zinc-800/80">
                {selectedOcrText.text}
              </p>

              <div className="flex items-center gap-2 pt-1">
                <button
                  onClick={() => handleCopyText(selectedOcrText.text)}
                  className="flex-1 py-1.5 px-3 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-medium text-xs flex items-center justify-center gap-1.5 shadow-sm transition-colors"
                >
                  {copiedNotification ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-300" />
                      <span>Copied!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy Text</span>
                    </>
                  )}
                </button>

                <button
                  onClick={() => handleConvertOcrToAnnotation(selectedOcrText.text, selectedOcrText.x, selectedOcrText.y)}
                  className="py-1.5 px-3 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-medium flex items-center gap-1.5 transition-colors"
                  title="Insert as editable text layer"
                >
                  <PlusCircle className="w-3.5 h-3.5 text-zinc-400" />
                  <span>Insert Note</span>
                </button>
              </div>
            </div>
          )}

          {/* Selection Box Handles & Quick Action Controls */}
          {selectedAnnotation && selectedAnnotation.type !== 'drawing' && (
            <div
              style={{
                left: `${selectedAnnotation.x * zoom}px`,
                top: `${selectedAnnotation.y * zoom}px`,
                width: `${selectedAnnotation.width * zoom}px`,
                height: `${selectedAnnotation.height * zoom}px`,
              }}
              className="absolute pointer-events-none border border-blue-500 dark:border-blue-400 z-40"
            >
              {/* Bottom Right Resize Handle */}
              <div
                onPointerDown={(e) => {
                  e.stopPropagation();
                  setIsResizing('br');
                  setDragStartPoint(getPdfCoordinates(e.clientX, e.clientY));
                  setOriginalAnnotPos({
                    x: selectedAnnotation.x,
                    y: selectedAnnotation.y,
                    width: selectedAnnotation.width,
                    height: selectedAnnotation.height,
                  });
                }}
                className="absolute -bottom-1.5 -right-1.5 w-3.5 h-3.5 bg-blue-600 dark:bg-blue-400 border-2 border-white rounded-xs cursor-nwse-resize pointer-events-auto shadow-sm"
              />

              {/* Floating Quick Action Mini-Toolbar */}
              <div 
                className="absolute -top-10 left-1/2 -translate-x-1/2 bg-zinc-900 text-white rounded-lg px-2 py-1 flex items-center gap-1.5 shadow-xl pointer-events-auto text-xs z-50 whitespace-nowrap"
              >
                {selectedAnnotation.type === 'text' || selectedAnnotation.type === 'sticky' ? (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setEditingTextId(selectedAnnotation.id);
                    }}
                    title="Edit Text"
                    className="p-1 rounded hover:bg-zinc-800 text-zinc-300 hover:text-white"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                ) : null}

                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onDuplicateAnnotation(selectedAnnotation);
                  }}
                  title="Duplicate"
                  className="p-1 rounded hover:bg-zinc-800 text-zinc-300 hover:text-white"
                >
                  <Copy className="w-3.5 h-3.5" />
                </button>

                <div className="w-[1px] h-3 bg-zinc-700 mx-0.5" />

                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onDeleteAnnotation(selectedAnnotation.id);
                  }}
                  title="Delete"
                  className="p-1 rounded hover:bg-red-900/60 text-red-400 hover:text-red-300"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

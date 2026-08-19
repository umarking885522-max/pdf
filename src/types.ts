export type ToolType = 
  | 'select' 
  | 'hand' 
  | 'text-select'
  | 'text' 
  | 'pen' 
  | 'highlight' 
  | 'shape' 
  | 'sticky' 
  | 'eraser';

export type ShapeType = 'rectangle' | 'rounded-rect' | 'circle' | 'line' | 'arrow';

export type StickyColorTheme = 
  | 'warm-paper'
  | 'soft-amber'
  | 'muted-coral'
  | 'pale-lavender'
  | 'soft-mint'
  | 'cool-blue';

export interface BaseAnnotation {
  id: string;
  pageIndex: number;
  x: number; // in PDF points (relative to original page width/height)
  y: number; // in PDF points
  width: number;
  height: number;
  rotation?: number;
  opacity: number;
  zIndex: number;
}

export interface TextAnnotation extends BaseAnnotation {
  type: 'text';
  text: string;
  fontSize: number;
  fontFamily: 'sans' | 'serif' | 'mono' | 'display';
  fontWeight: 'normal' | 'bold' | '600';
  fontStyle: 'normal' | 'italic';
  color: string;
  textAlign: 'left' | 'center' | 'right';
  underline?: boolean;
  strike?: boolean;
  isOverride?: boolean; // Replaces existing PDF text
  originalText?: string;
}

export interface Point {
  x: number;
  y: number;
}

export interface DrawingAnnotation extends BaseAnnotation {
  type: 'drawing';
  points: Point[];
  strokeColor: string;
  strokeWidth: number;
  isHighlight?: boolean;
  smoothing?: boolean;
}

export interface ShapeAnnotation extends BaseAnnotation {
  type: 'shape';
  shapeType: ShapeType;
  strokeColor: string;
  strokeWidth: number;
  fillColor: string; // 'transparent' or color hex
  lineStyle?: 'solid' | 'dashed';
}

export interface StickyNoteAnnotation extends BaseAnnotation {
  type: 'sticky';
  text: string;
  colorTheme: StickyColorTheme;
  fontSize: number;
  textColor: string;
}

export type Annotation = 
  | TextAnnotation 
  | DrawingAnnotation 
  | ShapeAnnotation 
  | StickyNoteAnnotation;

export interface PageMetadata {
  pageIndex: number; // 0-based index in current document
  originalPageIndex: number; // original page index in source PDF (-1 if blank/added)
  width: number; // in PDF points (usually ~595 for A4 / ~612 for US Letter)
  height: number; // in PDF points (usually ~842 for A4 / ~792 for US Letter)
  rotation: number; // 0, 90, 180, 270
  isCustomAdded?: boolean;
}

export interface DetectedTextRegion {
  id: string;
  pageIndex: number;
  text: string;
  x: number;
  y: number;
  width: number;
  height: number;
  fontSize: number;
  fontFamily?: string;
  isOcr?: boolean;
}

export interface OcrTextBlock {
  id: string;
  text: string;
  confidence: number;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface HistorySnapshot {
  annotations: Record<number, Annotation[]>;
  pages: PageMetadata[];
  activePageIndex: number;
  timestamp: number;
  description: string;
}

export interface DocumentState {
  fileName: string;
  pdfBytes: Uint8Array | null;
  pages: PageMetadata[];
  activePageIndex: number;
  zoom: number;
  annotations: Record<number, Annotation[]>;
  selectedAnnotationId: string | null;
  activeTool: ToolType;
  shapeType: ShapeType;
}

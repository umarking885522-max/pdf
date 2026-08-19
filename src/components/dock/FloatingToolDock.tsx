import React from 'react';
import { 
  MousePointer2, 
  Hand, 
  ScanText,
  Type, 
  PenTool, 
  Highlighter, 
  Square, 
  Circle, 
  ArrowUpRight, 
  Minus, 
  StickyNote, 
  Eraser, 
  Bold, 
  Italic, 
  Underline as UnderlineIcon, 
  AlignLeft, 
  AlignCenter, 
  AlignRight,
  Loader2,
  Sparkles
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { ToolType, ShapeType, StickyColorTheme } from '../../types';

interface FloatingToolDockProps {
  activeTool: ToolType;
  onSelectTool: (tool: ToolType) => void;
  // Text Options
  textColor: string;
  onTextColorChange: (color: string) => void;
  fontSize: number;
  onFontSizeChange: (size: number) => void;
  fontFamily: 'sans' | 'serif' | 'mono' | 'display';
  onFontFamilyChange: (family: 'sans' | 'serif' | 'mono' | 'display') => void;
  fontWeight: 'normal' | 'bold' | '600';
  onFontWeightChange: (weight: 'normal' | 'bold' | '600') => void;
  fontStyle: 'normal' | 'italic';
  onFontStyleChange: (style: 'normal' | 'italic') => void;
  textAlign: 'left' | 'center' | 'right';
  onTextAlignChange: (align: 'left' | 'center' | 'right') => void;
  textUnderline: boolean;
  onTextUnderlineChange: (underline: boolean) => void;
  // Pen Options
  penColor: string;
  onPenColorChange: (color: string) => void;
  penWidth: number;
  onPenWidthChange: (width: number) => void;
  // Highlight Options
  highlightColor: string;
  onHighlightColorChange: (color: string) => void;
  highlightWidth: number;
  onHighlightWidthChange: (width: number) => void;
  // Shape Options
  shapeType: ShapeType;
  onShapeTypeChange: (type: ShapeType) => void;
  shapeStrokeColor: string;
  onShapeStrokeColorChange: (color: string) => void;
  shapeFillColor: string;
  onShapeFillColorChange: (color: string) => void;
  shapeStrokeWidth: number;
  onShapeStrokeWidthChange: (width: number) => void;
  // Sticky Options
  stickyTheme: StickyColorTheme;
  onStickyThemeChange: (theme: StickyColorTheme) => void;
  // OCR Text Selection
  onRunPageOcr?: () => void;
  isOcrRunning?: boolean;
  ocrProgress?: number;
}

const PALETTE_COLORS = [
  '#18181B', // Charcoal black
  '#475569', // Slate
  '#2563EB', // Blue
  '#DC2626', // Crimson
  '#16A34A', // Emerald
  '#9333EA', // Purple
  '#D97706', // Amber
];

const HIGHLIGHT_PALETTE = [
  '#FEF08A', // Pastel Yellow
  '#BBF7D0', // Pastel Mint
  '#FED7AA', // Pastel Peach
  '#BAE6FD', // Pastel Sky
  '#E9D5FF', // Pastel Lavender
];

const STICKY_THEMES: { id: StickyColorTheme; label: string; bg: string; ring: string }[] = [
  { id: 'warm-paper', label: 'Warm Paper', bg: 'bg-[#FEF9C3]', ring: 'ring-amber-300' },
  { id: 'soft-amber', label: 'Amber', bg: 'bg-[#FEF08A]', ring: 'ring-yellow-400' },
  { id: 'muted-coral', label: 'Coral', bg: 'bg-[#FFEDD5]', ring: 'ring-orange-300' },
  { id: 'pale-lavender', label: 'Lavender', bg: 'bg-[#F3E8FF]', ring: 'ring-purple-300' },
  { id: 'soft-mint', label: 'Mint', bg: 'bg-[#DCFCE7]', ring: 'ring-emerald-300' },
  { id: 'cool-blue', label: 'Ice Blue', bg: 'bg-[#E0F2FE]', ring: 'ring-sky-300' },
];

export const FloatingToolDock: React.FC<FloatingToolDockProps> = ({
  activeTool,
  onSelectTool,
  textColor,
  onTextColorChange,
  fontSize,
  onFontSizeChange,
  fontFamily,
  onFontFamilyChange,
  fontWeight,
  onFontWeightChange,
  fontStyle,
  onFontStyleChange,
  textAlign,
  onTextAlignChange,
  textUnderline,
  onTextUnderlineChange,
  penColor,
  onPenColorChange,
  penWidth,
  onPenWidthChange,
  highlightColor,
  onHighlightColorChange,
  highlightWidth,
  onHighlightWidthChange,
  shapeType,
  onShapeTypeChange,
  shapeStrokeColor,
  onShapeStrokeColorChange,
  shapeFillColor,
  onShapeFillColorChange,
  shapeStrokeWidth,
  onShapeStrokeWidthChange,
  stickyTheme,
  onStickyThemeChange,
  onRunPageOcr,
  isOcrRunning = false,
  ocrProgress = 0,
}) => {
  const tools: { id: ToolType; label: string; icon: React.ReactNode; shortcut: string }[] = [
    { id: 'select', label: 'Select', icon: <MousePointer2 className="w-4 h-4" />, shortcut: 'V' },
    { id: 'hand', label: 'Hand / Pan', icon: <Hand className="w-4 h-4" />, shortcut: 'H' },
    { id: 'text-select', label: 'Text Selection (OCR)', icon: <ScanText className="w-4 h-4 text-blue-400" />, shortcut: 'O' },
    { id: 'text', label: 'Add Text', icon: <Type className="w-4 h-4" />, shortcut: 'T' },
    { id: 'pen', label: 'Pen', icon: <PenTool className="w-4 h-4" />, shortcut: 'P' },
    { id: 'highlight', label: 'Highlight', icon: <Highlighter className="w-4 h-4" />, shortcut: 'Y' },
    { id: 'shape', label: 'Shape', icon: <Square className="w-4 h-4" />, shortcut: 'S' },
    { id: 'sticky', label: 'Sticky Note', icon: <StickyNote className="w-4 h-4" />, shortcut: 'N' },
    { id: 'eraser', label: 'Eraser', icon: <Eraser className="w-4 h-4" />, shortcut: 'E' },
  ];

  const showContextBar = activeTool !== 'select' && activeTool !== 'hand';

  return (
    <div 
      id="mu-floating-tool-dock"
      className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40 flex flex-col items-center gap-2 select-none pointer-events-none"
    >
      {/* Contextual Properties Bar (Pops up directly above the active tool) */}
      <AnimatePresence>
        {showContextBar && (
          <motion.div
            initial={{ opacity: 0, y: 10, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.95 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="pointer-events-auto bg-white/95 dark:bg-[#18181B]/95 backdrop-blur-md border border-stone-200/90 dark:border-zinc-800/90 rounded-2xl shadow-xl p-2 flex items-center gap-3 text-xs"
          >
            {/* Text Selection (OCR) Context Controls */}
            {activeTool === 'text-select' && (
              <div className="flex items-center gap-2.5">
                <span className="font-semibold text-zinc-800 dark:text-zinc-200 flex items-center gap-1.5">
                  <ScanText className="w-3.5 h-3.5 text-blue-500" />
                  Text Selection
                </span>

                <button
                  id="btn-run-page-ocr"
                  onClick={onRunPageOcr}
                  disabled={isOcrRunning}
                  className="py-1 px-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-medium flex items-center gap-1.5 shadow-xs transition-colors"
                >
                  {isOcrRunning ? (
                    <>
                      <Loader2 className="w-3 h-3 animate-spin" />
                      <span>Scanning ({Math.round(ocrProgress * 100)}%)…</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-3 h-3 text-amber-300" />
                      <span>Recognize Full Page</span>
                    </>
                  )}
                </button>

                <span className="text-[11px] text-zinc-400 font-mono hidden md:inline">
                  (Drag a box over any scanned image area to OCR & copy text)
                </span>
              </div>
            )}

            {/* Text Context Controls */}
            {activeTool === 'text' && (
              <div className="flex items-center gap-2">
                <select
                  value={fontFamily}
                  onChange={(e) => onFontFamilyChange(e.target.value as any)}
                  className="py-1 px-2 rounded-lg bg-stone-100 dark:bg-zinc-800 border-none text-zinc-800 dark:text-zinc-200 text-xs font-medium focus:ring-1 focus:ring-zinc-500"
                >
                  <option value="sans">Sans (Plus Jakarta)</option>
                  <option value="serif">Serif (Editorial)</option>
                  <option value="mono">Mono (Code)</option>
                  <option value="display">Display (Syne)</option>
                </select>

                <select
                  value={fontSize}
                  onChange={(e) => onFontSizeChange(Number(e.target.value))}
                  className="py-1 px-1.5 rounded-lg bg-stone-100 dark:bg-zinc-800 border-none text-zinc-800 dark:text-zinc-200 text-xs font-mono font-medium focus:ring-1 focus:ring-zinc-500"
                >
                  {[10, 12, 14, 16, 18, 20, 24, 32, 40, 48].map((s) => (
                    <option key={s} value={s}>{s}px</option>
                  ))}
                </select>

                <div className="flex items-center bg-stone-100 dark:bg-zinc-800 rounded-lg p-0.5">
                  <button
                    onClick={() => onFontWeightChange(fontWeight === 'bold' ? 'normal' : 'bold')}
                    className={`p-1.5 rounded-md transition-colors ${fontWeight === 'bold' ? 'bg-white dark:bg-zinc-700 shadow-2xs font-bold text-black dark:text-white' : 'text-zinc-600 dark:text-zinc-400'}`}
                    title="Bold"
                  >
                    <Bold className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => onFontStyleChange(fontStyle === 'italic' ? 'normal' : 'italic')}
                    className={`p-1.5 rounded-md transition-colors ${fontStyle === 'italic' ? 'bg-white dark:bg-zinc-700 shadow-2xs text-black dark:text-white' : 'text-zinc-600 dark:text-zinc-400'}`}
                    title="Italic"
                  >
                    <Italic className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => onTextUnderlineChange(!textUnderline)}
                    className={`p-1.5 rounded-md transition-colors ${textUnderline ? 'bg-white dark:bg-zinc-700 shadow-2xs text-black dark:text-white' : 'text-zinc-600 dark:text-zinc-400'}`}
                    title="Underline"
                  >
                    <UnderlineIcon className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="flex items-center bg-stone-100 dark:bg-zinc-800 rounded-lg p-0.5">
                  <button
                    onClick={() => onTextAlignChange('left')}
                    className={`p-1.5 rounded-md transition-colors ${textAlign === 'left' ? 'bg-white dark:bg-zinc-700 shadow-2xs text-black dark:text-white' : 'text-zinc-600 dark:text-zinc-400'}`}
                  >
                    <AlignLeft className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => onTextAlignChange('center')}
                    className={`p-1.5 rounded-md transition-colors ${textAlign === 'center' ? 'bg-white dark:bg-zinc-700 shadow-2xs text-black dark:text-white' : 'text-zinc-600 dark:text-zinc-400'}`}
                  >
                    <AlignCenter className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => onTextAlignChange('right')}
                    className={`p-1.5 rounded-md transition-colors ${textAlign === 'right' ? 'bg-white dark:bg-zinc-700 shadow-2xs text-black dark:text-white' : 'text-zinc-600 dark:text-zinc-400'}`}
                  >
                    <AlignRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="flex items-center gap-1 pl-1 border-l border-stone-200 dark:border-zinc-800">
                  {PALETTE_COLORS.map((c) => (
                    <button
                      key={c}
                      onClick={() => onTextColorChange(c)}
                      style={{ backgroundColor: c }}
                      className={`w-5 h-5 rounded-full transition-transform ${textColor === c ? 'scale-115 ring-2 ring-zinc-900 dark:ring-white ring-offset-1 dark:ring-offset-zinc-900' : 'hover:scale-110'}`}
                    />
                  ))}
                </div>
              </div>
            )}

            {/* Pen Context Controls */}
            {activeTool === 'pen' && (
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-1.5 bg-stone-100 dark:bg-zinc-800 p-1 rounded-xl">
                  {[1, 2, 4, 8, 14].map((w) => (
                    <button
                      key={w}
                      onClick={() => onPenWidthChange(w)}
                      className={`w-6 h-6 rounded-lg flex items-center justify-center transition-all ${penWidth === w ? 'bg-white dark:bg-zinc-700 shadow-xs' : 'text-zinc-500'}`}
                    >
                      <div 
                        style={{ width: `${Math.min(16, w * 1.5 + 2)}px`, height: `${Math.min(16, w * 1.5 + 2)}px` }}
                        className="rounded-full bg-zinc-900 dark:bg-white"
                      />
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-1">
                  {PALETTE_COLORS.map((c) => (
                    <button
                      key={c}
                      onClick={() => onPenColorChange(c)}
                      style={{ backgroundColor: c }}
                      className={`w-5 h-5 rounded-full transition-transform ${penColor === c ? 'scale-115 ring-2 ring-zinc-900 dark:ring-white ring-offset-1' : 'hover:scale-110'}`}
                    />
                  ))}
                </div>
              </div>
            )}

            {/* Highlight Context Controls */}
            {activeTool === 'highlight' && (
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-1.5 bg-stone-100 dark:bg-zinc-800 p-1 rounded-xl">
                  {[10, 16, 24, 32].map((w) => (
                    <button
                      key={w}
                      onClick={() => onHighlightWidthChange(w)}
                      className={`px-2 py-0.5 rounded-lg text-xs font-mono font-medium transition-all ${highlightWidth === w ? 'bg-white dark:bg-zinc-700 shadow-xs text-black dark:text-white' : 'text-zinc-500'}`}
                    >
                      {w}px
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-1.5">
                  {HIGHLIGHT_PALETTE.map((c) => (
                    <button
                      key={c}
                      onClick={() => onHighlightColorChange(c)}
                      style={{ backgroundColor: c }}
                      className={`w-5 h-5 rounded-md border border-black/10 transition-transform ${highlightColor === c ? 'scale-115 ring-2 ring-zinc-900 dark:ring-white ring-offset-1' : 'hover:scale-110'}`}
                    />
                  ))}
                </div>
              </div>
            )}

            {/* Shape Context Controls */}
            {activeTool === 'shape' && (
              <div className="flex items-center gap-2">
                <div className="flex items-center bg-stone-100 dark:bg-zinc-800 rounded-lg p-0.5">
                  <button
                    onClick={() => onShapeTypeChange('rectangle')}
                    className={`p-1.5 rounded-md transition-colors ${shapeType === 'rectangle' ? 'bg-white dark:bg-zinc-700 shadow-2xs text-black dark:text-white' : 'text-zinc-500'}`}
                    title="Rectangle"
                  >
                    <Square className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => onShapeTypeChange('circle')}
                    className={`p-1.5 rounded-md transition-colors ${shapeType === 'circle' ? 'bg-white dark:bg-zinc-700 shadow-2xs text-black dark:text-white' : 'text-zinc-500'}`}
                    title="Circle"
                  >
                    <Circle className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => onShapeTypeChange('arrow')}
                    className={`p-1.5 rounded-md transition-colors ${shapeType === 'arrow' ? 'bg-white dark:bg-zinc-700 shadow-2xs text-black dark:text-white' : 'text-zinc-500'}`}
                    title="Arrow"
                  >
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => onShapeTypeChange('line')}
                    className={`p-1.5 rounded-md transition-colors ${shapeType === 'line' ? 'bg-white dark:bg-zinc-700 shadow-2xs text-black dark:text-white' : 'text-zinc-500'}`}
                    title="Line"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                </div>

                <select
                  value={shapeStrokeWidth}
                  onChange={(e) => onShapeStrokeWidthChange(Number(e.target.value))}
                  className="py-1 px-2 rounded-lg bg-stone-100 dark:bg-zinc-800 border-none text-zinc-800 dark:text-zinc-200 text-xs font-mono font-medium"
                >
                  <option value={1}>1px</option>
                  <option value={2}>2px</option>
                  <option value={4}>4px</option>
                  <option value={6}>6px</option>
                </select>

                <div className="flex items-center gap-1">
                  {PALETTE_COLORS.map((c) => (
                    <button
                      key={c}
                      onClick={() => onShapeStrokeColorChange(c)}
                      style={{ backgroundColor: c }}
                      className={`w-5 h-5 rounded-full transition-transform ${shapeStrokeColor === c ? 'scale-115 ring-2 ring-zinc-900 dark:ring-white ring-offset-1' : 'hover:scale-110'}`}
                    />
                  ))}
                </div>

                <button
                  onClick={() => onShapeFillColorChange(shapeFillColor === 'transparent' ? shapeStrokeColor + '20' : 'transparent')}
                  className={`px-2 py-1 rounded-md text-[11px] font-medium border ${shapeFillColor !== 'transparent' ? 'bg-zinc-900 text-white dark:bg-white dark:text-black' : 'border-stone-300 dark:border-zinc-700 text-zinc-600 dark:text-zinc-400'}`}
                >
                  {shapeFillColor !== 'transparent' ? 'Filled' : 'Outline'}
                </button>
              </div>
            )}

            {/* Sticky Note Context Controls */}
            {activeTool === 'sticky' && (
              <div className="flex items-center gap-3">
                <span className="text-zinc-500 text-[11px] font-medium">Palette:</span>
                <div className="flex items-center gap-1.5">
                  {STICKY_THEMES.map((theme) => (
                    <button
                      key={theme.id}
                      onClick={() => onStickyThemeChange(theme.id)}
                      title={theme.label}
                      className={`w-6 h-6 rounded-lg ${theme.bg} border border-black/10 transition-transform ${stickyTheme === theme.id ? `scale-115 ring-2 ${theme.ring} ring-offset-1` : 'hover:scale-105'}`}
                    />
                  ))}
                </div>
                <span className="text-[11px] text-zinc-400 font-mono hidden sm:inline">
                  (Click anywhere to place)
                </span>
              </div>
            )}

            {/* Eraser Context Controls */}
            {activeTool === 'eraser' && (
              <div className="flex items-center gap-2 text-xs">
                <span className="font-semibold text-zinc-700 dark:text-zinc-300 flex items-center gap-1">
                  <Eraser className="w-3.5 h-3.5 text-red-500" />
                  Stroke Eraser
                </span>
                <span className="text-[11px] text-zinc-500 font-mono">
                  (Click or drag across any stroke to selectively remove it)
                </span>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Spatial Tool Dock Container */}
      <div 
        id="mu-dock-bar"
        className="pointer-events-auto bg-[#18181B]/95 dark:bg-[#202023]/95 text-white backdrop-blur-lg border border-white/10 rounded-2xl shadow-2xl p-1.5 flex items-center gap-1"
      >
        {tools.map((t) => {
          const isActive = activeTool === t.id;
          return (
            <button
              key={t.id}
              id={`tool-${t.id}`}
              onClick={() => onSelectTool(t.id)}
              className={`relative p-2.5 rounded-xl transition-all duration-150 flex items-center justify-center group ${
                isActive
                  ? 'bg-white text-zinc-900 shadow-md scale-105 font-medium'
                  : 'text-zinc-400 hover:text-white hover:bg-white/10'
              }`}
              title={`${t.label} (${t.shortcut})`}
            >
              {t.icon}
              
              {/* Tooltip on hover */}
              <span className="absolute -top-9 left-1/2 -translate-x-1/2 pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity bg-zinc-900 text-zinc-200 text-[10px] font-medium py-0.5 px-2 rounded-md whitespace-nowrap shadow-lg border border-zinc-700">
                {t.label} <span className="font-mono opacity-60">[{t.shortcut}]</span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};

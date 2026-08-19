import React, { useState, useEffect, useCallback, useRef } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import confetti from 'canvas-confetti';
import { 
  ToolType, 
  ShapeType, 
  StickyColorTheme, 
  Annotation, 
  PageMetadata, 
  HistorySnapshot 
} from './types';
import { 
  loadPdfDocument, 
  getPagesMetadata, 
  generateStarterPdf, 
  createBlankPagePdf,
  convertImageFileToPdfBytes
} from './core/pdfEngine';
import { exportModifiedPdf, exportPageAsFlattenedImage } from './core/exportEngine';
import { WelcomeScreen } from './components/onboarding/WelcomeScreen';
import { TopBar } from './components/editor/TopBar';
import { PageNavigator } from './components/sidebar/PageNavigator';
import { FloatingToolDock } from './components/dock/FloatingToolDock';
import { PdfWorkspace } from './components/canvas/PdfWorkspace';
import { DropZoneEmptyState } from './components/editor/DropZoneEmptyState';
import { CommandPalette } from './components/command/CommandPalette';
import { ShortcutsModal } from './components/modals/ShortcutsModal';
import { AlertCircle, X } from 'lucide-react';

export default function App() {
  // Application View Mode
  const [showWelcome, setShowWelcome] = useState(true);

  // Document State
  const [fileName, setFileName] = useState<string>('Welcome to MU.pdf');
  const [pdfBytes, setPdfBytes] = useState<Uint8Array | null>(null);
  const [pdfDoc, setPdfDoc] = useState<pdfjsLib.PDFDocumentProxy | null>(null);
  const [pages, setPages] = useState<PageMetadata[]>([]);
  const [activePageIndex, setActivePageIndex] = useState<number>(0);
  const [zoom, setZoom] = useState<number>(1.0);

  // Active rendered PDF canvas element reference
  const currentPdfCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // OCR state
  const [isOcrRunning, setIsOcrRunning] = useState<boolean>(false);
  const [ocrProgress, setOcrProgress] = useState<number>(0);
  const pageOcrRunnerRef = useRef<(() => Promise<void>) | null>(null);

  // Annotations State (pageIndex -> Annotation[])
  const [annotations, setAnnotations] = useState<Record<number, Annotation[]>>({});
  const [selectedAnnotationId, setSelectedAnnotationId] = useState<string | null>(null);

  // Tools & Properties State
  const [activeTool, setActiveTool] = useState<ToolType>('select');
  // Text Options
  const [textColor, setTextColor] = useState<string>('#18181B');
  const [fontSize, setFontSize] = useState<number>(14);
  const [fontFamily, setFontFamily] = useState<'sans' | 'serif' | 'mono' | 'display'>('sans');
  const [fontWeight, setFontWeight] = useState<'normal' | 'bold' | '600'>('normal');
  const [fontStyle, setFontStyle] = useState<'normal' | 'italic'>('normal');
  const [textAlign, setTextAlign] = useState<'left' | 'center' | 'right'>('left');
  const [textUnderline, setTextUnderline] = useState<boolean>(false);
  // Pen Options
  const [penColor, setPenColor] = useState<string>('#2563EB');
  const [penWidth, setPenWidth] = useState<number>(3);
  // Highlight Options
  const [highlightColor, setHighlightColor] = useState<string>('#FEF08A');
  const [highlightWidth, setHighlightWidth] = useState<number>(16);
  // Shape Options
  const [shapeType, setShapeType] = useState<ShapeType>('rectangle');
  const [shapeStrokeColor, setShapeStrokeColor] = useState<string>('#18181B');
  const [shapeFillColor, setShapeFillColor] = useState<string>('transparent');
  const [shapeStrokeWidth, setShapeStrokeWidth] = useState<number>(2);
  // Sticky Options
  const [stickyTheme, setStickyTheme] = useState<StickyColorTheme>('warm-paper');

  // History Stack
  const [historyPast, setHistoryPast] = useState<HistorySnapshot[]>([]);
  const [historyFuture, setHistoryFuture] = useState<HistorySnapshot[]>([]);

  // UI Navigation & Modals
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(true);
  const [isDarkMode, setIsDarkMode] = useState<boolean>(() => {
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
  });
  const [commandPaletteOpen, setCommandPaletteOpen] = useState<boolean>(false);
  const [shortcutsModalOpen, setShortcutsModalOpen] = useState<boolean>(false);
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [exportSuccess, setExportSuccess] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Sync Dark Mode class to documentElement
  useEffect(() => {
    if (isDarkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [isDarkMode]);

  // Push snapshot to undo history
  const pushHistorySnapshot = useCallback((description: string = 'Edit') => {
    setHistoryPast((prev) => [
      ...prev.slice(-30),
      {
        annotations: JSON.parse(JSON.stringify(annotations)),
        pages: JSON.parse(JSON.stringify(pages)),
        activePageIndex,
        timestamp: Date.now(),
        description,
      },
    ]);
    setHistoryFuture([]);
  }, [annotations, pages, activePageIndex]);

  // Load raw PDF bytes into state
  const loadPdfBytes = async (bytes: Uint8Array, name: string) => {
    try {
      const doc = await loadPdfDocument(bytes);
      const metas = await getPagesMetadata(doc);

      setPdfBytes(bytes);
      setPdfDoc(doc);
      setPages(metas);
      setFileName(name);
      setActivePageIndex(0);
      setAnnotations({});
      setSelectedAnnotationId(null);
      setHistoryPast([]);
      setHistoryFuture([]);
      setShowWelcome(false);
    } catch (error: any) {
      console.error('Failed to load PDF:', error);
      setErrorMessage('Could not open this document. The file may be damaged or unsupported.');
    }
  };

  // Open Sample Document
  const handleOpenSample = async () => {
    try {
      const sampleBytes = await generateStarterPdf();
      await loadPdfBytes(sampleBytes, 'Welcome to MU.pdf');

      setAnnotations({
        0: [
          {
            id: 'sample-sticky-1',
            type: 'sticky',
            pageIndex: 0,
            x: 390,
            y: 280,
            width: 170,
            height: 140,
            text: 'Feel free to drag me around or double click to type notes! ✨',
            colorTheme: 'soft-amber',
            fontSize: 12,
            textColor: '#18181B',
            opacity: 0.95,
            zIndex: 1,
          },
        ],
      });
    } catch (err) {
      console.error('Error generating sample:', err);
    }
  };

  // Open File from device (Supports PDFs, scans, PNG, JPG, WebP)
  const handleSelectFile = async (file: File) => {
    try {
      const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
      
      if (isPdf) {
        const buffer = await file.arrayBuffer();
        await loadPdfBytes(new Uint8Array(buffer), file.name);
      } else {
        // Image format conversion
        const convertedBytes = await convertImageFileToPdfBytes(file);
        const nameWithoutExt = file.name.replace(/\.[^/.]+$/, '');
        await loadPdfBytes(convertedBytes, `${nameWithoutExt}.pdf`);
      }
    } catch (err: any) {
      console.error('Failed to open file from device:', err);
      setErrorMessage(`Failed to open "${file.name}": ${err.message || 'File format not recognized'}`);
    }
  };

  // Create Blank Canvas
  const handleCreateBlankCanvas = async () => {
    const blankBytes = await createBlankPagePdf(595.28, 841.89);
    await loadPdfBytes(blankBytes, 'Untitled Blank Document.pdf');
  };

  // Add Annotation
  const handleAddAnnotation = (annot: Annotation) => {
    pushHistorySnapshot('Add annotation');
    setAnnotations((prev) => ({
      ...prev,
      [activePageIndex]: [...(prev[activePageIndex] || []), annot],
    }));
  };

  // Update Annotation
  const handleUpdateAnnotation = (annot: Annotation) => {
    setAnnotations((prev) => ({
      ...prev,
      [activePageIndex]: (prev[activePageIndex] || []).map((a) => (a.id === annot.id ? annot : a)),
    }));
  };

  // Delete Annotation
  const handleDeleteAnnotation = (id: string) => {
    pushHistorySnapshot('Delete annotation');
    setAnnotations((prev) => ({
      ...prev,
      [activePageIndex]: (prev[activePageIndex] || []).filter((a) => a.id !== id),
    }));
    if (selectedAnnotationId === id) {
      setSelectedAnnotationId(null);
    }
  };

  // Duplicate Annotation
  const handleDuplicateAnnotation = (annot: Annotation) => {
    pushHistorySnapshot('Duplicate annotation');
    const duplicate: Annotation = {
      ...JSON.parse(JSON.stringify(annot)),
      id: `${annot.type}-${Date.now()}`,
      x: annot.x + 20,
      y: annot.y + 20,
    };
    handleAddAnnotation(duplicate);
    setSelectedAnnotationId(duplicate.id);
  };

  // Central Undo
  const handleUndo = () => {
    if (historyPast.length === 0) return;
    const previous = historyPast[historyPast.length - 1];
    const newPast = historyPast.slice(0, -1);

    setHistoryFuture((prev) => [
      {
        annotations: JSON.parse(JSON.stringify(annotations)),
        pages: JSON.parse(JSON.stringify(pages)),
        activePageIndex,
        timestamp: Date.now(),
        description: 'Current State',
      },
      ...prev,
    ]);

    setAnnotations(previous.annotations);
    setPages(previous.pages);
    setActivePageIndex(Math.min(previous.activePageIndex, previous.pages.length - 1));
    setHistoryPast(newPast);
    setSelectedAnnotationId(null);
  };

  // Central Redo
  const handleRedo = () => {
    if (historyFuture.length === 0) return;
    const next = historyFuture[0];
    const newFuture = historyFuture.slice(1);

    setHistoryPast((prev) => [
      ...prev,
      {
        annotations: JSON.parse(JSON.stringify(annotations)),
        pages: JSON.parse(JSON.stringify(pages)),
        activePageIndex,
        timestamp: Date.now(),
        description: 'Current State',
      },
    ]);

    setAnnotations(next.annotations);
    setPages(next.pages);
    setActivePageIndex(Math.min(next.activePageIndex, next.pages.length - 1));
    setHistoryFuture(newFuture);
    setSelectedAnnotationId(null);
  };

  // Page Operations
  const handleAddBlankPage = () => {
    pushHistorySnapshot('Add blank page');
    const newPage: PageMetadata = {
      pageIndex: pages.length,
      originalPageIndex: -1,
      width: 595.28,
      height: 841.89,
      rotation: 0,
      isCustomAdded: true,
    };
    setPages((prev) => [...prev, newPage]);
    setActivePageIndex(pages.length);
  };

  const handleDuplicatePage = (index: number) => {
    pushHistorySnapshot('Duplicate page');
    const targetPage = pages[index];
    const newPage: PageMetadata = {
      ...targetPage,
      pageIndex: pages.length,
      isCustomAdded: true,
    };
    const newPages = [...pages];
    newPages.splice(index + 1, 0, newPage);
    setPages(newPages);

    const pageAnnots = annotations[index] ? JSON.parse(JSON.stringify(annotations[index])) : [];
    setAnnotations((prev) => ({
      ...prev,
      [index + 1]: pageAnnots.map((a: Annotation) => ({ ...a, id: `${a.type}-${Date.now()}-${Math.random()}` })),
    }));

    setActivePageIndex(index + 1);
  };

  const handleDeletePage = (index: number) => {
    if (pages.length <= 1) return;
    pushHistorySnapshot('Delete page');
    const newPages = pages.filter((_, i) => i !== index);
    setPages(newPages);
    setActivePageIndex(Math.max(0, index - 1));
  };

  const handleMovePage = (fromIndex: number, toIndex: number) => {
    if (fromIndex === toIndex || toIndex < 0 || toIndex >= pages.length) return;
    pushHistorySnapshot('Reorder pages');
    const newPages = [...pages];
    const [moved] = newPages.splice(fromIndex, 1);
    newPages.splice(toIndex, 0, moved);
    setPages(newPages);

    const annotFrom = annotations[fromIndex] || [];
    const annotTo = annotations[toIndex] || [];
    setAnnotations((prev) => ({
      ...prev,
      [fromIndex]: annotTo,
      [toIndex]: annotFrom,
    }));

    setActivePageIndex(toIndex);
  };

  // Zoom Presets
  const handleFitPage = () => {
    const container = document.getElementById('mu-pdf-workspace-container');
    if (!container || pages.length === 0) return;
    const page = pages[activePageIndex] || pages[0];
    const availableHeight = container.clientHeight - 80;
    const scale = availableHeight / (page.height || 841.89);
    setZoom(Math.max(0.4, Math.min(2.5, scale)));
  };

  const handleFitWidth = () => {
    const container = document.getElementById('mu-pdf-workspace-container');
    if (!container || pages.length === 0) return;
    const page = pages[activePageIndex] || pages[0];
    const availableWidth = container.clientWidth - (sidebarOpen ? 260 : 60);
    const scale = availableWidth / (page.width || 595.28);
    setZoom(Math.max(0.4, Math.min(2.5, scale)));
  };

  // Export PDF Document
  const handleExportPdf = async () => {
    if (pages.length === 0) return;
    setIsExporting(true);
    setExportSuccess(false);

    try {
      const result = await exportModifiedPdf({
        fileName,
        sourcePdfBytes: pdfBytes,
        pages,
        annotations,
        pdfDoc,
      });

      if (result.success) {
        setIsExporting(false);
        setExportSuccess(true);

        try {
          confetti({
            particleCount: 50,
            spread: 60,
            origin: { y: 0.1, x: 0.9 },
            colors: ['#18181B', '#2563EB', '#F59E0B', '#10B981'],
          });
        } catch (e) {}

        setTimeout(() => setExportSuccess(false), 3000);
      } else {
        throw new Error(result.error);
      }
    } catch (err: any) {
      setIsExporting(false);
      setErrorMessage(err.message || 'Could not export PDF. Please try again.');
    }
  };

  // Export Active Page as Flattened Image (PNG)
  const handleExportImage = async () => {
    if (pages.length === 0) return;
    setIsExporting(true);
    setExportSuccess(false);

    try {
      const activePage = pages[activePageIndex] || pages[0];
      const result = await exportPageAsFlattenedImage({
        fileName,
        pageIndex: activePageIndex,
        pageWidth: activePage.width || 595.28,
        pageHeight: activePage.height || 841.89,
        pdfCanvas: currentPdfCanvasRef.current,
        annotations: annotations[activePageIndex] || [],
      });

      if (result.success) {
        setIsExporting(false);
        setExportSuccess(true);

        try {
          confetti({
            particleCount: 50,
            spread: 60,
            origin: { y: 0.1, x: 0.9 },
            colors: ['#10B981', '#3B82F6', '#8B5CF6'],
          });
        } catch (e) {}

        setTimeout(() => setExportSuccess(false), 3000);
      } else {
        throw new Error(result.error);
      }
    } catch (err: any) {
      setIsExporting(false);
      setErrorMessage(err.message || 'Could not export flattened image.');
    }
  };

  // Global Keyboard Shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const isInput = ['INPUT', 'TEXTAREA'].includes((e.target as HTMLElement)?.tagName);
      const isCmdOrCtrl = e.metaKey || e.ctrlKey;

      if (isCmdOrCtrl && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandPaletteOpen((prev) => !prev);
        return;
      }

      if (isCmdOrCtrl && e.key.toLowerCase() === 's') {
        e.preventDefault();
        handleExportPdf();
        return;
      }

      if (isCmdOrCtrl && !e.shiftKey && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        handleUndo();
        return;
      }

      if ((isCmdOrCtrl && e.shiftKey && e.key.toLowerCase() === 'z') || (isCmdOrCtrl && e.key.toLowerCase() === 'y')) {
        e.preventDefault();
        handleRedo();
        return;
      }

      if (isCmdOrCtrl && (e.key === '=' || e.key === '+')) {
        e.preventDefault();
        setZoom((z) => Math.min(3.0, z + 0.15));
        return;
      }
      if (isCmdOrCtrl && e.key === '-') {
        e.preventDefault();
        setZoom((z) => Math.max(0.3, z - 0.15));
        return;
      }

      if (isInput) return;

      switch (e.key.toLowerCase()) {
        case 'v':
          setActiveTool('select');
          break;
        case 'h':
          setActiveTool('hand');
          break;
        case 'o':
          setActiveTool('text-select');
          break;
        case 't':
          setActiveTool('text');
          break;
        case 'p':
          setActiveTool('pen');
          break;
        case 'y':
          setActiveTool('highlight');
          break;
        case 's':
          setActiveTool('shape');
          break;
        case 'n':
          setActiveTool('sticky');
          break;
        case 'e':
          setActiveTool('eraser');
          break;
        case 'escape':
          setSelectedAnnotationId(null);
          setActiveTool('select');
          setCommandPaletteOpen(false);
          setShortcutsModalOpen(false);
          break;
        case 'delete':
        case 'backspace':
          if (selectedAnnotationId) {
            e.preventDefault();
            handleDeleteAnnotation(selectedAnnotationId);
          }
          break;
        case '?':
          setShortcutsModalOpen(true);
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    selectedAnnotationId, 
    historyPast, 
    historyFuture, 
    fileName, 
    pdfBytes, 
    pages, 
    annotations
  ]);

  return (
    <div 
      id="mu-app-root"
      className="h-screen w-screen flex flex-col bg-[#F8F8F7] dark:bg-[#121214] text-[#1E1E20] dark:text-[#E8E8EC] overflow-hidden select-none font-sans"
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="application/pdf,.pdf,image/png,image/jpeg,image/jpg,image/webp,image/bmp"
        className="hidden"
        onChange={(e) => {
          if (e.target.files && e.target.files[0]) {
            handleSelectFile(e.target.files[0]);
          }
        }}
      />

      {showWelcome ? (
        <WelcomeScreen
          onComplete={() => setShowWelcome(false)}
          onOpenSample={handleOpenSample}
          onSelectFile={handleSelectFile}
          onCreateBlankCanvas={handleCreateBlankCanvas}
        />
      ) : (
        <div className="flex-1 flex flex-col h-full w-full overflow-hidden relative">
          <TopBar
            fileName={fileName}
            onRenameFile={setFileName}
            activePageIndex={activePageIndex}
            totalPages={pages.length}
            zoom={zoom}
            onZoomChange={setZoom}
            onFitPage={handleFitPage}
            onFitWidth={handleFitWidth}
            canUndo={historyPast.length > 0}
            canRedo={historyFuture.length > 0}
            onUndo={handleUndo}
            onRedo={handleRedo}
            sidebarOpen={sidebarOpen}
            onToggleSidebar={() => setSidebarOpen(!sidebarOpen)}
            isDarkMode={isDarkMode}
            onToggleDarkMode={() => setIsDarkMode(!isDarkMode)}
            onOpenCommandPalette={() => setCommandPaletteOpen(true)}
            onOpenShortcuts={() => setShortcutsModalOpen(true)}
            onExportPdf={handleExportPdf}
            onExportImage={handleExportImage}
            isExporting={isExporting}
            exportSuccess={exportSuccess}
            onOpenFilePicker={() => fileInputRef.current?.click()}
          />

          <div className="flex-1 flex overflow-hidden relative">
            <PageNavigator
              isOpen={sidebarOpen}
              pages={pages}
              activePageIndex={activePageIndex}
              onSelectPage={setActivePageIndex}
              onAddBlankPage={handleAddBlankPage}
              onDuplicatePage={handleDuplicatePage}
              onDeletePage={handleDeletePage}
              onMovePage={handleMovePage}
              pdfDoc={pdfDoc}
            />

            {pages.length > 0 && pages[activePageIndex] ? (
              <PdfWorkspace
                pdfDoc={pdfDoc}
                currentPageMeta={pages[activePageIndex]}
                activePageIndex={activePageIndex}
                zoom={zoom}
                activeTool={activeTool}
                textColor={textColor}
                fontSize={fontSize}
                fontFamily={fontFamily}
                fontWeight={fontWeight}
                fontStyle={fontStyle}
                textAlign={textAlign}
                textUnderline={textUnderline}
                penColor={penColor}
                penWidth={penWidth}
                highlightColor={highlightColor}
                highlightWidth={highlightWidth}
                shapeType={shapeType}
                shapeStrokeColor={shapeStrokeColor}
                shapeFillColor={shapeFillColor}
                shapeStrokeWidth={shapeStrokeWidth}
                stickyTheme={stickyTheme}
                annotations={annotations[activePageIndex] || []}
                onAddAnnotation={handleAddAnnotation}
                onUpdateAnnotation={handleUpdateAnnotation}
                onDeleteAnnotation={handleDeleteAnnotation}
                onDuplicateAnnotation={handleDuplicateAnnotation}
                selectedAnnotationId={selectedAnnotationId}
                onSelectAnnotation={setSelectedAnnotationId}
                isDarkMode={isDarkMode}
                onCanvasRef={(canvas) => {
                  currentPdfCanvasRef.current = canvas;
                }}
                onRegisterRunPageOcr={(runner) => {
                  pageOcrRunnerRef.current = runner;
                }}
                isOcrRunning={isOcrRunning}
                ocrProgress={ocrProgress}
                setIsOcrRunning={setIsOcrRunning}
                setOcrProgress={setOcrProgress}
              />
            ) : (
              <DropZoneEmptyState
                onSelectFile={handleSelectFile}
                onOpenSample={handleOpenSample}
                onCreateBlank={handleCreateBlankCanvas}
              />
            )}
          </div>

          {pages.length > 0 && (
            <FloatingToolDock
              activeTool={activeTool}
              onSelectTool={setActiveTool}
              textColor={textColor}
              onTextColorChange={setTextColor}
              fontSize={fontSize}
              onFontSizeChange={setFontSize}
              fontFamily={fontFamily}
              onFontFamilyChange={setFontFamily}
              fontWeight={fontWeight}
              onFontWeightChange={setFontWeight}
              fontStyle={fontStyle}
              onFontStyleChange={setFontStyle}
              textAlign={textAlign}
              onTextAlignChange={setTextAlign}
              textUnderline={textUnderline}
              onTextUnderlineChange={setTextUnderline}
              penColor={penColor}
              onPenColorChange={setPenColor}
              penWidth={penWidth}
              onPenWidthChange={setPenWidth}
              highlightColor={highlightColor}
              onHighlightColorChange={setHighlightColor}
              highlightWidth={highlightWidth}
              onHighlightWidthChange={setHighlightWidth}
              shapeType={shapeType}
              onShapeTypeChange={setShapeType}
              shapeStrokeColor={shapeStrokeColor}
              onShapeStrokeColorChange={setShapeStrokeColor}
              shapeFillColor={shapeFillColor}
              onShapeFillColorChange={setShapeFillColor}
              shapeStrokeWidth={shapeStrokeWidth}
              onShapeStrokeWidthChange={setShapeStrokeWidth}
              stickyTheme={stickyTheme}
              onStickyThemeChange={setStickyTheme}
              onRunPageOcr={() => {
                if (pageOcrRunnerRef.current) {
                  pageOcrRunnerRef.current();
                }
              }}
              isOcrRunning={isOcrRunning}
              ocrProgress={ocrProgress}
            />
          )}

          <CommandPalette
            isOpen={commandPaletteOpen}
            onClose={() => setCommandPaletteOpen(false)}
            onSelectTool={(tool) => {
              setActiveTool(tool);
              setCommandPaletteOpen(false);
            }}
            onAddBlankPage={handleAddBlankPage}
            onDuplicatePage={() => handleDuplicatePage(activePageIndex)}
            onDeletePage={() => handleDeletePage(activePageIndex)}
            onZoomIn={() => setZoom((z) => Math.min(3.0, z + 0.15))}
            onZoomOut={() => setZoom((z) => Math.max(0.3, z - 0.15))}
            onFitPage={handleFitPage}
            onFitWidth={handleFitWidth}
            onUndo={handleUndo}
            onRedo={handleRedo}
            onExportPdf={handleExportPdf}
            onOpenFile={() => fileInputRef.current?.click()}
            onToggleDarkMode={() => setIsDarkMode(!isDarkMode)}
            onOpenShortcuts={() => setShortcutsModalOpen(true)}
            isDarkMode={isDarkMode}
          />

          <ShortcutsModal
            isOpen={shortcutsModalOpen}
            onClose={() => setShortcutsModalOpen(false)}
          />

          {errorMessage && (
            <div 
              id="mu-error-toast"
              className="fixed top-16 right-4 z-50 max-w-sm bg-red-950/90 text-red-100 border border-red-800 rounded-xl p-3 shadow-xl backdrop-blur-md flex items-start gap-2 text-xs"
            >
              <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
              <div className="flex-1">
                <span className="font-semibold block">Error</span>
                <p>{errorMessage}</p>
              </div>
              <button
                onClick={() => setErrorMessage(null)}
                className="p-0.5 rounded hover:bg-red-900 text-red-300"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

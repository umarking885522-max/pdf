import React, { useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Plus, 
  Trash2, 
  Copy, 
  ChevronUp, 
  ChevronDown, 
  FilePlus, 
  Layers
} from 'lucide-react';
import { PageMetadata } from '../../types';
import * as pdfjsLib from 'pdfjs-dist';

interface PageNavigatorProps {
  isOpen: boolean;
  pages: PageMetadata[];
  activePageIndex: number;
  onSelectPage: (index: number) => void;
  onAddBlankPage: () => void;
  onDuplicatePage: (index: number) => void;
  onDeletePage: (index: number) => void;
  onMovePage: (fromIndex: number, toIndex: number) => void;
  pdfDoc: pdfjsLib.PDFDocumentProxy | null;
}

export const PageNavigator: React.FC<PageNavigatorProps> = ({
  isOpen,
  pages,
  activePageIndex,
  onSelectPage,
  onAddBlankPage,
  onDuplicatePage,
  onDeletePage,
  onMovePage,
  pdfDoc,
}) => {
  const thumbnailCanvasRefs = useRef<{ [key: number]: HTMLCanvasElement | null }>({});
  const activeThumbnailTasks = useRef<{ [key: number]: any }>({});

  // Render miniature thumbnails
  useEffect(() => {
    if (!pdfDoc) return;
    let isCancelled = false;

    // Cancel all previous thumbnail render tasks
    Object.values(activeThumbnailTasks.current).forEach((task: any) => {
      try {
        if (task && typeof task.cancel === 'function') {
          task.cancel();
        }
      } catch (_) {}
    });
    activeThumbnailTasks.current = {};

    pages.forEach(async (pageMeta, index) => {
      const canvas = thumbnailCanvasRefs.current[index];
      if (!canvas || isCancelled) return;

      if (pageMeta.originalPageIndex >= 0 && pageMeta.originalPageIndex < pdfDoc.numPages) {
        try {
          const page = await pdfDoc.getPage(pageMeta.originalPageIndex + 1);
          if (isCancelled) return;

          const viewport = page.getViewport({ scale: 0.22 });
          const context = canvas.getContext('2d');
          if (!context || isCancelled) return;

          canvas.width = viewport.width;
          canvas.height = viewport.height;

          const renderTask = page.render({
            canvasContext: context,
            viewport: viewport,
            canvas: canvas,
          } as any);

          activeThumbnailTasks.current[index] = renderTask;

          await renderTask.promise;
        } catch (e: any) {
          if (e?.name !== 'RenderingCancelledException' && !e?.message?.includes('cancelled')) {
            console.warn(`Failed rendering thumbnail ${index}:`, e);
          }
        } finally {
          delete activeThumbnailTasks.current[index];
        }
      } else {
        // Blank page thumbnail
        const ctx = canvas.getContext('2d');
        if (ctx) {
          canvas.width = 120;
          canvas.height = 160;
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, 120, 160);
          ctx.strokeStyle = '#E4E4E7';
          ctx.strokeRect(0, 0, 120, 160);
        }
      }
    });

    return () => {
      isCancelled = true;
      Object.values(activeThumbnailTasks.current).forEach((task: any) => {
        try {
          if (task && typeof task.cancel === 'function') {
            task.cancel();
          }
        } catch (_) {}
      });
      activeThumbnailTasks.current = {};
    };
  }, [pages, pdfDoc]);

  if (!isOpen) return null;

  return (
    <motion.aside
      id="mu-page-navigator"
      initial={{ width: 0, opacity: 0 }}
      animate={{ width: 220, opacity: 1 }}
      exit={{ width: 0, opacity: 0 }}
      transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
      className="h-full border-r border-stone-200/80 dark:border-zinc-800/80 bg-[#FAFAF9] dark:bg-[#121214] flex flex-col shrink-0 select-none z-20 overflow-hidden"
    >
      {/* Header */}
      <div className="p-3 border-b border-stone-200/80 dark:border-zinc-800/80 flex items-center justify-between">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-zinc-800 dark:text-zinc-200">
          <Layers className="w-3.5 h-3.5 text-zinc-500" />
          <span>Pages</span>
          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded-full bg-stone-200 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400">
            {pages.length}
          </span>
        </div>

        <div className="flex items-center gap-1">
          <button
            id="btn-add-blank-page"
            onClick={onAddBlankPage}
            title="Add Blank Page"
            className="p-1 rounded-md text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-stone-200/60 dark:hover:bg-zinc-800/60 transition-colors"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Pages Scroll List */}
      <div className="flex-1 overflow-y-auto p-3 space-y-3">
        {pages.map((page, index) => {
          const isActive = index === activePageIndex;
          return (
            <div
              key={`page-item-${page.pageIndex}-${index}`}
              className="group relative flex flex-col items-center"
            >
              {/* Page Number and Action Toolbar */}
              <div className="w-full flex items-center justify-between px-1 mb-1 text-[11px] text-zinc-500 dark:text-zinc-400">
                <span className={`font-mono ${isActive ? 'font-bold text-zinc-900 dark:text-zinc-100' : ''}`}>
                  {index + 1}
                </span>

                <div className="opacity-0 group-hover:opacity-100 flex items-center gap-0.5 transition-opacity">
                  {/* Move Up */}
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      if (index > 0) onMovePage(index, index - 1);
                    }}
                    disabled={index === 0}
                    title="Move Page Up"
                    className="p-0.5 rounded hover:bg-stone-200 dark:hover:bg-zinc-800 text-zinc-500 hover:text-zinc-900 disabled:opacity-20"
                  >
                    <ChevronUp className="w-3 h-3" />
                  </button>

                  {/* Move Down */}
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      if (index < pages.length - 1) onMovePage(index, index + 1);
                    }}
                    disabled={index === pages.length - 1}
                    title="Move Page Down"
                    className="p-0.5 rounded hover:bg-stone-200 dark:hover:bg-zinc-800 text-zinc-500 hover:text-zinc-900 disabled:opacity-20"
                  >
                    <ChevronDown className="w-3 h-3" />
                  </button>

                  {/* Duplicate */}
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onDuplicatePage(index);
                    }}
                    title="Duplicate Page"
                    className="p-0.5 rounded hover:bg-stone-200 dark:hover:bg-zinc-800 text-zinc-500 hover:text-zinc-900"
                  >
                    <Copy className="w-3 h-3" />
                  </button>

                  {/* Delete */}
                  {pages.length > 1 && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeletePage(index);
                      }}
                      title="Delete Page"
                      className="p-0.5 rounded hover:bg-red-100 dark:hover:bg-red-950/50 text-zinc-500 hover:text-red-600"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>

              {/* Thumbnail Container */}
              <div
                onClick={() => onSelectPage(index)}
                className={`w-full aspect-[1/1.38] rounded-lg cursor-pointer transition-all duration-150 p-1.5 flex items-center justify-center relative overflow-hidden ${
                  isActive
                    ? 'ring-2 ring-zinc-900 dark:ring-white bg-stone-200/60 dark:bg-zinc-800/80 shadow-md'
                    : 'border border-stone-200 dark:border-zinc-800/80 hover:border-zinc-400 dark:hover:border-zinc-600 bg-white dark:bg-zinc-900/50'
                }`}
              >
                <canvas
                  ref={(el) => (thumbnailCanvasRefs.current[index] = el)}
                  className="max-w-full max-h-full object-contain rounded shadow-2xs"
                />
              </div>
            </div>
          );
        })}
      </div>

      {/* Footer Add Page Controls */}
      <div className="p-3 border-t border-stone-200/80 dark:border-zinc-800/80 space-y-1.5">
        <button
          id="btn-sidebar-add-blank"
          onClick={onAddBlankPage}
          className="w-full py-2 px-3 rounded-lg text-xs font-medium bg-stone-100 hover:bg-stone-200/70 dark:bg-zinc-900 dark:hover:bg-zinc-800 text-zinc-800 dark:text-zinc-200 flex items-center justify-center gap-1.5 transition-colors"
        >
          <FilePlus className="w-3.5 h-3.5" />
          <span>+ Blank Page</span>
        </button>
      </div>
    </motion.aside>
  );
};

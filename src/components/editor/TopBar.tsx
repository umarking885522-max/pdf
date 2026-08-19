import React, { useState } from 'react';
import { 
  Undo2, 
  Redo2, 
  ZoomIn, 
  ZoomOut, 
  Maximize2, 
  Sun, 
  Moon, 
  Download, 
  Command, 
  HelpCircle, 
  PanelLeftClose, 
  PanelLeftOpen, 
  Check, 
  Loader2,
  ChevronDown,
  Edit2,
  FolderOpen,
  Image as ImageIcon,
  FileText
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface TopBarProps {
  fileName: string;
  onRenameFile: (newName: string) => void;
  activePageIndex: number;
  totalPages: number;
  zoom: number;
  onZoomChange: (newZoom: number) => void;
  onFitPage: () => void;
  onFitWidth: () => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  sidebarOpen: boolean;
  onToggleSidebar: () => void;
  isDarkMode: boolean;
  onToggleDarkMode: () => void;
  onOpenCommandPalette: () => void;
  onOpenShortcuts: () => void;
  onExportPdf: () => void;
  onExportImage: () => void;
  isExporting: boolean;
  exportSuccess: boolean;
  onOpenFilePicker: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  fileName,
  onRenameFile,
  activePageIndex,
  totalPages,
  zoom,
  onZoomChange,
  onFitPage,
  onFitWidth,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  sidebarOpen,
  onToggleSidebar,
  isDarkMode,
  onToggleDarkMode,
  onOpenCommandPalette,
  onOpenShortcuts,
  onExportPdf,
  onExportImage,
  isExporting,
  exportSuccess,
  onOpenFilePicker,
}) => {
  const [isEditingName, setIsEditingName] = useState(false);
  const [tempName, setTempName] = useState(fileName);
  const [showZoomMenu, setShowZoomMenu] = useState(false);
  const [showExportMenu, setShowExportMenu] = useState(false);

  const handleNameSubmit = () => {
    setIsEditingName(false);
    if (tempName.trim()) {
      onRenameFile(tempName.trim());
    } else {
      setTempName(fileName);
    }
  };

  const zoomPercentages = [0.5, 0.75, 1.0, 1.25, 1.5, 2.0];

  return (
    <header 
      id="mu-top-bar"
      className="h-14 w-full border-b border-stone-200/80 dark:border-zinc-800/80 bg-[#FAFAF9]/90 dark:bg-[#121214]/90 backdrop-blur-md px-4 flex items-center justify-between z-30 select-none relative"
    >
      {/* Left Section: Logo, Sidebar Toggle, File Name */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          id="btn-toggle-sidebar"
          onClick={onToggleSidebar}
          title={sidebarOpen ? "Hide Page Drawer" : "Show Page Drawer"}
          className="p-1.5 rounded-lg text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-stone-200/60 dark:hover:bg-zinc-800/60 transition-colors"
        >
          {sidebarOpen ? <PanelLeftClose className="w-4 h-4" /> : <PanelLeftOpen className="w-4 h-4" />}
        </button>

        {/* MU Geometric Brand Monogram */}
        <div className="flex items-center gap-2.5 shrink-0">
          <div className="w-7 h-7 rounded-lg bg-zinc-900 dark:bg-white text-white dark:text-black flex items-center justify-center font-display font-extrabold text-xs shadow-xs">
            MU
          </div>
          <span className="font-display font-bold text-sm tracking-tight text-zinc-900 dark:text-zinc-100 hidden sm:inline-block">
            MU
          </span>
        </div>

        <div className="h-4 w-[1px] bg-stone-300 dark:bg-zinc-700 mx-1 hidden sm:block" />

        {/* Document Title / Rename input */}
        <div className="flex items-center gap-1.5 min-w-0 max-w-[200px] sm:max-w-xs md:max-w-sm">
          {isEditingName ? (
            <input
              id="input-document-name"
              type="text"
              value={tempName}
              onChange={(e) => setTempName(e.target.value)}
              onBlur={handleNameSubmit}
              onKeyDown={(e) => e.key === 'Enter' && handleNameSubmit()}
              autoFocus
              className="text-xs font-medium py-1 px-2 rounded-md bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-1 focus:ring-zinc-800 dark:focus:ring-zinc-200"
            />
          ) : (
            <button
              id="btn-edit-document-name"
              onClick={() => {
                setTempName(fileName);
                setIsEditingName(true);
              }}
              className="group flex items-center gap-1.5 py-1 px-2 rounded-md hover:bg-stone-200/50 dark:hover:bg-zinc-800/50 transition-colors text-left truncate"
            >
              <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300 truncate max-w-[140px] sm:max-w-[200px]">
                {fileName}
              </span>
              <Edit2 className="w-3 h-3 text-zinc-400 opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
            </button>
          )}

          <span className="text-[11px] font-mono text-zinc-400 dark:text-zinc-500 shrink-0 hidden md:inline">
            {activePageIndex + 1}/{totalPages}
          </span>
        </div>
      </div>

      {/* Center Section: Open New PDF */}
      <div className="hidden lg:flex items-center gap-2">
        <button
          id="btn-topbar-open-file"
          onClick={onOpenFilePicker}
          className="flex items-center gap-1.5 py-1 px-2.5 rounded-lg text-xs font-medium text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-stone-200/60 dark:hover:bg-zinc-800/60 transition-colors"
          title="Open another PDF"
        >
          <FolderOpen className="w-3.5 h-3.5" />
          <span>Open PDF</span>
        </button>
      </div>

      {/* Right Section: Undo, Redo, Zoom, Mode, Shortcuts, Export */}
      <div className="flex items-center gap-1.5 sm:gap-2">
        {/* Undo / Redo */}
        <div className="flex items-center bg-stone-200/50 dark:bg-zinc-800/50 rounded-lg p-0.5">
          <button
            id="btn-undo"
            onClick={onUndo}
            disabled={!canUndo}
            title="Undo (Ctrl+Z)"
            className={`p-1.5 rounded-md text-xs transition-colors ${
              canUndo 
                ? 'text-zinc-700 dark:text-zinc-300 hover:bg-white dark:hover:bg-zinc-700 hover:shadow-xs active:scale-95' 
                : 'text-zinc-400 dark:text-zinc-600 cursor-not-allowed opacity-40'
            }`}
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            id="btn-redo"
            onClick={onRedo}
            disabled={!canRedo}
            title="Redo (Ctrl+Shift+Z)"
            className={`p-1.5 rounded-md text-xs transition-colors ${
              canRedo 
                ? 'text-zinc-700 dark:text-zinc-300 hover:bg-white dark:hover:bg-zinc-700 hover:shadow-xs active:scale-95' 
                : 'text-zinc-400 dark:text-zinc-600 cursor-not-allowed opacity-40'
            }`}
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Zoom Controls */}
        <div className="relative flex items-center bg-stone-200/50 dark:bg-zinc-800/50 rounded-lg p-0.5">
          <button
            id="btn-zoom-out"
            onClick={() => onZoomChange(Math.max(0.3, zoom - 0.15))}
            title="Zoom Out (Ctrl -)"
            className="p-1.5 rounded-md text-zinc-700 dark:text-zinc-300 hover:bg-white dark:hover:bg-zinc-700 transition-colors"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>

          <button
            id="btn-zoom-level"
            onClick={() => setShowZoomMenu(!showZoomMenu)}
            className="px-2 py-1 text-xs font-mono font-medium text-zinc-700 dark:text-zinc-300 flex items-center gap-1 hover:bg-white dark:hover:bg-zinc-700 rounded-md transition-colors"
          >
            <span>{Math.round(zoom * 100)}%</span>
            <ChevronDown className="w-3 h-3 opacity-60" />
          </button>

          <button
            id="btn-zoom-in"
            onClick={() => onZoomChange(Math.min(3.0, zoom + 0.15))}
            title="Zoom In (Ctrl +)"
            className="p-1.5 rounded-md text-zinc-700 dark:text-zinc-300 hover:bg-white dark:hover:bg-zinc-700 transition-colors"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>

          {/* Zoom Menu Dropdown */}
          <AnimatePresence>
            {showZoomMenu && (
              <motion.div
                initial={{ opacity: 0, scale: 0.95, y: 5 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: 5 }}
                className="absolute top-full right-0 mt-1.5 w-36 bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl shadow-xl p-1 z-50 flex flex-col gap-0.5 text-xs"
              >
                {zoomPercentages.map((z) => (
                  <button
                    key={z}
                    onClick={() => {
                      onZoomChange(z);
                      setShowZoomMenu(false);
                    }}
                    className={`w-full text-left px-2.5 py-1.5 rounded-lg flex items-center justify-between font-mono ${
                      Math.abs(zoom - z) < 0.05
                        ? 'bg-stone-100 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 font-semibold'
                        : 'text-zinc-600 dark:text-zinc-400 hover:bg-stone-50 dark:hover:bg-zinc-800/60'
                    }`}
                  >
                    <span>{Math.round(z * 100)}%</span>
                    {Math.abs(zoom - z) < 0.05 && <Check className="w-3 h-3 text-emerald-500" />}
                  </button>
                ))}
                <div className="h-[1px] bg-stone-100 dark:bg-zinc-800 my-1" />
                <button
                  onClick={() => {
                    onFitWidth();
                    setShowZoomMenu(false);
                  }}
                  className="w-full text-left px-2.5 py-1.5 rounded-lg text-zinc-600 dark:text-zinc-400 hover:bg-stone-50 dark:hover:bg-zinc-800/60 flex items-center gap-1.5"
                >
                  <Maximize2 className="w-3 h-3" />
                  <span>Fit Width</span>
                </button>
                <button
                  onClick={() => {
                    onFitPage();
                    setShowZoomMenu(false);
                  }}
                  className="w-full text-left px-2.5 py-1.5 rounded-lg text-zinc-600 dark:text-zinc-400 hover:bg-stone-50 dark:hover:bg-zinc-800/60 flex items-center gap-1.5"
                >
                  <Maximize2 className="w-3 h-3" />
                  <span>Fit Page</span>
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Command Palette Button */}
        <button
          id="btn-topbar-command-palette"
          onClick={onOpenCommandPalette}
          title="Command Palette (Cmd/Ctrl + K)"
          className="hidden sm:flex items-center gap-1.5 py-1.5 px-2 rounded-lg text-xs font-mono text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-stone-200/60 dark:hover:bg-zinc-800/60 transition-colors"
        >
          <Command className="w-3.5 h-3.5" />
          <span className="text-[10px] bg-stone-200/80 dark:bg-zinc-800 px-1.5 py-0.5 rounded">⌘K</span>
        </button>

        {/* Shortcuts Help */}
        <button
          id="btn-topbar-shortcuts"
          onClick={onOpenShortcuts}
          title="Keyboard Shortcuts (?)"
          className="p-1.5 rounded-lg text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-stone-200/60 dark:hover:bg-zinc-800/60 transition-colors"
        >
          <HelpCircle className="w-4 h-4" />
        </button>

        {/* Dark Mode Toggle */}
        <button
          id="btn-toggle-dark-mode"
          onClick={onToggleDarkMode}
          title={isDarkMode ? "Switch to Light Mode" : "Switch to Dark Mode"}
          className="p-1.5 rounded-lg text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-stone-200/60 dark:hover:bg-zinc-800/60 transition-colors"
        >
          {isDarkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
        </button>

        {/* Export Action & Format Dropdown */}
        <div className="relative flex items-center">
          <button
            id="btn-export-pdf"
            onClick={onExportPdf}
            disabled={isExporting}
            className={`py-1.5 pl-3 pr-2 rounded-l-xl font-semibold text-xs transition-all flex items-center gap-1.5 shadow-sm active:scale-95 ${
              exportSuccess
                ? 'bg-emerald-600 text-white'
                : 'bg-zinc-900 hover:bg-zinc-800 text-white dark:bg-white dark:hover:bg-zinc-100 dark:text-black'
            }`}
          >
            {isExporting ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Exporting…</span>
              </>
            ) : exportSuccess ? (
              <>
                <Check className="w-3.5 h-3.5" />
                <span>Exported!</span>
              </>
            ) : (
              <>
                <Download className="w-3.5 h-3.5" />
                <span>Export PDF</span>
              </>
            )}
          </button>

          <button
            id="btn-export-dropdown-toggle"
            onClick={() => setShowExportMenu(!showExportMenu)}
            disabled={isExporting}
            className={`py-1.5 pr-2 pl-1 rounded-r-xl border-l font-semibold text-xs transition-all flex items-center shadow-sm ${
              exportSuccess
                ? 'bg-emerald-600 text-white border-emerald-500'
                : 'bg-zinc-900 hover:bg-zinc-800 text-white border-zinc-700 dark:bg-white dark:hover:bg-zinc-100 dark:text-black dark:border-zinc-300'
            }`}
          >
            <ChevronDown className="w-3.5 h-3.5" />
          </button>

          {/* Export Options Dropdown Menu */}
          <AnimatePresence>
            {showExportMenu && (
              <motion.div
                initial={{ opacity: 0, scale: 0.95, y: 5 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: 5 }}
                className="absolute top-full right-0 mt-1.5 w-56 bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl shadow-xl p-1.5 z-50 flex flex-col gap-1 text-xs"
              >
                <button
                  onClick={() => {
                    onExportPdf();
                    setShowExportMenu(false);
                  }}
                  className="w-full text-left p-2 rounded-lg text-zinc-700 dark:text-zinc-300 hover:bg-stone-100 dark:hover:bg-zinc-800 flex items-center gap-2.5"
                >
                  <FileText className="w-4 h-4 text-blue-500" />
                  <div>
                    <span className="font-semibold block text-zinc-900 dark:text-zinc-100">Export as PDF</span>
                    <span className="text-[10px] text-zinc-500">Vector document with all pages</span>
                  </div>
                </button>

                <button
                  onClick={() => {
                    onExportImage();
                    setShowExportMenu(false);
                  }}
                  className="w-full text-left p-2 rounded-lg text-zinc-700 dark:text-zinc-300 hover:bg-stone-100 dark:hover:bg-zinc-800 flex items-center gap-2.5"
                >
                  <ImageIcon className="w-4 h-4 text-emerald-500" />
                  <div>
                    <span className="font-semibold block text-zinc-900 dark:text-zinc-100">Export Flattened Image</span>
                    <span className="text-[10px] text-zinc-500">High-res PNG of active page</span>
                  </div>
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </header>
  );
};

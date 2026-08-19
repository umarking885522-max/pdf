import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Search, 
  Type, 
  PenTool, 
  Highlighter, 
  Square, 
  StickyNote, 
  Eraser, 
  Download, 
  Maximize2, 
  ZoomIn, 
  ZoomOut, 
  Plus, 
  Copy, 
  Trash2, 
  Sun, 
  Moon, 
  FolderOpen,
  HelpCircle,
  Undo2,
  Redo2,
  MousePointer2,
  ScanText
} from 'lucide-react';
import { ToolType } from '../../types';

interface CommandItem {
  id: string;
  title: string;
  category: 'Tools' | 'Document' | 'View' | 'Action';
  shortcut?: string;
  icon: React.ReactNode;
  action: () => void;
}

interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectTool: (tool: ToolType) => void;
  onAddBlankPage: () => void;
  onDuplicatePage: () => void;
  onDeletePage: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onFitPage: () => void;
  onFitWidth: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onExportPdf: () => void;
  onOpenFile: () => void;
  onToggleDarkMode: () => void;
  onOpenShortcuts: () => void;
  isDarkMode: boolean;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  isOpen,
  onClose,
  onSelectTool,
  onAddBlankPage,
  onDuplicatePage,
  onDeletePage,
  onZoomIn,
  onZoomOut,
  onFitPage,
  onFitWidth,
  onUndo,
  onRedo,
  onExportPdf,
  onOpenFile,
  onToggleDarkMode,
  onOpenShortcuts,
  isDarkMode,
}) => {
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);

  const commands: CommandItem[] = [
    {
      id: 'tool-select',
      title: 'Select Tool',
      category: 'Tools',
      shortcut: 'V',
      icon: <MousePointer2 className="w-4 h-4" />,
      action: () => onSelectTool('select'),
    },
    {
      id: 'tool-text-select',
      title: 'Text Selection & OCR Tool',
      category: 'Tools',
      shortcut: 'O',
      icon: <ScanText className="w-4 h-4 text-blue-400" />,
      action: () => onSelectTool('text-select'),
    },
    {
      id: 'tool-text',
      title: 'Add Text',
      category: 'Tools',
      shortcut: 'T',
      icon: <Type className="w-4 h-4" />,
      action: () => onSelectTool('text'),
    },
    {
      id: 'tool-pen',
      title: 'Draw with Pen',
      category: 'Tools',
      shortcut: 'P',
      icon: <PenTool className="w-4 h-4" />,
      action: () => onSelectTool('pen'),
    },
    {
      id: 'tool-highlight',
      title: 'Highlight Tool',
      category: 'Tools',
      shortcut: 'Y',
      icon: <Highlighter className="w-4 h-4" />,
      action: () => onSelectTool('highlight'),
    },
    {
      id: 'tool-shape',
      title: 'Add Shape',
      category: 'Tools',
      shortcut: 'S',
      icon: <Square className="w-4 h-4" />,
      action: () => onSelectTool('shape'),
    },
    {
      id: 'tool-sticky',
      title: 'Add Sticky Note',
      category: 'Tools',
      shortcut: 'N',
      icon: <StickyNote className="w-4 h-4" />,
      action: () => onSelectTool('sticky'),
    },
    {
      id: 'tool-eraser',
      title: 'Eraser Tool',
      category: 'Tools',
      shortcut: 'E',
      icon: <Eraser className="w-4 h-4" />,
      action: () => onSelectTool('eraser'),
    },
    {
      id: 'export-pdf',
      title: 'Export / Download PDF',
      category: 'Action',
      shortcut: '⌘S',
      icon: <Download className="w-4 h-4" />,
      action: onExportPdf,
    },
    {
      id: 'open-file',
      title: 'Open Another PDF File',
      category: 'Action',
      shortcut: '⌘O',
      icon: <FolderOpen className="w-4 h-4" />,
      action: onOpenFile,
    },
    {
      id: 'add-page',
      title: 'Add Blank Page',
      category: 'Document',
      icon: <Plus className="w-4 h-4" />,
      action: onAddBlankPage,
    },
    {
      id: 'duplicate-page',
      title: 'Duplicate Current Page',
      category: 'Document',
      icon: <Copy className="w-4 h-4" />,
      action: onDuplicatePage,
    },
    {
      id: 'delete-page',
      title: 'Delete Current Page',
      category: 'Document',
      icon: <Trash2 className="w-4 h-4" />,
      action: onDeletePage,
    },
    {
      id: 'zoom-in',
      title: 'Zoom In',
      category: 'View',
      shortcut: '⌘+',
      icon: <ZoomIn className="w-4 h-4" />,
      action: onZoomIn,
    },
    {
      id: 'zoom-out',
      title: 'Zoom Out',
      category: 'View',
      shortcut: '⌘-',
      icon: <ZoomOut className="w-4 h-4" />,
      action: onZoomOut,
    },
    {
      id: 'fit-page',
      title: 'Fit Page to Window',
      category: 'View',
      icon: <Maximize2 className="w-4 h-4" />,
      action: onFitPage,
    },
    {
      id: 'fit-width',
      title: 'Fit Document Width',
      category: 'View',
      icon: <Maximize2 className="w-4 h-4" />,
      action: onFitWidth,
    },
    {
      id: 'undo',
      title: 'Undo Last Action',
      category: 'Action',
      shortcut: '⌘Z',
      icon: <Undo2 className="w-4 h-4" />,
      action: onUndo,
    },
    {
      id: 'redo',
      title: 'Redo Action',
      category: 'Action',
      shortcut: '⌘⇧Z',
      icon: <Redo2 className="w-4 h-4" />,
      action: onRedo,
    },
    {
      id: 'toggle-theme',
      title: isDarkMode ? 'Switch to Light Theme' : 'Switch to Dark Theme',
      category: 'View',
      icon: isDarkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />,
      action: onToggleDarkMode,
    },
    {
      id: 'shortcuts-modal',
      title: 'Keyboard Shortcuts Cheatsheet',
      category: 'Action',
      shortcut: '?',
      icon: <HelpCircle className="w-4 h-4" />,
      action: onOpenShortcuts,
    },
  ];

  const filteredCommands = commands.filter((c) =>
    c.title.toLowerCase().includes(query.toLowerCase()) ||
    c.category.toLowerCase().includes(query.toLowerCase()) ||
    (c.shortcut && c.shortcut.toLowerCase().includes(query.toLowerCase()))
  );

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  // Keyboard navigation
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex((prev) => (prev + 1) % Math.max(1, filteredCommands.length));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex((prev) => (prev - 1 + filteredCommands.length) % Math.max(1, filteredCommands.length));
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (filteredCommands[selectedIndex]) {
          filteredCommands[selectedIndex].action();
          onClose();
        }
      } else if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, filteredCommands, selectedIndex, onClose]);

  if (!isOpen) return null;

  return (
    <div 
      id="mu-command-palette-backdrop"
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/40 dark:bg-black/60 backdrop-blur-xs flex items-start justify-center pt-24 px-4 select-none"
    >
      <motion.div
        id="mu-command-palette-card"
        onClick={(e) => e.stopPropagation()}
        initial={{ opacity: 0, scale: 0.96, y: -10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: -10 }}
        transition={{ duration: 0.15 }}
        className="w-full max-w-lg bg-white dark:bg-[#18181B] border border-stone-200 dark:border-zinc-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col"
      >
        {/* Search Input */}
        <div className="flex items-center px-4 py-3.5 border-b border-stone-200/80 dark:border-zinc-800/80 gap-3">
          <Search className="w-4 h-4 text-zinc-400" />
          <input
            id="command-palette-input"
            autoFocus
            type="text"
            placeholder="Type a command or search tools…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="w-full bg-transparent border-none focus:outline-none text-sm text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 font-medium"
          />
          <span className="text-[11px] font-mono px-1.5 py-0.5 rounded bg-stone-100 dark:bg-zinc-800 text-zinc-400">
            ESC
          </span>
        </div>

        {/* Command List */}
        <div className="max-h-80 overflow-y-auto p-2 space-y-1">
          {filteredCommands.length === 0 ? (
            <div className="py-8 text-center text-xs text-zinc-400">
              No matching commands found.
            </div>
          ) : (
            filteredCommands.map((cmd, idx) => {
              const isSelected = idx === selectedIndex;
              return (
                <button
                  key={cmd.id}
                  onClick={() => {
                    cmd.action();
                    onClose();
                  }}
                  onMouseEnter={() => setSelectedIndex(idx)}
                  className={`w-full px-3 py-2.5 rounded-xl flex items-center justify-between text-left text-xs transition-colors ${
                    isSelected
                      ? 'bg-zinc-100 dark:bg-zinc-800/90 text-zinc-900 dark:text-zinc-100'
                      : 'text-zinc-600 dark:text-zinc-400 hover:bg-stone-50 dark:hover:bg-zinc-800/50'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div className={`p-1.5 rounded-lg ${isSelected ? 'bg-zinc-200 dark:bg-zinc-700 text-zinc-900 dark:text-zinc-100' : 'bg-stone-100 dark:bg-zinc-800/80 text-zinc-500'}`}>
                      {cmd.icon}
                    </div>
                    <div>
                      <span className="font-medium">{cmd.title}</span>
                      <span className="ml-2 text-[10px] text-zinc-400 font-mono">
                        {cmd.category}
                      </span>
                    </div>
                  </div>

                  {cmd.shortcut && (
                    <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-stone-200/60 dark:bg-zinc-800 text-zinc-500">
                      {cmd.shortcut}
                    </span>
                  )}
                </button>
              );
            })
          )}
        </div>
      </motion.div>
    </div>
  );
};

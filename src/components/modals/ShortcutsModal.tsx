import React from 'react';
import { motion } from 'motion/react';
import { X, Keyboard } from 'lucide-react';

interface ShortcutsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ShortcutsModal: React.FC<ShortcutsModalProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  const shortcutGroups = [
    {
      title: 'Tools & Creation',
      shortcuts: [
        { key: 'V', desc: 'Select Tool / Move' },
        { key: 'H / Space + Drag', desc: 'Hand Tool / Canvas Pan' },
        { key: 'O', desc: 'Text Selection & OCR Tool' },
        { key: 'T', desc: 'Add Text' },
        { key: 'P', desc: 'Pen Tool (Draw)' },
        { key: 'Y', desc: 'Highlight Content' },
        { key: 'S', desc: 'Draw Shapes (Rect, Circle, Arrow)' },
        { key: 'N', desc: 'Add Sticky Note' },
        { key: 'E', desc: 'Eraser Tool' },
      ],
    },
    {
      title: 'Editing & Canvas',
      shortcuts: [
        { key: '⌘ / Ctrl + Z', desc: 'Undo' },
        { key: '⌘ / Ctrl + ⇧ + Z', desc: 'Redo' },
        { key: '⌘ / Ctrl + S', desc: 'Export PDF' },
        { key: '⌘ / Ctrl + K', desc: 'Command Palette' },
        { key: '⌘ / Ctrl + + / -', desc: 'Zoom In / Out' },
        { key: 'Delete / Backspace', desc: 'Delete Selected Object' },
        { key: 'Escape', desc: 'Deselect / Exit Tool' },
        { key: '?', desc: 'Show Shortcuts Cheatsheet' },
      ],
    },
  ];

  return (
    <div
      id="mu-shortcuts-modal-backdrop"
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/40 dark:bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 select-none"
    >
      <motion.div
        id="mu-shortcuts-modal-card"
        onClick={(e) => e.stopPropagation()}
        initial={{ opacity: 0, scale: 0.95, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 10 }}
        className="w-full max-w-lg bg-white dark:bg-[#18181B] border border-stone-200 dark:border-zinc-800 rounded-2xl shadow-2xl overflow-hidden p-6"
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-stone-200/80 dark:border-zinc-800/80">
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-lg bg-zinc-100 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200">
              <Keyboard className="w-4 h-4" />
            </div>
            <h2 className="text-base font-bold text-zinc-900 dark:text-zinc-100 font-display">
              MU Keyboard Shortcuts
            </h2>
          </div>

          <button
            onClick={onClose}
            className="p-1 rounded-lg text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-stone-100 dark:hover:bg-zinc-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Shortcuts Table */}
        <div className="mt-4 space-y-6 max-h-[60vh] overflow-y-auto pr-1">
          {shortcutGroups.map((group) => (
            <div key={group.title}>
              <h3 className="text-xs font-semibold text-zinc-400 uppercase tracking-wider mb-2">
                {group.title}
              </h3>
              <div className="grid grid-cols-1 gap-2">
                {group.shortcuts.map((s) => (
                  <div
                    key={s.key}
                    className="flex items-center justify-between py-1.5 px-2 rounded-lg bg-stone-50 dark:bg-zinc-900/60 text-xs"
                  >
                    <span className="text-zinc-600 dark:text-zinc-300">{s.desc}</span>
                    <kbd className="font-mono text-[11px] px-2 py-0.5 rounded bg-white dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200 border border-stone-200 dark:border-zinc-700 shadow-2xs font-semibold">
                      {s.key}
                    </kbd>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </motion.div>
    </div>
  );
};

import React, { useState } from 'react';
import { motion } from 'motion/react';
import { UploadCloud, FileText, Sparkles, PlusCircle, ScanText, FilePlus, ArrowRight } from 'lucide-react';

interface DropZoneEmptyStateProps {
  onSelectFile: (file: File) => void;
  onOpenSample: () => void;
  onCreateBlank: () => void;
}

export const DropZoneEmptyState: React.FC<DropZoneEmptyStateProps> = ({
  onSelectFile,
  onOpenSample,
  onCreateBlank,
}) => {
  const [isDragOver, setIsDragOver] = useState(false);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(true);
  };

  const handleDragLeave = () => {
    setIsDragOver(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const file = e.dataTransfer.files[0];
      onSelectFile(file);
    }
  };

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      onSelectFile(e.target.files[0]);
    }
  };

  return (
    <div
      id="mu-empty-workspace-dropzone"
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className="flex-1 w-full h-full flex flex-col items-center justify-center p-6 select-none relative overflow-hidden"
    >
      {/* Background Subtle Ambient Glow */}
      <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
        <div className="w-[500px] h-[500px] rounded-full bg-gradient-to-tr from-blue-500/10 via-indigo-500/10 to-amber-500/10 blur-3xl" />
      </div>

      <motion.div
        animate={{
          scale: isDragOver ? 1.02 : 1,
        }}
        className={`glossy-card relative max-w-lg w-full rounded-3xl p-8 flex flex-col items-center text-center transition-all duration-300 ${
          isDragOver 
            ? 'ring-2 ring-blue-500 bg-blue-500/10 shadow-2xl scale-[1.02]' 
            : 'hover:shadow-2xl'
        }`}
      >
        <div className="relative mb-5">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-blue-500/10 to-indigo-500/20 text-blue-600 dark:text-blue-400 flex items-center justify-center shadow-inner border border-blue-500/20">
            {isDragOver ? (
              <UploadCloud className="w-8 h-8 text-blue-500 animate-bounce" />
            ) : (
              <FileText className="w-8 h-8 opacity-90" />
            )}
          </div>
        </div>

        <h3 className="text-2xl font-bold font-display text-zinc-900 dark:text-white">
          Drop PDF or Image Here
        </h3>
        <p className="mt-2 text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 max-w-sm leading-relaxed">
          Open any PDF, scan, receipt, PNG, or JPG to start editing, highlighting, sketching, and running OCR recognition.
        </p>

        <div className="mt-6 flex flex-col w-full gap-2.5">
          <label 
            id="btn-dropzone-choose-file"
            className="w-full py-3.5 px-4 rounded-xl bg-zinc-900 hover:bg-zinc-800 dark:bg-white dark:hover:bg-zinc-100 text-white dark:text-black font-semibold text-xs transition-all cursor-pointer flex items-center justify-center gap-2 shadow-lg active:scale-[0.98]"
          >
            <UploadCloud className="w-4 h-4" />
            <span>Select File from Device</span>
            <input 
              type="file" 
              accept="application/pdf,.pdf,image/png,image/jpeg,image/jpg,image/webp,image/bmp" 
              className="hidden" 
              onChange={handleFileInput}
            />
          </label>

          <div className="grid grid-cols-2 gap-2.5 w-full mt-1">
            <button
              onClick={onCreateBlank}
              className="py-2.5 px-3 rounded-xl bg-white/70 hover:bg-white dark:bg-zinc-800/70 dark:hover:bg-zinc-800 text-zinc-800 dark:text-zinc-200 border border-black/5 dark:border-white/10 font-medium text-xs transition-all flex items-center justify-center gap-1.5 active:scale-[0.98] shadow-xs"
            >
              <FilePlus className="w-3.5 h-3.5 text-emerald-500" />
              <span>Blank Document</span>
            </button>

            <button
              onClick={onOpenSample}
              className="py-2.5 px-3 rounded-xl bg-white/70 hover:bg-white dark:bg-zinc-800/70 dark:hover:bg-zinc-800 text-zinc-800 dark:text-zinc-200 border border-black/5 dark:border-white/10 font-medium text-xs transition-all flex items-center justify-center gap-1.5 active:scale-[0.98] shadow-xs"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-500" />
              <span>Sample Workspace</span>
            </button>
          </div>
        </div>
      </motion.div>
    </div>
  );
};

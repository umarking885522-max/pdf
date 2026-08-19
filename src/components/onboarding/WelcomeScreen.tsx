import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Sparkles, 
  ArrowRight, 
  FileText, 
  CheckCircle2, 
  Image as ImageIcon, 
  ScanText, 
  PenTool, 
  Layers, 
  ShieldCheck, 
  Zap, 
  Plus,
  Compass,
  FilePlus,
  MousePointerClick
} from 'lucide-react';

interface WelcomeScreenProps {
  onComplete: () => void;
  onOpenSample: () => void;
  onSelectFile: (file: File) => void;
  onCreateBlankCanvas?: () => void;
}

export const WelcomeScreen: React.FC<WelcomeScreenProps> = ({
  onComplete,
  onOpenSample,
  onSelectFile,
  onCreateBlankCanvas,
}) => {
  const [isHoveringDrop, setIsHoveringDrop] = useState(false);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      onSelectFile(e.target.files[0]);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsHoveringDrop(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      onSelectFile(e.dataTransfer.files[0]);
    }
  };

  return (
    <div 
      id="mu-welcome-screen"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#FAFAF9] dark:bg-[#090A0F] text-[#18181B] dark:text-[#F4F4F5] overflow-y-auto px-4 py-8 select-none"
    >
      {/* Background Animated Ambient Light Refractions */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        {/* Top-left sapphire/cyan ambient orb */}
        <motion.div 
          animate={{
            scale: [1, 1.15, 1],
            x: [0, 20, 0],
            y: [0, -20, 0],
          }}
          transition={{ duration: 12, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute -top-32 -left-32 w-[550px] h-[550px] rounded-full bg-gradient-to-br from-blue-400/25 via-indigo-500/15 to-transparent dark:from-blue-600/20 dark:via-indigo-600/10 blur-[110px]" 
        />

        {/* Bottom-right amber/gold ambient orb */}
        <motion.div 
          animate={{
            scale: [1, 1.2, 1],
            x: [0, -30, 0],
            y: [0, 20, 0],
          }}
          transition={{ duration: 14, repeat: Infinity, ease: 'easeInOut', delay: 2 }}
          className="absolute -bottom-32 -right-32 w-[550px] h-[550px] rounded-full bg-gradient-to-tl from-amber-400/25 via-rose-400/15 to-transparent dark:from-amber-500/15 dark:via-purple-600/15 blur-[120px]" 
        />

        {/* Subtle geometric dot grid */}
        <div className="absolute inset-0 bg-[radial-gradient(#94A3B8_1px,transparent_1px)] dark:bg-[radial-gradient(#334155_1px,transparent_1px)] [background-size:28px_28px] opacity-40 dark:opacity-25" />
      </div>

      <div className="relative z-10 max-w-4xl w-full flex flex-col items-center text-center my-auto">
        {/* Top Luxury Pill Badge */}
        <motion.div
          initial={{ opacity: 0, y: -15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
          className="mb-6 inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/80 dark:bg-zinc-900/80 border border-black/5 dark:border-white/10 shadow-sm backdrop-blur-md text-xs font-medium text-zinc-700 dark:text-zinc-300"
        >
          <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
          <span className="font-semibold tracking-wide">MU Workspace 2.0</span>
          <span className="text-zinc-400 dark:text-zinc-600">•</span>
          <span className="text-zinc-500 dark:text-zinc-400">Local-First Creative Suite</span>
        </motion.div>

        {/* Main Monogram & Glowing Ring */}
        <motion.div
          id="mu-monogram-container"
          initial={{ scale: 0.85, opacity: 0, y: 15 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
          className="relative mb-6"
        >
          <div className="relative group cursor-pointer">
            <div className="absolute -inset-1 rounded-3xl bg-gradient-to-r from-blue-500 via-indigo-500 to-amber-500 opacity-30 group-hover:opacity-70 blur-xl transition-all duration-500" />
            <div className="relative w-20 h-20 rounded-2xl bg-zinc-900 dark:bg-white text-white dark:text-zinc-950 flex items-center justify-center shadow-2xl border border-white/20 dark:border-zinc-800 transition-transform duration-300 group-hover:scale-105">
              <svg 
                className="w-11 h-11 transition-transform duration-300 group-hover:scale-110" 
                viewBox="0 0 100 100" 
                fill="none" 
                xmlns="http://www.w3.org/2000/svg"
              >
                <path 
                  d="M24 72V28L38 52L52 28V72" 
                  stroke="currentColor" 
                  strokeWidth="7.5" 
                  strokeLinecap="round" 
                  strokeLinejoin="round" 
                />
                <path 
                  d="M58 28V56C58 65 67 72 76 72C85 72 94 65 94 56V28" 
                  stroke="currentColor" 
                  strokeWidth="7.5" 
                  strokeLinecap="round" 
                  strokeLinejoin="round" 
                />
              </svg>
            </div>
          </div>
        </motion.div>

        {/* Hero Title & Subheading */}
        <motion.div
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.15, duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
          className="max-w-2xl"
        >
          <h1 className="text-4xl sm:text-6xl font-black tracking-tight font-display text-zinc-900 dark:text-white leading-[1.1]">
            Transform PDFs with <span className="bg-gradient-to-r from-blue-600 via-indigo-600 to-amber-500 bg-clip-text text-transparent">Creative Precision</span>
          </h1>
          <p className="mt-4 text-base sm:text-lg text-zinc-600 dark:text-zinc-400 font-normal leading-relaxed">
            Directly edit text, annotate, sketch, recognize scanned OCR layers, and export high-fidelity vector documents entirely in your browser.
          </p>
        </motion.div>

        {/* Interactive Glossy Action Cards Grid */}
        <motion.div
          initial={{ opacity: 0, y: 25 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3, duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
          className="mt-10 grid grid-cols-1 sm:grid-cols-3 gap-4 w-full"
        >
          {/* Card 1: Open Document or Image */}
          <label
            onDragOver={(e) => { e.preventDefault(); setIsHoveringDrop(true); }}
            onDragLeave={() => setIsHoveringDrop(false)}
            onDrop={handleDrop}
            className={`glossy-card group relative p-6 rounded-2xl flex flex-col items-start text-left cursor-pointer transition-all duration-300 hover:scale-[1.02] hover:shadow-xl ${
              isHoveringDrop ? 'ring-2 ring-blue-500 bg-blue-500/10' : ''
            }`}
          >
            <input 
              type="file" 
              accept="application/pdf,.pdf,image/png,image/jpeg,image/jpg,image/webp,image/bmp" 
              className="hidden" 
              onChange={handleFileChange}
            />
            <div className="w-12 h-12 rounded-xl bg-blue-500/10 dark:bg-blue-400/10 text-blue-600 dark:text-blue-400 flex items-center justify-center mb-4 transition-colors group-hover:bg-blue-600 group-hover:text-white">
              <FileText className="w-6 h-6" />
            </div>
            <h3 className="text-base font-bold text-zinc-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors flex items-center gap-1.5">
              Open Document
              <ArrowRight className="w-4 h-4 opacity-0 -translate-x-2 group-hover:opacity-100 group-hover:translate-x-0 transition-all" />
            </h3>
            <p className="mt-1.5 text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
              Import PDFs, scanned receipts, PNG, JPG, or WebP images with drag & drop.
            </p>
            <div className="mt-4 pt-3 border-t border-black/5 dark:border-white/5 w-full flex items-center justify-between text-[11px] font-mono text-zinc-400">
              <span>PDF • PNG • JPG</span>
              <span className="font-semibold text-blue-500">Drop here</span>
            </div>
          </label>

          {/* Card 2: Explore Sample Workspace */}
          <button
            onClick={onOpenSample}
            className="glossy-card group relative p-6 rounded-2xl flex flex-col items-start text-left cursor-pointer transition-all duration-300 hover:scale-[1.02] hover:shadow-xl"
          >
            <div className="w-12 h-12 rounded-xl bg-amber-500/10 dark:bg-amber-400/10 text-amber-600 dark:text-amber-400 flex items-center justify-center mb-4 transition-colors group-hover:bg-amber-500 group-hover:text-white">
              <Sparkles className="w-6 h-6" />
            </div>
            <h3 className="text-base font-bold text-zinc-900 dark:text-white group-hover:text-amber-600 dark:group-hover:text-amber-400 transition-colors flex items-center gap-1.5">
              Interactive Sample
              <ArrowRight className="w-4 h-4 opacity-0 -translate-x-2 group-hover:opacity-100 group-hover:translate-x-0 transition-all" />
            </h3>
            <p className="mt-1.5 text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
              Launch pre-loaded demo with sticky notes, drawings, OCR layers, and guides.
            </p>
            <div className="mt-4 pt-3 border-t border-black/5 dark:border-white/5 w-full flex items-center justify-between text-[11px] font-mono text-zinc-400">
              <span>Instant Launch</span>
              <span className="font-semibold text-amber-500">Try now</span>
            </div>
          </button>

          {/* Card 3: Blank Canvas Document */}
          <button
            onClick={() => {
              if (onCreateBlankCanvas) onCreateBlankCanvas();
              else onOpenSample();
            }}
            className="glossy-card group relative p-6 rounded-2xl flex flex-col items-start text-left cursor-pointer transition-all duration-300 hover:scale-[1.02] hover:shadow-xl"
          >
            <div className="w-12 h-12 rounded-xl bg-emerald-500/10 dark:bg-emerald-400/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mb-4 transition-colors group-hover:bg-emerald-600 group-hover:text-white">
              <FilePlus className="w-6 h-6" />
            </div>
            <h3 className="text-base font-bold text-zinc-900 dark:text-white group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors flex items-center gap-1.5">
              Blank Workspace
              <ArrowRight className="w-4 h-4 opacity-0 -translate-x-2 group-hover:opacity-100 group-hover:translate-x-0 transition-all" />
            </h3>
            <p className="mt-1.5 text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
              Create an unblemished A4 canvas to sketch wireframes, notes, or design mockups.
            </p>
            <div className="mt-4 pt-3 border-t border-black/5 dark:border-white/5 w-full flex items-center justify-between text-[11px] font-mono text-zinc-400">
              <span>A4 Dimensions</span>
              <span className="font-semibold text-emerald-500">Create blank</span>
            </div>
          </button>
        </motion.div>

        {/* Feature Highlights Grid */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.5, duration: 0.8 }}
          className="mt-10 pt-8 border-t border-black/5 dark:border-white/10 grid grid-cols-2 sm:grid-cols-4 gap-6 w-full text-left"
        >
          <div className="flex items-start gap-2.5">
            <div className="p-1.5 rounded-lg bg-blue-500/10 dark:bg-blue-400/10 text-blue-600 dark:text-blue-400 shrink-0">
              <ScanText className="w-4 h-4" />
            </div>
            <div>
              <h4 className="text-xs font-bold text-zinc-900 dark:text-white">Neural OCR</h4>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">Select and copy text from scans</p>
            </div>
          </div>

          <div className="flex items-start gap-2.5">
            <div className="p-1.5 rounded-lg bg-indigo-500/10 dark:bg-indigo-400/10 text-indigo-600 dark:text-indigo-400 shrink-0">
              <PenTool className="w-4 h-4" />
            </div>
            <div>
              <h4 className="text-xs font-bold text-zinc-900 dark:text-white">Creative Ink</h4>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">Highlighter, pen & selective eraser</p>
            </div>
          </div>

          <div className="flex items-start gap-2.5">
            <div className="p-1.5 rounded-lg bg-amber-500/10 dark:bg-amber-400/10 text-amber-600 dark:text-amber-400 shrink-0">
              <Layers className="w-4 h-4" />
            </div>
            <div>
              <h4 className="text-xs font-bold text-zinc-900 dark:text-white">Vector PDF Export</h4>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">Preserves 100% of original data</p>
            </div>
          </div>

          <div className="flex items-start gap-2.5">
            <div className="p-1.5 rounded-lg bg-emerald-500/10 dark:bg-emerald-400/10 text-emerald-600 dark:text-emerald-400 shrink-0">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <div>
              <h4 className="text-xs font-bold text-zinc-900 dark:text-white">100% Client-Side</h4>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">Zero server uploads or tracking</p>
            </div>
          </div>
        </motion.div>
      </div>
    </div>
  );
};

import React, { useState, useRef, useEffect } from 'react';
import { Sparkles, Loader2, ArrowRight } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { insertIntoGmail } from '../lib/gmail';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const DraftAssistant = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [prompt, setPrompt] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [drafts, setDrafts] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const lastActiveEditor = useRef<HTMLElement | null>(null);

  // Close on click outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const path = event.composedPath();
      if (containerRef.current && !path.includes(containerRef.current)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Track the active editor whenever it gains focus
  useEffect(() => {
    const handleFocusIn = () => {
      const active = document.activeElement as HTMLElement;
      if (active?.getAttribute('role') === 'textbox' && active?.getAttribute('contenteditable') === 'true') {
        lastActiveEditor.current = active;
      }
    };
    document.addEventListener('focusin', handleFocusIn);
    return () => document.removeEventListener('focusin', handleFocusIn);
  }, []);

  const handleGenerate = async () => {
    if (!prompt.trim()) return;

    setIsLoading(true);
    setError(null);
    setDrafts([]);

    try {
      // Send message to background script to call backend
      chrome.runtime.sendMessage(
        {
          type: 'CALL_BACKEND',
          payload: {
            endpoint: '/draft',
            body: { prompt },
          },
        },
        (response) => {
          setIsLoading(false);
          if (response?.success) {
            if (response.data.error) {
              setError(response.data.error);
            } else {
              setDrafts(response.data.drafts || response.data);
            }
          } else {
            setError(response?.error || 'Failed to generate drafts. Is the backend running?');
          }
        }
      );
    } catch (err) {
      setIsLoading(false);
      setError('Connection error');
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    e.stopPropagation();
  };

  const handleMouseEvent = (e: React.MouseEvent) => {
    e.stopPropagation();
  };

  const selectAiDraft = (draftContent: string) => {
    // Re-focus the last known editor before inserting
    if (lastActiveEditor.current) {
      lastActiveEditor.current.focus();
    }
    insertIntoGmail(draftContent);
    setIsOpen(false);
    setPrompt("");
    setDrafts([]);
  };

  return (
    <div
      ref={containerRef}
      onKeyDown={handleKeyDown}
      onKeyUp={handleKeyDown}
      onKeyPress={handleKeyDown}
      onClick={handleMouseEvent}
      onMouseDown={handleMouseEvent}
      onMouseUp={handleMouseEvent}
    >
      {/* Trigger Button */}
      <button
        onClick={() => {
          // Capture the currently focused editor before opening the popover
          const active = document.activeElement as HTMLElement;
          if (active?.getAttribute('role') === 'textbox' && active?.getAttribute('contenteditable') === 'true') {
            lastActiveEditor.current = active;
          }
          setIsOpen(!isOpen);
        }}
        className={cn(
          "flex items-center gap-2 px-3 py-1.5 rounded-xl transition-all text-[13px] font-semibold whitespace-nowrap ml-1",
          isOpen
            ? "text-teal-600 bg-teal-50"
            : "text-slate-500 hover:text-teal-600 hover:bg-teal-50"
        )}
        title="Draft with AI"
      >
        <Sparkles size={16} />
        Draft with AI
      </button>

      {/* Popover */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            transition={{ duration: 0.2 }}
            className={cn(
              "absolute bottom-[calc(100%+12px)] left-4 right-4 z-[10000] flex flex-col overflow-hidden",
              "bg-white border border-slate-200 rounded-2xl shadow-[0_12px_40px_rgba(0,0,0,0.12)]"
            )}
          >
            <div className="relative p-5 flex flex-col">
              <textarea
                autoFocus
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleGenerate();
                  }
                }}
                placeholder="Draft an email about..."
                className={cn(
                  "w-full min-h-[80px] max-h-[200px] text-[15px] resize-none outline-none border-none font-sans",
                  "placeholder:text-slate-300 text-slate-800 bg-transparent leading-relaxed"
                )}
                disabled={isLoading}
              />

              <div className="flex justify-end items-end mt-2">
                <div className="flex items-center gap-3">
                  <span className="text-[11px] text-slate-400 font-medium hidden sm:inline-block">
                    <kbd className="font-sans px-1.5 py-0.5 bg-slate-50 rounded text-slate-400 border border-slate-200">Enter</kbd> to generate
                  </span>

                  <button
                    onClick={handleGenerate}
                    disabled={isLoading || !prompt.trim()}
                    className={cn(
                      "w-8 h-8 flex items-center justify-center bg-teal-600 text-white rounded-full transition-all shadow-sm",
                      isLoading || !prompt.trim()
                        ? "opacity-50 cursor-not-allowed"
                        : "hover:bg-teal-700 hover:shadow-md"
                    )}
                  >
                    {isLoading ? (
                      <Loader2 size={16} className="animate-spin" />
                    ) : (
                      <ArrowRight size={16} strokeWidth={2.5} />
                    )}
                  </button>
                </div>
              </div>
            </div>

            {drafts.length > 0 && (
              <div className="px-5 pb-5 pt-3 border-t border-slate-50 max-h-[250px] overflow-y-auto bg-slate-50/50">
                <div className="text-[11px] font-bold uppercase tracking-widest text-slate-500 mb-3">Select a Draft</div>
                <div className="flex flex-col gap-3">
                  {drafts.map((draft, idx) => (
                    <button
                      key={idx}
                      onClick={() => selectAiDraft(draft)}
                      className="text-left bg-white border border-slate-200 hover:border-teal-500 hover:shadow-md transition-all rounded-xl p-4 text-[13px] text-slate-700 leading-relaxed group relative overflow-hidden"
                    >
                      <div className="absolute inset-0 bg-teal-50/0 group-hover:bg-teal-50/50 transition-colors pointer-events-none" />
                      <div className="relative z-10 whitespace-pre-wrap">{draft}</div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {error && (
              <div className="px-5 pb-4 text-red-500 text-[12px] font-medium">
                {error}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default DraftAssistant;

import React, { useState, useRef, useEffect } from 'react';
import {
  Sparkles, ArrowRight, Loader2,
  RefreshCw, Scissors, Maximize2, AlignLeft
} from 'lucide-react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

type EditAction = "simplify" | "improve" | "rewrite" | "shorten" | "lengthen" | "custom";

interface AIBubbleMenuProps {
  selection: {
    text: string;
    rect: DOMRect;
  } | null;
  onAction: (action: EditAction, prompt?: string) => Promise<void>;
  onClose: () => void;
}

const actions: { key: EditAction; label: string; icon: React.ElementType }[] = [
  { key: "simplify", label: "Simplify", icon: AlignLeft },
  { key: "improve", label: "Improve", icon: Sparkles },
  { key: "rewrite", label: "Rewrite", icon: RefreshCw },
  { key: "shorten", label: "Shorten", icon: Scissors },
  { key: "lengthen", label: "Lengthen", icon: Maximize2 },
];

export const AIBubbleMenu = ({ selection, onAction, onClose }: AIBubbleMenuProps) => {
  const [loading, setLoading] = useState(false);
  const [activeAction, setActiveAction] = useState<EditAction | null>(null);
  const [customPrompt, setCustomPrompt] = useState("");
  const [error, setError] = useState<string | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  // Click-outside to close — but NOT while loading
  // Uses composedPath() to correctly handle clicks inside Shadow DOM
  useEffect(() => {
    if (!selection) return;

    const handleClickOutside = (e: MouseEvent) => {
      if (loading) return;
      const path = e.composedPath();
      if (menuRef.current && !path.includes(menuRef.current)) {
        onClose();
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [selection, onClose, loading]);

  // Smart positioning
  const [coords, setCoords] = useState<{ top: number; left: number }>({ top: 0, left: 0 });

  useEffect(() => {
    if (!selection || !menuRef.current) return;

    const PADDING = 16;
    const menuWidth = menuRef.current.offsetWidth;
    const menuHeight = menuRef.current.offsetHeight;
    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;

    let left = selection.rect.left;
    if (left < PADDING) left = PADDING;
    else if (left + menuWidth > viewportWidth - PADDING) left = viewportWidth - menuWidth - PADDING;

    let top = selection.rect.bottom + 12;
    if (top + menuHeight > viewportHeight - PADDING) {
      top = selection.rect.top - menuHeight - 12;
    }

    setCoords({ top, left });
  }, [selection]);

  if (!selection) return null;

  const handleAction = async (action: EditAction, prompt?: string) => {
    setLoading(true);
    setActiveAction(action);
    setError(null);

    try {
      await onAction(action, prompt);
      // On success: close the bubble
      setLoading(false);
      setActiveAction(null);
      onClose();
    } catch (err: any) {
      // On failure: show error, stay open
      setError(err.message || "Action failed");
      setLoading(false);
      setActiveAction(null);
    }
  };

  const handleCustomSubmit = () => {
    if (!customPrompt.trim() || loading) return;
    handleAction("custom", customPrompt);
    setCustomPrompt("");
  };

  const style: React.CSSProperties = {
    position: 'fixed',
    top: `${coords.top}px`,
    left: `${coords.left}px`,
    zIndex: 100000,
  };

  return (
    <div
      ref={menuRef}
      style={style}
      className="flex flex-col bg-white rounded-xl shadow-[0_8px_30px_rgba(0,0,0,0.12)] border border-slate-200 overflow-hidden min-w-[320px]"
      onMouseDown={(e) => e.stopPropagation()}
    >

      {/* Action Buttons Row */}
      <div className="flex items-center gap-0.5 px-1.5 py-1.5">
        {actions.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            onClick={() => handleAction(key)}
            disabled={loading}
            className={cn(
              "flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-medium rounded-lg transition-all whitespace-nowrap",
              loading && activeAction === key
                ? "text-teal-600 bg-teal-50"
                : "text-slate-600 hover:text-teal-600 hover:bg-slate-50",
              loading && activeAction !== key && "opacity-50 cursor-not-allowed"
            )}
          >
            {loading && activeAction === key ? (
              <Loader2 size={13} className="animate-spin" />
            ) : (
              <Icon size={13} strokeWidth={2} />
            )}
            {label}
          </button>
        ))}
      </div>

      {/* Custom Prompt Row */}
      <div className="flex items-center gap-2 px-2.5 pb-2 pt-0.5">
        <input
          type="text"
          value={customPrompt}
          onChange={(e) => setCustomPrompt(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              handleCustomSubmit();
            }
            e.stopPropagation();
          }}
          placeholder="Or, tell us how to change this text..."
          className="flex-1 text-[12px] text-slate-700 placeholder:text-slate-400 bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5 outline-none focus:border-teal-400 transition-colors"
          disabled={loading}
        />
        <button
          onClick={handleCustomSubmit}
          disabled={!customPrompt.trim() || loading}
          className="w-7 h-7 flex items-center justify-center bg-teal-600 text-white rounded-lg hover:bg-teal-700 disabled:opacity-40 disabled:cursor-not-allowed transition-all shrink-0"
        >
          {loading && activeAction === "custom" ? (
            <Loader2 size={13} className="animate-spin" />
          ) : (
            <ArrowRight size={13} strokeWidth={2.5} />
          )}
        </button>
      </div>

      {/* Error Message */}
      {error && (
        <div className="px-3 pb-2 text-[11px] text-red-500 font-medium">
          {error}
        </div>
      )}
    </div>
  );
};

'use client';

import { Sparkles } from 'lucide-react';

interface AIInsightCardProps {
  insights?: string[];
  actionLabel?: string;
  onAction?: () => void;
  title?: string;
}

export function AIInsightCard({
  actionLabel = 'Ask AavaasIQ',
  onAction,
  title = 'AavaasIQ Assistant',
}: AIInsightCardProps) {
  return (
    <div className="fixed bottom-6 right-6 z-40 flex flex-col items-end gap-2 group">
      {/* ── Floating Bot Button ───────────────────────────────────────── */}
      <div className="relative">
        {/* Pulsing ring */}
        <span className="absolute inset-0 rounded-full bg-primary-500 opacity-20 animate-ping pointer-events-none" />

        <button
          type="button"
          onClick={() => onAction?.()}
          aria-label={title || actionLabel}
          className="
            relative w-14 h-14 rounded-full
            bg-primary-600 hover:bg-primary-700 active:scale-95
            text-white shadow-xl hover:shadow-primary-500/30
            flex items-center justify-center
            transition-all duration-200 cursor-pointer
            border-2 border-white dark:border-[#0f141c]
          "
        >
          <Sparkles className="w-6 h-6" />
        </button>

        {/* Label tooltip on hover (desktop) */}
        <div
          className="
            absolute bottom-full right-0 mb-2
            px-2.5 py-1 rounded-lg
            bg-neutral-900 dark:bg-neutral-100
            text-white dark:text-neutral-900
            text-[11px] font-semibold whitespace-nowrap
            opacity-0 group-hover:opacity-100
            pointer-events-none
            shadow-lg transition-opacity duration-150
          "
          aria-hidden="true"
        >
          {title}
        </div>
      </div>
    </div>
  );
}

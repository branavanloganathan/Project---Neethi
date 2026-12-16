import React, { useMemo } from 'react';
import { parseStructuredDocumentBlocks } from '../../lib/document-formatter';

interface StructuredDocumentViewProps {
  text: string;
  emptyPlaceholder?: string;
  className?: string;
}

export const StructuredDocumentView: React.FC<StructuredDocumentViewProps> = ({
  text,
  emptyPlaceholder = 'No document content generated yet.',
  className = '',
}) => {
  const blocks = useMemo(() => parseStructuredDocumentBlocks(text || ''), [text]);

  if (!text || !text.trim() || blocks.length === 0) {
    return (
      <div
        className={`rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 p-4 text-xs text-zinc-500 ${className}`}
      >
        {emptyPlaceholder}
      </div>
    );
  }

  return (
    <div
      className={`rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 p-4 sm:p-5 text-xs leading-relaxed text-zinc-800 dark:text-zinc-200 space-y-3 ${className}`}
    >
      {blocks.map((block, idx) => {
        if (block.type === 'court_caption') {
          return (
            <div
              key={`blk-${idx}`}
              className="border-b border-zinc-300 dark:border-zinc-700 pb-2.5 text-center space-y-0.5"
            >
              {block.lines.map((line, lIdx) => (
                <div
                  key={`cap-${lIdx}`}
                  className="text-xs sm:text-sm font-bold tracking-wide text-zinc-950 dark:text-white"
                >
                  {line}
                </div>
              ))}
            </div>
          );
        }

        if (block.type === 'meta_group') {
          return (
            <div
              key={`blk-${idx}`}
              className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-3 space-y-1.5"
            >
              {block.rows.map((row, rIdx) => (
                <div key={`meta-${rIdx}`} className="grid grid-cols-1 sm:grid-cols-12 gap-1 sm:gap-2">
                  {row.label ? (
                    <span className="sm:col-span-3 font-bold text-zinc-900 dark:text-zinc-100">
                      {row.label}:
                    </span>
                  ) : null}
                  <span
                    className={`${
                      row.label ? 'sm:col-span-9' : 'sm:col-span-12'
                    } whitespace-pre-line text-zinc-700 dark:text-zinc-300`}
                  >
                    {row.value}
                  </span>
                </div>
              ))}
            </div>
          );
        }

        if (block.type === 'heading') {
          return (
            <h4
              key={`blk-${idx}`}
              className={`pt-2 font-bold text-zinc-950 dark:text-white ${
                block.level === 1
                  ? 'text-xs sm:text-sm border-b border-zinc-200 dark:border-zinc-800 pb-1'
                  : 'text-xs'
              }`}
            >
              {block.text}
            </h4>
          );
        }

        if (block.type === 'numbered_item') {
          return (
            <div key={`blk-${idx}`} className="flex items-start gap-2.5 pl-1">
              <span className="font-bold text-zinc-950 dark:text-white shrink-0 min-w-[24px]">
                {block.marker}
              </span>
              <p className="leading-relaxed text-zinc-800 dark:text-zinc-200">{block.text}</p>
            </div>
          );
        }

        if (block.type === 'bullet_item') {
          return (
            <div key={`blk-${idx}`} className="flex items-start gap-2.5 pl-2">
              <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-zinc-700 dark:bg-zinc-300 shrink-0" />
              <p className="leading-relaxed text-zinc-800 dark:text-zinc-200">{block.text}</p>
            </div>
          );
        }

        if (block.type === 'signature') {
          return (
            <div
              key={`blk-${idx}`}
              className="pt-3 border-t border-zinc-200/80 dark:border-zinc-800/80 space-y-0.5 font-medium text-zinc-900 dark:text-zinc-100"
            >
              {block.lines.map((line, sIdx) => (
                <div key={`sig-${sIdx}`}>{line}</div>
              ))}
            </div>
          );
        }

        return (
          <p key={`blk-${idx}`} className="leading-relaxed text-zinc-800 dark:text-zinc-200">
            {block.text}
          </p>
        );
      })}
    </div>
  );
};

import React from 'react';

interface SampleBadgeProps {
  show?: boolean;
  className?: string;
}

/**
 * Subtle visual indicator displayed ONLY on initial demonstration records (`isSample === true`).
 * User-created records (`isSample === false`) never render this badge.
 */
export function SampleBadge({ show, className = '' }: SampleBadgeProps) {
  if (!show) return null;
  return (
    <span
      title="Initial demonstration sample record"
      className={`inline-flex items-center rounded-md border border-slate-200 bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-600 ${className}`}
    >
      Sample
    </span>
  );
}

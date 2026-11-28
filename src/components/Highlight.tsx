import React from 'react';

interface HighlightProps {
  text: string;
  query?: string;
  markClassName?: string;
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export const Highlight: React.FC<HighlightProps> = ({
  text,
  query,
  markClassName = 'bg-amber-200/85 text-[var(--tx)] font-extrabold px-0.5 rounded-xs',
}) => {
  const trimmed = query?.trim();
  if (!trimmed || !text) {
    return <>{text}</>;
  }

  const tokens = Array.from(
    new Set(
      trimmed
        .split(/\s+/)
        .map((t) => t.trim())
        .filter(Boolean)
    )
  );
  if (tokens.length === 0) {
    return <>{text}</>;
  }

  const pattern = new RegExp(`(${tokens.map(escapeRegExp).join('|')})`, 'gi');
  const parts = text.split(pattern);

  return (
    <>
      {parts.map((part, idx) => {
        if (!part) return null;
        const isMatch = tokens.some(
          (t) => part.toLowerCase() === t.toLowerCase()
        );
        if (!isMatch) {
          return <React.Fragment key={idx}>{part}</React.Fragment>;
        }
        return (
          <mark key={idx} className={markClassName}>
            {part}
          </mark>
        );
      })}
    </>
  );
};

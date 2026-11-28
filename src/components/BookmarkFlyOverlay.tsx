import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Bookmark } from 'lucide-react';

export interface BookmarkFlyItem {
  id: number;
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  color: string;
}

interface BookmarkFlyOverlayProps {
  items: BookmarkFlyItem[];
  onDone: (id: number) => void;
}

const SingleFlyBookmark: React.FC<{
  item: BookmarkFlyItem;
  onDone: (id: number) => void;
}> = ({ item, onDone }) => {
  const [pos, setPos] = useState({
    x: item.startX,
    y: item.startY,
    scale: 1.15,
    opacity: 1,
    rotate: 0,
  });

  useEffect(() => {
    const duration = 640;
    const startTime = performance.now();
    // 二次贝塞尔抛物线控制点：向上抬高弧线
    const ctrlX = (item.startX + item.endX) / 2 - 24;
    const ctrlY = Math.min(item.startY, item.endY) - 115;

    let rafId = 0;
    const tick = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / duration);
      const ease = 1 - Math.pow(1 - t, 2.2);
      const inv = 1 - ease;

      const x =
        inv * inv * item.startX +
        2 * inv * ease * ctrlX +
        ease * ease * item.endX;
      const y =
        inv * inv * item.startY +
        2 * inv * ease * ctrlY +
        ease * ease * item.endY;

      setPos({
        x,
        y,
        scale: t < 0.35 ? 1.25 : Math.max(0.45, 1.25 - (t - 0.35) * 1.15),
        opacity: t > 0.78 ? Math.max(0, 1 - (t - 0.78) / 0.22) : 1,
        rotate: t * 24,
      });

      if (t < 1) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        onDone(item.id);
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [item, onDone]);

  return (
    <div
      className="fixed top-0 left-0 pointer-events-none z-[80] w-7 h-7 rounded-full flex items-center justify-center shadow-lg border border-white/80"
      style={{
        backgroundColor: item.color,
        transform: `translate3d(${pos.x - 14}px, ${pos.y - 14}px, 0) scale(${pos.scale}) rotate(${pos.rotate}deg)`,
        opacity: pos.opacity,
      }}
      aria-hidden="true"
    >
      <Bookmark className="w-3.5 h-3.5 text-white fill-white" />
    </div>
  );
};

export const BookmarkFlyOverlay: React.FC<BookmarkFlyOverlayProps> = ({
  items,
  onDone,
}) => {
  if (typeof document === 'undefined' || items.length === 0) return null;

  return createPortal(
    <>
      {items.map((item) => (
        <SingleFlyBookmark key={item.id} item={item} onDone={onDone} />
      ))}
    </>,
    document.body
  );
};

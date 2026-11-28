import React, { useEffect, useRef, useState } from 'react';
import { PackageCard, PackageCardProps } from './PackageCard';

interface LazyPackageCardProps extends PackageCardProps {
  minHeight?: number;
}

export const LazyPackageCard: React.FC<LazyPackageCardProps> = ({
  minHeight = 268,
  ...cardProps
}) => {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [isVisible, setIsVisible] = useState(
    () => typeof IntersectionObserver === 'undefined'
  );

  useEffect(() => {
    if (isVisible) return;
    const node = hostRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') {
      setIsVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setIsVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: '140px 0px' }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [isVisible]);

  return (
    <div
      ref={hostRef}
      className="h-full"
      style={!isVisible ? { minHeight } : undefined}
    >
      {isVisible ? (
        <PackageCard {...cardProps} />
      ) : (
        <div
          aria-hidden="true"
          className="rounded-2xl border border-[var(--line)] bg-[var(--card)] overflow-hidden"
          style={{ height: minHeight }}
        >
          <div className="h-36 theme-skeleton" />
          <div className="p-3.5 space-y-2">
            <div className="h-3 w-28 rounded theme-skeleton" />
            <div className="h-4 w-4/5 rounded theme-skeleton-strong" />
            <div className="h-3 w-2/3 rounded theme-skeleton" />
          </div>
        </div>
      )}
    </div>
  );
};

import React from 'react';
import { PackageItem, ThemeKey } from '../types/resort';
import { AiProductPosterSpec } from '../utils/posterEngine';
import { PosterShareModal } from './PosterShareModal';

export interface ProductPosterModalProps {
  pkg: PackageItem;
  appliedTheme?: ThemeKey;
  isOnline?: boolean;
  cachedSpec?: AiProductPosterSpec | null;
  aiSpecCache?: AiProductPosterSpec | null;
  onCacheSpec?: (pkgId: string, spec: AiProductPosterSpec) => void;
  onCacheAiSpec?: (pkgId: string, spec: AiProductPosterSpec) => void;
  onNotify: (msg: string, tone?: 'default' | 'warning') => void;
  onClose: () => void;
}

export const ProductPosterModal: React.FC<ProductPosterModalProps> = ({
  pkg,
  appliedTheme,
  isOnline,
  cachedSpec,
  aiSpecCache,
  onCacheSpec,
  onCacheAiSpec,
  onNotify,
  onClose,
}) => (
  <PosterShareModal
    mode="product"
    pkg={pkg}
    appliedTheme={appliedTheme ?? pkg.theme}
    isOnline={isOnline}
    aiSpecCache={cachedSpec ?? aiSpecCache ?? null}
    onCacheAiSpec={onCacheSpec ?? onCacheAiSpec}
    onNotify={onNotify}
    onClose={onClose}
  />
);

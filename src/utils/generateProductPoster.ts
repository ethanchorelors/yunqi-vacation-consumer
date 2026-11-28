import { PackageItem } from '../types/resort';
import {
  AiProductPosterSpec,
  generatePosterDataUrl,
  THEME_POSTER_PALETTES,
} from './posterEngine';

export { THEME_POSTER_PALETTES };
export type { AiProductPosterSpec };

export async function generateProductPosterDataUrl(
  pkg: PackageItem,
  aiSpec?: AiProductPosterSpec | null
): Promise<{ dataUrl: string; usedAiSpec: AiProductPosterSpec | null }> {
  return generatePosterDataUrl({ kind: 'product', pkg, aiSpec });
}

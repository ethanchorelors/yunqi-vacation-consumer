import { BookingOrder, ThemeKey } from '../types/resort';
import {
  generatePosterDataUrl,
  THEME_POSTER_PALETTES,
} from './posterEngine';

export { THEME_POSTER_PALETTES };

export async function generateOrderPosterDataUrl(
  order: BookingOrder,
  themeOverride?: ThemeKey,
  options?: { privacyMask?: boolean }
): Promise<string> {
  const { dataUrl } = await generatePosterDataUrl({
    kind: 'order',
    order,
    themeOverride,
    privacyMask: options?.privacyMask ?? true,
  });
  return dataUrl;
}

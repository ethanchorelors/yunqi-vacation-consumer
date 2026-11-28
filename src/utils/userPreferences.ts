import { PACKAGES, SCENES, THEME_LIBRARY } from '../data/resortData';
import { BookingOrder, SceneId, ThemeKey } from '../types/resort';

export interface UserTravelPreferences {
  preferredThemes: string[];
  preferredScenes: string[];
  recentDestinations: string[];
  reviewHighlights: string[];
  summary: string;
}

export function buildUserTravelPreferences(
  bookings: BookingOrder[],
  savedPackageIds: string[]
): UserTravelPreferences {
  const themeScores = new Map<ThemeKey, number>();
  const sceneScores = new Map<SceneId, number>();
  const destinationsSet = new Set<string>();
  const reviewTagSet = new Set<string>();

  bookings.forEach((order) => {
    const weight = order.status === 'completed' ? 2.5 : order.status === 'active' ? 2 : 0.5;
    themeScores.set(order.theme, (themeScores.get(order.theme) ?? 0) + weight);
    destinationsSet.add(order.destination);

    const matchedPkg = PACKAGES.find((p) => p.id === order.packageId);
    matchedPkg?.scenes.forEach((sc) => {
      sceneScores.set(sc, (sceneScores.get(sc) ?? 0) + weight);
    });

    order.review?.tags?.forEach((tag) => reviewTagSet.add(tag));
  });

  savedPackageIds.forEach((pkgId) => {
    const pkg = PACKAGES.find((p) => p.id === pkgId);
    if (!pkg) return;
    themeScores.set(pkg.theme, (themeScores.get(pkg.theme) ?? 0) + 1.5);
    destinationsSet.add(pkg.destination);
    pkg.scenes.forEach((sc) => {
      sceneScores.set(sc, (sceneScores.get(sc) ?? 0) + 1.5);
    });
  });

  const preferredThemes = Array.from(themeScores.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([key]) => THEME_LIBRARY[key]?.name ?? key);

  const preferredScenes = Array.from(sceneScores.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 2)
    .map(([scId]) => SCENES.find((s) => s.id === scId)?.label ?? scId);

  const recentDestinations = Array.from(destinationsSet).slice(0, 4);
  const reviewHighlights = Array.from(reviewTagSet).slice(0, 4);

  const themeText = preferredThemes.length > 0 ? preferredThemes.join('/') : '自然风光';
  const sceneText = preferredScenes.length > 0 ? preferredScenes.join('、') : '舒缓自由行';
  const reviewText =
    reviewHighlights.length > 0
      ? `，注重${reviewHighlights.slice(0, 2).join('与')}`
      : '，看重低拥挤度与体验质感';

  return {
    preferredThemes,
    preferredScenes,
    recentDestinations,
    reviewHighlights,
    summary: `偏爱「${themeText}」主题与「${sceneText}」节奏${reviewText}`,
  };
}

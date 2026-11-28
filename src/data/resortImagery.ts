import type { PackageItem, ThemeKey } from '../types/resort';

/** Editorial destination photography used as illustrative mood imagery in the preview. */
const COVER_BY_THEME: Record<ThemeKey, string> = {
  ocean: '/media/editorial-dongji-coast.webp',
  forest: '/media/moganshan-grove.webp',
  heritage: '/media/hongcun-river.webp',
  grassland: '/media/editorial-hulunbuir.webp',
  snow: '/media/editorial-changbaishan.webp',
  city: '/media/editorial-shanghai-rooftop.webp',
  desert: '/media/editorial-tengger.webp',
  blossom: '/media/mountain-cloud.webp',
  autumn: '/media/mountain-cloud.webp',
};

export interface ResortGalleryPhoto {
  src: string;
  caption: string;
  alt: string;
}

function photo(src: string, caption: string, alt: string): ResortGalleryPhoto {
  return { src, caption, alt };
}

const GALLERY_BY_THEME: Record<ThemeKey, ResortGalleryPhoto[]> = {
  ocean: [
    photo('/media/editorial-dongji-coast.webp', '东海岛屿海岸', '东极岛海岸目的地氛围示意图'),
    photo('/media/demo-dongji-stone-house.webp', '海岛住宿灵感', '海岛石屋与海景露台场景示意图'),
    photo('/media/demo-dongji-fishing-boat.webp', '近海体验灵感', '东海近海渔船体验场景示意图'),
    photo('/media/sea-sunset.webp', '海边日落', '海边日落目的地氛围示意图'),
    photo('/media/demo-dongji-seafood-dinner.webp', '海岛餐食灵感', '海边海鲜晚餐场景示意图'),
  ],
  forest: [
    photo('/media/moganshan-grove.webp', '竹林山居', '莫干山竹林山居目的地氛围示意图'),
    photo('/media/mountain-village.webp', '山谷村落', '山谷民宿村落场景示意图'),
    photo('/media/mountain-cloud.webp', '清晨云海', '山间晨雾与云海目的地氛围示意图'),
  ],
  heritage: [
    photo('/media/hongcun-river.webp', '水巷古村', '徽州古村水巷目的地氛围示意图'),
    photo('/media/hongcun-sunset.webp', '古村暮色', '古村夕照目的地氛围示意图'),
    photo('/media/mountain-village.webp', '古村周边山居', '山村与山居场景示意图'),
  ],
  grassland: [
    photo('/media/editorial-hulunbuir.webp', '草原风光', '呼伦贝尔草原目的地氛围示意图'),
    photo('/media/demo-grassland-camp.webp', '草原营地灵感', '内蒙古草原营地场景示意图'),
    photo('/media/editorial-tengger.webp', '旷野地貌', '北方旷野目的地风光示意图'),
  ],
  snow: [
    photo('/media/editorial-changbaishan.webp', '雪岭林海', '长白山雪岭林海目的地氛围示意图'),
    photo('/media/changbai-resort.webp', '雪境度假', '雪山度假场景示意图'),
    photo('/media/mountain-cloud.webp', '山间晨雾', '山地晨雾目的地氛围示意图'),
  ],
  city: [
    photo('/media/editorial-shanghai-rooftop.webp', '城市天际线', '上海城市天际线目的地氛围示意图'),
    photo('/media/demo-shanghai-rooftop.webp', '屋顶露台灵感', '上海屋顶露台晚间场景示意图'),
  ],
  desert: [
    photo('/media/editorial-tengger.webp', '沙海日落', '腾格里沙漠目的地氛围示意图'),
    photo('/media/demo-tengger-stargazing.webp', '沙漠营地灵感', '腾格里沙漠星空营地场景示意图'),
  ],
  blossom: [
    photo('/media/mountain-cloud.webp', '雪峰与山谷', '山谷与云海目的地氛围示意图'),
    photo('/media/mountain-village.webp', '山村春日', '山村与山居目的地氛围示意图'),
    photo('/media/hongcun-sunset.webp', '村落暮色', '古村暮色目的地氛围示意图'),
  ],
  autumn: [
    photo('/media/mountain-cloud.webp', '山间晨雾', '山地晨雾目的地氛围示意图'),
    photo('/media/mountain-village.webp', '木屋山村', '山村木屋目的地氛围示意图'),
    photo('/media/hongcun-sunset.webp', '山村暮色', '村落夕照目的地氛围示意图'),
  ],
};

export function getResortCover(theme: ThemeKey): string {
  return COVER_BY_THEME[theme] || '/media/dongji-coast.webp';
}

/**
 * Photo sets are illustrative mood imagery, not seller/property photography.
 * Where a theme has fewer unique local assets, keep the shorter honest gallery
 * rather than duplicating or implying additional product-specific photos.
 */
export function getPackageGallery(pkg: PackageItem): ResortGalleryPhoto[] {
  return GALLERY_BY_THEME[pkg.theme] || [
    photo(getResortCover(pkg.theme), '目的地风光', `${pkg.destination}目的地氛围示意图`),
  ];
}

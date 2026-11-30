import type { PackageItem, ThemeKey } from '../types/resort';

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
    photo('/media/demo-dongji-stone-house.webp', '悬崖观海石屋', '海岛石屋与海景露台场景示意图'),
    photo('/media/demo-dongji-fishing-boat.webp', '近海出海海钓', '东海近海渔船体验场景示意图'),
    photo('/media/sea-sunset.webp', '橘子海日落', '海边日落目的地氛围示意图'),
    photo('/media/demo-dongji-seafood-dinner.webp', '海风海鲜晚宴', '海边海鲜晚餐场景示意图'),
  ],
  forest: [
    photo('/media/moganshan-grove.webp', '幽篁竹林山居', '莫干山竹林山居目的地氛围示意图'),
    photo('/media/mountain-cloud.webp', '清晨山谷云海', '山间晨雾与云海目的地氛围示意图'),
    photo('/media/mountain-village.webp', '山野宿集村落', '山谷民宿村落场景示意图'),
  ],
  heritage: [
    photo('/media/hongcun-river.webp', '月沼水巷古村', '徽州古村水巷目的地氛围示意图'),
    photo('/media/hongcun-sunset.webp', '徽州古村暮色', '古村夕照目的地氛围示意图'),
    photo('/media/mountain-village.webp', '皖南古宅院落', '山村与古宅庭院场景示意图'),
  ],
  grassland: [
    photo('/media/editorial-hulunbuir.webp', '九曲草原风光', '呼伦贝尔草原目的地氛围示意图'),
    photo('/media/demo-grassland-camp.webp', '观星牧场营地', '内蒙古草原营地场景示意图'),
    photo('/media/editorial-tengger.webp', '北疆旷野暮色', '北方旷野目的地风光示意图'),
  ],
  snow: [
    photo('/media/editorial-changbaishan.webp', '长白雪岭林海', '长白山雪岭林海目的地氛围示意图'),
    photo('/media/changbai-resort.webp', '雪地温泉度假', '雪山度假与汤池场景示意图'),
    photo('/media/mountain-cloud.webp', '雪峰山间晨雾', '山地晨雾目的地氛围示意图'),
  ],
  city: [
    photo('/media/editorial-shanghai-rooftop.webp', '外滩城市天际线', '上海城市天际线目的地氛围示意图'),
    photo('/media/demo-shanghai-rooftop.webp', '屋顶露台微醺', '上海屋顶露台晚间场景示意图'),
    photo('/media/sea-sunset.webp', '江畔黄昏晚霞', '水岸暮色晚霞氛围示意图'),
  ],
  desert: [
    photo('/media/editorial-tengger.webp', '金色沙海日落', '腾格里沙漠目的地氛围示意图'),
    photo('/media/demo-tengger-stargazing.webp', '沙脊星空营帐', '腾格里沙漠星空营地场景示意图'),
    photo('/media/demo-grassland-camp.webp', '大漠夜宿营火', '西北旷野星空营火场景示意图'),
  ],
  blossom: [
    photo('/media/mountain-cloud.webp', '雪峰桃花峡谷', '雪峰与山谷云海目的地氛围示意图'),
    photo('/media/mountain-village.webp', '林芝春日村落', '山村春日目的地氛围示意图'),
    photo('/media/hongcun-sunset.webp', '山谷日落余晖', '村落夕照暮色氛围示意图'),
  ],
  autumn: [
    photo('/media/mountain-cloud.webp', '神仙湾晨雾', '北疆山地晨雾目的地氛围示意图'),
    photo('/media/mountain-village.webp', '图瓦原木小院', '山村木屋目的地氛围示意图'),
    photo('/media/hongcun-sunset.webp', '金色山村暮色', '秋日村落夕照氛围示意图'),
  ],
};

const GALLERY_BY_PACKAGE_ID: Record<string, ResortGalleryPhoto[]> = {
  'pkg-dongji-listen': [
    photo('/media/editorial-dongji-coast.webp', '东极悬崖海岸', '东极岛海岸风光实景'),
    photo('/media/demo-dongji-stone-house.webp', '观海石屋露台', '悬崖观海石屋民宿场景'),
    photo('/media/demo-dongji-fishing-boat.webp', '老船长近海海钓', '近海海钓渔船体验'),
    photo('/media/demo-dongji-seafood-dinner.webp', '沙滩海鲜烧烤', '落日沙滩海鲜晚宴'),
    photo('/media/sea-sunset.webp', '东海橘子日落', '海边日落余晖'),
  ],
  'pkg-dongji-boat': [
    photo('/media/demo-dongji-fishing-boat.webp', '包船海上巡游', '包船出海巡游体验'),
    photo('/media/dongji-coast.webp', '离岛礁石港湾', '东极岛港湾海岸风景'),
    photo('/media/demo-dongji-seafood-dinner.webp', '甲板海鲜长桌', '甲板海鲜晚宴'),
    photo('/media/sea-sunset.webp', '海面落日余晖', '海面黄昏落日'),
  ],
  'pkg-anji-team': [
    photo('/media/mountain-village.webp', '安吉山谷营地', '山谷草坪团建营地'),
    photo('/media/moganshan-grove.webp', '竹林轻徒步径', '翠绿竹海山林风光'),
    photo('/media/mountain-cloud.webp', '山谷清晨云雾', '山谷云海日出'),
  ],
  'pkg-shanghai-team': [
    photo('/media/demo-shanghai-rooftop.webp', '屋顶露台晚宴', '屋顶酒吧颁奖餐酒晚宴'),
    photo('/media/editorial-shanghai-rooftop.webp', '浦江天际线', '上海外滩城市天际线'),
  ],
};

export function getResortCover(theme: ThemeKey): string {
  return COVER_BY_THEME[theme] || '/media/dongji-coast.webp';
}

export function getPackageGalleryByThemeOrId(
  packageId: string | undefined,
  theme: ThemeKey,
  destination?: string
): ResortGalleryPhoto[] {
  if (packageId && GALLERY_BY_PACKAGE_ID[packageId]) {
    return GALLERY_BY_PACKAGE_ID[packageId];
  }
  return (
    GALLERY_BY_THEME[theme] ?? [
      photo(
        getResortCover(theme),
        destination ? `${destination} · 实景风光` : '目的地风光',
        `${destination || '目的地'}氛围示意图`
      ),
    ]
  );
}

export function getPackageGallery(pkg: PackageItem): ResortGalleryPhoto[] {
  return getPackageGalleryByThemeOrId(pkg.id, pkg.theme, pkg.destination);
}

import React, { useEffect } from 'react';
import {
  Building2,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  MapPin,
  QrCode,
  ShieldCheck,
  X,
} from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import {
  APPLE_DURATION,
  APPLE_EASE,
  APPLE_SPRING_SHEET,
} from '../utils/motionPrimitives';
import { PackageItem, ServiceItem } from '../types/resort';

interface MerchantVenueProfile {
  tagline: string;
  intro: string;
  address: string;
  transitTip: string;
  durationLabel: string;
  steps: Array<{ title: string; desc: string }>;
}

const KNOWN_MERCHANT_PROFILES: Record<string, MerchantVenueProfile> = {
  东极海运服务中心: {
    tagline: '舟山群岛客运官方协作窗口',
    intro:
      '负责朱家尖蜈蚣峙码头至庙子湖岛往返实名船票出票、候船VIP通道引导与码头行李协助，省去旺季现场排队购票环节。',
    address: '舟山市普陀区朱家尖蜈蚣峙码头客运大厅 3 号专属窗口',
    transitTip: '建议于开航前 35 分钟抵达码头大厅，凭统一核销码与身份证件优先换取登船凭证。',
    durationLabel: '接驳与航程约 110 分钟',
    steps: [
      { title: '码头窗口亮码签到', desc: '在 3 号专属窗口出示套餐统一核销码，核对出行人实名信息。' },
      { title: '领取船票并走优先通道', desc: '工作人员协助快速换取往返电子/纸质船票，免大厅常规排队。' },
      { title: '登船前往庙子湖岛', desc: '按广播提示登船，抵岛后即刻衔接民宿行李接应。' },
    ],
  },
  东海屿石民宿: {
    tagline: '东极岛悬崖一线观海设计宿集',
    intro:
      '依庙子湖东侧礁石海岸而建的石头房子群落，推窗直面东海日出与渔船归港，房间配备海景露台、定制海盐洗护与现磨手冲咖啡角。',
    address: '东极镇庙子湖岛财伯公广场东侧 18 号（海崖步道旁）',
    transitTip: '庙子湖码头下船后步行约 8 分钟即达，亦可于工作区预约民宿小哥码头免费行李代提。',
    durationLabel: '14:00 起入住 · 次日 12:00 退房',
    steps: [
      { title: '前台扫码核销办理', desc: '到达民宿大堂出示统一核销码并登记身份证件，免繁琐押金手续。' },
      { title: '享用欢迎海盐茶饮', desc: '管家带领参观观海露台，送上欢迎海盐气泡饮并确认次日早餐时段。' },
      { title: '露台海景早餐', desc: '次日清晨可选择在海崖露台或客房阳台享用双人现做海岛早餐。' },
    ],
  },
  老陈渔船俱乐部: {
    tagline: '20年本地船长带队近海休闲海钓',
    intro:
      '由持证东极老渔民船长运营的合规休闲海钓船队，熟悉庙子湖周边礁盘鱼汛，配备专业海钓竿、南极磷虾饵与成人/儿童救生衣。',
    address: '庙子湖避风港 2 号休闲渔业泊位',
    transitTip: '自民宿沿海岸线漫步约 10 分钟抵达避风港泊位，建议穿防滑运动鞋并做好防晒。',
    durationLabel: '出海体验约 2.5 小时',
    steps: [
      { title: '泊位签到与安全穿戴', desc: '核对统一核销码登船，船长讲解近海安全须知并分发救生衣与钓具。' },
      { title: '驶往避风礁盘垂钓', desc: '船长根据当日潮汐择点下锚，手把手指导挂饵与起竿节奏。' },
      { title: '渔获免费清蒸加工', desc: '返港后所钓鱼获可直接交由合作海风餐厅免费清蒸或煮鲜汤。' },
    ],
  },
  屿岸海风餐厅: {
    tagline: '南湾砾石滩一线日落海鲜烧烤席',
    intro:
      '独占南湾海滩景观位的主厨烧烤厨房，每日直接从清晨归港渔船采购当季梭子蟹、厚壳贻贝与东海大黄鱼，炭火现烤搭配特调海岛冷饮。',
    address: '庙子湖岛南湾砾石滩观景露台 04 桌区',
    transitTip: '日落前后海风较凉，餐厅备有披肩；海钓返港后可直接顺路步行 5 分钟抵达。',
    durationLabel: '建议用餐时长约 90 分钟',
    steps: [
      { title: '沙滩露台席位核销', desc: '到店报套餐预订人信息并亮码核销，直接入座预留海景露台席位。' },
      { title: '现开鲜活海鲜烧烤', desc: '主厨按当日渔获配齐双人套餐，若有自带海钓鱼获同步交由后厨加工。' },
      { title: '落日音乐微醺收尾', desc: '伴随海浪与暮色完成晚餐，步行返回悬崖石屋休息。' },
    ],
  },
  莫干山接驳车队: {
    tagline: '德清高铁站至莫干山景区直达专车',
    intro:
      '配备宽敞七座商务车型与当地熟悉盘山路况的专职司机，提前完成莫干山景区车辆进山备案，无缝对接高铁出站与山居入住。',
    address: '湖州德清高铁站东广场出站口专属商务接驳车位',
    transitTip: '下单后司机将在出发前一日主动联系核对车次，出站即上车直达宿集门口。',
    durationLabel: '车程约 40 分钟',
    steps: [
      { title: '出站口汇合亮码', desc: '出高铁闸机后与接驳司机汇合，扫描核销码确认上车人数与行李。' },
      { title: '盘山竹海专车直达', desc: '经竹林景观大道上山，车内备有瓶装矿泉水与儿童安全座椅（需提前备注）。' },
      { title: '宿集门口落客交接', desc: '直达民宿大堂落客，司机协助将行李搬运至前台。' },
    ],
  },
  莫干山云境宿集: {
    tagline: '竹海云端亲子山居度假村落',
    intro:
      '坐落于莫干山劳岭村半山竹海之间，270度全景落地窗直面晨雾云海，亲子套房专配室内小帐篷、儿童绘本角与天然山泉恒温泡池。',
    address: '浙江省湖州市德清县莫干山镇劳岭村岭坑里 12 号',
    transitTip: '山间昼夜温差约 8℃，建议携带薄外套；自驾客人可免费停放宿集专属充电车位。',
    durationLabel: '14:00 入住 · 含次日山野早餐',
    steps: [
      { title: '大堂核销办入住', desc: '出示套餐统一核销码领取房卡，管家同步介绍竹林步道与泡池开放时间。' },
      { title: '亲子布景与山泉体验', desc: '进房即可使用儿童绘本帐篷，傍晚可预约山泉恒温池注水。' },
      { title: '晨雾露台早餐', desc: '次日 07:30–10:00 享用当地现挖春笋汤面与有机农家早点。' },
    ],
  },
  山野自然营地: {
    tagline: '持证自然导师带队溪谷研学',
    intro:
      '专注于莫干山竹林生态与儿童自然美育的户外营地，配备专业山地向导、安全手杖及天然植物锤染工具包，路线平缓对亲子极其友好。',
    address: '莫干山云境宿集北侧竹林溪谷入口集合亭',
    transitTip: '建议穿着防滑运动鞋与长裤，营地入口处备有驱蚊液与备用饮用水补给。',
    durationLabel: '徒步与手作约 2 小时',
    steps: [
      { title: '溪谷入口签到领装备', desc: '出示核销码签到，领取登山手杖、放大镜及植物拓染帆布包材料。' },
      { title: '导师带队竹林轻徒步', desc: '沿清澈溪谷识别蕨类、竹笋与山间昆虫，采集天然落叶花瓣。' },
      { title: '草坪植物敲染创作', desc: '在营地木屋完成专属植物拓染手提袋并带回家留念。' },
    ],
  },
  外滩壹号公馆: {
    tagline: '百年外滩历史建筑群设计精品酒店',
    intro:
      '由外滩老建筑改建而成的城市设计酒店，保留高挑拱窗与水磨石细节，露台房可俯瞰黄浦江转角天际线，并享延迟退房至次日 15:00 礼遇。',
    address: '上海市黄浦区中山东一路外滩历史建筑群礼宾入口',
    transitTip: '地铁 2/10 号线南京东路站步行约 7 分钟，酒店提供住客礼宾代客泊车指引。',
    durationLabel: '14:00 入住 · 延迟至次日 15:00 退房',
    steps: [
      { title: '礼宾台扫码入住', desc: '于酒店大堂出示统一核销码办理手续，自动激活次日 15:00 延迟退房权限。' },
      { title: '气泡酒欢迎礼遇', desc: '入住后由礼宾呈上冰镇欢迎气泡酒与外滩历史街区导览卡。' },
      { title: '惬意慢退房', desc: '次日上午 City Walk 归来后仍可从容整理行李再办理退房。' },
    ],
  },
  'The Roof Bistro': {
    tagline: '外滩 9F 天际线露台主厨餐酒馆',
    intro:
      '坐拥陆家嘴对岸全景的屋顶露台餐厅，由米其林经历主厨按季节设计五道式晚宴菜单，并由驻店侍酒师精选两款佐餐酒或无酒精特调。',
    address: '外滩壹号公馆 9F 星空露台餐厅',
    transitTip: '建议比预约用餐时间提前 10 分钟上楼落座，日落亮灯时段露台拍照光线最佳。',
    durationLabel: '五道式晚宴约 120 分钟',
    steps: [
      { title: '露台接待处核销入座', desc: '向餐厅迎宾出示统一核销码，引导至预留天际线景观双人席位。' },
      { title: '季节五道式餐酒呈现', desc: '侍酒师确认饮品偏好后依次呈献前菜、海鲜主菜与手工甜品。' },
      { title: '露台夜景小酌漫谈', desc: '餐后可在露台吧台继续欣赏浦江夜色。' },
    ],
  },
  城筑漫游事务所: {
    tagline: '建筑师领衔的梧桐区私房导览团队',
    intro:
      '由城市建筑学者与历史街区研究者组成的独立漫游机构，串联安福路、武康路与复兴西路未对外公开的小众老洋房细节，含沿途精品咖啡一杯。',
    address: '上海市徐汇区安福路与武康路交汇处梧桐树下集合点',
    transitTip: '建议穿舒适步行鞋，遇细雨天讲师将免费提供透明折叠雨伞。',
    durationLabel: '深度徒步讲解约 2 小时',
    steps: [
      { title: '集合点扫码领导览耳机', desc: '核销后领取无线轻量化讲解耳机，确保街区漫步时清晰听讲。' },
      { title: '建筑立面与弄堂故事解析', desc: '沿静谧梧桐树荫走读 8 处经典近代住宅与街角小店。' },
      { title: '精品手冲咖啡收尾', desc: '漫步终点于合作独立咖啡馆兑换手冲咖啡，讲师推荐周边逛店路线。' },
    ],
  },
  月沼书院别院: {
    tagline: '宏村月沼旁两百年清代徽商古宅宿集',
    intro:
      '修缮保留木构雕花与天井采光的徽派古宅别院，全屋配置隐形地暖与新风系统，清晨推窗即见月沼倒影与白墙黛瓦。',
    address: '安徽省黄山市黟县宏村景区月沼北畔 08 号',
    transitTip: '专车送至宏村南门游客中心后，由古宅管家免费推车代提行李步行 6 分钟入园。',
    durationLabel: '14:00 入住 · 含围炉早茶',
    steps: [
      { title: '景区南门交接与入园核销', desc: '联系管家出示统一核销码，领取景区电子通行凭证与行李接应。' },
      { title: '古宅天井茶叙欢迎礼', desc: '办理入住后于八角亭院落品尝黄山毛峰与徽州茶点。' },
      { title: '清晨错峰月沼漫步', desc: '次日 07:00 可随管家走静谧晨雾古巷，避开旅行团人流。' },
    ],
  },
  南湖灶房私厨: {
    tagline: '宏村南湖画桥边地道徽菜家宴厨房',
    intro:
      '坚持每日清晨选购黟县山泉冷水鳜鱼与农家土菜的徽菜私厨，遵循传统火候烹制臭鳜鱼、毛豆腐与刀板香，支持按同行老人及儿童调整咸辣度。',
    address: '宏村景区南湖东岸画桥步行约 80 米临湖院落',
    transitTip: '午餐高峰在 12:15 前后，已含预约优先留桌权益，凭核销码可直接入座。',
    durationLabel: '含 4 次正餐家宴',
    steps: [
      { title: '到店亮码确认预留席位', desc: '报套餐预订姓名并扫码核销当餐权益，免去景区餐厅等位。' },
      { title: '按人数定制忌口与现烹', desc: '厨师确认辣度与儿童加餐偏好后现烧徽州招牌菜品。' },
      { title: '同步记录后续餐次额度', desc: '系统自动更新剩余用餐次数，随时可约下一顿午/晚餐。' },
    ],
  },
  老胡开文工坊: {
    tagline: '百年非遗制墨传习所与手工体验空间',
    intro:
      '由徽墨非遗传承师傅亲自示范点烟、揉坯与描金技艺的小班工坊，提供天然矿植物金粉与定制红木礼盒，成品可直接带走留念。',
    address: '宏村水圳中街非遗手工街区 14 号院',
    transitTip: '距离月沼书院步行约 4 分钟，工坊备有围裙与袖套，无需担心衣物沾墨。',
    durationLabel: '手作体验约 75 分钟',
    steps: [
      { title: '工坊前台签到领工具包', desc: '出示核销码领取徽墨素坯、狼毫细笔与天然金粉盘。' },
      { title: '非遗师傅示范描金技法', desc: '学习徽墨吉祥纹样与楷书填金技巧，完成专属铭文。' },
      { title: '礼盒封装与证书盖印', desc: '吹干后装入锦盒并加盖工坊传习印章带回收藏。' },
    ],
  },
  竹隐山房餐厅: {
    tagline: '莫干山竹林有机农场直供山野厨房',
    intro:
      '自有高山蔬菜园与散养竹林鸡合作厨房，所有食材清晨现采下锅，提供大人钟爱的笋干烧肉及专为孩子研制的低盐鲜汤餐标。',
    address: '莫干山镇劳岭村云境宿集西侧竹林餐厅楼',
    transitTip: '早中晚三餐及下午茶均可在房内提前预约出餐时间，支持户外露台用餐。',
    durationLabel: '含 3 正餐与山谷下午茶',
    steps: [
      { title: '餐厅核销选择用餐时段', desc: '扫码激活餐食套票，预约正餐与下午茶上桌时间。' },
      { title: '大人与儿童分席营养配餐', desc: '同步端上现挖春笋土鸡煲与儿童低盐膳食。' },
      { title: '竹林茶席享用山谷下午茶', desc: '午后可在观景露台兑换莫干黄芽与手工山核桃点心。' },
    ],
  },
  长白松雪度假酒店: {
    tagline: '长白山雪场滑进滑出暖屋亲子酒店',
    intro:
      '紧邻初级与中级雪道的滑雪度假酒店，配备直通雪具大厅的恒温烘干通道，客房内标配全屋加湿、儿童防滑拖鞋与雪景落地窗。',
    address: '吉林省白山市抚松县长白山国际度假区雪道东麓 1 号',
    transitTip: '机场专车直达酒店礼宾大门，办理入住后可直接在 B1 雪具通道换装上雪。',
    durationLabel: '15:00 入住 · 连住 2 晚',
    steps: [
      { title: '前台扫码领房卡与雪卡', desc: '出示统一核销码同步激活房卡、滑雪场门禁及温泉入场权限。' },
      { title: 'B1 通道直入雪具大厅', desc: '使用专属暖气储物柜寄存雪板，穿雪鞋直出雪道。' },
      { title: '夜归暖屋湿气舒缓养护', desc: '回房即可启用加湿新风系统与烘干鞋架，备战次日滑行。' },
    ],
  },
  腾格里星曜营地: {
    tagline: '深入腾格里沙海腹地的全景星空宿营地',
    intro:
      '远离城市光污染的独立沙丘观星穹顶帐篷营地，内部配备全景电动天窗、地暖、独立干湿分离卫浴与防沙加湿设备。',
    address: '内蒙古阿拉善左旗腾格里沙漠天鹅湖西侧沙脊线营地',
    transitTip: '游客集散中心换乘沙漠越野车约 35 分钟抵达营地，含全程行李随车托运。',
    durationLabel: '15:00 入营 · 含双晚星空观测',
    steps: [
      { title: '集散点亮码乘越野进沙海', desc: '在沙漠驿站核销后换乘营地硬派越野车深入核心沙丘。' },
      { title: '入住星空穹顶帐篷', desc: '管家介绍天窗开闭与地暖控温方式，分发防沙面罩与鞋套。' },
      { title: '夜幕天文望远镜观星', desc: '晚间由天文向导带领在沙丘平台辨识银河与深空星座。' },
    ],
  },
};

function buildServiceDetailProfile(
  srv: ServiceItem,
  pkg: PackageItem,
  guestsLabel: string
): MerchantVenueProfile {
  const known = KNOWN_MERCHANT_PROFILES[srv.merchant];
  if (known) {
    return known;
  }

  switch (srv.category) {
    case '住':
      return {
        tagline: `${pkg.destination}平台严选合作住宿`,
        intro: `为「${pkg.title}」甄选的合作度假宿集，已按「${guestsLabel}」规格锁定对应房型与配套礼遇（${srv.detail}），全程支持一码通核销入住。`,
        address: `${pkg.destination}核心度假区 · ${srv.merchant}前台大堂`,
        transitTip: '到达前台出示订单统一核销码与有效身份证件即可快速办理入住，无需重复支付房费押金。',
        durationLabel: srv.timeHint ? `建议 ${srv.timeHint} 办理入住` : '14:00 后可办理入住',
        steps: [
          { title: '前台亮码签到', desc: `向「${srv.merchant}」前台出示统一核销码并登记入住人证件。` },
          { title: '权益确认与入住', desc: `核对「${guestsLabel}」房型配置及配套早茶/欢迎礼遇。` },
          { title: '随行礼宾衔接', desc: '如需延迟退房或行李协助，可在订单行程工作区直接联系管家。' },
        ],
      };
    case '食':
      return {
        tagline: `${pkg.destination}风味主厨合作餐厅`,
        intro: `严选本地口碑餐饮空间，按「${guestsLabel}」规格备齐特色套餐菜品（${srv.detail}），省去热门门店等位与点单烦恼。`,
        address: `${pkg.destination} · ${srv.merchant}接待台`,
        transitTip: '如有饮食禁忌、过敏食材或儿童清淡口味需求，可于用餐前通过行程礼宾提前备注入厨。',
        durationLabel: srv.timeHint ? `建议用餐时段 ${srv.timeHint}` : '用餐时长约 90 分钟',
        steps: [
          { title: '到店优先核销入座', desc: `向餐厅迎宾出示统一核销码，免常规等位直接入座预留席位。` },
          { title: '现做风味套餐上桌', desc: `按「${guestsLabel}」规格呈献完整套餐内容（${srv.detail}）。` },
          { title: '餐后顺畅衔接行程', desc: '核销状态实时同步至全队行程单，同行伙伴可同步查看。' },
        ],
      };
    case '玩':
      return {
        tagline: `${pkg.destination}在地特色体验合作方`,
        intro: `提供持证领队与完备装备支持的地道玩乐项目（${srv.detail}），已包含在套餐一价全包权益中，现场无强制二次消费。`,
        address: `${pkg.destination} · ${srv.merchant}集合接待点`,
        transitTip: '建议提前 10–15 分钟抵达点位并穿着舒适鞋服；若遇恶劣天气将优先协调改期或替补项目。',
        durationLabel: srv.timeHint ? `预约时段 ${srv.timeHint}` : '体验时长约 2 小时',
        steps: [
          { title: '集合点扫码领取装备', desc: `于「${srv.merchant}」出示统一核销码签到并穿戴基础装备。` },
          { title: '向导带队核心体验', desc: `在专业人员引导下完成全套体验内容（${srv.detail}）。` },
          { title: '体验结束与后续指引', desc: '完成节点核销后，可查看下一站推荐出发时间。' },
        ],
      };
    case '行':
      return {
        tagline: `${pkg.destination}专属接驳与通行保障`,
        intro: `由平台认证车队/客运窗口承接的交通接驳服务（${srv.detail}），提前完成景区通行与时刻匹配，让度假第一公里更从容。`,
        address: `${pkg.destination}交通枢纽 · ${srv.merchant}专属接驳点`,
        transitTip: '出发前可在行程工作区查看精确点位与建议出发时间，到点直接亮码通行。',
        durationLabel: srv.timeHint ? `接驳发车 ${srv.timeHint}` : '全程准点衔接',
        steps: [
          { title: '专属位置汇合核销', desc: `按提示位置与「${srv.merchant}」服务人员汇合，出示核销码验证。` },
          { title: '舒适直达目的地', desc: `行李随车妥善放置，直达下一站度假点位。` },
          { title: '交接完成同步记录', desc: '行程卡片自动标记已完成，后续接驳时间智能提醒。' },
        ],
      };
    case '管家':
    default:
      return {
        tagline: `${pkg.destination}全流程专属度假管家`,
        intro: `为您统筹多商家核销衔接、避峰动线与突发行程微调（${srv.detail}），让整段旅程像有一位在地老友随行照料。`,
        address: `${pkg.destination}在线及现场礼宾服务站`,
        transitTip: '预订后可在行程任意节点的「工作区」一键联系礼宾，响应快速。',
        durationLabel: srv.timeHint || '全行程覆盖支持',
        steps: [
          { title: '行前动线与偏好确认', desc: '下单后自动同步出发日期与人数规格，提前排查天气或时段冲突。' },
          { title: '旅途中实时衔接协调', desc: '协助沟通接驳时间、餐厅忌口或临时改期请求。' },
          { title: '一站式核销账单留存', desc: '所有节点统一一码核销，结束后可生成完整旅途纪念档案。' },
        ],
      };
  }
}

export interface PackageServiceRowProps {
  service: ServiceItem;
  destination: string;
  isActive?: boolean;
  onSelect: (service: ServiceItem) => void;
}

export const PackageServiceRow: React.FC<PackageServiceRowProps> = ({
  service,
  destination,
  isActive = false,
  onSelect,
}) => {
  return (
    <button
      type="button"
      onClick={() => onSelect(service)}
      aria-expanded={isActive}
      aria-label={`展开「${service.title}」商户详情、地理位置与服务流程`}
      className={`group w-full min-h-[64px] px-3.5 py-3 flex items-start justify-between gap-3 text-left transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--pri)] ${
        isActive
          ? 'bg-[var(--pri-xl)]'
          : 'bg-[var(--card)] hover:bg-[var(--pri-xl)]/45 active:bg-[var(--pri-xl)]/70'
      }`}
    >
      <div className="flex items-start gap-2.5 min-w-0 flex-1">
        <span
          aria-hidden="true"
          className={`w-7 h-7 rounded-xl text-[11px] font-extrabold flex items-center justify-center shrink-0 mt-0.5 transition-colors ${
            isActive
              ? 'bg-[var(--pri-d)] text-white'
              : 'bg-[var(--pri-xl)] text-[var(--pri-d)] group-hover:bg-[var(--pri-l)]'
          }`}
        >
          {service.category}
        </span>

        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-extrabold text-[var(--tx)] group-hover:text-[var(--pri-d)] transition-colors truncate">
              {service.title}
            </span>
            {service.timeHint && (
              <span className="text-[10.5px] font-bold text-[var(--pri-d)] whitespace-nowrap shrink-0 tabular-nums">
                {service.timeHint}
              </span>
            )}
          </div>

          <div className="mt-0.5 text-[11px] text-[var(--tx2)] line-clamp-1">
            {service.detail}
          </div>

          <div className="mt-1.5 flex items-center gap-1.5 text-[10.5px] font-semibold text-[var(--tx3)] min-w-0">
            <Building2 className="w-3 h-3 shrink-0 text-[var(--pri)]" />
            <span className="truncate text-[var(--tx2)]">{service.merchant}</span>
            <span aria-hidden="true">·</span>
            <MapPin className="w-3 h-3 shrink-0 text-[var(--tx3)]" />
            <span className="shrink-0">{destination}</span>
          </div>
        </div>
      </div>

      <span className="inline-flex items-center gap-1 text-[10.5px] font-bold text-[var(--pri-d)] shrink-0 pt-1 whitespace-nowrap">
        <span>{isActive ? '已展开' : '详情'}</span>
        <ChevronDown
          className={`w-3.5 h-3.5 transition-transform duration-200 ${
            isActive ? 'rotate-180' : ''
          }`}
        />
      </span>
    </button>
  );
};

interface PackageServiceDrawerProps {
  service: ServiceItem;
  pkg: PackageItem;
  guestsLabel: string;
  powerSavingMode?: boolean;
  onSelectService?: (service: ServiceItem) => void;
  onClose: () => void;
}

export const PackageServiceDrawer: React.FC<PackageServiceDrawerProps> = ({
  service,
  pkg,
  guestsLabel,
  powerSavingMode = false,
  onSelectService,
  onClose,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const shouldReduceMotion = powerSavingMode || Boolean(prefersReducedMotion);
  const profile = buildServiceDetailProfile(service, pkg, guestsLabel);

  const currentIdx = pkg.services.findIndex((item) => item.id === service.id);
  const totalCount = pkg.services.length;
  const prevService = currentIdx > 0 ? pkg.services[currentIdx - 1] : null;
  const nextService =
    currentIdx >= 0 && currentIdx < totalCount - 1
      ? pkg.services[currentIdx + 1]
      : null;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopImmediatePropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [onClose]);

  return (
    <motion.div
      key="package-service-drawer-backdrop"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: shouldReduceMotion ? 0.1 : APPLE_DURATION.backdrop, ease: APPLE_EASE }}
      onClick={onClose}
      className="absolute inset-0 z-30 bg-black/50 backdrop-blur-xs flex items-end justify-center overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-labelledby="srv-drawer-title"
    >
      <motion.section
        key="package-service-drawer-sheet"
        initial={shouldReduceMotion ? { opacity: 0 } : { y: '100%', opacity: 0.92 }}
        animate={{ y: 0, opacity: 1 }}
        exit={
          shouldReduceMotion
            ? { opacity: 0, transition: { duration: 0.1 } }
            : { y: '100%', opacity: 0.85, transition: { duration: APPLE_DURATION.sheetExit, ease: APPLE_EASE } }
        }
        transition={
          shouldReduceMotion
            ? { duration: 0.12 }
            : APPLE_SPRING_SHEET
        }
        drag={shouldReduceMotion ? false : 'y'}
        dragConstraints={{ top: 0, bottom: 0 }}
        dragElastic={{ top: 0.04, bottom: 0.35 }}
        onDragEnd={(_, info) => {
          if (info.offset.y > 68 || info.velocity.y > 340) {
            onClose();
          }
        }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-h-[85%] bg-[var(--card)] rounded-t-3xl border-t border-[var(--line)] shadow-2xl flex flex-col will-change-transform overflow-hidden"
      >
        {/* 底部抽屉抓手与头部栏 */}
        <div className="pt-2 px-4 pb-3 border-b border-[var(--line2)] bg-[var(--card)] shrink-0">
          <div className="w-10 h-1 rounded-full bg-slate-300 dark:bg-slate-600 mx-auto mb-2" />
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-2 -ml-1 rounded-xl inline-flex items-center gap-1 text-xs font-bold text-[var(--pri-d)] hover:bg-[var(--pri-xl)] transition-colors cursor-pointer shrink-0 whitespace-nowrap"
            >
              <ChevronLeft className="w-4 h-4 shrink-0" />
              <span>收起</span>
            </button>

            <div className="min-w-0 text-center">
              <div className="text-[10.5px] font-bold text-[var(--pri-d)] tabular-nums truncate">
                {service.category}类节点 · {currentIdx + 1}/{totalCount} · {profile.durationLabel}
              </div>
              <h3
                id="srv-drawer-title"
                className="text-sm font-extrabold text-[var(--tx)] truncate"
              >
                {service.title}
              </h3>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="关闭商户与位置抽屉"
              className="w-11 h-11 rounded-full bg-[var(--bg)] hover:bg-[var(--line2)] flex items-center justify-center cursor-pointer shrink-0 transition-colors"
            >
              <X className="w-4 h-4 text-[var(--tx)]" />
            </button>
          </div>
        </div>

        {/* 抽屉卡片主体内容 */}
        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
          {/* 1. 当前出行规格已含权益 */}
          <div className="p-3 rounded-2xl bg-[var(--pri-xl)] border border-[var(--pri)]/20 space-y-1">
            <div className="text-[11px] font-extrabold text-[var(--pri-d)] flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              <span>当前「{guestsLabel}」已含服务权益</span>
            </div>
            <p className="text-xs font-semibold text-[var(--tx)] leading-relaxed">
              {service.detail}
            </p>
          </div>

          {/* 2. 合作商户介绍 */}
          <section aria-label="合作商户详情" className="space-y-1.5">
            <div className="text-[11px] font-extrabold text-[var(--tx3)] tracking-wide">
              合作商户介绍
            </div>
            <div className="rounded-2xl border border-[var(--line)] bg-[var(--bg)] p-3.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-9 h-9 rounded-xl bg-white border border-[var(--line)] flex items-center justify-center text-[var(--pri-d)] shrink-0">
                    <Building2 className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold text-[var(--tx)] truncate">
                      {service.merchant}
                    </div>
                    <div className="text-[10.5px] font-semibold text-[var(--pri-d)] truncate mt-0.5">
                      {profile.tagline}
                    </div>
                  </div>
                </div>
                <span className="text-[10px] font-bold text-[var(--pri-d)] whitespace-nowrap shrink-0">
                  平台认证履约
                </span>
              </div>
              <p className="text-[11.5px] text-[var(--tx2)] leading-relaxed">
                {profile.intro}
              </p>
            </div>
          </section>

          {/* 3. 地理位置与抵达指引 */}
          <section aria-label="地理位置与抵达指引" className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <div className="text-[11px] font-extrabold text-[var(--tx3)] tracking-wide">
                地理位置与抵达指引
              </div>
              <span className="text-[10.5px] font-semibold text-[var(--tx2)]">
                {pkg.destination}
              </span>
            </div>
            <div className="rounded-2xl border border-[var(--line)] bg-[var(--bg)] p-3.5 space-y-2">
              <div className="flex items-start gap-2">
                <MapPin className="w-4 h-4 text-[var(--pri-d)] shrink-0 mt-0.5" />
                <div className="text-xs font-bold text-[var(--tx)] leading-snug">
                  {profile.address}
                </div>
              </div>
              <div className="pt-2 border-t border-[var(--line2)] flex items-start gap-2 text-[11px] text-[var(--tx2)] leading-relaxed">
                <Clock className="w-3.5 h-3.5 text-[var(--tx3)] shrink-0 mt-0.5" />
                <span>{profile.transitTip}</span>
              </div>
            </div>
          </section>

          {/* 4. 现场核销与服务流程 */}
          <section aria-label="服务流程" className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="text-[11px] font-extrabold text-[var(--tx3)] tracking-wide">
                现场核销与服务流程
              </div>
              <span className="inline-flex items-center gap-1 text-[10.5px] font-bold text-[var(--pri-d)]">
                <QrCode className="w-3 h-3" />
                <span>一码通用</span>
              </span>
            </div>

            <ol className="space-y-2.5">
              {profile.steps.map((step, idx) => (
                <li key={idx} className="flex items-start gap-2.5">
                  <div className="flex flex-col items-center shrink-0 pt-0.5">
                    <span className="w-5 h-5 rounded-full bg-[var(--pri-d)] text-white text-[10.5px] font-extrabold flex items-center justify-center tabular-nums">
                      {idx + 1}
                    </span>
                    {idx < profile.steps.length - 1 && (
                      <span
                        aria-hidden="true"
                        className="w-px h-5 bg-[var(--line)] mt-1"
                      />
                    )}
                  </div>
                  <div className="min-w-0 flex-1 pb-0.5">
                    <div className="text-xs font-extrabold text-[var(--tx)]">
                      {step.title}
                    </div>
                    <p className="text-[11px] text-[var(--tx2)] leading-relaxed mt-0.5">
                      {step.desc}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </section>

          <div className="flex items-start gap-2 text-[10.5px] text-[var(--tx2)] leading-relaxed pt-1">
            <ShieldCheck className="w-3.5 h-3.5 text-[var(--pri)] shrink-0 mt-0.5" />
            <span>
              本项服务已打包纳入「{pkg.title}」，预订后自动生成统一核销码与行程导航点位。
            </span>
          </div>
        </div>

        {/* 抽屉底部操作栏：支持相邻服务节点快速切换 */}
        <div className="px-4 py-3 border-t border-[var(--line2)] bg-[var(--card)] flex items-center gap-2 shrink-0">
          {onSelectService && totalCount > 1 && (
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                disabled={!prevService}
                onClick={() => prevService && onSelectService(prevService)}
                aria-label="查看上一项服务节点"
                className="min-h-[44px] px-3 rounded-full border border-[var(--line)] bg-[var(--bg)] text-xs font-bold text-[var(--tx)] inline-flex items-center gap-1 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-[var(--line2)] transition-colors cursor-pointer whitespace-nowrap"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>上一项</span>
              </button>
              <button
                type="button"
                disabled={!nextService}
                onClick={() => nextService && onSelectService(nextService)}
                aria-label="查看下一项服务节点"
                className="min-h-[44px] px-3 rounded-full border border-[var(--line)] bg-[var(--bg)] text-xs font-bold text-[var(--tx)] inline-flex items-center gap-1 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-[var(--line2)] transition-colors cursor-pointer whitespace-nowrap"
              >
                <span>下一项</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={onClose}
            className="flex-1 min-h-[44px] py-2.5 px-4 rounded-full bg-[var(--pri-d)] text-xs font-extrabold text-white shadow-xs active:scale-[0.98] transition-transform cursor-pointer whitespace-nowrap"
          >
            完成查看
          </button>
        </div>
      </motion.section>
    </motion.div>
  );
};

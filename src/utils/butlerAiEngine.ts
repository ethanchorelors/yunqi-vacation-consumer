import {
  BookingOrder,
  ButlerReplyEmotion,
  CouponItem,
  PackageItem,
  TravelerProfile,
} from '../types/resort';
import {
  ButlerAiActionCard,
  ButlerAiCapability,
  ButlerAiChatMessage,
  ButlerAiRecommendationItem,
  ButlerVoiceControlCommand,
  ButlerVoiceToneAnalysis,
} from '../types/butlerAi';
import type { VacationPersonaResult } from '../components/VacationPersonalityModule';
import type { BrowsingHistoryEntry } from './browsingHistory';
import { scoreButlerRecommendations } from '../data/butlerData';
import { resolvePersonaEmotionProfile } from '../data/butlerReactionConfig';

interface ButlerAiContextInput {
  activeOrder: BookingOrder | null;
  allOrders: BookingOrder[];
  travelers: TravelerProfile[];
  coupons?: CouponItem[];
  pointsBalance?: number;
  vacationPersona?: VacationPersonaResult | null;
  browsingHistory?: BrowsingHistoryEntry[];
  catalogPackages: PackageItem[];
  weather?: {
    condition?: string;
    tempMin?: number;
    tempMax?: number;
    regionLabel?: string;
  };
}

export interface ButlerAiApiResponse {
  reply: string;
  capability: ButlerAiCapability;
  capabilityLabel: string;
  emotion?: ButlerReplyEmotion;
  emotionLabel?: string;
  actionCard?: ButlerAiActionCard;
  recommendations?: ButlerAiRecommendationItem[];
  suggestedQuestions: string[];
}

export async function fetchButlerAiAssistant(
  query: string,
  history: ButlerAiChatMessage[],
  context: ButlerAiContextInput,
  intentCategory: 'all' | 'recommend' | 'query' | 'action' | 'advice' = 'all'
): Promise<ButlerAiApiResponse> {
  const activeOrder = context.activeOrder;
  const activeUnverified = activeOrder?.steps.filter((s) => !s.verified) ?? [];

  try {
    const res = await fetch('/api/butler/ai-assistant', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        query,
        intentCategory,
        history: history.slice(-6).map((h) => ({
          sender: h.sender,
          text: h.text,
        })),
        context: {
          activeOrder: activeOrder
            ? {
                id: activeOrder.id,
                packageTitle: activeOrder.packageTitle,
                destination: activeOrder.destination,
                checkInDate: activeOrder.checkInDate,
                status: activeOrder.status,
                qrPassCode: activeOrder.qrPassCode,
                totalPrice: activeOrder.totalPrice,
                guests: activeOrder.guests,
                unverifiedCount: activeUnverified.length,
                steps: activeOrder.steps.map((st) => ({
                  id: st.id,
                  title: st.title,
                  day: st.day,
                  time: st.time,
                  merchant: st.merchant,
                  verified: st.verified,
                  code: st.code,
                })),
              }
            : undefined,
          allOrders: context.allOrders.map((o) => ({
            id: o.id,
            packageTitle: o.packageTitle,
            destination: o.destination,
            status: o.status,
            checkInDate: o.checkInDate,
            verifiedCount: o.steps.filter((s) => s.verified).length,
            totalSteps: o.steps.length,
          })),
          travelers: context.travelers.map((t) => ({
            name: t.name,
            dietaryOrNeed: t.dietaryOrNeed,
          })),
          pointsBalance: context.pointsBalance ?? 0,
          coupons: (context.coupons ?? []).map((c) => ({
            id: c.id,
            title: c.title,
            discount: c.discountValue,
            minSpend: c.minSpend,
          })),
          vacationPersona: context.vacationPersona
            ? {
                title: context.vacationPersona.personaName,
                tag: context.vacationPersona.personaTag,
                traits: context.vacationPersona.personaSubTags,
                idealTheme: context.vacationPersona.idealTheme,
              }
            : null,
          browsingHistory: (context.browsingHistory ?? []).slice(0, 10).map((b) => ({
            id: b.id,
            kind: b.kind,
            title: b.title,
            destination: b.destination,
            theme: b.theme,
            dwellMs: b.dwellMs,
            viewCount: b.viewCount,
            viewedAt: b.viewedAt,
          })),
          weather: context.weather,
          catalogPackages: context.catalogPackages.slice(0, 8).map((p) => ({
            id: p.id,
            title: p.title,
            destination: p.destination,
            theme: p.theme,
            price: p.price,
            summary: p.summary,
            highlights: p.highlights,
          })),
        },
      }),
    });

    if (!res.ok) {
      throw new Error(`API returned ${res.status}`);
    }

    const data = (await res.json()) as ButlerAiApiResponse;
    if (data && typeof data.reply === 'string') {
      return data;
    }
  } catch (err) {
    console.warn('Butler AI API failed or offline, falling back to local reasoning:', err);
  }

  // 离线/异常时兜底的高保真本地规则与上下文推理引擎
  return generateLocalButlerAiResponse(query, context, intentCategory);
}

export function generateLocalButlerAiResponse(
  query: string,
  context: ButlerAiContextInput,
  intentCategory: 'all' | 'recommend' | 'query' | 'action' | 'advice' = 'all'
): ButlerAiApiResponse {
  const q = query.toLowerCase();
  const activeOrder = context.activeOrder;
  const unverifiedStep = activeOrder?.steps.find((s) => !s.verified);
  const catalog = context.catalogPackages;

  // 1. 处理类意图 (Action)
  if (
    intentCategory === 'action' ||
    q.includes('核销') ||
    q.includes('出示') ||
    q.includes('开票') ||
    q.includes('派单') ||
    q.includes('接驳') ||
    q.includes('行李') ||
    q.includes('处理')
  ) {
    if ((q.includes('核销') || q.includes('节点')) && activeOrder && unverifiedStep) {
      return {
        reply: `已为您定位当前行程【${activeOrder.packageTitle}】待核销的体验节点：${unverifiedStep.day} ${unverifiedStep.time} · ${unverifiedStep.title}（${unverifiedStep.merchant}）。点击下方操作卡即可一键完成核销并同步商户核销系统。`,
        capability: 'action',
        capabilityLabel: '业务处理',
        emotion: 'reassuring',
        emotionLabel: '稳妥护航',
        actionCard: {
          type: 'verify_step',
          title: `快捷核销：${unverifiedStep.title}`,
          description: `商户：${unverifiedStep.merchant} · 凭证码：${unverifiedStep.code || activeOrder.qrPassCode || 'YQ-PASS'}`,
          actionLabel: '一键核销此项体验',
          orderId: activeOrder.id,
          stepId: unverifiedStep.id,
          stepTitle: unverifiedStep.title,
        },
        suggestedQuestions: ['出示我的全包通行码', '查剩余未核销项目', '联系驻地专属管家'],
      };
    }

    if (q.includes('码') || q.includes('通行') || q.includes('出示')) {
      if (activeOrder) {
        return {
          reply: `为您调取当前行程【${activeOrder.destination}】的统一全包数字通行码：${activeOrder.qrPassCode || 'YQ-PASS-8820'}。已在下方生成即时展示卡，点击即可弹窗出示给商户验票员扫码。`,
          capability: 'action',
          capabilityLabel: '业务处理',
          emotion: 'reassuring',
          emotionLabel: '稳妥护航',
          actionCard: {
            type: 'open_qr',
            title: `${activeOrder.destination} · 全包数字通行证`,
            description: `通行码：${activeOrder.qrPassCode || 'YQ-PASS'} · 已生效履约中`,
            actionLabel: '出示统一核销通行码',
            orderId: activeOrder.id,
          },
          suggestedQuestions: ['核销下一个体验节点', '查看行程完整时间表', '今日天气与穿衣指南'],
        };
      }
    }

    if (q.includes('票') || q.includes('发票')) {
      return {
        reply: `云栖度假支持一价全包对公结算与电子发票。若您的订单已支付生效或已完成履约，您可随时在线申请增值税普通发票或专用发票。`,
        capability: 'action',
        capabilityLabel: '业务处理',
        emotion: 'reassuring',
        emotionLabel: '稳妥办理',
        actionCard: {
          type: 'open_invoice',
          title: '电子发票申请服务',
          description: activeOrder ? `当前订单：${activeOrder.packageTitle}（¥${activeOrder.totalPrice}）` : '选择符合开票条件的度假订单',
          actionLabel: '立即申请开票',
          orderId: activeOrder?.id,
        },
        suggestedQuestions: ['发票抬头怎么修改？', '开票需要多长时间？', '出示我的核销通行码'],
      };
    }

    if (q.includes('接驳') || q.includes('车') || q.includes('行李')) {
      const cat = q.includes('行李') ? 'luggage' : 'shuttle';
      return {
        reply: `已为您就绪专属管家线下服务通道。无论是高铁站/机场专车接驳，还是行李直送房内，驻地管家都会在 15 分钟内完成派单调度。`,
        capability: 'action',
        capabilityLabel: '业务处理',
        emotion: 'warm',
        emotionLabel: '贴心调度',
        actionCard: {
          type: 'dispatch_service',
          title: cat === 'luggage' ? '行李直送到房服务' : '专车接驳预约服务',
          description: `目的地：${activeOrder?.destination || '度假区'} · 专属管家直接承接跟进`,
          actionLabel: '一键派单给管家',
          serviceCategory: cat,
          serviceNote: activeOrder ? `关联行程：${activeOrder.packageTitle}（${activeOrder.checkInDate}）` : '专属管家定制接驳需求',
        },
        suggestedQuestions: ['行李寄存需要多久？', '接驳专车在哪里等候？', '查看工单跟进状态'],
      };
    }
  }

  // 2. 查询类意图 (Query)
  if (
    intentCategory === 'query' ||
    q.includes('查') ||
    q.includes('订单') ||
    q.includes('码') ||
    q.includes('分') ||
    q.includes('券') ||
    q.includes('进度') ||
    q.includes('多少')
  ) {
    if (q.includes('券') || q.includes('积分')) {
      const pts = context.pointsBalance ?? 0;
      const cpCount = context.coupons?.length ?? 0;
      return {
        reply: `为您查询到当前账户资产：\n• 会员积分：${pts} 积分（可直接在结算时抵扣房费或体验）\n• 可用优惠券：${cpCount} 张\n您的积分可在结算时按比例无门槛抵现，出行完成后还将返赠实付 10% 会员积分。`,
        capability: 'query',
        capabilityLabel: '实时查询',
        emotion: 'thoughtful',
        emotionLabel: '细致核验',
        suggestedQuestions: ['怎么获得更多积分？', '推荐可满减的套餐', '查我的行程核销码'],
      };
    }

    if (q.includes('订单') || q.includes('未核销') || q.includes('进度')) {
      if (activeOrder) {
        const total = activeOrder.steps.length;
        const verified = activeOrder.steps.filter((s) => s.verified).length;
        return {
          reply: `为您查询到正在履约的订单【${activeOrder.packageTitle}】（${activeOrder.destination} · ${activeOrder.checkInDate}）：\n• 订单状态：${activeOrder.status === 'active' ? '已生效履约中' : activeOrder.status}\n• 核销进度：已完成 ${verified}/${total} 项体验\n• 通行证码：${activeOrder.qrPassCode || 'YQ-PASS-8820'}\n${unverifiedStep ? `• 下一待核销项目：${unverifiedStep.day} ${unverifiedStep.time} · ${unverifiedStep.title}` : '• 全部服务项目已核销完毕！'}`,
          capability: 'query',
          capabilityLabel: '实时查询',
          emotion: 'reassuring',
          emotionLabel: '稳妥核验',
          actionCard: unverifiedStep
            ? {
                type: 'verify_step',
                title: `下一节点：${unverifiedStep.title}`,
                description: `地点：${unverifiedStep.merchant} · ${unverifiedStep.time}`,
                actionLabel: '一键核销此项体验',
                orderId: activeOrder.id,
                stepId: unverifiedStep.id,
                stepTitle: unverifiedStep.title,
              }
            : {
                type: 'open_qr',
                title: '出示全包通行码',
                description: `统一码：${activeOrder.qrPassCode}`,
                actionLabel: '打开核销通行码',
                orderId: activeOrder.id,
              },
          suggestedQuestions: ['出示我的核销通行码', '今日天气与穿衣建议', '查看行程完整动线'],
        };
      }
      return {
        reply: `您当前暂无正在履约中的出行订单。您共有 ${context.allOrders.length} 笔历史或待处理订单。如需开启新旅程，我可以随时为您推荐当季避世套餐！`,
        capability: 'query',
        capabilityLabel: '实时查询',
        emotion: 'warm',
        emotionLabel: '温情相候',
        suggestedQuestions: ['推荐当季避世套餐', '查看我的会员积分', '咨询企业团建定制'],
      };
    }
  }

  // 3. 建议类意图 (Advice)
  if (
    intentCategory === 'advice' ||
    q.includes('建议') ||
    q.includes('天气') ||
    q.includes('穿') ||
    q.includes('雨') ||
    q.includes('避坑') ||
    q.includes('清单') ||
    q.includes('攻略')
  ) {
    const dest = activeOrder?.destination || '度假区';
    const weather = context.weather;
    const cond = weather?.condition || '多云转晴';
    const tempText = weather ? `${weather.tempMin ?? 14}°C ~ ${weather.tempMax ?? 22}°C` : '15°C ~ 23°C';
    const persona = context.vacationPersona;
    const personaProfile = resolvePersonaEmotionProfile(persona);
    const personaAdviceBullet =
      personaProfile.archetype === 'explorer'
        ? '• 探索动线：建议清晨或日落前 1 小时错峰探访小众观景点与山海步道，防风外套与防滑徒步鞋更利于解锁秘境机位。'
        : personaProfile.archetype === 'relaxation'
        ? '• 松弛节奏：不必赶早打卡，推荐午后阳光温和时在私汤茶叙小憩，避开正午人流，保持零赶路的舒缓假期频率。'
        : personaProfile.archetype === 'aesthetic'
        ? '• 光影审美：08:00 前与 16:30 后光线最柔和立体，适合旅拍与人文慢逛；各宿集亦备有手冲茶歇与避雨画廊空间。'
        : '• 动线优化：热门打卡节点建议比预约时间提前 10–15 分钟抵达避开客流高峰；雨天各宿集均备有雨具与室内茶叙替代方案。';

    return {
      reply: `【${dest}管家出行建议】\n• 当地气象：${cond}，气温约 ${tempText}，早晚山风/海风明显，建议采用三层叠穿法（透气内搭+轻薄防风防雨外套）。\n${personaAdviceBullet}\n• 同伴关怀：同行老人与儿童可随时联系我调配园区低速电瓶接驳车。`,
      capability: 'advice',
      capabilityLabel: '管家建议',
      emotion:
        personaProfile.archetype === 'explorer'
          ? 'enthusiastic'
          : personaProfile.archetype === 'relaxation'
          ? 'warm'
          : 'attentive',
      emotionLabel:
        personaProfile.archetype === 'explorer'
          ? '探索护航'
          : personaProfile.archetype === 'relaxation'
          ? '柔声叮嘱'
          : '贴心叮嘱',
      actionCard: activeOrder
        ? {
            type: 'view_order',
            title: `查看${activeOrder.destination}行程避峰安排`,
            description: `入住日期：${activeOrder.checkInDate} · ${activeOrder.guests}`,
            actionLabel: '进入行程详情',
            orderId: activeOrder.id,
          }
        : undefined,
      suggestedQuestions: persona
        ? personaProfile.welcomeQuickPrompts.slice(0, 3)
        : ['雨天室内替代活动', '查我的行程核销码', '行李寄存与接驳指南'],
    };
  }

  // 4. 推荐类意图 (Recommend - 默认或推荐)
  const persona = context.vacationPersona;
  const personaProfile = resolvePersonaEmotionProfile(persona);
  const weighted = scoreButlerRecommendations({
    bookings: context.allOrders,
    browsingHistory: context.browsingHistory,
    currentDestination: activeOrder?.destination,
    currentTheme: activeOrder?.theme,
    excludePackageId: activeOrder?.packageId,
    vacationPersona: persona,
    userText: query,
    category: 'consult',
  });

  const recPkg1 =
    catalog.find((p) => p.id === weighted.recommendedPackage.id) ||
    weighted.recommendedPackage ||
    catalog[0];
  const recPkg2 =
    catalog.find((p) => p.id !== recPkg1.id && p.theme === weighted.dominantTheme) ||
    catalog.find((p) => p.id !== recPkg1.id) ||
    catalog[1] ||
    recPkg1;

  const isFestiveQuery =
    /节|春节|中秋|圣诞|跨年|元旦|端午|七夕|周年|生日|蜜月|庆典|烟花|团圆/.test(query);
  const isPlayfulQuery =
    /彩蛋|秘密|悄悄|调皮|俏皮|玩笑|猜猜|夸夸|好玩|有趣|暗号|小脾气/.test(query);

  if (isPlayfulQuery) {
    return {
      reply: `嘿嘿，这个私藏小秘密可只告诉您哟~ 悄悄解锁「${recPkg1.destination}」隐藏玩法：${weighted.bespokeCopy} 轻触下方推荐卡，带您解锁秘境高光机位！`,
      capability: 'recommend',
      capabilityLabel: '智能推荐',
      emotion: 'playful',
      emotionLabel: '俏皮彩蛋',
      recommendations: [
        {
          packageId: recPkg1.id,
          title: recPkg1.title,
          destination: recPkg1.destination,
          price: recPkg1.price,
          badge: `秘密匹配 ${weighted.matchScore}%`,
          reason: recPkg1.summary || '管家私藏小众玩法，避开人潮享松弛时光',
        },
      ],
      actionCard: {
        type: 'view_package',
        title: `私藏彩蛋：${recPkg1.title}`,
        description: `${recPkg1.destination} · ¥${recPkg1.price}起 · 含隐藏机位与管家伴游礼遇`,
        actionLabel: '解锁秘境详情',
        packageId: recPkg1.id,
      },
      suggestedQuestions: ['还有什么隐藏福利？', '查我的订单与核销码', '今日天气与穿衣建议'],
    };
  }

  const isSurpriseMatch =
    weighted.matchScore >= 91 || /惊喜|福利|升级|隐藏|限量|独家/.test(query);
  const personaClosing = persona
    ? `\n${personaProfile.buildReplyClosingTone(persona)}`
    : '';
  const resolvedRecommendEmotion: ButlerReplyEmotion = isFestiveQuery
    ? 'festive'
    : isSurpriseMatch || (personaProfile.archetype === 'explorer' && weighted.matchScore >= 86)
    ? 'surprised'
    : personaProfile.archetype === 'relaxation'
    ? 'warm'
    : personaProfile.archetype === 'aesthetic'
    ? 'thoughtful'
    : personaProfile.archetype === 'social_festive'
    ? 'happy'
    : 'enthusiastic';
  const resolvedRecommendLabel = isFestiveQuery
    ? '节庆欢喜'
    : resolvedRecommendEmotion === 'surprised'
    ? '惊喜发现'
    : personaProfile.archetype === 'relaxation'
    ? '松弛甄选'
    : personaProfile.archetype === 'aesthetic'
    ? '诗意甄选'
    : personaProfile.archetype === 'social_festive'
    ? '欢喜甄选'
    : '探索甄选';

  return {
    reply: `${weighted.bespokeCopy}${personaClosing}`,
    capability: 'recommend',
    capabilityLabel: '智能推荐',
    emotion: resolvedRecommendEmotion,
    emotionLabel: resolvedRecommendLabel,
    recommendations: [
      {
        packageId: recPkg1.id,
        title: recPkg1.title,
        destination: recPkg1.destination,
        price: recPkg1.price,
        badge: `匹配度 ${weighted.matchScore}%`,
        reason: recPkg1.summary || '贴合您的浏览停留重心与度假人格',
      },
      ...(recPkg2.id !== recPkg1.id
        ? [
            {
              packageId: recPkg2.id,
              title: recPkg2.title,
              destination: recPkg2.destination,
              price: recPkg2.price,
              badge: '深度在地体验',
              reason: recPkg2.summary || '私汤茶歇全包，避开传统景区喧嚣的纯粹慢旅',
            },
          ]
        : []),
    ],
    actionCard: {
      type: 'view_package',
      title: `精选推荐：${recPkg1.title}`,
      description: `${recPkg1.destination} · ¥${recPkg1.price}起 · 包含在地体验与往返接驳`,
      actionLabel: '探索套餐详情',
      packageId: recPkg1.id,
    },
    suggestedQuestions: persona
      ? personaProfile.welcomeQuickPrompts.slice(0, 3)
      : ['查我的订单与核销码', '莫干山适合几月份去？', '企业团建有什么定制方案？'],
  };
}

export interface ButlerServiceAdvisoryResponse {
  weatherSummary: string;
  trafficAnalysis: string;
  mitigationAdvice: string;
  bespokeClosing: string;
  advisoryText: string;
  emotion?: ButlerReplyEmotion;
  emotionLabel?: string;
}

export async function fetchButlerServiceAdvisory(payload: {
  destination: string;
  theme?: string;
  category?: string;
  userNote?: string;
  packageTitle?: string;
  checkInDate?: string;
  scheduledTime?: string;
  butlerName?: string;
  vacationPersona?: VacationPersonaResult | null;
  travelers?: TravelerProfile[];
}): Promise<ButlerServiceAdvisoryResponse> {
  const res = await fetch('/api/butler/service-advisory', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      destination: payload.destination,
      theme: payload.theme,
      category: payload.category,
      userNote: payload.userNote,
      packageTitle: payload.packageTitle,
      checkInDate: payload.checkInDate,
      scheduledTime: payload.scheduledTime,
      butlerName: payload.butlerName,
      vacationPersona: payload.vacationPersona
        ? {
            personaName: payload.vacationPersona.personaName,
            personaTag: payload.vacationPersona.personaTag,
            personaSubTags: payload.vacationPersona.personaSubTags,
          }
        : null,
      travelers: (payload.travelers ?? []).map((t) => ({
        name: t.name,
        dietaryOrNeed: t.dietaryOrNeed,
      })),
    }),
  });

  const data = (await res.json().catch(() => ({}))) as Partial<ButlerServiceAdvisoryResponse> & {
    error?: string;
  };
  if (!res.ok) {
    throw new Error(data.error || `实时气象与交通研判接口异常 (${res.status})`);
  }
  if (!data.advisoryText) {
    throw new Error('实时气象与交通研判返回格式不完整');
  }
  return data as ButlerServiceAdvisoryResponse;
}

export interface ButlerVoiceProsodyMetrics {
  durationMs: number;
  rmsAvg: number;
  rmsPeak: number;
  activeSpeechRatio: number;
  speakingRateHint: string;
}

export interface ButlerVoiceCommandResponse {
  transcript: string;
  toneAnalysis: ButlerVoiceToneAnalysis;
  controlCommand: ButlerVoiceControlCommand;
  reply: string;
  capability: ButlerAiCapability;
  capabilityLabel: string;
  emotion?: ButlerReplyEmotion;
  emotionLabel?: string;
  actionCard?: ButlerAiActionCard;
  recommendations?: ButlerAiRecommendationItem[];
  suggestedQuestions: string[];
}

export async function submitButlerVoiceCommand(payload: {
  audioBase64?: string;
  mimeType?: string;
  transcript?: string;
  prosody?: ButlerVoiceProsodyMetrics;
  activeTab?: 'ai' | 'dispatch' | 'tickets';
  activeTicketId?: string | null;
  activeTickets?: Array<{
    id: string;
    title: string;
    category: string;
    status: string;
    destination: string;
  }>;
  history: ButlerAiChatMessage[];
  context: ButlerAiContextInput;
}): Promise<ButlerVoiceCommandResponse> {
  const activeOrder = payload.context.activeOrder;
  const res = await fetch('/api/butler/voice-command', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      audioBase64: payload.audioBase64,
      mimeType: payload.mimeType,
      transcript: payload.transcript,
      prosody: payload.prosody,
      activeTab: payload.activeTab ?? 'ai',
      activeTicketId: payload.activeTicketId ?? null,
      history: payload.history.slice(-4).map((h) => ({
        sender: h.sender,
        text: h.text,
      })),
      context: {
        activeOrder: activeOrder
          ? {
              id: activeOrder.id,
              packageTitle: activeOrder.packageTitle,
              destination: activeOrder.destination,
              checkInDate: activeOrder.checkInDate,
              status: activeOrder.status,
              qrPassCode: activeOrder.qrPassCode,
              totalPrice: activeOrder.totalPrice,
              guests: activeOrder.guests,
              steps: activeOrder.steps.map((st) => ({
                id: st.id,
                title: st.title,
                day: st.day,
                time: st.time,
                merchant: st.merchant,
                verified: st.verified,
                code: st.code,
              })),
            }
          : undefined,
        allOrders: payload.context.allOrders.map((o) => ({
          id: o.id,
          packageTitle: o.packageTitle,
          destination: o.destination,
          status: o.status,
          checkInDate: o.checkInDate,
          verifiedCount: o.steps.filter((s) => s.verified).length,
          totalSteps: o.steps.length,
        })),
        activeTickets: payload.activeTickets ?? [],
        travelers: payload.context.travelers.map((t) => ({
          name: t.name,
          dietaryOrNeed: t.dietaryOrNeed,
        })),
        pointsBalance: payload.context.pointsBalance ?? 0,
        coupons: (payload.context.coupons ?? []).map((c) => ({
          id: c.id,
          title: c.title,
          discount: c.discountValue,
          minSpend: c.minSpend,
        })),
        vacationPersona: payload.context.vacationPersona
          ? {
              title: payload.context.vacationPersona.personaName,
              tag: payload.context.vacationPersona.personaTag,
              traits: payload.context.vacationPersona.personaSubTags,
              idealTheme: payload.context.vacationPersona.idealTheme,
            }
          : null,
        weather: payload.context.weather,
        catalogPackages: payload.context.catalogPackages.slice(0, 8).map((p) => ({
          id: p.id,
          title: p.title,
          destination: p.destination,
          theme: p.theme,
          price: p.price,
          summary: p.summary,
        })),
      },
    }),
  });

  const data = (await res.json().catch(() => ({}))) as Partial<ButlerVoiceCommandResponse> & {
    error?: string;
  };
  if (!res.ok) {
    throw new Error(data.error || `语音识别与管家解析异常 (${res.status})`);
  }
  if (!data.transcript || !data.toneAnalysis || !data.controlCommand) {
    throw new Error('语音指令解析返回格式不完整');
  }
  return data as ButlerVoiceCommandResponse;
}

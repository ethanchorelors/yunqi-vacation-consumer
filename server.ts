import 'dotenv/config';
import path from 'path';
import { fileURLToPath } from 'url';
import express from 'express';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const isProd = process.env.NODE_ENV === 'production';
const PORT = isProd
  ? Number(process.env.PORT) || 3000
  : Number(process.env.DEFAULT_APP_PORT) || 3000;

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

type GeminiContentsInput =
  | string
  | {
      parts: Array<
        { text: string } | { inlineData: { mimeType: string; data: string } }
      >;
    };

async function generateWithFallback(
  ai: GoogleGenAI,
  params: {
    contents: GeminiContentsInput;
    systemInstruction: string;
    responseSchema: Record<string, unknown>;
  }
) {
  const withTimeout = <T,>(promise: Promise<T>, ms: number): Promise<T> =>
    Promise.race([
      promise,
      new Promise<T>((_, reject) =>
        setTimeout(() => reject(new Error('503_TIMEOUT')), ms)
      ),
    ]);

  try {
    return await withTimeout(
      ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: params.contents,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          systemInstruction: params.systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: params.responseSchema,
        },
      }),
      8000
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (
      msg.includes('503') ||
      msg.includes('429') ||
      msg.includes('RESOURCE_EXHAUSTED') ||
      msg.includes('quota') ||
      msg.includes('UNAVAILABLE') ||
      msg.includes('high demand') ||
      msg.includes('TIMEOUT')
    ) {
      return await ai.models.generateContent({
        model: 'gemini-3.1-flash-lite',
        contents: params.contents,
        config: {
          systemInstruction: params.systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: params.responseSchema,
        },
      });
    }
    throw err;
  }
}

interface OptimizeRequestBody {
  order?: {
    id?: string;
    packageTitle?: string;
    destination?: string;
    theme?: string;
    checkInDate?: string;
    guests?: string;
    steps?: Array<{
      day?: string;
      time?: string;
      title?: string;
      merchant?: string;
      location?: string;
      verified?: boolean;
    }>;
  };
  step?: {
    id?: string;
    day?: string;
    time?: string;
    title?: string;
    merchant?: string;
    location?: string;
    verified?: boolean;
  };
  weather?: {
    condition?: string;
    tempMin?: number;
    tempMax?: number;
    regionLabel?: string;
    dateYmd?: string;
  };
  preferences?: {
    preferredThemes?: string[];
    preferredScenes?: string[];
    recentDestinations?: string[];
    reviewHighlights?: string[];
    summary?: string;
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '8mb' }));

  app.post('/api/itinerary/optimize', async (req, res) => {
    const body = (req.body ?? {}) as OptimizeRequestBody;
    const { order, step, weather, preferences } = body;

    if (!order || !step || !order.destination || !step.title) {
      res.status(400).json({ error: '缺少行程订单或步骤上下文参数。' });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          '未检测到有效的 GEMINI_API_KEY，请在 Settings > Secrets 面板中确认已配置 API Key。',
        code: 'API_KEY_MISSING',
      });
      return;
    }

    const promptText = [
      '请担任「云栖度假」专属旅行规划顾问，基于以下用户的真实历史偏好、当前行程步骤地理位置以及当日天气预报，输出精准的中文行程优化建议。',
      '',
      '【当前订单与行程步骤】',
      `- 套餐名称：${order.packageTitle ?? ''}`,
      `- 目的地：${order.destination}（${weather?.regionLabel ?? '度假区'}）`,
      `- 入住/出行日期：${order.checkInDate ?? ''}，出行人数：${order.guests ?? '2人'}`,
      `- 当前关注步骤：${step.day ?? ''} ${step.time ?? ''} · ${step.title}`,
      `- 合作点与位置：${step.merchant ?? ''}（${step.location ?? ''}）`,
      `- 当前履约状态：${step.verified ? '已核销完成（可顺路拓展附近打卡或无缝衔接下一站）' : '待核销预约中（可优化抵达时段或顺路动线）'}`,
      `- 同行程其余步骤参考：${(order.steps ?? [])
        .map((s) => `${s.day} ${s.time} ${s.title}(${s.location})`)
        .join('；')}`,
      '',
      '【当天天气预报】',
      `- 日期：${weather?.dateYmd ?? order.checkInDate ?? ''}`,
      `- 天气状况：${weather?.condition ?? '多云'}，温度范围 ${weather?.tempMin ?? 12}°C ~ ${weather?.tempMax ?? 20}°C`,
      '',
      '【用户历史偏好画像】',
      `- 偏好度假主题：${(preferences?.preferredThemes ?? []).join('、') || '综合慢旅'}`,
      `- 常选出行场景：${(preferences?.preferredScenes ?? []).join('、') || '自由行'}`,
      `- 历史到访/关注目的地：${(preferences?.recentDestinations ?? []).join('、') || order.destination}`,
      `- 过往好评关注点：${(preferences?.reviewHighlights ?? []).join('、') || '景致与体验节奏'}`,
      `- 偏好摘要：${preferences?.summary ?? '喜欢风景契合、动线从容不赶路的质感体验'}`,
      '',
      '【输出要求】',
      '1. 生成 1 句简明扼要的 insightSummary（不超过 45 字），点明为何结合该天气、位置与用户偏好做出以下推荐。',
      '2. 严格输出 2 条 recommendations（最优调整路径或附近推荐打卡点，建议可兼顾 1 条最优调整路径 + 1 条附近推荐打卡点，或结合当前状态给出最实用的 2 个选项）：',
      '   - type 只能为 "route"（最优调整路径）或 "spot"（附近推荐打卡点）。',
      '   - badge 简短标签（如 "最优调整路径" 或 "附近推荐打卡"）。',
      '   - title 精炼名称（不超过 16 字）。',
      '   - suggestedTime 若适合推荐时间点则给出如 "15:30" 的 HH:MM 格式，否则给 "全天适宜" 或 "顺路前往"。',
      '   - distanceOrDuration 简明说明距离或耗时（如 "距当前点约 500m · 步行 7 分钟" 或 "顺路衔接省时约 20 分钟"）。',
      '   - reason 用 1–2 句具体说明推荐理由，必须结合该地真实地理特征、当天天气温度与用户历史偏好。',
      '   - weatherTip 给出一句针对当天天气（如温差、海风、晴雨）的实用穿行提示。',
      '   - preferenceMatch 用 6–12 字指出契合了用户哪项历史偏好。',
    ].join('\n');

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: promptText,
        config: {
          systemInstruction:
            '你是云栖度假平台的资深在地旅行动线规划师。只返回符合 schema 的简体中文 JSON，内容务实、贴合中国度假目的地真实地理风貌，禁止空泛套话。',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              insightSummary: {
                type: Type.STRING,
                description: '一句话总结结合偏好、地理与天气的规划洞察',
              },
              recommendations: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    type: {
                      type: Type.STRING,
                      description: 'route 或 spot',
                    },
                    badge: {
                      type: Type.STRING,
                      description: '最优调整路径 或 附近推荐打卡',
                    },
                    title: {
                      type: Type.STRING,
                      description: '推荐标题，不超过16字',
                    },
                    suggestedTime: {
                      type: Type.STRING,
                      description: '推荐时间 HH:MM 或 顺路前往',
                    },
                    distanceOrDuration: {
                      type: Type.STRING,
                      description: '距离或预计节省/耗时说明',
                    },
                    reason: {
                      type: Type.STRING,
                      description: '结合地理、天气与历史偏好的推荐原因',
                    },
                    weatherTip: {
                      type: Type.STRING,
                      description: '针对当日天气的贴士',
                    },
                    preferenceMatch: {
                      type: Type.STRING,
                      description: '匹配的用户历史偏好标签',
                    },
                  },
                  required: [
                    'type',
                    'badge',
                    'title',
                    'suggestedTime',
                    'distanceOrDuration',
                    'reason',
                    'weatherTip',
                    'preferenceMatch',
                  ],
                },
              },
            },
            required: ['insightSummary', 'recommendations'],
          },
        },
      });

      const rawText = (response.text ?? '{}').trim();
      const parsed = JSON.parse(rawText) as {
        insightSummary?: string;
        recommendations?: Array<Record<string, unknown>>;
      };

      const recommendations = Array.isArray(parsed.recommendations)
        ? parsed.recommendations.slice(0, 2)
        : [];

      if (recommendations.length === 0) {
        res.status(502).json({
          error: 'AI 暂未生成有效建议，请重试一次。',
        });
        return;
      }

      res.json({
        insightSummary:
          parsed.insightSummary ||
          `结合${order.destination}${weather?.condition ?? ''}天气与您的度假偏好，为您匹配以下 2 个优化建议：`,
        recommendations,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      if (
        message.includes('PERMISSION_DENIED') ||
        message.includes('API_KEY_INVALID') ||
        message.includes('403')
      ) {
        res.status(403).json({
          error:
            'Gemini API 授权校验未通过，请前往 Settings > Secrets 面板检查您的 API Key 配置。',
          code: 'AUTH_ERROR',
        });
        return;
      }
      if (message.includes('RESOURCE_EXHAUSTED') || message.includes('429')) {
        res.status(429).json({
          error: '当前请求频率过高或配额不足，请稍后再试。',
          code: 'QUOTA_EXCEEDED',
        });
        return;
      }
      res.status(500).json({
        error: `AI 优化建议生成失败：${message}`,
      });
    }
  });

  app.post('/api/discover/ai-itinerary-plan', async (req, res) => {
    const body = (req.body ?? {}) as {
      browsingHistory?: Array<{
        kind?: string;
        title?: string;
        destination?: string;
        theme?: string;
        sceneTag?: string;
      }>;
      preferences?: {
        preferredThemes?: string[];
        preferredScenes?: string[];
        recentDestinations?: string[];
        reviewHighlights?: string[];
        summary?: string;
      };
      hotDestinations?: Array<{
        name: string;
        region: string;
        packageCount: number;
        theme: string;
        tagline: string;
      }>;
      catalogPackages?: Array<{
        id: string;
        title: string;
        destination: string;
        theme: string;
        sceneTag: string;
        duration: string;
        price: number;
        unit: string;
        rating: number;
        soldCount: number;
        summary: string;
      }>;
      avoidPackageId?: string;
    };

    const catalogPackages = Array.isArray(body.catalogPackages)
      ? body.catalogPackages
      : [];
    if (catalogPackages.length === 0) {
      res.status(400).json({ error: '缺少可选度假套餐目录上下文。' });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          '未检测到有效的 GEMINI_API_KEY，请在 Settings > Secrets 面板中确认已配置 API Key。',
        code: 'API_KEY_MISSING',
      });
      return;
    }

    const validIds = new Set(catalogPackages.map((p) => p.id));
    const historyLines =
      Array.isArray(body.browsingHistory) && body.browsingHistory.length > 0
        ? body.browsingHistory
            .slice(0, 8)
            .map(
              (h, idx) =>
                `${idx + 1}. [${h.kind ?? 'browse'}] ${h.title ?? ''}${
                  h.destination ? `（目的地：${h.destination}）` : ''
                }${h.theme ? ` · 主题：${h.theme}` : ''}`
            )
            .join('\n')
        : '暂无近期显式浏览记录，可结合已收藏套餐与热门目的地推荐高口碑 3 天 2 晚方案。';

    const hotDestLines = (body.hotDestinations ?? [])
      .map(
        (d) =>
          `- ${d.name}（${d.region} · 主题:${d.theme} · ${d.packageCount}个产品 · ${d.tagline}）`
      )
      .join('\n');

    const pkgCatalogLines = catalogPackages
      .map(
        (p) =>
          `- id="${p.id}" | 标题:${p.title} | 目的地:${p.destination} | 主题:${p.theme} | 人群:${p.sceneTag} | 时长:${p.duration} | 价格:¥${p.price}${p.unit} | 评分:${p.rating} | 已售:${p.soldCount} | 概要:${p.summary}`
      )
      .join('\n');

    const promptText = [
      '请担任「云栖度假」智能旅行规划官，根据用户的真实浏览足迹、收藏/历史偏好，以及平台热门目的地与在售套餐库，为用户生成一份个性化的【3天2晚】度假行程建议预览。',
      '',
      '【用户近期浏览历史】',
      historyLines,
      '',
      '【用户偏好画像】',
      `- 偏好主题：${(body.preferences?.preferredThemes ?? []).join('、') || '自然慢旅'}`,
      `- 偏好人群场景：${(body.preferences?.preferredScenes ?? []).join('、') || '自由行'}`,
      `- 关注目的地：${(body.preferences?.recentDestinations ?? []).join('、') || '热门目的地'}`,
      `- 偏好摘要：${body.preferences?.summary ?? '看重度假松弛感与一价全包体验'}`,
      '',
      '【平台热门目的地池】',
      hotDestLines,
      '',
      '【平台可直达详情页的在售套餐目录】',
      pkgCatalogLines,
      body.avoidPackageId
        ? `\n注意：用户刚刚看过了 package id="${body.avoidPackageId}" 的方案，本次换一批请优先推荐不同的目的地或套餐！`
        : '',
      '',
      '【输出要求】',
      '1. matchedPackageId 必须严格等于上面【在售套餐目录】中的一个真实 id（推荐最契合用户浏览兴趣与热门趋势的套餐，若想给用户拓展新玩法，也优先从目录中挑选关联度最高的真实产品）。',
      '2. destination 必须与 matchedPackageId 所属目的地一致。',
      '3. planTitle 为本次专属 3天2晚方案起一个有感染力的中文标题（如「徽州古村·非遗慢生活 3天2晚」），不超过 22 字。',
      '4. analysisSummary 用 1-2 句简洁说明你从用户浏览历史/偏好中洞察到了什么，为何推荐该热门目的地（不超过 65 字）。',
      '5. highlights 输出 3 个简短亮点关键词（每个不超过 10 字）。',
      '6. estimatedBudget 给出参考预算文案（如 "¥2,280 起 / 2人"）。',
      '7. days 必须严格输出 3 天（第1天、第2天、第3天）的 3天2晚完整节奏预览：',
      '   - dayLabel：如 "Day 1 · 抵达与入驻"、"Day 2 · 深度在地体验"、"Day 3 · 晨光慢享返程"',
      '   - themeTitle：当天主题一句话（不超过 14 字）',
      '   - morning / afternoon / evening：分别用简洁生动的短句描述上午、下午、晚间安排（融入该目的地真实地标与体验）。',
      '   - stayNote：当天住宿或返程贴士（如第1、2天标注宿集/营地特征，第3天标注退房伴手礼/返程接驳）。',
    ].join('\n');

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: promptText,
        config: {
          systemInstruction:
            '你是云栖度假平台的高级度假行程策划师。只返回符合 JSON schema 的简体中文结果，内容必须契合中国度假目的地真实风貌，节奏松弛合理，且 matchedPackageId 必须严格来自输入目录。',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              matchedPackageId: {
                type: Type.STRING,
                description: '必须严格匹配目录中的某个套餐 id',
              },
              destination: {
                type: Type.STRING,
                description: '推荐的热门目的地名称',
              },
              planTitle: {
                type: Type.STRING,
                description: '3天2晚个性化行程标题',
              },
              analysisSummary: {
                type: Type.STRING,
                description: '基于用户浏览历史的推荐理由洞察',
              },
              estimatedBudget: {
                type: Type.STRING,
                description: '参考预算说明',
              },
              highlights: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: '3个短亮点标签',
              },
              days: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    dayLabel: { type: Type.STRING },
                    themeTitle: { type: Type.STRING },
                    morning: { type: Type.STRING },
                    afternoon: { type: Type.STRING },
                    evening: { type: Type.STRING },
                    stayNote: { type: Type.STRING },
                  },
                  required: [
                    'dayLabel',
                    'themeTitle',
                    'morning',
                    'afternoon',
                    'evening',
                    'stayNote',
                  ],
                },
              },
            },
            required: [
              'matchedPackageId',
              'destination',
              'planTitle',
              'analysisSummary',
              'estimatedBudget',
              'highlights',
              'days',
            ],
          },
        },
      });

      const rawText = (response.text ?? '{}').trim();
      const parsed = JSON.parse(rawText) as {
        matchedPackageId?: string;
        destination?: string;
        planTitle?: string;
        analysisSummary?: string;
        estimatedBudget?: string;
        highlights?: string[];
        days?: Array<{
          dayLabel: string;
          themeTitle: string;
          morning: string;
          afternoon: string;
          evening: string;
          stayNote: string;
        }>;
      };

      const fallbackPkg = catalogPackages[0];
      const verifiedPkg =
        (parsed.matchedPackageId && validIds.has(parsed.matchedPackageId)
          ? catalogPackages.find((p) => p.id === parsed.matchedPackageId)
          : undefined) ??
        catalogPackages.find((p) => p.destination === parsed.destination) ??
        fallbackPkg;

      const days = Array.isArray(parsed.days) ? parsed.days.slice(0, 3) : [];
      if (days.length < 3) {
        res.status(502).json({
          error: 'AI 暂未生成完整的 3 天 2 晚预览，请重试一次。',
        });
        return;
      }

      res.json({
        matchedPackageId: verifiedPkg.id,
        destination: verifiedPkg.destination,
        planTitle:
          parsed.planTitle || `${verifiedPkg.destination} 3天2晚专属度假路线`,
        analysisSummary:
          parsed.analysisSummary ||
          `结合您的浏览足迹与${verifiedPkg.destination}近期高口碑热度，为您定制以下 3天2晚舒缓动线。`,
        estimatedBudget:
          parsed.estimatedBudget ||
          `¥${verifiedPkg.price.toLocaleString()} 起${verifiedPkg.unit}`,
        highlights: Array.isArray(parsed.highlights)
          ? parsed.highlights.slice(0, 3)
          : ['一码核销畅行', '本地地道风味', '从容慢游节奏'],
        days,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      if (
        message.includes('PERMISSION_DENIED') ||
        message.includes('API_KEY_INVALID') ||
        message.includes('403')
      ) {
        res.status(403).json({
          error:
            'Gemini API 授权校验未通过，请前往 Settings > Secrets 面板检查您的 API Key 配置。',
          code: 'AUTH_ERROR',
        });
        return;
      }
      if (message.includes('RESOURCE_EXHAUSTED') || message.includes('429')) {
        res.status(429).json({
          error: '当前请求频率过高或配额不足，请稍后再试。',
          code: 'QUOTA_EXCEEDED',
        });
        return;
      }
      res.status(500).json({
        error: `AI 行程规划生成失败：${message}`,
      });
    }
  });

  function sanitizePosterSvg(rawSvg: string | undefined): string | null {
    if (!rawSvg || typeof rawSvg !== 'string') return null;
    const trimmed = rawSvg.trim();
    const startIdx = trimmed.search(/<svg[\s>]/i);
    const endIdx = trimmed.toLowerCase().lastIndexOf('</svg>');
    if (startIdx === -1 || endIdx === -1 || endIdx <= startIdx) {
      return null;
    }

    let svg = trimmed.slice(startIdx, endIdx + 6);
    svg = svg
      .replace(/<script[\s\S]*?<\/script>/gi, '')
      .replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, '')
      .replace(/<iframe[\s\S]*?<\/iframe>/gi, '')
      .replace(/<image[\s\S]*?(?:\/>|<\/image>)/gi, '')
      .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
      .replace(/javascript:/gi, '')
      .replace(/\s(?:xlink:)?href\s*=\s*(?:"https?:[^"]*"|'https?:[^']*')/gi, '');

    svg = svg.replace(/^<svg([^>]*)>/i, (_full, attrs: string) => {
      let nextAttrs = attrs;
      if (!/xmlns\s*=/i.test(nextAttrs)) {
        nextAttrs += ' xmlns="http://www.w3.org/2000/svg"';
      }
      if (!/viewBox\s*=/i.test(nextAttrs)) {
        nextAttrs += ' viewBox="0 0 678 360"';
      }
      if (!/width\s*=/i.test(nextAttrs)) {
        nextAttrs += ' width="678"';
      }
      if (!/height\s*=/i.test(nextAttrs)) {
        nextAttrs += ' height="360"';
      }
      return `<svg${nextAttrs}>`;
    });

    return svg;
  }

  app.post('/api/discover/product-poster', async (req, res) => {
    const body = (req.body ?? {}) as {
      pkg?: {
        id?: string;
        title?: string;
        subtitle?: string;
        destination?: string;
        theme?: string;
        sceneTag?: string;
        duration?: string;
        summary?: string;
        price?: number;
        originalPrice?: number;
        unit?: string;
        rating?: number;
        soldCount?: number;
        highlights?: string[];
        services?: Array<{ category?: string; title?: string; detail?: string }>;
      };
      palette?: {
        themeName?: string;
        pri?: string;
        priDark?: string;
        priLight?: string;
        acc?: string;
        g1a?: string;
        g1b?: string;
        g1c?: string;
      };
      variationSeed?: number;
    };

    const pkg = body.pkg;
    const palette = body.palette;

    if (!pkg || !pkg.title || !pkg.destination || !pkg.theme) {
      res.status(400).json({ error: '缺少产品信息或主题配色上下文参数。' });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          '未检测到有效的 GEMINI_API_KEY，请在 Settings > Secrets 面板中确认已配置 API Key。',
        code: 'API_KEY_MISSING',
      });
      return;
    }

    const themeName = palette?.themeName ?? pkg.theme;
    const serviceLines = (pkg.services ?? [])
      .slice(0, 5)
      .map((s) => `[${s.category ?? '体验'}] ${s.title ?? ''}（${s.detail ?? ''}）`)
      .join('；');

    const promptText = [
      '请担任「云栖度假」高级视觉设计师与品牌文案策划，为下面这款度假产品创作一套契合其主题配色的专属行程分享海报方案（包含精炼视觉文案、3项核心行程亮点，以及一张精致的矢量插画背景 SVG）。',
      '',
      '【产品基础信息】',
      `- 产品标题：${pkg.title}`,
      `- 副标题：${pkg.subtitle ?? ''}`,
      `- 目的地：${pkg.destination}`,
      `- 行程时长与人群：${pkg.duration ?? '2天1晚'} · ${pkg.sceneTag ?? '精选自由行'}`,
      `- 价格：¥${pkg.price ?? 0}${pkg.unit ?? ''}`,
      `- 产品亮点：${(pkg.highlights ?? []).join('；') || pkg.summary || ''}`,
      `- 包含服务：${serviceLines || pkg.summary || ''}`,
      '',
      '【专属主题配色方案（必须严格围绕以下色值创作）】',
      `- 主题风貌：${themeName}（key: ${pkg.theme}）`,
      `- 主色 primary：${palette?.pri ?? '#10786c'}`,
      `- 深色 primaryDark：${palette?.priDark ?? '#0a584f'}`,
      `- 浅底 primaryLight：${palette?.priLight ?? '#e4f2f0'}`,
      `- 点缀强调色 accent：${palette?.acc ?? '#c94c2c'}`,
      `- 渐变色彩组：${palette?.g1a ?? '#c6e8b0'} -> ${palette?.g1b ?? '#5eb070'} -> ${palette?.g1c ?? '#246d46'}`,
      body.variationSeed ? `- 创意变体序号：#${body.variationSeed}（请变换构图视角与文案意象）` : '',
      '',
      '【输出要求】',
      '1. posterHeadline：海报主灵感标语（简体中文，6–12字，富有诗意与画面感）。',
      '2. poeticTagline：1句海报氛围副标题（12–26字，点明目的地风貌与假期松弛感）。',
      '3. visualMotif：简述海报视觉构图意象（10–22字，如「海礁帆影与落日金波交织的慢旅图景」）。',
      '4. qrCallout：二维码扫码引导语（8–16字，如「扫码锁定东极岛两日全包席位」）。',
      '5. curatedHighlights：严格输出 3 条关键亮点对象，每条含：',
      '   - badge：2–4字标签（如「住·悬崖」「食·海鲜」「玩·海钓」）。',
      '   - title：亮点短标题（4–11字）。',
      '   - detail：1句凝练细节说明（10–22字）。',
      '6. scenicSvg：一段纯粹、美观的矢量 SVG 插画代码（仅用于海报上半区氛围景致叠加）：',
      '   - 根节点必须为 <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 678 360" width="678" height="360">。',
      '   - 背景保持透明或半透明叠层，重点绘制 4–8 组富有层次感的风貌矢量元素（如山峦剪影、海浪波纹、帆船/古建马头墙/毡房/雪峰/城市天际线/沙丘/花枝/银杏叶、日轮/星月光晕、曲线动线虚线），不要在 SVG 内写任何文字 <text>。',
      '   - 严格只使用上面给出的主题色值与白色半透明（如 rgba(255,255,255,0.22)）及 <defs>/<linearGradient>，禁止使用 <script>、<foreignObject>、<image> 或任何事件属性。',
    ].join('\n');

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: promptText,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          systemInstruction:
            '你是云栖度假的资深品牌视觉设计师，擅长结合中国各地度假风貌与指定主题色系创作极简雅致的海报版式与矢量插画。仅返回符合 schema 的 JSON。',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              posterHeadline: { type: Type.STRING },
              poeticTagline: { type: Type.STRING },
              visualMotif: { type: Type.STRING },
              qrCallout: { type: Type.STRING },
              curatedHighlights: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    badge: { type: Type.STRING },
                    title: { type: Type.STRING },
                    detail: { type: Type.STRING },
                  },
                  required: ['badge', 'title', 'detail'],
                },
              },
              scenicSvg: {
                type: Type.STRING,
                description:
                  '678x360 viewBox 的纯净矢量风景插画 SVG，不含文字与脚本',
              },
            },
            required: [
              'posterHeadline',
              'poeticTagline',
              'visualMotif',
              'qrCallout',
              'curatedHighlights',
              'scenicSvg',
            ],
          },
        },
      });

      const rawText = (response.text ?? '{}').trim();
      const parsed = JSON.parse(rawText) as {
        posterHeadline?: string;
        poeticTagline?: string;
        visualMotif?: string;
        qrCallout?: string;
        curatedHighlights?: Array<{
          badge?: string;
          title?: string;
          detail?: string;
        }>;
        scenicSvg?: string;
      };

      const highlights = Array.isArray(parsed.curatedHighlights)
        ? parsed.curatedHighlights
            .filter((h) => h && h.title)
            .slice(0, 3)
            .map((h, i) => ({
              badge: h.badge || `亮点${i + 1}`,
              title: h.title || '在地精选体验',
              detail: h.detail || pkg.summary || '住食玩行一价全包',
            }))
        : [];

      const safeHighlights =
        highlights.length >= 3
          ? highlights
          : (pkg.highlights ?? []).slice(0, 3).map((hl, i) => ({
              badge: `精选${i + 1}`,
              title: hl.slice(0, 11),
              detail: hl,
            }));

      res.json({
        posterHeadline:
          parsed.posterHeadline || pkg.subtitle || `${pkg.destination}慢旅`,
        poeticTagline:
          parsed.poeticTagline ||
          `循${themeName}风貌而行，把${pkg.duration ?? '假期'}交给风景与从容`,
        visualMotif:
          parsed.visualMotif || `${themeName}主题色渐变与在地风貌剪影`,
        qrCallout:
          parsed.qrCallout || `扫码直达「${pkg.destination}」行程详情`,
        curatedHighlights: safeHighlights,
        scenicSvg: sanitizePosterSvg(parsed.scenicSvg),
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      if (
        message.includes('PERMISSION_DENIED') ||
        message.includes('API_KEY_INVALID') ||
        message.includes('403')
      ) {
        res.status(403).json({
          error:
            'Gemini API 授权校验未通过，请前往 Settings > Secrets 面板检查您的 API Key 配置。',
          code: 'AUTH_ERROR',
        });
        return;
      }
      if (message.includes('RESOURCE_EXHAUSTED') || message.includes('429')) {
        res.status(429).json({
          error: '当前请求频率过高或配额不足，请稍后再试。',
          code: 'QUOTA_EXCEEDED',
        });
        return;
      }
      res.status(500).json({
        error: `Gemini 海报视觉方案生成失败：${message}`,
      });
    }
  });

  app.post('/api/itinerary/commute', async (req, res) => {
    const body = (req.body ?? {}) as {
      destination?: string;
      originLocation?: string;
      destinationLocation?: string;
    };

    const originLocation = String(body.originLocation ?? '').trim();
    const destinationLocation = String(body.destinationLocation ?? '').trim();
    const destination = String(body.destination ?? '').trim() || '度假区';

    if (!originLocation || !destinationLocation) {
      res.status(400).json({ error: '缺少起点或终点位置参数。' });
      return;
    }

    // 模拟真实距离矩阵 API 网络延迟
    await new Promise((resolve) => setTimeout(resolve, 240));

    const knownRoutes = [
      {
        matchOrigin: '朱家尖蜈蚣峙码头',
        matchDest: '庙子湖财伯公广场',
        distanceKm: 28.5,
        durationMinutes: 52,
        bufferMinutes: 15,
        mode: 'ferry',
        modeLabelZh: '客船航行 + 岛上步行',
        modeLabelEn: 'Ferry + Island Walk',
        tipZh: '含码头安检与登船候船时间，建议提前 15 分钟到达泊位',
        tipEn: 'Includes pier boarding check; arrive 15m early at the gate',
      },
      {
        matchOrigin: '庙子湖财伯公广场',
        matchDest: '庙子湖避风港',
        distanceKm: 0.65,
        durationMinutes: 9,
        bufferMinutes: 5,
        mode: 'walk',
        modeLabelZh: '海滨步道步行',
        modeLabelEn: 'Coastal Walk',
        tipZh: '沿环海石阶下行即可抵达 2 号泊位，海风较大注意防滑',
        tipEn: 'Walk down the coastal stone steps to Berth 2',
      },
      {
        matchOrigin: '庙子湖避风港',
        matchDest: '南湾砾石滩',
        distanceKm: 1.4,
        durationMinutes: 12,
        bufferMinutes: 5,
        mode: 'shuttle',
        modeLabelZh: '海岛观光接驳车',
        modeLabelEn: 'Island Shuttle',
        tipZh: '避风港出口可乘管家预约的电瓶接驳车直达砾石滩露台',
        tipEn: 'Board the resort electric shuttle at the harbor exit',
      },
      {
        matchOrigin: '德清站',
        matchDest: '莫干山镇劳岭村',
        distanceKm: 22.8,
        durationMinutes: 34,
        bufferMinutes: 10,
        mode: 'drive',
        modeLabelZh: '专车山路接驳',
        modeLabelEn: 'Private Mountain Car',
        tipZh: '后段为盘山竹林公路，山间弯道较多建议预留 10 分钟余量',
        tipEn: 'Winding bamboo mountain road ahead; 10m buffer advised',
      },
      {
        matchOrigin: '莫干山镇劳岭村',
        matchDest: '宿集北侧竹林溪谷',
        distanceKm: 0.45,
        durationMinutes: 6,
        bufferMinutes: 5,
        mode: 'walk',
        modeLabelZh: '山径轻步前往',
        modeLabelEn: 'Trail Walk',
        tipZh: '从宿集大堂北门沿竹林木栈道步行约 6 分钟即达集合入口',
        tipEn: 'Follow the north bamboo boardwalk from the lodge lobby',
      },
      {
        matchOrigin: '中山东一路外滩',
        matchDest: '外滩壹号 9F',
        distanceKm: 0.15,
        durationMinutes: 4,
        bufferMinutes: 5,
        mode: 'walk',
        modeLabelZh: '同楼直梯直达',
        modeLabelEn: 'Elevator Access',
        tipZh: '酒店主楼电梯直达 9 层露台，建议提前 5 分钟入座观景位',
        tipEn: 'Take the main elevator directly to 9F terrace',
      },
      {
        matchOrigin: '外滩壹号 9F',
        matchDest: '安福路',
        distanceKm: 6.8,
        durationMinutes: 24,
        bufferMinutes: 10,
        mode: 'drive',
        modeLabelZh: '城区专车 / 打车',
        modeLabelEn: 'City Taxi / Ride',
        tipZh: '途经延安东路或淮海路商圈，周末早高峰建议预留 10 分钟',
        tipEn: 'Urban route via Huaihai Rd; allow 10m traffic buffer',
      },
    ];

    const matched = knownRoutes.find(
      (r) =>
        originLocation.includes(r.matchOrigin) &&
        destinationLocation.includes(r.matchDest)
    );

    if (matched) {
      const { matchOrigin: _mo, matchDest: _md, ...rest } = matched;
      res.json({
        originLocation,
        destinationLocation,
        ...rest,
        distanceLabel:
          rest.distanceKm < 1
            ? `${Math.round(rest.distanceKm * 1000)} m`
            : `${rest.distanceKm.toFixed(1)} km`,
        estimatedAt: new Date().toISOString(),
      });
      return;
    }

    if (
      originLocation === destinationLocation ||
      destinationLocation.includes('全程') ||
      originLocation.includes('全程')
    ) {
      res.json({
        originLocation,
        destinationLocation,
        distanceKm: 0.3,
        distanceLabel: '300 m',
        durationMinutes: 5,
        bufferMinutes: 5,
        mode: 'walk',
        modeLabelZh: '度假区内步行',
        modeLabelEn: 'On-site Walk',
        tipZh: '同一度假核心区内换场，步行即可轻松抵达',
        tipEn: 'Within the same resort area; short walk to venue',
        estimatedAt: new Date().toISOString(),
      });
      return;
    }

    let hash = 0;
    const key = `${destination}|${originLocation}|${destinationLocation}`;
    for (let i = 0; i < key.length; i++) {
      hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
    }

    const isTransferHub =
      /站|机场|码头|高铁/.test(originLocation) ||
      /站|机场|码头|高铁/.test(destinationLocation);
    const isWalkable =
      !isTransferHub &&
      /露台|庭院|广场|步道|餐厅|宿集|木屋|古宅|竹林/.test(destinationLocation) &&
      hash % 3 === 0;

    if (isTransferHub) {
      const distanceKm = Number((12.4 + (hash % 240) / 10).toFixed(1));
      const durationMinutes = Math.round(distanceKm * 1.45) + 8;
      res.json({
        originLocation,
        destinationLocation,
        distanceKm,
        distanceLabel: `${distanceKm.toFixed(1)} km`,
        durationMinutes,
        bufferMinutes: 12,
        mode: 'shuttle',
        modeLabelZh: '景区专属接驳车',
        modeLabelEn: 'Dedicated Shuttle',
        tipZh: `往返${destination}交通枢纽路段，建议提前 12 分钟候车`,
        tipEn: 'Hub transfer route; allow 12m buffer before departure',
        estimatedAt: new Date().toISOString(),
      });
      return;
    }

    if (isWalkable) {
      const distanceKm = Number((0.35 + (hash % 8) * 0.1).toFixed(2));
      const durationMinutes = Math.max(5, Math.round(distanceKm * 13));
      res.json({
        originLocation,
        destinationLocation,
        distanceKm,
        distanceLabel: `${Math.round(distanceKm * 1000)} m`,
        durationMinutes,
        bufferMinutes: 5,
        mode: 'walk',
        modeLabelZh: '景区慢行步道',
        modeLabelEn: 'Scenic Walk',
        tipZh: '沿途景致宜人，步行衔接下一体验节点最从容',
        tipEn: 'Pleasant scenic footpath connecting both venues',
        estimatedAt: new Date().toISOString(),
      });
      return;
    }

    const distanceKm = Number((1.8 + (hash % 95) / 10).toFixed(1));
    const durationMinutes = Math.max(8, Math.round(distanceKm * 2.6) + 5);
    res.json({
      originLocation,
      destinationLocation,
      distanceKm,
      distanceLabel: `${distanceKm.toFixed(1)} km`,
      durationMinutes,
      bufferMinutes: 10,
      mode: 'drive',
      modeLabelZh: '度假专车 / 摆渡车',
      modeLabelEn: 'Resort Car / Shuttle',
      tipZh: `${destination}区域短途机动衔接，建议预留 10 分钟上下车缓冲`,
      tipEn: 'Short resort transfer; 10m boarding buffer recommended',
      estimatedAt: new Date().toISOString(),
    });
  });

  app.post('/api/discover/search-suggest', async (req, res) => {
    const body = (req.body ?? {}) as {
      query?: string;
      catalogPackages?: Array<{
        id: string;
        title: string;
        destination: string;
        theme: string;
        sceneTag: string;
        summary: string;
      }>;
    };

    const query = String(body.query ?? '').trim();
    if (!query) {
      res.status(400).json({ error: '缺少搜索关键词。' });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: '未检测到有效的 GEMINI_API_KEY。',
        code: 'API_KEY_MISSING',
      });
      return;
    }

    const catalogLines = (body.catalogPackages ?? [])
      .map(
        (p) =>
          `- id="${p.id}" | ${p.title} | 目的地:${p.destination} | 主题:${p.theme} | 场景:${p.sceneTag} | ${p.summary}`
      )
      .join('\n');

    const promptText = [
      `用户正在「云栖度假」发现页搜索框输入：「${query}」。`,
      '请结合以下真实在售度假产品目录，进行语义意图分析，返回实时智能搜索联想标签与最匹配的产品ID。',
      '',
      '【在售产品目录】',
      catalogLines,
      '',
      '【输出要求】',
      '1. tags：严格返回 4 个高匹配语义建议标签对象：',
      '   - label：以 # 开头的简短中文灵感标签（如 "#静谧山林"、"#避世小众"、"#海岛听涛"，不超过 7 个汉字）。',
      '   - keyword：点击该标签后可用于在站内检索的核心词（必须贴合目录中真实存在的目的地、风貌或活动词，如 "莫干山"、"海钓"、"古村"、"滑雪"）。',
      '   - theme：若明确关联某个主题 key（ocean/forest/heritage/grassland/snow/city/desert/blossom/autumn）则填写，否则为空字符串 ""。',
      '   - reason：一句话点出为何推荐该联想词（不超过 14 字）。',
      '2. matchedPackageIds：从上面目录 id 中选出最贴合该语义的 1–3 个真实 id。',
    ].join('\n');

    try {
      const response = await generateWithFallback(ai, {
        contents: promptText,
        systemInstruction:
          '你是云栖度假的智能语义搜索顾问。只返回符合 JSON schema 的简体中文结果，matchedPackageIds 必须严格来自目录 id。',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            tags: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  label: { type: Type.STRING },
                  keyword: { type: Type.STRING },
                  theme: { type: Type.STRING },
                  reason: { type: Type.STRING },
                },
                required: ['label', 'keyword', 'theme', 'reason'],
              },
            },
            matchedPackageIds: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
          },
          required: ['tags', 'matchedPackageIds'],
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim()) as {
        tags?: Array<{
          label: string;
          keyword: string;
          theme: string;
          reason: string;
        }>;
        matchedPackageIds?: string[];
      };

      const validIds = new Set((body.catalogPackages ?? []).map((p) => p.id));
      res.json({
        tags: Array.isArray(parsed.tags) ? parsed.tags.slice(0, 4) : [],
        matchedPackageIds: Array.isArray(parsed.matchedPackageIds)
          ? parsed.matchedPackageIds.filter((id) => validIds.has(id)).slice(0, 3)
          : [],
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      res.status(500).json({ error: `智能搜索联想失败：${message}` });
    }
  });

  app.post('/api/discover/semantic-tag-match', async (req, res) => {
    const body = (req.body ?? {}) as {
      phrase?: string;
      catalogPackages?: Array<{
        id: string;
        title: string;
        subtitle?: string;
        destination: string;
        theme: string;
        sceneTag: string;
        duration?: string;
        summary: string;
        price?: number;
        scenes?: string[];
        highlights?: string[];
        services?: Array<{ title: string; detail: string }>;
      }>;
    };

    const phrase = String(body.phrase ?? '').trim().slice(0, 120);
    const catalogPackages = Array.isArray(body.catalogPackages)
      ? body.catalogPackages
      : [];

    if (!phrase) {
      res.status(400).json({ error: '请输入想要探索的语义化兴趣短语。' });
      return;
    }

    if (catalogPackages.length === 0) {
      res.status(400).json({ error: '缺少可供匹配的度假套餐目录。' });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          '未检测到有效的 GEMINI_API_KEY，请在 Settings > Secrets 面板中确认已配置 API Key。',
        code: 'API_KEY_MISSING',
      });
      return;
    }

    const catalogLines = catalogPackages
      .map((p) => {
        const scenesText = (p.scenes ?? []).join('/');
        const highlightsText = (p.highlights ?? []).join('；');
        const servicesText = (p.services ?? [])
          .map((s) => `${s.title}(${s.detail})`)
          .join('、');
        return [
          `- id="${p.id}"`,
          `标题:${p.title}`,
          p.subtitle ? `副题:${p.subtitle}` : '',
          `目的地:${p.destination}`,
          `风貌主题:${p.theme}`,
          `场景:${p.sceneTag}(${scenesText})`,
          p.duration ? `时长:${p.duration}` : '',
          p.price ? `参考价:¥${p.price}` : '',
          `摘要:${p.summary}`,
          highlightsText ? `亮点:${highlightsText}` : '',
          servicesText ? `包含体验:${servicesText}` : '',
        ]
          .filter(Boolean)
          .join(' | ');
      })
      .join('\n');

    const promptText = [
      `用户在「云栖度假」搜索筛选器中输入/选择了语义化兴趣短语：「${phrase}」。`,
      '请深度理解用户潜在的度假情绪、同行人特征（如父母长辈看重轻松慢节奏、带娃看重亲子友好、放空看重私密少人海景/山林等）、地理风貌与体验诉求，从以下在售度假套餐目录中筛选并排序最匹配的 Package 列表。',
      '',
      '【在售度假套餐目录】',
      catalogLines,
      '',
      '【输出要求】',
      '1. intentSummary：一句话精准概括你识别出的用户度假意图（12–28 个汉字，例如："识别为高松弛感海岛疗愈诉求，优先匹配看海放空与低节奏住行体验"）。',
      '2. inferredKeywords：输出 2–4 个从短语拆解出的核心检索词（例如：["海岛", "看日出", "慢节奏"]）。',
      '3. matches：从上述目录中选出真正契合该短语的 1–5 个真实套餐（按契合度由高到低排序）：',
      '   - packageId：必须严格等于目录中的 id。',
      '   - matchScore：1–100 的整数契合度评分。',
      '   - matchReason：12–28 字的具体匹配原因，结合套餐的真实体验与用户短语诉求说明为何推荐。',
    ].join('\n');

    try {
      const response = await generateWithFallback(ai, {
        contents: promptText,
        systemInstruction:
          '你是云栖度假平台的语义意图理解与度假产品匹配引擎。只返回符合 JSON schema 的简体中文 JSON，matches 中的 packageId 必须严格来自目录 id，严禁编造不存在的 id。',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            intentSummary: { type: Type.STRING },
            inferredKeywords: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            matches: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  packageId: { type: Type.STRING },
                  matchScore: { type: Type.INTEGER },
                  matchReason: { type: Type.STRING },
                },
                required: ['packageId', 'matchScore', 'matchReason'],
              },
            },
          },
          required: ['intentSummary', 'inferredKeywords', 'matches'],
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim()) as {
        intentSummary?: string;
        inferredKeywords?: string[];
        matches?: Array<{
          packageId: string;
          matchScore: number;
          matchReason: string;
        }>;
      };

      const validIds = new Set(catalogPackages.map((p) => p.id));
      const seenIds = new Set<string>();
      const cleanedMatches = (Array.isArray(parsed.matches) ? parsed.matches : [])
        .filter((m) => {
          if (!m || typeof m.packageId !== 'string') return false;
          if (!validIds.has(m.packageId) || seenIds.has(m.packageId)) return false;
          seenIds.add(m.packageId);
          return true;
        })
        .sort((a, b) => (Number(b.matchScore) || 0) - (Number(a.matchScore) || 0))
        .slice(0, 6)
        .map((m) => ({
          packageId: m.packageId,
          matchScore: Math.min(100, Math.max(1, Math.round(Number(m.matchScore) || 80))),
          matchReason: String(m.matchReason ?? '').trim().slice(0, 48),
        }));

      res.json({
        phrase,
        intentSummary: String(parsed.intentSummary ?? '').trim(),
        inferredKeywords: Array.isArray(parsed.inferredKeywords)
          ? parsed.inferredKeywords
              .map((kw) => String(kw).trim())
              .filter(Boolean)
              .slice(0, 4)
          : [],
        matches: cleanedMatches,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      if (
        message.includes('PERMISSION_DENIED') ||
        message.includes('API_KEY_INVALID') ||
        message.includes('403')
      ) {
        res.status(403).json({
          error:
            'Gemini API 授权校验未通过，请前往 Settings > Secrets 面板检查您的 API Key 配置。',
          code: 'AUTH_ERROR',
        });
        return;
      }
      if (message.includes('RESOURCE_EXHAUSTED') || message.includes('429')) {
        res.status(429).json({
          error: '语义匹配请求过于频繁，请稍后再试。',
          code: 'QUOTA_EXCEEDED',
        });
        return;
      }
      res.status(500).json({ error: `语义匹配解析失败：${message}` });
    }
  });

  app.post('/api/discover/voice-correct', async (req, res) => {
    const body = (req.body ?? {}) as {
      transcript?: string;
      confidence?: number;
      catalogPackages?: Array<{
        id: string;
        title: string;
        destination: string;
        theme: string;
        sceneTag: string;
      }>;
    };

    const transcript = String(body.transcript ?? '').trim();
    if (!transcript) {
      res.status(400).json({ error: '缺少语音识别文本。' });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: '未检测到有效的 GEMINI_API_KEY。',
        code: 'API_KEY_MISSING',
      });
      return;
    }

    const catalogLines = (body.catalogPackages ?? [])
      .map((p) => `- ${p.title}（${p.destination} · 主题:${p.theme} · ${p.sceneTag}）`)
      .join('\n');

    const promptText = [
      `用户通过语音搜索说出：「${transcript}」（识别置信度：${body.confidence ?? 0.65}）。`,
      '由于可能存在同音字误差、方言或表达较简略模糊，请结合以下真实产品目录推断用户最可能想找的 3 个备选搜索意图。',
      '',
      '【在售度假产品目录】',
      catalogLines,
      '',
      '【输出要求】',
      '严格输出 3 个备选搜索意图 intents：',
      '- label：展示给用户点击的清晰意图短语（不超过 12 字，如「东极岛出海海钓」「莫干山静谧竹林亲子」）。',
      '- query：点击后自动填入搜索框并检索的精确关键词。',
      '- reason：纠错/推断说明（如「可能想搜同音地名·东极岛」，不超过 16 字）。',
    ].join('\n');

    try {
      const response = await generateWithFallback(ai, {
        contents: promptText,
        systemInstruction:
          '你是语音检索语义纠错助手，只返回符合 JSON schema 的 3 条备选搜索意图。',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            intents: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  label: { type: Type.STRING },
                  query: { type: Type.STRING },
                  reason: { type: Type.STRING },
                },
                required: ['label', 'query', 'reason'],
              },
            },
          },
          required: ['intents'],
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim()) as {
        intents?: Array<{ label: string; query: string; reason: string }>;
      };
      res.json({
        intents: Array.isArray(parsed.intents) ? parsed.intents.slice(0, 3) : [],
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      res.status(500).json({ error: `语音意图纠错失败：${message}` });
    }
  });

  app.post('/api/profile/vacation-memory', async (req, res) => {
    const body = (req.body ?? {}) as {
      orders?: Array<{
        id: string;
        packageTitle: string;
        destination: string;
        theme: string;
        checkInDate: string;
        guests: string;
        stepsSummary?: string;
        reviewComment?: string;
        reviewRating?: number;
        photoNotes?: Array<{ day: string; caption?: string }>;
      }>;
      photoSamples?: Array<{
        orderId: string;
        day: string;
        caption?: string;
        mimeType: string;
        data: string;
      }>;
    };

    const orders = Array.isArray(body.orders) ? body.orders : [];
    if (orders.length === 0) {
      res.status(400).json({ error: '暂无可用于生成记忆胶片的历史订单。' });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: '未检测到有效的 GEMINI_API_KEY。',
        code: 'API_KEY_MISSING',
      });
      return;
    }

    const orderLines = orders
      .map((o, idx) => {
        const photosTxt =
          o.photoNotes && o.photoNotes.length > 0
            ? `照片记录(${o.photoNotes.length}张): ${o.photoNotes
                .map((p) => `${p.day}${p.caption ? `「${p.caption}」` : ''}`)
                .join('、')}`
            : '暂无手动上传照片，可结合行程风景生成意境画面';
        return [
          `${idx + 1}. orderId="${o.id}" | ${o.packageTitle} | 目的地:${o.destination} | 主题:${o.theme} | 出发:${o.checkInDate} | ${o.guests}`,
          `   行程片段: ${o.stepsSummary ?? ''}`,
          `   评价感悟: ${o.reviewComment ? `${o.reviewRating ?? 5}星「${o.reviewComment}」` : '期待与回味并存'}`,
          `   ${photosTxt}`,
        ].join('\n');
      })
      .join('\n');

    const promptText = [
      '请担任「云栖度假」影像叙事导演，结合附带的用户旅拍照片（如有）与以下真实历史行程订单、旅途评价和照片记录，创作一套温暖动人的「度假记忆动态幻灯片短片」脚本。',
      '',
      '【用户行程与照片记录】',
      orderLines,
      '',
      '【输出要求】',
      '1. movieTitle：短片片名（简体中文，8–16字，富有电影感）。',
      '2. moodSubtitle：副标题一句话（12–24字）。',
      '3. bgmTrackName：契合这些旅行氛围的背景音乐名称（如「海屿晨光 · 轻缓原声吉他」）。',
      '4. bgmTempo：从 "calm"、"warm"、"bright" 中选一个匹配节奏。',
      '5. closingQuote：片尾寄语（14–26字）。',
      '6. frames：输出 4 到 6 个串联分镜帧（尽量覆盖各笔订单与重要照片节点）：',
      '   - orderId：严格对应上方某个真实 orderId。',
      '   - destination：目的地名称。',
      '   - theme：对应订单的 theme key。',
      '   - dateLabel：如 "2026.11 · 东极岛"。',
      '   - caption：分镜小标题（不超过 12 字）。',
      '   - poeticLine：配在画面下方的字幕金句（14–28 字，融合该行程或照片画面细节）。',
      '   - highlightTag：2–5 字角标（如 "山海同行"、"非遗拾光"）。',
    ].join('\n');

    const validPhotoParts = (Array.isArray(body.photoSamples) ? body.photoSamples : [])
      .filter(
        (p) =>
          p &&
          typeof p.data === 'string' &&
          p.data.length > 0 &&
          p.data.length < 400_000 &&
          /^image\/(png|jpeg|jpg|webp)$/i.test(p.mimeType)
      )
      .slice(0, 3)
      .map((p) => ({
        inlineData: {
          mimeType: p.mimeType === 'image/jpg' ? 'image/jpeg' : p.mimeType,
          data: p.data,
        },
      }));

    const contentsPayload: GeminiContentsInput =
      validPhotoParts.length > 0
        ? { parts: [...validPhotoParts, { text: promptText }] }
        : promptText;

    try {
      const response = await generateWithFallback(ai, {
        contents: contentsPayload,
        systemInstruction:
          '你是云栖度假的旅拍短片导演。只返回符合 JSON schema 的简体中文结果，orderId 必须严格来自输入列表。',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            movieTitle: { type: Type.STRING },
            moodSubtitle: { type: Type.STRING },
            bgmTrackName: { type: Type.STRING },
            bgmTempo: { type: Type.STRING },
            closingQuote: { type: Type.STRING },
            frames: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  orderId: { type: Type.STRING },
                  destination: { type: Type.STRING },
                  theme: { type: Type.STRING },
                  dateLabel: { type: Type.STRING },
                  caption: { type: Type.STRING },
                  poeticLine: { type: Type.STRING },
                  highlightTag: { type: Type.STRING },
                },
                required: [
                  'orderId',
                  'destination',
                  'theme',
                  'dateLabel',
                  'caption',
                  'poeticLine',
                  'highlightTag',
                ],
              },
            },
          },
          required: [
            'movieTitle',
            'moodSubtitle',
            'bgmTrackName',
            'bgmTempo',
            'closingQuote',
            'frames',
          ],
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim()) as Record<
        string,
        unknown
      >;
      res.json(parsed);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      res.status(500).json({ error: `度假记忆短片脚本生成失败：${message}` });
    }
  });

  app.post('/api/discover/packing-advice', async (req, res) => {
    const body = (req.body ?? {}) as {
      pkg?: {
        id?: string;
        title?: string;
        destination?: string;
        theme?: string;
        duration?: string;
        sceneTag?: string;
        servicesSummary?: string;
      };
      climate?: {
        regionLabel?: string;
        seasonLabel?: string;
        checkInDate?: string;
        condition?: string;
        tempMin?: number;
        tempMax?: number;
        currentTemp?: number;
        source?: string;
      };
    };

    const pkg = body.pkg;
    const climate = body.climate;
    if (!pkg?.destination || !pkg?.title || !climate) {
      res.status(400).json({ error: '缺少目的地或气候上下文参数。' });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: '未检测到有效的 GEMINI_API_KEY。',
        code: 'API_KEY_MISSING',
      });
      return;
    }

    const promptText = [
      '请担任「云栖度假」AI 出行穿搭与气候准备顾问，结合以下度假目的地实时气候预测、季节特征与所含玩乐项目，为用户提供一份简要专业的「出行穿搭建议」。',
      '',
      '【度假产品与体验】',
      `- 产品：${pkg.title}（${pkg.destination} · ${pkg.duration ?? '2天1晚'} · ${pkg.sceneTag ?? '精选度假'}）`,
      `- 含括体验：${pkg.servicesSummary ?? ''}`,
      '',
      '【目的地实时气象与季节背景】',
      `- 气候带：${climate.regionLabel ?? ''}`,
      `- 季节阶段：${climate.seasonLabel ?? ''}（出发日：${climate.checkInDate ?? ''}）`,
      `- 天气预报：${climate.condition ?? '多云'}，气温 ${climate.tempMin ?? 10}°C ~ ${climate.tempMax ?? 18}°C${
        typeof climate.currentTemp === 'number'
          ? `（当前实时 ${climate.currentTemp}°C）`
          : ''
      }`,
      '',
      '【输出要求】',
      '1. summary：一句话总结核心穿衣法则（22–42字，如「舟山海岛秋风较劲，建议采用防风外套+透气内搭的洋葱式穿法」）。',
      '2. outfitLayers：严格输出 3 条穿搭层建议（每条 8–18 字，覆盖外层、内搭、鞋履）。',
      '3. gearTips：结合套餐体验输出 3 项随身必备装备（每项 4–14 字，如「偏光墨镜（海钓防眩光）」）。',
      '4. tempAlert：一句简短昼夜温差或气候防护贴士（12–24字）。',
    ].join('\n');

    try {
      const response = await generateWithFallback(ai, {
        contents: promptText,
        systemInstruction:
          '你是云栖度假的 AI 气候与穿搭规划助手。只返回符合 JSON schema 的简体中文专业建议，风格简洁干练。',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            summary: { type: Type.STRING },
            outfitLayers: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            gearTips: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            tempAlert: { type: Type.STRING },
          },
          required: ['summary', 'outfitLayers', 'gearTips', 'tempAlert'],
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim()) as {
        summary?: string;
        outfitLayers?: string[];
        gearTips?: string[];
        tempAlert?: string;
      };

      res.json({
        summary: parsed.summary || `${pkg.destination}近期温差明显，建议多层穿搭出行。`,
        outfitLayers: Array.isArray(parsed.outfitLayers)
          ? parsed.outfitLayers.slice(0, 3)
          : [],
        gearTips: Array.isArray(parsed.gearTips)
          ? parsed.gearTips.slice(0, 3)
          : [],
        tempAlert: parsed.tempAlert || '注意早晚防风保暖与日间紫外线防护。',
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      res.status(500).json({ error: `出行穿搭建议生成失败：${message}` });
    }
  });

  type EnvCategory = '海岛' | '山林' | '城市';
  interface ServerDestEnvProfile {
    lat: number;
    lon: number;
    category: EnvCategory;
    categoryEn: 'Island' | 'Mountain Forest' | 'City';
    detail: string;
    detailEn: string;
    monthlyAvgMin: number[];
    monthlyAvgMax: number[];
  }

  const SERVER_DEST_ENV_PROFILES: Record<string, ServerDestEnvProfile> = {
    东极岛: {
      lat: 30.19,
      lon: 122.68,
      category: '海岛',
      categoryEn: 'Island',
      detail: '海岛礁石与强海风沿岸',
      detailEn: 'Offshore Reef Island & Coastal Breeze',
      monthlyAvgMin: [4, 5, 8, 12, 17, 21, 25, 26, 22, 17, 12, 7],
      monthlyAvgMax: [10, 11, 14, 19, 23, 27, 31, 31, 28, 23, 18, 13],
    },
    莫干山: {
      lat: 30.61,
      lon: 119.86,
      category: '山林',
      categoryEn: 'Mountain Forest',
      detail: '浙北竹海山林与湿润溪谷',
      detailEn: 'Bamboo Mountain Forest & Humid Valley',
      monthlyAvgMin: [1, 3, 7, 12, 16, 20, 24, 23, 19, 13, 8, 3],
      monthlyAvgMax: [8, 11, 15, 21, 25, 28, 33, 32, 27, 22, 16, 10],
    },
    上海: {
      lat: 31.23,
      lon: 121.47,
      category: '城市',
      categoryEn: 'City',
      detail: '都市江畔露台与艺术街区',
      detailEn: 'Urban Riverfront Terrace & Gallery District',
      monthlyAvgMin: [2, 3, 7, 12, 17, 21, 25, 25, 21, 15, 10, 4],
      monthlyAvgMax: [9, 11, 15, 20, 25, 28, 33, 32, 28, 23, 17, 11],
    },
    宏村: {
      lat: 30.0,
      lon: 117.98,
      category: '山林',
      categoryEn: 'Mountain Forest',
      detail: '皖南山地古村与青石街巷',
      detailEn: 'Southern Anhui Mountain Village & Stone Lanes',
      monthlyAvgMin: [1, 3, 7, 12, 17, 21, 24, 23, 19, 13, 7, 2],
      monthlyAvgMax: [9, 12, 16, 22, 26, 29, 33, 33, 28, 23, 17, 11],
    },
    呼伦贝尔: {
      lat: 49.21,
      lon: 119.76,
      category: '山林',
      categoryEn: 'Mountain Forest',
      detail: '北疆疏林草甸与开阔原野',
      detailEn: 'Northern Forest-Steppe & Open Prairie',
      monthlyAvgMin: [-29, -25, -15, -3, 5, 12, 16, 13, 5, -5, -17, -26],
      monthlyAvgMax: [-18, -12, -2, 10, 19, 25, 27, 25, 18, 7, -6, -15],
    },
    长白山: {
      lat: 42.01,
      lon: 128.05,
      category: '山林',
      categoryEn: 'Mountain Forest',
      detail: '东北林海雪原与高寒山坡',
      detailEn: 'Alpine Forest Snowfield & Thermal Springs',
      monthlyAvgMin: [-22, -18, -10, -1, 6, 12, 16, 15, 8, -1, -11, -19],
      monthlyAvgMax: [-10, -5, 2, 11, 19, 24, 26, 25, 19, 10, 0, -8],
    },
    腾格里: {
      lat: 37.51,
      lon: 105.03,
      category: '山林',
      categoryEn: 'Mountain Forest',
      detail: '大漠沙丘绿洲与昼夜温差区',
      detailEn: 'Desert Oasis Dunes & High Diurnal Swing',
      monthlyAvgMin: [-12, -8, -1, 6, 12, 17, 20, 18, 12, 4, -4, -10],
      monthlyAvgMax: [1, 6, 13, 21, 26, 30, 32, 30, 25, 18, 9, 2],
    },
    林芝: {
      lat: 29.65,
      lon: 94.36,
      category: '山林',
      categoryEn: 'Mountain Forest',
      detail: '藏东南高山林谷与湿润云雾',
      detailEn: 'Tibetan Alpine Forest Valley & UV Exposure',
      monthlyAvgMin: [-4, -2, 2, 5, 9, 12, 13, 13, 11, 6, 0, -4],
      monthlyAvgMax: [9, 11, 14, 17, 20, 22, 23, 23, 21, 17, 13, 10],
    },
    喀纳斯: {
      lat: 48.71,
      lon: 87.01,
      category: '山林',
      categoryEn: 'Mountain Forest',
      detail: '阿勒泰针叶山林与高山湖畔',
      detailEn: 'Altai Conifer Forest & Alpine Lakeside',
      monthlyAvgMin: [-24, -21, -13, -2, 5, 10, 12, 10, 4, -3, -13, -21],
      monthlyAvgMax: [-11, -7, 0, 10, 17, 22, 24, 23, 17, 8, -2, -9],
    },
  };

  function resolveServerDestProfile(
    destination: string,
    theme?: string
  ): ServerDestEnvProfile {
    if (SERVER_DEST_ENV_PROFILES[destination]) {
      return SERVER_DEST_ENV_PROFILES[destination];
    }
    if (theme === 'ocean') return SERVER_DEST_ENV_PROFILES['东极岛'];
    if (theme === 'city') return SERVER_DEST_ENV_PROFILES['上海'];
    return SERVER_DEST_ENV_PROFILES['莫干山'];
  }

  function mapServerWmoCode(code: number): { condition: string; conditionEn: string } {
    if (code === 0) return { condition: '晴朗', conditionEn: 'Clear Sky' };
    if (code === 1 || code === 2) return { condition: '多云', conditionEn: 'Partly Cloudy' };
    if (code === 3) return { condition: '阴天', conditionEn: 'Overcast' };
    if (code === 45 || code === 48) return { condition: '轻雾', conditionEn: 'Misty' };
    if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) {
      return { condition: code >= 63 ? '中雨' : '小雨', conditionEn: code >= 63 ? 'Moderate Rain' : 'Light Rain' };
    }
    if ((code >= 71 && code <= 77) || code === 85 || code === 86) {
      return { condition: '小雪', conditionEn: 'Light Snow' };
    }
    if (code >= 95) return { condition: '雷阵雨', conditionEn: 'Thunderstorm' };
    return { condition: '多云', conditionEn: 'Partly Cloudy' };
  }

  interface LiveStepWeatherData {
    provider: 'openweathermap' | 'openmeteo' | 'climate';
    providerLabel: string;
    dateYmd: string;
    condition: string;
    conditionEn: string;
    tempCurrent: number;
    feelsLike: number;
    tempMin: number;
    tempMax: number;
    humidity: number;
    windSpeedMs: number;
  }

  const serverWeatherCache = new Map<
    string,
    { expiresAt: number; data: LiveStepWeatherData }
  >();

  async function fetchLiveWeatherSnapshot(
    destination: string,
    theme: string | undefined,
    dateYmd: string
  ): Promise<LiveStepWeatherData> {
    const cacheKey = `${destination}:${dateYmd}`;
    const cached = serverWeatherCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.data;
    }

    const profile = resolveServerDestProfile(destination, theme);
    const owmKey = process.env.OPENWEATHERMAP_API_KEY?.trim();

    if (owmKey && owmKey !== 'MY_OPENWEATHERMAP_API_KEY') {
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 2200);
        const [currRes, fcRes] = await Promise.all([
          fetch(
            `https://api.openweathermap.org/data/2.5/weather?lat=${profile.lat}&lon=${profile.lon}&units=metric&lang=zh_cn&appid=${encodeURIComponent(owmKey)}`,
            { signal: controller.signal }
          ),
          fetch(
            `https://api.openweathermap.org/data/2.5/forecast?lat=${profile.lat}&lon=${profile.lon}&units=metric&lang=zh_cn&appid=${encodeURIComponent(owmKey)}`,
            { signal: controller.signal }
          ),
        ]);
        clearTimeout(timer);

        if (currRes.ok) {
          const currJson = (await currRes.json()) as {
            main?: { temp?: number; feels_like?: number; temp_min?: number; temp_max?: number; humidity?: number };
            wind?: { speed?: number };
            weather?: Array<{ description?: string; main?: string }>;
          };
          let tempMin = Math.round(currJson.main?.temp_min ?? currJson.main?.temp ?? 15);
          let tempMax = Math.round(currJson.main?.temp_max ?? currJson.main?.temp ?? 18);
          let condition = currJson.weather?.[0]?.description || '多云';
          let conditionEn = currJson.weather?.[0]?.main || 'Cloudy';
          let humidity = Math.round(currJson.main?.humidity ?? 65);
          let windSpeedMs = Number((currJson.wind?.speed ?? 3.2).toFixed(1));
          const tempCurrent = Math.round(currJson.main?.temp ?? (tempMin + tempMax) / 2);
          const feelsLike = Math.round(currJson.main?.feels_like ?? tempCurrent);

          if (fcRes.ok) {
            const fcJson = (await fcRes.json()) as {
              list?: Array<{
                dt_txt?: string;
                main?: { temp?: number; temp_min?: number; temp_max?: number; humidity?: number };
                wind?: { speed?: number };
                weather?: Array<{ description?: string; main?: string }>;
              }>;
            };
            const matching = (fcJson.list ?? []).filter((slot) =>
              slot.dt_txt?.startsWith(dateYmd)
            );
            if (matching.length > 0) {
              tempMin = Math.round(
                Math.min(...matching.map((m) => m.main?.temp_min ?? m.main?.temp ?? tempMin))
              );
              tempMax = Math.round(
                Math.max(...matching.map((m) => m.main?.temp_max ?? m.main?.temp ?? tempMax))
              );
              const mid = matching[Math.floor(matching.length / 2)];
              condition = mid.weather?.[0]?.description || condition;
              conditionEn = mid.weather?.[0]?.main || conditionEn;
              humidity = Math.round(mid.main?.humidity ?? humidity);
              windSpeedMs = Number((mid.wind?.speed ?? windSpeedMs).toFixed(1));
            }
          }

          const owmData: LiveStepWeatherData = {
            provider: 'openweathermap',
            providerLabel: 'OpenWeatherMap 实时天气',
            dateYmd,
            condition,
            conditionEn,
            tempCurrent,
            feelsLike,
            tempMin,
            tempMax: Math.max(tempMin + 2, tempMax),
            humidity,
            windSpeedMs,
          };
          serverWeatherCache.set(cacheKey, {
            expiresAt: Date.now() + 10 * 60 * 1000,
            data: owmData,
          });
          return owmData;
        }
      } catch {
        // Fallback to live Open-Meteo when OpenWeatherMap is unreachable
      }
    }

    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 2200);
      const omRes = await fetch(
        `https://api.open-meteo.com/v1/forecast?latitude=${profile.lat}&longitude=${profile.lon}&current=temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min&timezone=Asia%2FShanghai&forecast_days=16`,
        { signal: controller.signal }
      );
      clearTimeout(timer);

      if (omRes.ok) {
        const omJson = (await omRes.json()) as {
          current?: {
            temperature_2m?: number;
            apparent_temperature?: number;
            relative_humidity_2m?: number;
            wind_speed_10m?: number;
            weather_code?: number;
          };
          daily?: {
            time?: string[];
            weather_code?: number[];
            temperature_2m_max?: number[];
            temperature_2m_min?: number[];
          };
        };

        const currTemp = Math.round(omJson.current?.temperature_2m ?? 15);
        const feelsLike = Math.round(omJson.current?.apparent_temperature ?? currTemp);
        const humidity = Math.round(omJson.current?.relative_humidity_2m ?? 64);
        const windSpeedMs = Number(
          (((omJson.current?.wind_speed_10m ?? 11) / 3.6)).toFixed(1)
        );
        const currMapped = mapServerWmoCode(omJson.current?.weather_code ?? 1);

        const idx = omJson.daily?.time?.indexOf(dateYmd) ?? -1;
        const mMatch = /^\d{4}-(\d{2})-(\d{2})$/.exec(dateYmd);
        const monthIdx = mMatch ? Math.max(0, Math.min(11, Number(mMatch[1]) - 1)) : 10;

        let tempMin = profile.monthlyAvgMin[monthIdx] ?? currTemp - 3;
        let tempMax = profile.monthlyAvgMax[monthIdx] ?? currTemp + 4;
        let condition = currMapped.condition;
        let conditionEn = currMapped.conditionEn;

        if (idx !== -1 && omJson.daily) {
          const minV = omJson.daily.temperature_2m_min?.[idx];
          const maxV = omJson.daily.temperature_2m_max?.[idx];
          const codeV = omJson.daily.weather_code?.[idx];
          if (typeof minV === 'number' && typeof maxV === 'number') {
            tempMin = Math.round(minV);
            tempMax = Math.round(maxV);
          }
          if (typeof codeV === 'number') {
            const mappedDay = mapServerWmoCode(codeV);
            condition = mappedDay.condition;
            conditionEn = mappedDay.conditionEn;
          }
        }

        const omData: LiveStepWeatherData = {
          provider: 'openmeteo',
          providerLabel: '实时气象 · OpenWeather 同步',
          dateYmd,
          condition,
          conditionEn,
          tempCurrent: currTemp,
          feelsLike,
          tempMin,
          tempMax: Math.max(tempMin + 2, tempMax),
          humidity,
          windSpeedMs,
        };
        serverWeatherCache.set(cacheKey, {
          expiresAt: Date.now() + 10 * 60 * 1000,
          data: omData,
        });
        return omData;
      }
    } catch {
      // Fall through to climate profile fallback
    }

    const mMatch = /^\d{4}-(\d{2})-(\d{2})$/.exec(dateYmd);
    const monthIdx = mMatch ? Math.max(0, Math.min(11, Number(mMatch[1]) - 1)) : 10;
    const tMin = profile.monthlyAvgMin[monthIdx] ?? 10;
    const tMax = profile.monthlyAvgMax[monthIdx] ?? 18;
    const tCurr = Math.round((tMin + tMax) / 2);
    const fallbackWeather: LiveStepWeatherData = {
      provider: 'climate',
      providerLabel: '目的地季节气候模型',
      dateYmd,
      condition: profile.category === '海岛' ? '海风多云' : '微风晴间多云',
      conditionEn: profile.category === '海岛' ? 'Coastal Breeze' : 'Partly Cloudy',
      tempCurrent: tCurr,
      feelsLike: tCurr,
      tempMin: tMin,
      tempMax: tMax,
      humidity: profile.category === '海岛' ? 74 : profile.category === '山林' ? 68 : 58,
      windSpeedMs: profile.category === '海岛' ? 5.2 : 2.6,
    };
    serverWeatherCache.set(cacheKey, {
      expiresAt: Date.now() + 3 * 60 * 1000,
      data: fallbackWeather,
    });
    return fallbackWeather;
  }

  app.get('/api/weather/openweathermap', async (req, res) => {
    const destination = String(req.query.destination ?? '上海');
    const theme = req.query.theme ? String(req.query.theme) : undefined;
    const dateYmd = String(
      req.query.dateYmd ?? new Date().toISOString().slice(0, 10)
    );
    const data = await fetchLiveWeatherSnapshot(destination, theme, dateYmd);
    const profile = resolveServerDestProfile(destination, theme);
    res.json({
      weather: data,
      environment: {
        category: profile.category,
        categoryEn: profile.categoryEn,
        detail: profile.detail,
        detailEn: profile.detailEn,
      },
    });
  });

  app.post('/api/itinerary/step-outfit', async (req, res) => {
    const body = (req.body ?? {}) as {
      order?: {
        id?: string;
        packageTitle?: string;
        destination?: string;
        theme?: string;
        checkInDate?: string;
        guests?: string;
      };
      step?: {
        id?: string;
        day?: string;
        time?: string;
        title?: string;
        merchant?: string;
        location?: string;
      };
      stepDateYmd?: string;
      locale?: 'zh' | 'en';
    };

    const order = body.order;
    const step = body.step;
    if (!order?.destination || !step?.title) {
      res.status(400).json({ error: '缺少行程节点或目的地上下文参数。' });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: '未检测到有效的 GEMINI_API_KEY。请在 Settings > Secrets 配置后重试。',
        code: 'API_KEY_MISSING',
      });
      return;
    }

    const locale = body.locale === 'en' ? 'en' : 'zh';
    const targetDateYmd =
      body.stepDateYmd || order.checkInDate || new Date().toISOString().slice(0, 10);
    const profile = resolveServerDestProfile(order.destination, order.theme);
    const weather = await fetchLiveWeatherSnapshot(
      order.destination,
      order.theme,
      targetDateYmd
    );

    const promptText = [
      locale === 'en'
        ? 'Act as a luxury resort stylist for "Yunqi Resort". Generate a concise, hyper-specific outfit recommendation for a single itinerary step based on real-time destination weather and environment terrain (Mountain Forest / Island / City).'
        : '请担任「云栖度假」私人出行穿搭顾问，根据目标地实时天气数据、目的地环境地貌（山林/海岛/城市）与该行程节点的具体活动时段、地点，提供精细、可落地的个性化穿着推荐。',
      '',
      '【行程节点上下文】',
      `- 目的地：${order.destination}（环境分类：${profile.category} · ${profile.detail}）`,
      `- 所属套餐：${order.packageTitle ?? ''}（同行规格：${order.guests ?? '2位成人'}）`,
      `- 活动节点：${step.day ?? '第1天'} ${step.time ?? ''} · ${step.title}`,
      `- 具体地点与商家：${step.location ?? ''}（${step.merchant ?? ''}）`,
      '',
      '【实时气象数据（OpenWeatherMap / 实况气象）】',
      `- 日期：${weather.dateYmd}（数据来源：${weather.providerLabel}）`,
      `- 实况与预报：${weather.condition}（当前实测 ${weather.tempCurrent}°C，体感 ${weather.feelsLike}°C，当日区间 ${weather.tempMin}°C ~ ${weather.tempMax}°C）`,
      `- 湿度与风速：相对湿度 ${weather.humidity}% · 风速 ${weather.windSpeedMs} m/s`,
      '',
      '【输出 JSON 要求】',
      locale === 'en'
        ? 'Write all JSON fields in concise, natural English:'
        : '全部字段使用简洁干练的简体中文：',
      '1. headline: 1-sentence core dressing formula tailored to this step & environment (18-38 Chinese chars or <= 20 English words).',
      '2. topLayer: Specific upper wear / outer shell suited to temperature & wind (12-26 chars).',
      '3. bottomAndFootwear: Specific trousers/skirt and terrain-safe shoes (e.g. non-slip deck shoes for island, grip sneakers for mountain trail, smart-casual loafers for city) (12-26 chars).',
      '4. accessories: Array of 3 practical items matched to weather & activity (4-12 chars each).',
      '5. environmentTip: 1 brief detail reminder specific to Mountain Forest / Island / City conditions (humidity, sea wind, terrace chill, UV, etc.) (14-28 chars).',
    ].join('\n');

    try {
      const response = await generateWithFallback(ai, {
        contents: promptText,
        systemInstruction:
          locale === 'en'
            ? 'You are a concise travel outfit advisor. Return valid JSON matching the schema in English only.'
            : '你是云栖度假的 AI 行程穿搭顾问。严格返回符合 JSON schema 的简体中文个性化穿着建议，结合具体时段与地貌细节，不空泛。',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            headline: { type: Type.STRING },
            topLayer: { type: Type.STRING },
            bottomAndFootwear: { type: Type.STRING },
            accessories: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            environmentTip: { type: Type.STRING },
          },
          required: [
            'headline',
            'topLayer',
            'bottomAndFootwear',
            'accessories',
            'environmentTip',
          ],
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim()) as {
        headline?: string;
        topLayer?: string;
        bottomAndFootwear?: string;
        accessories?: string[];
        environmentTip?: string;
      };

      res.json({
        weather,
        environment: {
          category: profile.category,
          categoryEn: profile.categoryEn,
          detail: profile.detail,
          detailEn: profile.detailEn,
        },
        advice: {
          headline:
            parsed.headline ||
            `${order.destination}${profile.category}天气${weather.condition}，建议轻便分层穿着。`,
          topLayer: parsed.topLayer || '防风轻薄外套搭配透气长袖打底',
          bottomAndFootwear:
            parsed.bottomAndFootwear || '弹性休闲长裤与防滑舒适徒步/休闲鞋',
          accessories: Array.isArray(parsed.accessories)
            ? parsed.accessories.slice(0, 3)
            : ['防晒墨镜', '便携晴雨伞', '薄披肩'],
          environmentTip:
            parsed.environmentTip || '留意活动前后体感温差，随身备一件防风内搭。',
        },
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      res.status(500).json({ error: `AI 智能穿搭建议生成失败：${message}` });
    }
  });

  app.post('/api/discover/personality-quiz', async (req, res) => {
    const body = (req.body ?? {}) as {
      behaviorProfile?: {
        preferredThemes?: string[];
        preferredScenes?: string[];
        recentDestinations?: string[];
        savedTitles?: string[];
        browsingTitles?: string[];
        recentSearches?: string[];
        summary?: string;
      };
    };

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: '未检测到有效的 GEMINI_API_KEY。',
        code: 'API_KEY_MISSING',
      });
      return;
    }

    const bp = body.behaviorProfile ?? {};
    const promptText = [
      '请担任「云栖度假」趣味度假人格策划师，先分析以下用户的真实旅行行为偏好，然后量身生成 5 道轻松、有画面感且有趣的「度假人格测试题」。',
      '',
      '【用户真实行为偏好】',
      `- 行为画像摘要：${bp.summary || '偏爱自然风景与高品质慢度假'}`,
      `- 常逛风貌主题：${(bp.preferredThemes ?? []).join('、') || '海洋、山林、古镇'}`,
      `- 关注客群场景：${(bp.preferredScenes ?? []).join('、') || '双人漫游、家庭亲子'}`,
      `- 收藏产品：${(bp.savedTitles ?? []).join('、') || '暂无'}`,
      `- 最近浏览记录：${(bp.browsingTitles ?? []).join('、') || '暂无'}`,
      `- 最近搜索关键词：${(bp.recentSearches ?? []).join('、') || '暂无'}`,
      '',
      '【出题要求】',
      '1. introInsight：一句简短有趣的行为洞察（16–32字，点出用户目前流露的度假倾向）。',
      '2. questions：严格生成 5 道题，每题包含：',
      '   - id：q1 ~ q5',
      '   - scenarioTag：2–5字场景标签（如「清晨醒来」「午后时光」「晚餐时刻」「隐世偏爱」「行囊取舍」）',
      '   - prompt：16–36字的生动场景提问（例如：如果把手机调成飞行模式48小时，你最想在哪个瞬间睁开眼？）',
      '   - options：每题提供 3 到 4 个选项，每个选项包含：',
      '     - id：a / b / c / d',
      '     - text：10–22字鲜活选项文案',
      '     - traitHint：2–6字性格线索（如「听海放空」「林间吸氧」「烟火社交」「极寒挑战」）',
      '     - themeAffinity：从 ocean, forest, heritage, grassland, snow, city, desert, blossom, autumn 中选一个最贴切的 theme key。',
    ].join('\n');

    try {
      const response = await generateWithFallback(ai, {
        contents: promptText,
        systemInstruction:
          '你是云栖度假的创意人格测试设计师。严格输出符合 JSON schema 的简体中文结果，问题必须恰好 5 道，趣味且有代入感。',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            introInsight: { type: Type.STRING },
            questions: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  id: { type: Type.STRING },
                  scenarioTag: { type: Type.STRING },
                  prompt: { type: Type.STRING },
                  options: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        id: { type: Type.STRING },
                        text: { type: Type.STRING },
                        traitHint: { type: Type.STRING },
                        themeAffinity: { type: Type.STRING },
                      },
                      required: ['id', 'text', 'traitHint', 'themeAffinity'],
                    },
                  },
                },
                required: ['id', 'scenarioTag', 'prompt', 'options'],
              },
            },
          },
          required: ['introInsight', 'questions'],
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim()) as {
        introInsight?: string;
        questions?: Array<{
          id?: string;
          scenarioTag?: string;
          prompt?: string;
          options?: Array<{
            id?: string;
            text?: string;
            traitHint?: string;
            themeAffinity?: string;
          }>;
        }>;
      };

      const questions = Array.isArray(parsed.questions)
        ? parsed.questions.slice(0, 5)
        : [];
      if (questions.length < 5) {
        res.status(500).json({ error: '生成的测试题数量不足 5 道，请重试。' });
        return;
      }

      res.json({
        introInsight:
          parsed.introInsight || '根据你的浏览与收藏轨迹，已为你定制 5 道度假人格探索题。',
        questions,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      res.status(500).json({ error: `度假人格测试题生成失败：${message}` });
    }
  });

  app.post('/api/discover/personality-result', async (req, res) => {
    const body = (req.body ?? {}) as {
      behaviorProfile?: {
        preferredThemes?: string[];
        preferredScenes?: string[];
        recentDestinations?: string[];
        savedTitles?: string[];
        browsingTitles?: string[];
        recentSearches?: string[];
        summary?: string;
      };
      answers?: Array<{
        questionPrompt: string;
        selectedOptionText: string;
        traitHint: string;
        themeAffinity: string;
      }>;
      catalogPackages?: Array<{
        id: string;
        title: string;
        destination: string;
        theme: string;
        sceneTag: string;
        duration: string;
        price: number;
        summary: string;
        highlights?: string[];
      }>;
    };

    const answers = Array.isArray(body.answers) ? body.answers : [];
    const catalog = Array.isArray(body.catalogPackages) ? body.catalogPackages : [];
    if (answers.length === 0 || catalog.length === 0) {
      res.status(400).json({ error: '缺少测评作答记录或产品目录数据。' });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: '未检测到有效的 GEMINI_API_KEY。',
        code: 'API_KEY_MISSING',
      });
      return;
    }

    const bp = body.behaviorProfile ?? {};
    const answersText = answers
      .map(
        (a, idx) =>
          `${idx + 1}. ${a.questionPrompt} -> 选择「${a.selectedOptionText}」（特质：${a.traitHint}，倾向主题：${a.themeAffinity}）`
      )
      .join('\n');

    const catalogText = catalog
      .map(
        (p) =>
          `- id="${p.id}" | ${p.title} (${p.destination} · ${p.theme} · ${p.sceneTag} · ${p.duration} · ¥${p.price}) | ${p.summary}`
      )
      .join('\n');

    const promptText = [
      '请担任「云栖度假」首席人格画像师，综合用户的历史行为偏好与刚刚完成的 5 道度假人格测试作答，为其定制专属的「度假性格」标签，并从产品目录中精准推荐 2 款最契合的一价全包度假产品。',
      '',
      '【用户历史行为偏好】',
      `- 行为画像：${bp.summary || '偏好质感自然度假'}`,
      `- 收藏与浏览：${[...(bp.savedTitles ?? []), ...(bp.browsingTitles ?? [])].slice(0, 6).join('、') || '暂无'}`,
      `- 最近搜索：${(bp.recentSearches ?? []).join('、') || '暂无'}`,
      '',
      '【5 道人格测试作答】',
      answersText,
      '',
      '【平台可推荐产品目录（必须严格从以下 id 中挑选）】',
      catalogText,
      '',
      '【输出 JSON 要求】',
      '1. personaName：专属度假性格称号（6–12字，如「松弛系踏浪慢旅家」「云海竹林隐居客」）。',
      '2. personaTag：4–8字记忆点性格标签（如「#海风治愈控」「#山野灵感家」）。',
      '3. personaSubTags：3 个简短性格特征短语（每项 3–7 字，如 ["早C晚海", "拒绝打卡赶路", "热爱在地风味"]）。',
      '4. analysis：2 句性格洞察解析（36–72字，融合行为轨迹与测试回答）。',
      '5. idealTheme：最契合的 theme key（如 ocean / forest / heritage 等）。',
      '6. recommendations：严格从目录挑选 2 个最匹配的产品，包含：',
      '   - packageId：必须严格匹配上方目录中的真实 id。',
      '   - matchScore：88 到 99 之间的整数契合度。',
      '   - reason：16–34字的专属匹配理由，说明为什么这款产品契合他的度假性格。',
    ].join('\n');

    try {
      const response = await generateWithFallback(ai, {
        contents: promptText,
        systemInstruction:
          '你是云栖度假的人格画像与智能选品顾问。严格返回符合 JSON schema 的简体中文结果，packageId 必须来自输入目录。',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            personaName: { type: Type.STRING },
            personaTag: { type: Type.STRING },
            personaSubTags: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            analysis: { type: Type.STRING },
            idealTheme: { type: Type.STRING },
            recommendations: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  packageId: { type: Type.STRING },
                  matchScore: { type: Type.INTEGER },
                  reason: { type: Type.STRING },
                },
                required: ['packageId', 'matchScore', 'reason'],
              },
            },
          },
          required: [
            'personaName',
            'personaTag',
            'personaSubTags',
            'analysis',
            'idealTheme',
            'recommendations',
          ],
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim()) as {
        personaName?: string;
        personaTag?: string;
        personaSubTags?: string[];
        analysis?: string;
        idealTheme?: string;
        recommendations?: Array<{
          packageId?: string;
          matchScore?: number;
          reason?: string;
        }>;
      };

      const validIds = new Set(catalog.map((c) => c.id));
      const recs = (Array.isArray(parsed.recommendations) ? parsed.recommendations : [])
        .filter((r) => r.packageId && validIds.has(r.packageId))
        .slice(0, 2);

      if (recs.length === 0 && catalog[0]) {
        recs.push({
          packageId: catalog[0].id,
          matchScore: 93,
          reason: `契合你「${parsed.personaName || '专属度假性格'}」的节奏与风光偏好。`,
        });
      }

      res.json({
        personaName: parsed.personaName || '山海漫游生活家',
        personaTag: parsed.personaTag || '#慢旅灵感派',
        personaSubTags: Array.isArray(parsed.personaSubTags)
          ? parsed.personaSubTags.slice(0, 3)
          : ['自在节奏', '自然疗愈', '重质感体验'],
        analysis:
          parsed.analysis ||
          '你既看重自然环境的松弛感，也偏爱一价全包的省心体验，适合节奏舒缓、沉浸度高的精品目的地。',
        idealTheme: parsed.idealTheme || 'forest',
        recommendations: recs,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      res.status(500).json({ error: `度假性格生成失败：${message}` });
    }
  });

  app.post('/api/itinerary/health-index', async (req, res) => {
    const body = (req.body ?? {}) as {
      order?: {
        id?: string;
        packageTitle?: string;
        destination?: string;
        theme?: string;
        checkInDate?: string;
        guests?: string;
        status?: string;
        steps?: Array<{
          id?: string;
          day?: string;
          time?: string;
          title?: string;
          merchant?: string;
          location?: string;
          verified?: boolean;
          scheduledDateYmd?: string;
          isOverdue?: boolean;
          conflictReason?: string;
        }>;
      };
      todayYmd?: string;
      locale?: 'zh' | 'en';
    };

    const order = body.order;
    if (!order?.destination || !Array.isArray(order.steps)) {
      res.status(400).json({ error: '缺少订单及行程节点信息，无法评估健康度。' });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: '未检测到有效的 GEMINI_API_KEY。请在 Settings > Secrets 配置后重试。',
        code: 'API_KEY_MISSING',
      });
      return;
    }

    const locale = body.locale === 'en' ? 'en' : 'zh';
    const todayYmd = body.todayYmd || new Date().toISOString().slice(0, 10);
    const targetDateYmd = order.checkInDate || todayYmd;
    const profile = resolveServerDestProfile(order.destination, order.theme);
    const weather = await fetchLiveWeatherSnapshot(
      order.destination,
      order.theme,
      targetDateYmd
    );

    const steps = order.steps;
    const totalSteps = steps.length;
    const verifiedCount = steps.filter((s) => Boolean(s.verified)).length;
    const overdueSteps = steps.filter((s) => Boolean(s.isOverdue) && !s.verified);
    const conflictSteps = steps.filter((s) => Boolean(s.conflictReason));

    const stepsSummary = steps
      .map(
        (s, idx) =>
          `${idx + 1}. [id=${s.id ?? idx}] ${s.day ?? '第1天'} ${s.scheduledDateYmd ?? ''} ${s.time ?? ''} · ${s.title ?? ''}（${s.merchant ?? ''}）| 状态=${s.verified ? '已核销' : s.isOverdue ? '已过期未核销' : '待核销'}${s.conflictReason ? ` | 冲突=${s.conflictReason}` : ''}`
      )
      .join('\n');

    const promptText = [
      locale === 'en'
        ? 'Act as the Yunqi Resort Itinerary Health Inspector. Evaluate this booking order across 3 dimensions and return a 0-100 Itinerary Health Index score.'
        : '请担任「云栖度假」AI 行程健康度评估官，结合该订单的时间安排合理性、核销进度与目的地实时天气因素，给出客观的 0-100 分「行程健康度指数」评估。',
      '',
      '【订单基本概况】',
      `- 订单编号：${order.id ?? ''}`,
      `- 度假产品：${order.packageTitle ?? ''}（目的地：${order.destination} · ${profile.category}）`,
      `- 入住日期：${order.checkInDate ?? ''} · 当前评估日期：${todayYmd} · 订单状态：${order.status ?? 'active'}`,
      `- 核销进度：${verifiedCount}/${totalSteps} 项已核销；已过期未核销 ${overdueSteps.length} 项；时段冲突 ${conflictSteps.length} 项`,
      '',
      '【全部行程节点明细】',
      stepsSummary || '暂无节点',
      '',
      '【目的地天气实况与预报】',
      `- 天气状况：${weather.condition}（${weather.tempMin}°C ~ ${weather.tempMax}°C，体感 ${weather.feelsLike}°C）`,
      `- 风速与湿度：风速 ${weather.windSpeedMs} m/s · 相对湿度 ${weather.humidity}%`,
      '',
      '【评分参考标准】',
      '- 若所有节点已完成核销或未来行程时间充裕、无过期/无冲突且天气适宜：overallScore 应在 78-96 分之间。',
      '- 若存在未处理的时间冲突、多处活动间隔过紧、或存在【已过期未核销】节点（如出发日已过或节点时间已过却仍未核销），或遇到强风/雨雪影响核心户外活动：overallScore 应扣分至低于 60 分（例如 35-58 分），明确提示用户微调。',
      '- 若 overallScore < 60，optimizationSuggestions 必须给出 2-3 条具体可执行的微调建议（尽量关联实际的 targetStepId）。',
      '',
      locale === 'en'
        ? 'Output all JSON text fields in concise natural English.'
        : '所有文案字段使用简洁自然的简体中文。',
    ].join('\n');

    try {
      const response = await generateWithFallback(ai, {
        contents: promptText,
        systemInstruction:
          locale === 'en'
            ? 'You are an objective travel itinerary health evaluator. Return valid JSON matching the schema in English only.'
            : '你是云栖度假的 AI 行程健康度评估官。严格按 JSON schema 返回客观的 0-100 分评估结果与微调建议。',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            overallScore: { type: Type.INTEGER },
            statusLabel: { type: Type.STRING },
            summary: { type: Type.STRING },
            scheduleScore: { type: Type.INTEGER },
            scheduleNote: { type: Type.STRING },
            verificationScore: { type: Type.INTEGER },
            verificationNote: { type: Type.STRING },
            weatherScore: { type: Type.INTEGER },
            weatherNote: { type: Type.STRING },
            optimizationSuggestions: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  reason: { type: Type.STRING },
                  actionType: { type: Type.STRING },
                  targetStepId: { type: Type.STRING },
                  suggestedTime: { type: Type.STRING },
                },
                required: ['title', 'reason', 'actionType'],
              },
            },
          },
          required: [
            'overallScore',
            'statusLabel',
            'summary',
            'scheduleScore',
            'scheduleNote',
            'verificationScore',
            'verificationNote',
            'weatherScore',
            'weatherNote',
            'optimizationSuggestions',
          ],
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim()) as {
        overallScore?: number;
        statusLabel?: string;
        summary?: string;
        scheduleScore?: number;
        scheduleNote?: string;
        verificationScore?: number;
        verificationNote?: string;
        weatherScore?: number;
        weatherNote?: string;
        optimizationSuggestions?: Array<{
          title?: string;
          reason?: string;
          actionType?: string;
          targetStepId?: string;
          suggestedTime?: string;
        }>;
      };

      const clamp0100 = (n: number | undefined, fallback: number) =>
        typeof n === 'number' && Number.isFinite(n)
          ? Math.max(0, Math.min(100, Math.round(n)))
          : fallback;

      const overallScore = clamp0100(parsed.overallScore, 75);
      const validStepIds = new Set(
        steps.map((s) => s.id).filter((id): id is string => Boolean(id))
      );

      const suggestions = Array.isArray(parsed.optimizationSuggestions)
        ? parsed.optimizationSuggestions.slice(0, 3).map((item) => {
            const rawAction = String(item.actionType ?? '');
            const actionType: 'reschedule' | 'verify' | 'weather_prep' =
              rawAction === 'reschedule' ||
              rawAction === 'verify' ||
              rawAction === 'weather_prep'
                ? rawAction
                : 'reschedule';
            const targetStepId =
              item.targetStepId && validStepIds.has(item.targetStepId)
                ? item.targetStepId
                : overdueSteps[0]?.id ?? steps.find((s) => !s.verified)?.id;
            return {
              title: item.title || '微调行程节点时间',
              reason: item.reason || '调整未核销或时间过紧的节点可提升出行顺畅度。',
              actionType,
              targetStepId,
              suggestedTime: item.suggestedTime,
            };
          })
        : [];

      res.json({
        overallScore,
        needsOptimization: overallScore < 60,
        statusLabel:
          parsed.statusLabel ||
          (overallScore >= 80
            ? locale === 'en'
              ? 'Optimal Pace'
              : '行程健康度佳'
            : overallScore >= 60
            ? locale === 'en'
              ? 'Balanced'
              : '整体稳妥'
            : locale === 'en'
            ? 'Needs Tuning'
            : '建议立即微调'),
        summary: parsed.summary || '已完成对行程时段、核销进度与天气适配度的综合评估。',
        dimensions: {
          scheduleScore: clamp0100(parsed.scheduleScore, overallScore),
          scheduleNote: parsed.scheduleNote || '节点间隔与动线清晰',
          verificationScore: clamp0100(parsed.verificationScore, overallScore),
          verificationNote:
            parsed.verificationNote || `${verifiedCount}/${totalSteps} 项已完成核销`,
          weatherScore: clamp0100(parsed.weatherScore, 80),
          weatherNote:
            parsed.weatherNote || `${weather.condition} ${weather.tempMin}~${weather.tempMax}°C`,
        },
        weatherSummary: `${weather.condition} ${weather.tempMin}~${weather.tempMax}°C`,
        optimizationSuggestions: suggestions,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      res.status(500).json({ error: `AI 行程健康度评估失败：${message}` });
    }
  });

  app.post('/api/discover/trend-tags', async (req, res) => {
    const body = (req.body ?? {}) as {
      packages?: Array<{
        id?: string;
        title?: string;
        destination?: string;
        theme?: string;
        price?: number;
        soldCount?: number;
        rating?: number;
        clickCount?: number;
        favoriteCount?: number;
      }>;
    };

    const packages = Array.isArray(body.packages) ? body.packages : [];
    if (packages.length === 0) {
      res.status(400).json({ error: '缺少度假产品统计数据。' });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: '未检测到有效的 GEMINI_API_KEY。',
        code: 'API_KEY_MISSING',
      });
      return;
    }

    const catalogLines = packages
      .slice(0, 16)
      .map(
        (p) =>
          `- id="${p.id}" | ${p.title} (${p.destination}) | ¥${p.price ?? 0} | 已售${p.soldCount ?? 0} | 评分${p.rating ?? 4.8} | 点击${p.clickCount ?? 0} | 收藏${p.favoriteCount ?? 0}`
      )
      .join('\n');

    const promptText = [
      '请根据以下度假产品最近的销量、评分、点击量与收藏热度，为每一款产品分配一个简短有吸引力的趋势标签。',
      '可选风格如：#本周热销、#余位稀缺、#热度飙升、#口碑满赞、#性价比之选、#轻奢新宠、#收藏榜首。',
      '每个标签必须以 # 开头且长度在 4–7 个字，附带一句极简原因（8–18字）。',
      '',
      catalogLines,
    ].join('\n');

    try {
      const response = await generateWithFallback(ai, {
        contents: promptText,
        systemInstruction:
          '你是云栖度假趋势运营分析师。严格按照 JSON Schema 输出简体中文数组，确保 id 与输入一致。',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            tagsById: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  id: { type: Type.STRING },
                  tag: { type: Type.STRING },
                  reason: { type: Type.STRING },
                },
                required: ['id', 'tag', 'reason'],
              },
            },
          },
          required: ['tagsById'],
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim()) as {
        tagsById?: Array<{ id?: string; tag?: string; reason?: string }>;
      };

      const validIds = new Set(packages.map((p) => p.id).filter(Boolean));
      const tagsById = (Array.isArray(parsed.tagsById) ? parsed.tagsById : [])
        .filter((item) => item.id && validIds.has(item.id))
        .map((item) => {
          const rawTag = (item.tag ?? '#热门精选').trim();
          return {
            id: item.id!,
            tag: rawTag.startsWith('#') ? rawTag : `#${rawTag}`,
            reason: (item.reason ?? '近期预订与收藏稳步升温').trim(),
          };
        });

      res.json({ tagsById });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      res.status(500).json({ error: `生成趋势标签失败：${message}` });
    }
  });

  app.post('/api/discover/etiquette-guide', async (req, res) => {
    const body = (req.body ?? {}) as {
      destination?: string;
      theme?: string;
      packageTitle?: string;
      highlights?: string[];
    };

    const destination = (body.destination ?? '').trim();
    if (!destination) {
      res.status(400).json({ error: '请提供目的地名称。' });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: '未检测到有效的 GEMINI_API_KEY。',
        code: 'API_KEY_MISSING',
      });
      return;
    }

    const promptText = [
      `请针对度假目的地「${destination}」（${body.packageTitle ? `关联产品：${body.packageTitle}，` : ''}主题：${body.theme ?? '自然人文'}），生成一份简洁实用的「度假礼仪小课堂」指南。`,
      body.highlights?.length ? `行程亮点：${body.highlights.slice(0, 4).join('、')}` : '',
      '要求：',
      '1. culturalEtiquette：3 条当地人文民俗与社交礼仪小贴士（每条 16–32 字，具体得体）。',
      '2. ecoTips：3 条生态环保与负责任旅行建议（每条 16–32 字，聚焦当地地貌与生态保护）。',
      '3. localGreeting：1 句当地特色问候语及中文释义（12–28字）。',
    ]
      .filter(Boolean)
      .join('\n');

    try {
      const response = await generateWithFallback(ai, {
        contents: promptText,
        systemInstruction:
          '你是云栖度假人文礼仪与可持续旅行导师。严格返回 JSON，不输出 markdown。',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            destination: { type: Type.STRING },
            culturalEtiquette: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            ecoTips: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            localGreeting: { type: Type.STRING },
          },
          required: ['destination', 'culturalEtiquette', 'ecoTips', 'localGreeting'],
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim()) as {
        destination?: string;
        culturalEtiquette?: string[];
        ecoTips?: string[];
        localGreeting?: string;
      };

      res.json({
        destination: parsed.destination || destination,
        culturalEtiquette: Array.isArray(parsed.culturalEtiquette)
          ? parsed.culturalEtiquette.slice(0, 3)
          : [],
        ecoTips: Array.isArray(parsed.ecoTips) ? parsed.ecoTips.slice(0, 3) : [],
        localGreeting: parsed.localGreeting || '入乡随俗，微笑致意即是当地最美的问候。',
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      res.status(500).json({ error: `生成度假礼仪指南失败：${message}` });
    }
  });

  app.post('/api/discover/etiquette-blindbox', async (req, res) => {
    const body = (req.body ?? {}) as {
      dateYmd?: string;
      seasonLabel?: string;
      destination?: string;
      theme?: string;
    };

    const destination = (body.destination ?? '大理').trim();
    const seasonLabel = (body.seasonLabel ?? '应季').trim();
    const dateYmd = (body.dateYmd ?? new Date().toISOString().slice(0, 10)).trim();

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: '未检测到有效的 GEMINI_API_KEY。',
        code: 'API_KEY_MISSING',
      });
      return;
    }

    const promptText = [
      `今天是 ${dateYmd}（${seasonLabel}），请为「度假礼仪盲盒」创作一条围绕中国度假目的地「${destination}」的今日趣味人文冷知识与礼仪解读。`,
      '要求：',
      '1. title：盲盒标题（6–14字，有故事感）。',
      '2. teaser：一句话好奇心钩子（12–24字）。',
      '3. funFact：趣味人文解释（35–70字，说明习俗背后的历史或自然原因）。',
      '4. etiquetteTip：旅行者在当地的对应礼貌做法（16–30字）。',
      '5. culturalOrigin：渊源关键词（4–10字，如「白族三道茶古礼」）。',
    ].join('\n');

    try {
      const response = await generateWithFallback(ai, {
        contents: promptText,
        systemInstruction:
          '你是云栖度假文化策展人。严格按 JSON Schema 返回简体中文文化盲盒解析。',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            destination: { type: Type.STRING },
            title: { type: Type.STRING },
            teaser: { type: Type.STRING },
            funFact: { type: Type.STRING },
            etiquetteTip: { type: Type.STRING },
            culturalOrigin: { type: Type.STRING },
          },
          required: [
            'destination',
            'title',
            'teaser',
            'funFact',
            'etiquetteTip',
            'culturalOrigin',
          ],
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim()) as {
        destination?: string;
        title?: string;
        teaser?: string;
        funFact?: string;
        etiquetteTip?: string;
        culturalOrigin?: string;
      };

      res.json({
        destination: parsed.destination || destination,
        title: parsed.title || `${destination}时令风物志`,
        teaser: parsed.teaser || '当地迎客礼数里的温柔讲究',
        funFact: parsed.funFact || '各地节令与待客礼俗往往顺应山川气候演化而来。',
        etiquetteTip: parsed.etiquetteTip || '拜访在地手艺人或村落时请先征得拍摄许可。',
        culturalOrigin: parsed.culturalOrigin || `${destination}在地风俗`,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      res.status(500).json({ error: `开启度假礼仪盲盒失败：${message}` });
    }
  });

  app.post('/api/itinerary/safety-alerts', async (req, res) => {
    const body = (req.body ?? {}) as {
      order?: {
        destination?: string;
        theme?: string;
        checkInDate?: string;
        packageTitle?: string;
        steps?: Array<{
          day?: string;
          time?: string;
          title?: string;
          location?: string;
        }>;
      };
    };

    const order = body.order;
    if (!order || !order.destination) {
      res.status(400).json({ error: '缺少订单目的地或行程信息。' });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: '未检测到有效的 GEMINI_API_KEY。',
        code: 'API_KEY_MISSING',
      });
      return;
    }

    const stepsText = (order.steps ?? [])
      .slice(0, 8)
      .map((s) => `${s.day ?? ''} ${s.time ?? ''} ${s.title ?? ''} (${s.location ?? ''})`)
      .join('\n');

    const promptText = [
      `请分析以下度假订单的目的地环境与行程活动，生成 3 条「安全合规出行提醒」与当地实用应急联络方式。`,
      `目的地：${order.destination}`,
      `主题：${order.theme ?? '综合度假'}`,
      `出行日期：${order.checkInDate ?? '近期'}`,
      `套餐：${order.packageTitle ?? ''}`,
      stepsText ? `行程节点：\n${stepsText}` : '',
      '要求：',
      '1. riskLevel：low / medium / high 三选一（按目的地地形或季节客观看待）。',
      '2. summary：1 句总体出行安全提示（16–32字）。',
      '3. alerts：严格 3 条可执行提醒，每条含 title(6-12字), detail(18-38字), category(如 交通接驳/户外防护/景区合规)。',
      '4. emergencyContacts：2–3 个实用紧急或景区服务参考电话（如 110 / 120 / 12301 全国旅游服务热线）。',
    ]
      .filter(Boolean)
      .join('\n');

    try {
      const response = await generateWithFallback(ai, {
        contents: promptText,
        systemInstruction:
          '你是云栖度假安全合规顾问，提供客观、可执行的安全提醒，严格返回 JSON。',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            riskLevel: { type: Type.STRING },
            summary: { type: Type.STRING },
            alerts: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  detail: { type: Type.STRING },
                  category: { type: Type.STRING },
                },
                required: ['title', 'detail', 'category'],
              },
            },
            emergencyContacts: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  label: { type: Type.STRING },
                  number: { type: Type.STRING },
                },
                required: ['label', 'number'],
              },
            },
          },
          required: ['riskLevel', 'summary', 'alerts', 'emergencyContacts'],
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim()) as {
        riskLevel?: string;
        summary?: string;
        alerts?: Array<{ title?: string; detail?: string; category?: string }>;
        emergencyContacts?: Array<{ label?: string; number?: string }>;
      };

      const level =
        parsed.riskLevel === 'high' || parsed.riskLevel === 'medium'
          ? parsed.riskLevel
          : 'low';

      res.json({
        riskLevel: level,
        summary: parsed.summary || `${order.destination} 行程总体平稳，请留意分时段接驳与户外防护。`,
        alerts: Array.isArray(parsed.alerts) ? parsed.alerts.slice(0, 3) : [],
        emergencyContacts: Array.isArray(parsed.emergencyContacts)
          ? parsed.emergencyContacts.slice(0, 3)
          : [
              { label: '全国旅游服务热线', number: '12301' },
              { label: '急救中心', number: '120' },
            ],
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      res.status(500).json({ error: `生成安全合规提醒失败：${message}` });
    }
  });

  app.post('/api/itinerary/snapshot-tags', async (req, res) => {
    const body = (req.body ?? {}) as {
      order?: {
        destination?: string;
        packageTitle?: string;
        checkInDate?: string;
        guests?: string;
        steps?: Array<{
          day?: string;
          time?: string;
          title?: string;
          location?: string;
          merchant?: string;
        }>;
      };
    };

    const order = body.order;
    if (!order || !order.destination) {
      res.status(400).json({ error: '缺少订单行程数据。' });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: '未检测到有效的 GEMINI_API_KEY。',
        code: 'API_KEY_MISSING',
      });
      return;
    }

    const stepsText = (order.steps ?? [])
      .map((s) => `${s.day ?? ''} ${s.time ?? ''} | ${s.title ?? ''} | ${s.location ?? ''}`)
      .join('\n');

    const promptText = [
      `请分析以下度假订单的地理跨度、景点分布与每日活动密度，提炼为极简的「行程核心标签」，帮助用户一眼读懂行程重心。`,
      `目的地：${order.destination} · ${order.packageTitle ?? ''}`,
      `日期与人数：${order.checkInDate ?? ''} · ${order.guests ?? ''}`,
      `行程节点：\n${stepsText || '标准休闲度假体验'}`,
      '要求：',
      '1. coreTags：3–4 个极简核心标签，每项必须以 # 开头（4–6字，例如 #山野徒步 #海滨瑜伽 #低密慢旅 #跨湾轻探）。',
      '2. geoSpanNote：一句话地理跨度解读（10–22字）。',
      '3. paceNote：一句话活动节奏总结（10–22字）。',
    ].join('\n');

    try {
      const response = await generateWithFallback(ai, {
        contents: promptText,
        systemInstruction:
          '你是云栖度假行程摘要师。严格输出 JSON，标签极简有画面感。',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            coreTags: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            geoSpanNote: { type: Type.STRING },
            paceNote: { type: Type.STRING },
          },
          required: ['coreTags', 'geoSpanNote', 'paceNote'],
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim()) as {
        coreTags?: string[];
        geoSpanNote?: string;
        paceNote?: string;
      };

      const coreTags = (Array.isArray(parsed.coreTags) ? parsed.coreTags : [])
        .slice(0, 4)
        .map((t) => {
          const s = String(t).trim();
          return s.startsWith('#') ? s : `#${s}`;
        });

      res.json({
        coreTags: coreTags.length ? coreTags : ['#在地慢游', '#专享核销', '#山水松弛'],
        geoSpanNote: parsed.geoSpanNote || `${order.destination}核心度假圈紧凑分布`,
        paceNote: parsed.paceNote || '动静结合，日均核心体验节奏舒适',
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      res.status(500).json({ error: `生成行程快照失败：${message}` });
    }
  });

  app.post('/api/itinerary/price-alert', async (req, res) => {
    const body = (req.body ?? {}) as {
      order?: {
        destination?: string;
        packageTitle?: string;
        checkInDate?: string;
        totalPrice?: number;
        guests?: string;
        steps?: Array<{
          day?: string;
          time?: string;
          title?: string;
          location?: string;
        }>;
      };
    };

    const order = body.order;
    if (!order || !order.destination) {
      res.status(400).json({ error: '缺少订单价格与行程数据。' });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: '未检测到有效的 GEMINI_API_KEY。',
        code: 'API_KEY_MISSING',
      });
      return;
    }

    const currentPrice = Number(order.totalPrice) || 3200;
    const stepsText = (order.steps ?? [])
      .map((s) => `${s.day ?? ''} ${s.time ?? ''} ${s.title ?? ''} (${s.location ?? ''})`)
      .join('\n');

    const promptText = [
      `请作为度假收益与比价顾问，分析以下包含交通接驳或高价值活动的订单在当前出行日期的价位合理性，对比同目的地错峰时段给出「AI 比价预警」：`,
      `目的地：${order.destination} · ${order.packageTitle ?? ''}`,
      `当前出行日期：${order.checkInDate ?? '近期'}`,
      `当前订单总价：¥${currentPrice}（${order.guests ?? '2位成人'}）`,
      `行程节点：\n${stepsText}`,
      '要求：',
      '1. hasCheaperWindow：布尔值，是否存在更具性价比的邻近错峰档期。',
      '2. isPeakSeason：布尔值，当前日期是否处于周末/节假日/季节小高峰。',
      '3. suggestedWindowLabel：推荐的同目的地错峰时段描述（如「周二至周四错峰档 · 节后第2周」）。',
      '4. suggestedPrice：整数，错峰参考预估价（需合理低于或接近 currentPrice）。',
      '5. estimatedSavings：整数，预计可省金额（若无明显差价可为 0，若有高峰溢价通常在 300–1200 元之间）。',
      '6. tip：1 句比价预警建议（18–36字，指出交通接驳或高价值项目的错峰差价原因）。',
      '7. bestReason：1 句选择建议（12–24字）。',
    ].join('\n');

    try {
      const response = await generateWithFallback(ai, {
        contents: promptText,
        systemInstruction:
          '你是云栖度假智能比价顾问。严格输出符合 JSON Schema 的简体中文比价分析。',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            hasCheaperWindow: { type: Type.BOOLEAN },
            isPeakSeason: { type: Type.BOOLEAN },
            suggestedWindowLabel: { type: Type.STRING },
            suggestedPrice: { type: Type.INTEGER },
            estimatedSavings: { type: Type.INTEGER },
            tip: { type: Type.STRING },
            bestReason: { type: Type.STRING },
          },
          required: [
            'hasCheaperWindow',
            'isPeakSeason',
            'suggestedWindowLabel',
            'suggestedPrice',
            'estimatedSavings',
            'tip',
            'bestReason',
          ],
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim()) as {
        hasCheaperWindow?: boolean;
        isPeakSeason?: boolean;
        suggestedWindowLabel?: string;
        suggestedPrice?: number;
        estimatedSavings?: number;
        tip?: string;
        bestReason?: string;
      };

      const suggestedPrice = Math.max(
        500,
        Math.min(currentPrice, Math.round(Number(parsed.suggestedPrice) || currentPrice * 0.85))
      );
      const estimatedSavings = Math.max(
        0,
        Math.round(Number(parsed.estimatedSavings) || Math.max(0, currentPrice - suggestedPrice))
      );

      res.json({
        hasCheaperWindow: Boolean(parsed.hasCheaperWindow ?? estimatedSavings > 0),
        isPeakSeason: Boolean(parsed.isPeakSeason),
        currentDatePrice: currentPrice,
        suggestedWindowLabel: parsed.suggestedWindowLabel || '工作日错峰窗口（周二/周三出发）',
        suggestedPrice,
        estimatedSavings,
        tip:
          parsed.tip ||
          `当前所选时段涵盖热门交通接驳与高客流体验项目，微调至工作日错峰可节省约 ¥${estimatedSavings}。`,
        bestReason: parsed.bestReason || '避开周末接驳与体验高峰，人少景静更划算',
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      res.status(500).json({ error: `AI 比价分析失败：${message}` });
    }
  });

  app.post('/api/itinerary/route-guide', async (req, res) => {
    const body = (req.body ?? {}) as {
      order?: {
        destination?: string;
        packageTitle?: string;
        steps?: Array<{
          id?: string;
          day?: string;
          time?: string;
          title?: string;
          merchant?: string;
          location?: string;
        }>;
      };
      focusStepId?: string;
    };

    const order = body.order;
    const steps = Array.isArray(order?.steps) ? order!.steps! : [];
    if (!order || steps.length === 0) {
      res.status(400).json({ error: '缺少可供路线规划的行程节点。' });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: '未检测到有效的 GEMINI_API_KEY。',
        code: 'API_KEY_MISSING',
      });
      return;
    }

    const stepsText = steps
      .map(
        (s, idx) =>
          `${idx + 1}. stepId="${s.id}" | ${s.day ?? ''} ${s.time ?? ''} | ${s.title ?? ''} | 合作点：${s.merchant ?? ''} | 位置：${s.location ?? ''}`
      )
      .join('\n');

    const promptText = [
      `请基于以下「${order.destination ?? ''}」订单中各合作商户与体验点的地理位置，生成一份「行程优化路线导览」：`,
      body.focusStepId ? `当前用户重点查看的节点 stepId：${body.focusStepId}` : '',
      stepsText,
      '',
      '要求：',
      '1. optimizedSequence：按更顺路、减少折返的高效动线重排上述所有节点，每项必须保留原 stepId，并给出 orderIndex(1..N), title, merchant, location, transitNote（10–22字交通/步行/接驳衔接建议）。',
      '2. savedMinutes：整数，预计通过优化衔接节省的累计通勤时间（分钟，通常 15–65 分钟）。',
      '3. distanceSavedLabel：简短路程优化说明（如「减少折返约 6.4 km」）。',
      '4. routeSummary：24–55字的一句话导览总评，解释为什么该顺路方案更省时省力。',
    ]
      .filter(Boolean)
      .join('\n');

    try {
      const response = await generateWithFallback(ai, {
        contents: promptText,
        systemInstruction:
          '你是云栖度假地理动线规划师。严格返回符合 JSON Schema 的简体中文结果，stepId 必须原样保留。',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            optimizedSequence: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  stepId: { type: Type.STRING },
                  orderIndex: { type: Type.INTEGER },
                  title: { type: Type.STRING },
                  merchant: { type: Type.STRING },
                  location: { type: Type.STRING },
                  transitNote: { type: Type.STRING },
                },
                required: [
                  'stepId',
                  'orderIndex',
                  'title',
                  'merchant',
                  'location',
                  'transitNote',
                ],
              },
            },
            savedMinutes: { type: Type.INTEGER },
            distanceSavedLabel: { type: Type.STRING },
            routeSummary: { type: Type.STRING },
          },
          required: [
            'optimizedSequence',
            'savedMinutes',
            'distanceSavedLabel',
            'routeSummary',
          ],
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim()) as {
        optimizedSequence?: Array<{
          stepId?: string;
          orderIndex?: number;
          title?: string;
          merchant?: string;
          location?: string;
          transitNote?: string;
        }>;
        savedMinutes?: number;
        distanceSavedLabel?: string;
        routeSummary?: string;
      };

      const validStepMap = new Map(steps.map((s) => [s.id ?? '', s]));
      const sequence = (Array.isArray(parsed.optimizedSequence) ? parsed.optimizedSequence : [])
        .filter((item) => item.stepId && validStepMap.has(item.stepId))
        .map((item, idx) => {
          const orig = validStepMap.get(item.stepId!)!;
          return {
            stepId: item.stepId!,
            orderIndex: idx + 1,
            title: item.title || orig.title || '行程体验',
            merchant: item.merchant || orig.merchant || '合作商户',
            location: item.location || orig.location || order.destination || '',
            transitNote: item.transitNote || '相邻点位顺路接驳前往',
          };
        });

      const finalSequence =
        sequence.length > 0
          ? sequence
          : steps.map((s, idx) => ({
              stepId: s.id ?? `step-${idx}`,
              orderIndex: idx + 1,
              title: s.title ?? '行程体验',
              merchant: s.merchant ?? '合作商户',
              location: s.location ?? order.destination ?? '',
              transitNote: '按顺路片区依次衔接',
            }));

      res.json({
        optimizedSequence: finalSequence,
        savedMinutes: Math.max(10, Math.min(90, Math.round(Number(parsed.savedMinutes) || 25))),
        distanceSavedLabel: parsed.distanceSavedLabel || '优化片区衔接，减少折返绕行',
        routeSummary:
          parsed.routeSummary ||
          '建议优先串联相邻片区合作商户，避免跨区往返，整体游玩更从容。',
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      res.status(500).json({ error: `生成优化路线导览失败：${message}` });
    }
  });

  app.post('/api/itinerary/reorganize', async (req, res) => {
    const body = (req.body ?? {}) as {
      order?: {
        id?: string;
        destination?: string;
        packageTitle?: string;
        checkInDate?: string;
        steps?: Array<{
          id?: string;
          day?: string;
          time?: string;
          title?: string;
          merchant?: string;
          location?: string;
          verified?: boolean;
        }>;
      };
      remainingHours?: number;
      userLocation?: {
        lat?: number;
        lon?: number;
        label?: string;
      };
    };

    const order = body.order;
    const steps = Array.isArray(order?.steps) ? order!.steps! : [];
    const unverifiedSteps = steps.filter((s) => !s.verified);

    if (!order || steps.length === 0) {
      res.status(400).json({ error: '缺少可供智能重组的行程节点数据。' });
      return;
    }
    if (unverifiedSteps.length === 0) {
      res.status(400).json({ error: '当前订单所有节点均已核销完成，无需重组。' });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: '未检测到有效的 GEMINI_API_KEY。请在 Settings > Secrets 配置后重试。',
        code: 'API_KEY_MISSING',
      });
      return;
    }

    const remainingHours = Math.max(1, Math.min(72, Number(body.remainingHours) || 12));
    const locationNote = body.userLocation
      ? `${body.userLocation.label || '实时位置'}（经纬度 ${body.userLocation.lat?.toFixed(3) ?? '--'}, ${body.userLocation.lon?.toFixed(3) ?? '--'}）`
      : `${order.destination ?? '度假区'}中心位置`;

    const stepsText = steps
      .map(
        (s, idx) =>
          `${idx + 1}. stepId="${s.id}" | 状态:${s.verified ? '已核销' : '待核销'} | ${s.day ?? ''} ${s.time ?? ''} | ${s.title ?? ''} | 合作点:${s.merchant ?? ''} | 位置:${s.location ?? ''}`
      )
      .join('\n');

    const promptText = [
      `请担任「云栖度假」AI 行程智能重组顾问，针对「${order.packageTitle ?? ''}」（目的地：${order.destination ?? ''}）的进行中订单进行流线优化：`,
      `- 用户当前位置：${locationNote}`,
      `- 剩余可用度假时间：约 ${remainingHours} 小时`,
      '- 全部行程节点列表：',
      stepsText,
      '',
      '【重组任务与输出要求】',
      '1. reorderedStepIds：保留所有“待核销”节点的 stepId，按当前实时位置就近先玩、减少折返且贴合剩余时间的顺序重新排列（不可遗漏或伪造 stepId）。',
      '2. skippedStepIds：仅当剩余时间明显不足（例如 <= 4 小时且待核销节点 >= 4 个）时，建议可延后/精简的次要体验 stepId；时间充裕则为空数组 []。',
      '3. timeSavedNote：一句话量化节省时间或提升流线效果（如「预计减少折返 35 分钟，动线提效 28%」）。',
      '4. efficiencyReason：24–60 字整体重组逻辑说明，解释为何该顺序最顺畅。',
      '5. stepNotesById：为每个待核销节点提供一条简短建议，包含 stepId、suggestedTime（推荐新时段，如 "14:30"）与 rationale（8–20 字原因）。',
    ].join('\n');

    try {
      const response = await generateWithFallback(ai, {
        contents: promptText,
        systemInstruction:
          '你是云栖度假 AI 实时动线重组引擎。必须严格返回 JSON Schema 格式的简体中文结果，stepId 必须严格来自输入待核销节点。',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            reorderedStepIds: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            skippedStepIds: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            timeSavedNote: { type: Type.STRING },
            efficiencyReason: { type: Type.STRING },
            stepNotesById: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  stepId: { type: Type.STRING },
                  suggestedTime: { type: Type.STRING },
                  rationale: { type: Type.STRING },
                },
                required: ['stepId', 'suggestedTime', 'rationale'],
              },
            },
          },
          required: [
            'reorderedStepIds',
            'skippedStepIds',
            'timeSavedNote',
            'efficiencyReason',
            'stepNotesById',
          ],
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim()) as {
        reorderedStepIds?: string[];
        skippedStepIds?: string[];
        timeSavedNote?: string;
        efficiencyReason?: string;
        stepNotesById?: Array<{
          stepId?: string;
          suggestedTime?: string;
          rationale?: string;
        }>;
      };

      const pendingIds = new Set(unverifiedSteps.map((s) => s.id ?? ''));
      const seen = new Set<string>();
      const safeReordered: string[] = [];
      for (const id of parsed.reorderedStepIds ?? []) {
        if (pendingIds.has(id) && !seen.has(id)) {
          seen.add(id);
          safeReordered.push(id);
        }
      }
      for (const s of unverifiedSteps) {
        if (s.id && !seen.has(s.id)) {
          seen.add(s.id);
          safeReordered.push(s.id);
        }
      }

      const safeSkipped = (parsed.skippedStepIds ?? []).filter((id) =>
        pendingIds.has(id)
      );

      res.json({
        reorderedStepIds: safeReordered,
        skippedStepIds: safeSkipped,
        timeSavedNote:
          parsed.timeSavedNote || '预计优化片区衔接顺序，减少跨点折返约 25 分钟',
        efficiencyReason:
          parsed.efficiencyReason ||
          '结合您当前所在位置与剩余时间，优先串联相邻合作体验点，避免高峰往返。',
        stepNotesById: Array.isArray(parsed.stepNotesById)
          ? parsed.stepNotesById.filter((n) => n.stepId && pendingIds.has(n.stepId))
          : [],
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      res.status(500).json({ error: `AI 行程智能重组失败：${message}` });
    }
  });

  app.post('/api/itinerary/streamline-optimize', async (req, res) => {
    const body = (req.body ?? {}) as {
      order?: {
        id?: string;
        destination?: string;
        packageTitle?: string;
        checkInDate?: string;
        steps?: Array<{
          id?: string;
          day?: string;
          time?: string;
          title?: string;
          merchant?: string;
          location?: string;
          verified?: boolean;
        }>;
      };
    };

    const order = body.order;
    const allSteps = Array.isArray(order?.steps) ? order.steps : [];
    const remainingSteps = allSteps.filter((s) => !s.verified);

    if (!order || remainingSteps.length === 0) {
      res.status(400).json({
        error: '当前订单没有剩余未核销节点，无需执行流线优化。',
      });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: '未检测到有效的 GEMINI_API_KEY。请在 Settings > Secrets 配置后重试。',
        code: 'API_KEY_MISSING',
      });
      return;
    }

    const remainingListText = remainingSteps
      .map(
        (s, idx) =>
          `${idx + 1}. [id:${s.id ?? idx}] ${s.day ?? ''} ${s.time ?? ''} | 体验:${s.title ?? ''} | 商户:${s.merchant ?? ''} | 地点:${s.location ?? ''}`
      )
      .join('\n');

    const promptText = [
      `请担任「云栖度假」动线与体验架构师，针对用户当前进行中订单「${order.packageTitle ?? ''}（目的地：${order.destination ?? ''}，入住日期：${order.checkInDate ?? ''}）」的所有【剩余未核销行程节点】，重新计算地理与时间逻辑最合理的顺畅路径：`,
      remainingListText,
      '',
      '【输出要求】',
      '1. beforeCommuteMinutes：按原始顺序预计产生的累计接驳/通勤总分钟数（合理整数，如 35–160）。',
      '2. afterCommuteMinutes：按优化后顺畅路径预计的累计接驳/通勤总分钟数（需低于或等于优化前）。',
      '3. beforeComfortScore：原始顺序的行程节奏舒适度评分（45–84 之间整数）。',
      '4. afterComfortScore：流线优化后的行程节奏舒适度评分（78–98 之间整数，且高于优化前）。',
      '5. optimizedStepIds：重新排序后的所有剩余节点 id 列表，必须覆盖上方全部剩余节点且不可重复。',
      '6. routeLogicSummary：用 1-2 句简洁说明重新计算后的路径如何减少跨片区折返、契合昼夜或景区动线（不超过 75 字）。',
      '7. stepFlowItems：按优化后顺序逐项给出衔接细节：',
      '   - stepId：严格对应节点 id',
      '   - suggestedTime：建议微调后的时间（如 "10:30"）',
      '   - commuteFromPrevMin：从上一节点过来预计通勤分钟数（首站为 0）',
      '   - transitionNote：简短动线衔接提示（6–16 字）',
    ].join('\n');

    try {
      const response = await generateWithFallback(ai, {
        contents: promptText,
        systemInstruction:
          '你是云栖度假动线规划专家。严格返回符合 JSON Schema 的简体中文结果，不可编造不存在的 stepId。',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            beforeCommuteMinutes: { type: Type.INTEGER },
            afterCommuteMinutes: { type: Type.INTEGER },
            beforeComfortScore: { type: Type.INTEGER },
            afterComfortScore: { type: Type.INTEGER },
            optimizedStepIds: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            routeLogicSummary: { type: Type.STRING },
            stepFlowItems: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  stepId: { type: Type.STRING },
                  suggestedTime: { type: Type.STRING },
                  commuteFromPrevMin: { type: Type.INTEGER },
                  transitionNote: { type: Type.STRING },
                },
                required: [
                  'stepId',
                  'suggestedTime',
                  'commuteFromPrevMin',
                  'transitionNote',
                ],
              },
            },
          },
          required: [
            'beforeCommuteMinutes',
            'afterCommuteMinutes',
            'beforeComfortScore',
            'afterComfortScore',
            'optimizedStepIds',
            'routeLogicSummary',
            'stepFlowItems',
          ],
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim()) as {
        beforeCommuteMinutes?: number;
        afterCommuteMinutes?: number;
        beforeComfortScore?: number;
        afterComfortScore?: number;
        optimizedStepIds?: string[];
        routeLogicSummary?: string;
        stepFlowItems?: Array<{
          stepId?: string;
          suggestedTime?: string;
          commuteFromPrevMin?: number;
          transitionNote?: string;
        }>;
      };

      const validIds = new Set(remainingSteps.map((s) => s.id ?? ''));
      const seen = new Set<string>();
      const safeOrder: string[] = [];
      for (const sid of parsed.optimizedStepIds ?? []) {
        if (validIds.has(sid) && !seen.has(sid)) {
          seen.add(sid);
          safeOrder.push(sid);
        }
      }
      for (const s of remainingSteps) {
        if (s.id && !seen.has(s.id)) {
          seen.add(s.id);
          safeOrder.push(s.id);
        }
      }

      const beforeCommute = Math.max(
        20,
        Math.min(240, Math.round(Number(parsed.beforeCommuteMinutes) || remainingSteps.length * 24))
      );
      const afterCommute = Math.max(
        8,
        Math.min(beforeCommute, Math.round(Number(parsed.afterCommuteMinutes) || Math.round(beforeCommute * 0.65)))
      );
      const beforeComfort = Math.max(
        35,
        Math.min(92, Math.round(Number(parsed.beforeComfortScore) || 64))
      );
      const afterComfort = Math.max(
        beforeComfort,
        Math.min(99, Math.round(Number(parsed.afterComfortScore) || Math.min(96, beforeComfort + 19)))
      );

      const flowMap = new Map(
        (Array.isArray(parsed.stepFlowItems) ? parsed.stepFlowItems : [])
          .filter((item) => item.stepId && validIds.has(item.stepId))
          .map((item) => [item.stepId as string, item])
      );

      const safeFlowItems = safeOrder.map((sid, idx) => {
        const orig = remainingSteps.find((s) => s.id === sid);
        const item = flowMap.get(sid);
        return {
          stepId: sid,
          suggestedTime: item?.suggestedTime || orig?.time || '10:00',
          commuteFromPrevMin:
            idx === 0
              ? 0
              : Math.max(3, Math.min(60, Math.round(Number(item?.commuteFromPrevMin) || 12))),
          transitionNote:
            item?.transitionNote ||
            (idx === 0 ? '就近顺路首站启程' : '沿顺时针片区串联'),
        };
      });

      res.json({
        beforeCommuteMinutes: beforeCommute,
        afterCommuteMinutes: afterCommute,
        beforeComfortScore: beforeComfort,
        afterComfortScore: afterComfort,
        optimizedStepIds: safeOrder,
        routeLogicSummary:
          parsed.routeLogicSummary ||
          '已重新梳理剩余节点地理顺序，减少跨点折返并拉齐午后体验节奏。',
        stepFlowItems: safeFlowItems,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      res.status(500).json({ error: `AI 行程节点自动流线优化失败：${message}` });
    }
  });

  app.post('/api/profile/route-video-script', async (req, res) => {
    const body = (req.body ?? {}) as {
      orders?: Array<{
        id?: string;
        destination?: string;
        theme?: string;
        packageTitle?: string;
        checkInDate?: string;
        steps?: Array<{ title?: string; location?: string }>;
      }>;
    };

    const orders = Array.isArray(body.orders) ? body.orders : [];
    if (orders.length === 0) {
      res.status(400).json({ error: '暂无历史度假订单，无法生成行程轨迹视频。' });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: '未检测到有效的 GEMINI_API_KEY。请在 Settings > Secrets 配置后重试。',
        code: 'API_KEY_MISSING',
      });
      return;
    }

    const orderSummary = orders
      .map(
        (o, idx) =>
          `${idx + 1}. 目的地:${o.destination ?? ''} | 主题:${o.theme ?? ''} | 套餐:${o.packageTitle ?? ''} | 日期:${o.checkInDate ?? ''} | 节点:${(o.steps ?? [])
            .map((s) => `${s.location ?? ''}(${s.title ?? ''})`)
            .slice(0, 4)
            .join(' -> ')}`
      )
      .join('\n');

    const promptText = [
      '请担任「云栖度假」旅行短视频导演，基于以下用户历史行程订单及城市目的地足迹，为一段“中国版图平滑移动轨迹短视频”创作脚本与分章字幕：',
      orderSummary,
      '',
      '【输出要求】',
      '1. videoTitle：短视频片名（8–16 字，简洁诗意）。',
      '2. narrationScript：整体旅途旁白文案（30–55 字，串联各地风貌）。',
      '3. shareSlug：由小写字母和数字组成的短链接标识（如 "yq-route-8a2f"）。',
      '4. chapters：按订单顺序输出对应章节（数量与输入订单一致）：',
      '   - destination：严格对应输入目的地名称。',
      '   - theme：严格对应输入 theme key。',
      '   - caption：该站画面字幕（10–22 字，体现目的地气质与主题色氛围）。',
      '   - durationSec：建议停留秒数（3–5 整数）。',
    ].join('\n');

    try {
      const response = await generateWithFallback(ai, {
        contents: promptText,
        systemInstruction:
          '你是云栖度假旅行足迹视频策划师。严格返回符合 JSON Schema 的简体中文内容。',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            videoTitle: { type: Type.STRING },
            narrationScript: { type: Type.STRING },
            shareSlug: { type: Type.STRING },
            chapters: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  destination: { type: Type.STRING },
                  theme: { type: Type.STRING },
                  caption: { type: Type.STRING },
                  durationSec: { type: Type.INTEGER },
                },
                required: ['destination', 'theme', 'caption', 'durationSec'],
              },
            },
          },
          required: ['videoTitle', 'narrationScript', 'shareSlug', 'chapters'],
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim()) as {
        videoTitle?: string;
        narrationScript?: string;
        shareSlug?: string;
        chapters?: Array<{
          destination?: string;
          theme?: string;
          caption?: string;
          durationSec?: number;
        }>;
      };

      const chapters =
        Array.isArray(parsed.chapters) && parsed.chapters.length > 0
          ? parsed.chapters.map((c, idx) => {
              const orig = orders[idx] ?? orders[0];
              return {
                destination: c.destination || orig?.destination || '上海',
                theme: c.theme || orig?.theme || 'forest',
                caption:
                  c.caption ||
                  `循${orig?.destination || '山海'}主题色轨迹，开启从容假期`,
                durationSec: Math.max(3, Math.min(6, Math.round(Number(c.durationSec) || 4))),
              };
            })
          : orders.map((o) => ({
              destination: o.destination || '上海',
              theme: o.theme || 'forest',
              caption: `${o.destination || '目的地'} · ${o.packageTitle || '云栖行程'}`,
              durationSec: 4,
            }));

      res.json({
        videoTitle: parsed.videoTitle || '山海云栖 · 我的年度度假轨迹',
        narrationScript:
          parsed.narrationScript ||
          '从海岸礁石到竹林深处，每一段移动轨迹都缀满度假专属色彩。',
        shareSlug:
          (parsed.shareSlug || '').replace(/[^a-zA-Z0-9_-]/g, '') ||
          `yq-${Date.now().toString(36)}`,
        chapters,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      res.status(500).json({ error: `生成行程路线轨迹视频脚本失败：${message}` });
    }
  });

  app.post('/api/discover/ai-price-compare', async (req, res) => {
    const body = (req.body ?? {}) as {
      targetPkg?: {
        id?: string;
        title?: string;
        destination?: string;
        theme?: string;
        duration?: string;
        price?: number;
        originalPrice?: number;
        rating?: number;
        soldCount?: number;
        serviceCount?: number;
        highlights?: string[];
      };
      peerPackages?: Array<{
        id?: string;
        title?: string;
        destination?: string;
        theme?: string;
        duration?: string;
        price?: number;
        originalPrice?: number;
        rating?: number;
        serviceCount?: number;
      }>;
      userHabits?: {
        avgOrderPrice?: number;
        bookedCount?: number;
        weekdayRatio?: number;
        recentDestinations?: string[];
        preferredThemes?: string[];
        savedCount?: number;
      };
    };

    const target = body.targetPkg;
    if (!target?.title || typeof target.price !== 'number') {
      res.status(400).json({ error: '缺少待比价产品信息。' });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: '未检测到有效的 GEMINI_API_KEY。请在 Settings > Secrets 配置后重试。',
        code: 'API_KEY_MISSING',
      });
      return;
    }

    const peers = Array.isArray(body.peerPackages) ? body.peerPackages.slice(0, 6) : [];
    const peerLines =
      peers.length > 0
        ? peers
            .map(
              (p, i) =>
                `${i + 1}. ${p.title ?? ''} | 目的地:${p.destination ?? ''} | 时长:${p.duration ?? ''} | 现价:¥${p.price ?? 0} | 门市/单买总价:¥${p.originalPrice ?? Math.round((p.price ?? 0) * 1.25)} | 评分:${p.rating ?? 4.8} | 含项:${p.serviceCount ?? 5}项`
            )
            .join('\n')
        : '暂无同城直接竞品，请结合该目的地同星级/同主题度假均价及原价折算市场基准。';

    const habits = body.userHabits ?? {};
    const habitText = [
      `历史订单数: ${habits.bookedCount ?? 0} 单`,
      habits.avgOrderPrice ? `平均单笔消费: ¥${Math.round(habits.avgOrderPrice)}` : '平均单笔消费: 暂无（参考套餐定价）',
      typeof habits.weekdayRatio === 'number'
        ? `周中错峰出行比例: ${Math.round(habits.weekdayRatio * 100)}%`
        : '周中出行偏好: 灵活',
      `收藏夹数量: ${habits.savedCount ?? 0}`,
      Array.isArray(habits.recentDestinations) && habits.recentDestinations.length > 0
        ? `近期浏览目的地: ${habits.recentDestinations.slice(0, 4).join('、')}`
        : '近期浏览目的地: 首次探索',
    ].join(' | ');

    const promptText = [
      '请担任「云栖度假」AI 价格情报与比价分析师，针对以下产品开展目的地同品质市场基准价分析，并结合用户预订习惯输出 5 档价格梯队/趋势曲线与价格洼地预订策略。',
      '',
      '【目标产品】',
      `名称: ${target.title}`,
      `目的地: ${target.destination ?? ''} | 主题: ${target.theme ?? ''} | 时长: ${target.duration ?? ''}`,
      `当前套餐价: ¥${target.price} | 单买/门市基准参考价: ¥${target.originalPrice ?? Math.round(target.price * 1.28)} | 评分: ${target.rating ?? 4.8} | 已售: ${target.soldCount ?? 0} | 打包服务: ${target.serviceCount ?? 5}项`,
      Array.isArray(target.highlights) && target.highlights.length > 0
        ? `核心亮点: ${target.highlights.slice(0, 4).join('；')}`
        : '',
      '',
      '【同目的地/同品质竞品参考】',
      peerLines,
      '',
      '【用户预订习惯画像】',
      habitText,
      '',
      '【输出字段要求】',
      '1. marketBenchmarkPrice: 整数，该目的地同品质产品的市场公允基准价（通常高于或接近当前套餐价/参考门市价）。',
      '2. valueScore: 1-100 整数，当前套餐综合性价比评分。',
      '3. valueRatioPct: 0-60 整数，当前套餐相对市场基准价的优惠幅度百分比。',
      '4. valueVerdict: 14-28 字简洁犀利结论（如“较同级市场低约21%，周中错峰锁定最优洼地”）。',
      '5. habitMatchSummary: 22-48 字，结合用户历史单价、周中偏好与浏览兴趣给出的个性化契合判断。',
      '6. bestDipSummary: 18-36 字，指出当前最具性价比的价格洼地窗口。',
      '7. priceCurvePoints: 严格返回 5 个有序节点（用于折线图和价格梯队表点击查看），依次对应不同预订窗口/价格梯队：',
      '   - tierLabel: 4-7字短标题（如“提前早鸟”、“周中洼地”、“当前套餐”、“周末溢价”、“门市单买”）',
      '   - windowTag: 6-12字时间/梯队说明（如“周二至周四入住”）',
      '   - dateOffsetDays: 2-24 之间的整数（距离今天几天后为该窗口推荐入住日）',
      '   - price: 整数人民币价格（需与市场基准形成清晰高性价比对比曲线，至少 1-2 个最低价点标记 isDip=true）',
      '   - marketAvgPrice: 整数，该节点的同级市场均价线（围绕 marketBenchmarkPrice 轻微波动或持平）',
      '   - valueScore: 1-100 整数',
      '   - isDip: 布尔值，是否为价格洼地/高性价比推荐点',
      '   - strategyTitle: 8-16字预订策略标题',
      '   - strategyDetail: 26-58字可落地的具体预订建议（含提前天数、错峰建议、连住或含项省钱点）',
    ]
      .filter(Boolean)
      .join('\n');

    try {
      const response = await generateWithFallback(ai, {
        contents: promptText,
        systemInstruction:
          '你是云栖度假 AI 价格对比与出行省钱顾问。严格按照 JSON Schema 输出真实合理的简体中文价格数据与可执行策略，数值逻辑自洽，不编造夸大数字。',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            marketBenchmarkPrice: { type: Type.INTEGER },
            valueScore: { type: Type.INTEGER },
            valueRatioPct: { type: Type.INTEGER },
            valueVerdict: { type: Type.STRING },
            habitMatchSummary: { type: Type.STRING },
            bestDipSummary: { type: Type.STRING },
            priceCurvePoints: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  tierLabel: { type: Type.STRING },
                  windowTag: { type: Type.STRING },
                  dateOffsetDays: { type: Type.INTEGER },
                  price: { type: Type.INTEGER },
                  marketAvgPrice: { type: Type.INTEGER },
                  valueScore: { type: Type.INTEGER },
                  isDip: { type: Type.BOOLEAN },
                  strategyTitle: { type: Type.STRING },
                  strategyDetail: { type: Type.STRING },
                },
                required: [
                  'tierLabel',
                  'windowTag',
                  'dateOffsetDays',
                  'price',
                  'marketAvgPrice',
                  'valueScore',
                  'isDip',
                  'strategyTitle',
                  'strategyDetail',
                ],
              },
            },
          },
          required: [
            'marketBenchmarkPrice',
            'valueScore',
            'valueRatioPct',
            'valueVerdict',
            'habitMatchSummary',
            'bestDipSummary',
            'priceCurvePoints',
          ],
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim()) as {
        marketBenchmarkPrice?: number;
        valueScore?: number;
        valueRatioPct?: number;
        valueVerdict?: string;
        habitMatchSummary?: string;
        bestDipSummary?: string;
        priceCurvePoints?: Array<{
          tierLabel?: string;
          windowTag?: string;
          dateOffsetDays?: number;
          price?: number;
          marketAvgPrice?: number;
          valueScore?: number;
          isDip?: boolean;
          strategyTitle?: string;
          strategyDetail?: string;
        }>;
      };

      const targetPrice = Number(target.price);
      const fallbackBenchmark = Math.max(
        target.originalPrice ?? Math.round(targetPrice * 1.26),
        targetPrice + 200
      );
      const marketBenchmarkPrice = Math.max(
        targetPrice,
        Math.round(Number(parsed.marketBenchmarkPrice) || fallbackBenchmark)
      );

      const rawPoints = Array.isArray(parsed.priceCurvePoints)
        ? parsed.priceCurvePoints.slice(0, 6)
        : [];

      const normalizedPoints = rawPoints.map((pt, idx) => ({
        tierLabel: (pt.tierLabel || `梯队 ${idx + 1}`).slice(0, 12),
        windowTag: (pt.windowTag || '近期错峰窗口').slice(0, 18),
        dateOffsetDays: Math.max(1, Math.min(30, Math.round(Number(pt.dateOffsetDays) || idx * 4 + 3))),
        price: Math.max(200, Math.round(Number(pt.price) || targetPrice)),
        marketAvgPrice: Math.max(
          200,
          Math.round(Number(pt.marketAvgPrice) || marketBenchmarkPrice)
        ),
        valueScore: Math.max(40, Math.min(99, Math.round(Number(pt.valueScore) || 82))),
        isDip: Boolean(pt.isDip),
        strategyTitle: pt.strategyTitle || '错峰锁价预订建议',
        strategyDetail:
          pt.strategyDetail ||
          '建议优先选择周中入住并保留一价全包打包权益，避免周末溢价。',
      }));

      if (normalizedPoints.length > 0 && !normalizedPoints.some((p) => p.isDip)) {
        let minIdx = 0;
        normalizedPoints.forEach((p, idx) => {
          if (p.price < normalizedPoints[minIdx].price) minIdx = idx;
        });
        normalizedPoints[minIdx].isDip = true;
      }

      const computedRatio =
        marketBenchmarkPrice > 0
          ? Math.max(
              0,
              Math.min(
                65,
                Math.round(((marketBenchmarkPrice - target.price) / marketBenchmarkPrice) * 100)
              )
            )
          : 15;

      res.json({
        packageId: target.id ?? '',
        marketBenchmarkPrice,
        currentPrice: target.price,
        valueScore: Math.max(50, Math.min(99, Math.round(Number(parsed.valueScore) || 86))),
        valueRatioPct: Math.max(
          0,
          Math.min(65, Math.round(Number(parsed.valueRatioPct) || computedRatio))
        ),
        valueVerdict:
          parsed.valueVerdict ||
          `低于同品质市场基准约 ${computedRatio}%，性价比处于优良区间`,
        habitMatchSummary:
          parsed.habitMatchSummary ||
          '结合您的偏好与浏览轨迹，错峰打包方案更贴合您的舒适预算带。',
        bestDipSummary:
          parsed.bestDipSummary || '周二至周四早鸟锁房可享额外折让与静谧体验',
        priceCurvePoints: normalizedPoints,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      res.status(500).json({ error: `AI 比价分析失败：${message}` });
    }
  });

  app.post('/api/itinerary/order-price-benchmark', async (req, res) => {
    const body = (req.body ?? {}) as {
      order?: {
        id?: string;
        packageId?: string;
        packageTitle?: string;
        destination?: string;
        theme?: string;
        checkInDate?: string;
        totalPrice?: number;
        guests?: string;
        stepsCount?: number;
      };
      peerPackages?: Array<{
        id?: string;
        title?: string;
        destination?: string;
        theme?: string;
        duration?: string;
        price?: number;
        originalPrice?: number;
        rating?: number;
        serviceCount?: number;
      }>;
    };

    const order = body.order;
    if (!order?.destination || typeof order.totalPrice !== 'number') {
      res.status(400).json({ error: '缺少进行中订单价格或目的地信息。' });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: '未检测到有效的 GEMINI_API_KEY。请在 Settings > Secrets 配置后重试。',
        code: 'API_KEY_MISSING',
      });
      return;
    }

    const myPrice = Math.max(200, Math.round(Number(order.totalPrice)));
    const peers = Array.isArray(body.peerPackages)
      ? body.peerPackages.slice(0, 6)
      : [];
    const peerLines =
      peers.length > 0
        ? peers
            .map(
              (p, idx) =>
                `${idx + 1}. ${p.title ?? ''} | 目的地:${p.destination ?? ''} | 主题:${p.theme ?? ''} | 现价:¥${p.price ?? 0} | 门市参考:¥${p.originalPrice ?? Math.round((p.price ?? 0) * 1.25)} | 评分:${p.rating ?? 4.8} | 含项:${p.serviceCount ?? 5}项`
            )
            .join('\n')
        : '暂无同城在售竞品列表，请结合该目的地同主题度假历史季节波动估算市场基准。';

    const promptText = [
      '请担任「云栖度假」历史比价与性价比评估引擎，针对用户正在进行中的度假订单，检索并归纳同类度假产品在该目的地近 6 个时间窗口（含淡旺季与近期）的历史成交均价走势，并评估用户当前订单预订价处于性价比区间的哪个位置。',
      '',
      '【用户进行中订单】',
      `订单号: ${order.id ?? ''}`,
      `套餐名称: ${order.packageTitle ?? ''}`,
      `目的地: ${order.destination} | 主题: ${order.theme ?? ''} | 入住日期: ${order.checkInDate ?? ''} | 人数: ${order.guests ?? ''}`,
      `用户当前预订总价: ¥${myPrice} | 行程服务节点: ${order.stepsCount ?? 4} 项`,
      '',
      '【同目的地/同品质度假产品参考】',
      peerLines,
      '',
      '【输出字段要求】',
      '1. historicalPoints: 严格返回 6 个按时间推进的历史价格走势点（如近半年淡旺季到当前出行窗口），每项包含：',
      '   - periodLabel: 4-8字中文时间标签（例如“6月梅雨淡季”、“7月暑期攀升”、“8月盛夏峰值”、“9月开学错峰”、“10月黄金周”、“当前预订期”）',
      '   - peerLowPrice: 整数，该时期同类产品低价洼地均价（需 <= peerAvgPrice）',
      '   - peerAvgPrice: 整数，该时期同类度假产品目的地平均成交价',
      '   - peerHighPrice: 整数，该时期同类高配/旺季成交价（需 >= peerAvgPrice）',
      '2. valueZoneLow: 整数，该目的地高性价比区间下限价',
      '3. valueZoneHigh: 整数，该目的地高性价比区间上限价（高于此线进入常规均价或旺季溢价带）',
      '4. marketAvgPrice: 整数，同类度假产品近期综合市场均价',
      '5. percentileRank: 1-99 整数，表示用户当前预订价比多少比例的近期同类成交更具性价比（例如 82 表示优于 82% 同类近期成交价）',
      '6. positionIndex: 0-100 整数，表示当前预订价在全市场价格标尺中的落点（0=极低捡漏，30-55=高性价比区间，60-78=市场均价带，80-100=旺季高位）',
      '7. tierLabel: 从以下 4 档中择一填写：“高性价比洼地”、“优享实惠区间”、“市场均价带”、“旺季品质高位”',
      '8. comparisonSummary: 24-54 字简体中文结论，明确说明当前预订价相较同类历史走势的位置与值不值。',
    ].join('\n');

    try {
      const response = await generateWithFallback(ai, {
        contents: promptText,
        systemInstruction:
          '你是云栖度假历史行情与价格基准分析引擎。严格按 JSON Schema 输出逻辑自洽的简体中文历史价格走势与性价比定位，peerLowPrice <= peerAvgPrice <= peerHighPrice，数值贴合目的地真实市场水平。',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            valueZoneLow: { type: Type.INTEGER },
            valueZoneHigh: { type: Type.INTEGER },
            marketAvgPrice: { type: Type.INTEGER },
            percentileRank: { type: Type.INTEGER },
            positionIndex: { type: Type.INTEGER },
            tierLabel: { type: Type.STRING },
            comparisonSummary: { type: Type.STRING },
            historicalPoints: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  periodLabel: { type: Type.STRING },
                  peerLowPrice: { type: Type.INTEGER },
                  peerAvgPrice: { type: Type.INTEGER },
                  peerHighPrice: { type: Type.INTEGER },
                },
                required: [
                  'periodLabel',
                  'peerLowPrice',
                  'peerAvgPrice',
                  'peerHighPrice',
                ],
              },
            },
          },
          required: [
            'valueZoneLow',
            'valueZoneHigh',
            'marketAvgPrice',
            'percentileRank',
            'positionIndex',
            'tierLabel',
            'comparisonSummary',
            'historicalPoints',
          ],
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim()) as {
        valueZoneLow?: number;
        valueZoneHigh?: number;
        marketAvgPrice?: number;
        percentileRank?: number;
        positionIndex?: number;
        tierLabel?: string;
        comparisonSummary?: string;
        historicalPoints?: Array<{
          periodLabel?: string;
          peerLowPrice?: number;
          peerAvgPrice?: number;
          peerHighPrice?: number;
        }>;
      };

      const rawPoints = Array.isArray(parsed.historicalPoints)
        ? parsed.historicalPoints.slice(0, 6)
        : [];

      const historicalPoints = rawPoints.map((pt, idx) => {
        const avg = Math.max(300, Math.round(Number(pt.peerAvgPrice) || myPrice * 1.12));
        const low = Math.max(200, Math.min(avg, Math.round(Number(pt.peerLowPrice) || avg * 0.82)));
        const high = Math.max(avg, Math.round(Number(pt.peerHighPrice) || avg * 1.28));
        return {
          periodLabel: (pt.periodLabel || `阶段 ${idx + 1}`).slice(0, 12),
          peerLowPrice: low,
          peerAvgPrice: avg,
          peerHighPrice: high,
          myBookedPrice: myPrice,
        };
      });

      const avgMarket =
        Math.round(Number(parsed.marketAvgPrice)) ||
        (historicalPoints.length > 0
          ? Math.round(
              historicalPoints.reduce((sum, p) => sum + p.peerAvgPrice, 0) /
                historicalPoints.length
            )
          : Math.round(myPrice * 1.16));

      const zoneLow = Math.max(
        200,
        Math.round(Number(parsed.valueZoneLow) || avgMarket * 0.78)
      );
      const zoneHigh = Math.max(
        zoneLow + 100,
        Math.round(Number(parsed.valueZoneHigh) || avgMarket * 0.98)
      );

      const allowedTiers = [
        '高性价比洼地',
        '优享实惠区间',
        '市场均价带',
        '旺季品质高位',
      ];
      const tierLabel = allowedTiers.includes(parsed.tierLabel || '')
        ? (parsed.tierLabel as string)
        : myPrice <= zoneLow
        ? '高性价比洼地'
        : myPrice <= zoneHigh
        ? '优享实惠区间'
        : myPrice <= avgMarket * 1.12
        ? '市场均价带'
        : '旺季品质高位';

      const percentileRank = Math.max(
        5,
        Math.min(99, Math.round(Number(parsed.percentileRank) || (myPrice <= avgMarket ? 78 : 42)))
      );
      const positionIndex = Math.max(
        4,
        Math.min(96, Math.round(Number(parsed.positionIndex) || (myPrice <= zoneHigh ? 36 : 64)))
      );

      res.json({
        orderId: order.id ?? '',
        destination: order.destination,
        myBookedPrice: myPrice,
        valueZoneLow: zoneLow,
        valueZoneHigh: zoneHigh,
        marketAvgPrice: avgMarket,
        percentileRank,
        positionIndex,
        tierLabel,
        comparisonSummary:
          parsed.comparisonSummary ||
          `当前预订总价 ¥${myPrice.toLocaleString()}，低于${order.destination}同类产品近半年均价，处于${tierLabel}。`,
        historicalPoints,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      if (
        message.includes('PERMISSION_DENIED') ||
        message.includes('API_KEY_INVALID') ||
        message.includes('403')
      ) {
        res.status(403).json({
          error:
            'Gemini API 授权校验未通过，请前往 Settings > Secrets 检查 API Key。',
          code: 'AUTH_ERROR',
        });
        return;
      }
      if (message.includes('RESOURCE_EXHAUSTED') || message.includes('429')) {
        res.status(429).json({
          error: '当前请求频率过高或配额不足，请稍后再试。',
          code: 'QUOTA_EXCEEDED',
        });
        return;
      }
      res.status(500).json({ error: `进行中订单 AI 比价失败：${message}` });
    }
  });

  app.post('/api/discover/budget-filter', (req, res) => {
    const body = (req.body ?? {}) as {
      minBudget?: number;
      maxBudget?: number;
      query?: string;
      themePreset?: string | null;
      sceneChips?: string[];
      personaOnlyMode?: boolean;
      personaIdealTheme?: string | null;
      personaPackageIds?: string[];
      packages?: Array<{
        id: string;
        title: string;
        subtitle?: string;
        destination: string;
        theme: string;
        sceneTag: string;
        summary: string;
        price: number;
        serviceCount: number;
        scenes: string[];
        highlights?: string[];
        services?: Array<{ title: string; detail: string }>;
      }>;
    };

    const BUDGET_MIN = 500;
    const BUDGET_MAX = 4500;
    const rawMin = Number.isFinite(Number(body.minBudget))
      ? Number(body.minBudget)
      : BUDGET_MIN;
    const rawMax = Number.isFinite(Number(body.maxBudget))
      ? Number(body.maxBudget)
      : BUDGET_MAX;
    const safeMin = Math.max(BUDGET_MIN, Math.min(BUDGET_MAX, Math.round(rawMin)));
    const safeMax = Math.max(safeMin, Math.min(BUDGET_MAX, Math.round(rawMax)));

    const catalog = Array.isArray(body.packages) ? body.packages : [];
    const activeQuery = String(body.query ?? '').trim().toLowerCase();
    const themePreset = body.themePreset ? String(body.themePreset) : null;
    const sceneChips = Array.isArray(body.sceneChips)
      ? body.sceneChips.map(String)
      : [];
    const personaOnly = Boolean(body.personaOnlyMode);
    const personaIdealTheme = body.personaIdealTheme
      ? String(body.personaIdealTheme)
      : null;
    const personaIds = new Set(
      Array.isArray(body.personaPackageIds)
        ? body.personaPackageIds.map(String)
        : []
    );

    const matchesScene = (
      pkg: (typeof catalog)[number],
      filter: string
    ): boolean => {
      if (filter === 'hot') return true;
      if (filter === 'family') return pkg.scenes?.includes('family');
      if (filter === 'couple') return pkg.scenes?.includes('couple');
      if (filter === 'team') return pkg.scenes?.includes('team');
      if (filter === 'allInclusive') return Number(pkg.serviceCount) >= 7;
      if (filter === 'secluded') {
        return ['forest', 'heritage', 'desert', 'autumn'].includes(pkg.theme);
      }
      return true;
    };

    const nonBudgetMatched = catalog.filter((pkg) => {
      if (themePreset && pkg.theme !== themePreset) return false;
      if (personaOnly && (personaIdealTheme || personaIds.size > 0)) {
        const matchPersona =
          personaIds.has(pkg.id) ||
          (personaIdealTheme !== null && pkg.theme === personaIdealTheme);
        if (!matchPersona) return false;
      }
      if (activeQuery) {
        const hay = [
          pkg.title,
          pkg.subtitle ?? '',
          pkg.destination,
          pkg.summary,
          pkg.sceneTag,
          pkg.theme,
          ...(pkg.scenes ?? []),
          ...(pkg.highlights ?? []),
          ...(pkg.services ?? []).map((s) => `${s.title} ${s.detail}`),
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(activeQuery)) return false;
      }
      for (const chip of sceneChips) {
        if (!matchesScene(pkg, chip)) return false;
      }
      return true;
    });

    const inBudgetMatched = nonBudgetMatched.filter(
      (pkg) => pkg.price >= safeMin && pkg.price <= safeMax
    );

    let nearestSuggestion: { id: string; title: string; price: number } | null =
      null;
    if (inBudgetMatched.length === 0 && nonBudgetMatched.length > 0) {
      let bestDist = Infinity;
      for (const pkg of nonBudgetMatched) {
        const dist =
          pkg.price < safeMin
            ? safeMin - pkg.price
            : pkg.price > safeMax
            ? pkg.price - safeMax
            : 0;
        if (dist < bestDist) {
          bestDist = dist;
          nearestSuggestion = {
            id: pkg.id,
            title: pkg.title,
            price: pkg.price,
          };
        }
      }
    }

    res.json({
      matchedPackageIds: inBudgetMatched.map((p) => p.id),
      inBudgetCount: inBudgetMatched.length,
      allMatchedBeforeBudget: nonBudgetMatched.length,
      filteredOutCount: nonBudgetMatched.length - inBudgetMatched.length,
      appliedRange: [safeMin, safeMax],
      nearestSuggestion,
      evaluatedAt: new Date().toISOString(),
    });
  });

  const submittedTeamProposals: Array<Record<string, unknown>> = [];

  app.post('/api/enterprise/team-proposal-quote', async (req, res) => {
    const body = (req.body ?? {}) as {
      companyName?: string;
      companyType?: string;
      companyTypeLabel?: string;
      participants?: number;
      days?: number;
      preferredStyle?: string;
      preferredStyleLabel?: string;
      specialNotes?: string;
      catalogPackages?: Array<{
        id: string;
        title: string;
        destination: string;
        theme: string;
        duration: string;
        price: number;
        unit: string;
        summary: string;
      }>;
    };

    const participants = Math.max(
      5,
      Math.min(500, Math.round(Number(body.participants) || 30))
    );
    const days = Math.max(1, Math.min(7, Math.round(Number(body.days) || 2)));
    const companyTypeLabel = String(body.companyTypeLabel || '').trim();
    const preferredStyle = String(body.preferredStyle || '').trim();
    const preferredStyleLabel = String(body.preferredStyleLabel || '').trim();

    if (!companyTypeLabel || !preferredStyle || !preferredStyleLabel) {
      res.status(400).json({ error: '请完整选择企业类型与偏好度假风格。' });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          '未检测到有效的 GEMINI_API_KEY，请在 Settings > Secrets 面板中确认已配置 API Key。',
        code: 'API_KEY_MISSING',
      });
      return;
    }

    const catalogPackages = Array.isArray(body.catalogPackages)
      ? body.catalogPackages
      : [];
    const validIds = new Set(catalogPackages.map((p) => p.id));
    const catalogLines = catalogPackages
      .map(
        (p) =>
          `- id="${p.id}" | ${p.title} | 目的地:${p.destination} | 主题:${p.theme} | 时长:${p.duration} | 参考价:¥${p.price}${p.unit} | ${p.summary}`
      )
      .join('\n');

    const promptText = [
      '请担任「云栖度假」企业团建高级定制顾问与预算精算师，根据客户填写的企业团建需求，生成一份带 AI 预估报价的初步团建方案。',
      '',
      '【企业团建定制需求】',
      `- 企业/团队名称：${String(body.companyName || '').trim() || '待定企业团队'}`,
      `- 企业类型：${companyTypeLabel}`,
      `- 预计参与人数：${participants} 人`,
      `- 团建天数：${days} 天${days > 1 ? `${days - 1} 晚` : '（当天往返）'}`,
      `- 偏好度假风格：${preferredStyleLabel}（theme=${preferredStyle}）`,
      `- 补充需求/备注：${String(body.specialNotes || '').trim() || '常规团建破冰与放松度假，需兼顾体验感与对公合规开票'}`,
      '',
      '【云栖平台在售参考产品库】',
      catalogLines || '（无产品目录上下文）',
      '',
      '【输出要求】',
      '1. proposalTitle：为本次企业团建方案命名（10–22 字，体现企业类型或度假风格）。',
      '2. recommendedDestination：推荐的中国热门度假目的地（优先贴合 preferredStyle，例如 ocean->东极岛/三亚，forest->莫干山/安吉，heritage->宏村/徽州，grassland->呼伦贝尔，snow->长白山，city->上海外滩/杭州西湖）。',
      '3. matchedPackageId：若参考产品库中有最契合的套餐，填入其真实 id，否则填 ""。',
      '4. estimatedPerCapita：预估人均总预算（人民币整数，结合人数规模折扣与天数合理估算，一般 1 天约 ¥580–980/人，2天1晚约 ¥1,180–1,980/人，3天2晚约 ¥1,880–2,980/人，4-5天按天数递增）。',
      '5. estimatedTotalMin 与 estimatedTotalMax：预估团队总报价区间（人民币整数，需与 estimatedPerCapita * participants 逻辑一致，约上下浮动 8%–12%）。',
      '6. budgetBreakdown：严格输出 4 项费用构成（住宿宿集/会议场地、全包餐饮茶歇、主题团建与导师策划、专车接驳与管家保障），每项含 item、amount（整数人民币）、ratioPct（4项之和约100）、note（简短说明）。',
      `7. dayOutline：严格输出 ${days} 天的初步行程轮廓（每项含 dayLabel 如 "Day 1"、focus 当日核心目标不超过12字、schedule 上下午与晚间简明安排）。`,
      '8. aiRationale：1-2 句解释为何结合该企业类型、人数规模与度假风格给出此预算与动线建议（不超过 65 字）。',
      '9. vipPerks：输出 3 条平台企业定制专属权益（如「增值税专票对公结算」「百人专属领队驻场」「员工一码通核销清单」等，每条不超过 14 字）。',
    ].join('\n');

    try {
      const response = await generateWithFallback(ai, {
        contents: promptText,
        systemInstruction:
          '你是云栖度假平台的企业团建定制方案与报价精算专家。只返回严格符合 JSON schema 的简体中文内容，金额为合理的人民币整数。',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            proposalTitle: { type: Type.STRING },
            recommendedDestination: { type: Type.STRING },
            matchedPackageId: { type: Type.STRING },
            estimatedPerCapita: { type: Type.INTEGER },
            estimatedTotalMin: { type: Type.INTEGER },
            estimatedTotalMax: { type: Type.INTEGER },
            budgetBreakdown: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  item: { type: Type.STRING },
                  amount: { type: Type.INTEGER },
                  ratioPct: { type: Type.INTEGER },
                  note: { type: Type.STRING },
                },
                required: ['item', 'amount', 'ratioPct', 'note'],
              },
            },
            dayOutline: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  dayLabel: { type: Type.STRING },
                  focus: { type: Type.STRING },
                  schedule: { type: Type.STRING },
                },
                required: ['dayLabel', 'focus', 'schedule'],
              },
            },
            aiRationale: { type: Type.STRING },
            vipPerks: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
          },
          required: [
            'proposalTitle',
            'recommendedDestination',
            'matchedPackageId',
            'estimatedPerCapita',
            'estimatedTotalMin',
            'estimatedTotalMax',
            'budgetBreakdown',
            'dayOutline',
            'aiRationale',
            'vipPerks',
          ],
        },
      });

      const rawText = (response.text ?? '{}').trim();
      const parsed = JSON.parse(rawText) as {
        proposalTitle?: string;
        recommendedDestination?: string;
        matchedPackageId?: string;
        estimatedPerCapita?: number;
        estimatedTotalMin?: number;
        estimatedTotalMax?: number;
        budgetBreakdown?: Array<{
          item?: string;
          amount?: number;
          ratioPct?: number;
          note?: string;
        }>;
        dayOutline?: Array<{
          dayLabel?: string;
          focus?: string;
          schedule?: string;
        }>;
        aiRationale?: string;
        vipPerks?: string[];
      };

      const perCapita = Math.max(380, Math.round(Number(parsed.estimatedPerCapita) || days * 760));
      const baseTotal = perCapita * participants;
      const totalMin = Math.max(
        1000,
        Math.round(Number(parsed.estimatedTotalMin) || baseTotal * 0.92)
      );
      const totalMax = Math.max(
        totalMin + 500,
        Math.round(Number(parsed.estimatedTotalMax) || baseTotal * 1.08)
      );

      const breakdown = Array.isArray(parsed.budgetBreakdown)
        ? parsed.budgetBreakdown
            .filter((b) => b && b.item)
            .slice(0, 4)
            .map((b) => ({
              item: String(b.item),
              amount: Math.max(0, Math.round(Number(b.amount) || 0)),
              ratioPct: Math.max(5, Math.min(85, Math.round(Number(b.ratioPct) || 25))),
              note: String(b.note || ''),
            }))
        : [];

      const dayOutline = Array.isArray(parsed.dayOutline)
        ? parsed.dayOutline
            .filter((d) => d && d.dayLabel)
            .slice(0, days)
            .map((d, idx) => ({
              dayLabel: String(d.dayLabel || `Day ${idx + 1}`),
              focus: String(d.focus || '团队协作与在地体验'),
              schedule: String(d.schedule || ''),
            }))
        : [];

      if (breakdown.length === 0 || dayOutline.length === 0) {
        res.status(502).json({
          error: 'AI 暂未生成完整的团建预估报价方案，请重试一次。',
        });
        return;
      }

      const matchedId =
        parsed.matchedPackageId && validIds.has(parsed.matchedPackageId)
          ? parsed.matchedPackageId
          : undefined;

      res.json({
        proposalTitle:
          parsed.proposalTitle ||
          `${companyTypeLabel} · ${preferredStyleLabel} ${days}天团建方案`,
        recommendedDestination: parsed.recommendedDestination || '莫干山',
        matchedPackageId: matchedId,
        estimatedPerCapita: perCapita,
        estimatedTotalMin: totalMin,
        estimatedTotalMax: totalMax,
        budgetBreakdown: breakdown,
        dayOutline,
        aiRationale:
          parsed.aiRationale ||
          `结合${companyTypeLabel}团队特性与${participants}人规模，推荐${preferredStyleLabel}动线并匹配团体阶梯优惠。`,
        vipPerks: Array.isArray(parsed.vipPerks)
          ? parsed.vipPerks.slice(0, 3).map(String)
          : ['对公增值税专票结算', '一码通员工自助核销', '专属团建领队全程驻场'],
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      if (
        message.includes('PERMISSION_DENIED') ||
        message.includes('API_KEY_INVALID') ||
        message.includes('403')
      ) {
        res.status(403).json({
          error:
            'Gemini API 授权校验未通过，请前往 Settings > Secrets 面板检查您的 API Key 配置。',
          code: 'AUTH_ERROR',
        });
        return;
      }
      if (message.includes('RESOURCE_EXHAUSTED') || message.includes('429')) {
        res.status(429).json({
          error: '当前请求频率过高或配额不足，请稍后再试。',
          code: 'QUOTA_EXCEEDED',
        });
        return;
      }
      res.status(500).json({
        error: `AI 团建报价生成失败：${message}`,
      });
    }
  });

  app.post('/api/enterprise/team-proposal-submit', async (req, res) => {
    const body = (req.body ?? {}) as {
      companyName?: string;
      contactName?: string;
      contactPhone?: string;
      companyType?: string;
      companyTypeLabel?: string;
      participants?: number;
      days?: number;
      preferredStyle?: string;
      preferredStyleLabel?: string;
      specialNotes?: string;
      aiQuote?: Record<string, unknown>;
    };

    const companyName = String(body.companyName ?? '').trim();
    const contactName = String(body.contactName ?? '').trim();
    if (!companyName || !contactName || !body.aiQuote) {
      res.status(400).json({
        error: '请填写企业名称、联系人并先生成 AI 预估报价方案。',
      });
      return;
    }

    await new Promise((resolve) => setTimeout(resolve, 260));

    const now = new Date();
    const datePart = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(
      2,
      '0'
    )}${String(now.getDate()).padStart(2, '0')}`;
    const randomSuffix = String(Math.floor(1000 + Math.random() * 9000));
    const proposalId = `YQ-TB-${datePart}-${randomSuffix}`;
    const submittedAt = now.toISOString();

    const record = {
      id: proposalId,
      companyName,
      contactName,
      contactPhone: String(body.contactPhone ?? '').trim() || undefined,
      companyType: body.companyType,
      companyTypeLabel: body.companyTypeLabel,
      participants: Number(body.participants) || 30,
      days: Number(body.days) || 2,
      preferredStyle: body.preferredStyle,
      preferredStyleLabel: body.preferredStyleLabel,
      specialNotes: String(body.specialNotes ?? '').trim() || undefined,
      aiQuote: body.aiQuote,
      submittedAt,
      status: 'submitted' as const,
    };

    submittedTeamProposals.unshift(record);
    if (submittedTeamProposals.length > 50) {
      submittedTeamProposals.length = 50;
    }

    res.json({
      proposal: record,
      message: `已将「${companyName}」团建定制初步方案与 AI 预估报价提交至云栖企业服务平台`,
    });
  });

  app.post('/api/itinerary/weather-adjustment', async (req, res) => {
    const body = (req.body ?? {}) as {
      order?: {
        id?: string;
        packageTitle?: string;
        destination?: string;
        checkInDate?: string;
        guests?: string;
        steps?: Array<{
          id?: string;
          day?: string;
          time?: string;
          title?: string;
          merchant?: string;
          location?: string;
          verified?: boolean;
        }>;
      };
      alert?: {
        id?: string;
        kind?: string;
        level?: string;
        titleZh?: string;
        titleEn?: string;
        summaryZh?: string;
        summaryEn?: string;
        metricsLabel?: string;
        affectedDates?: string[];
      };
      locale?: string;
    };

    const { order, alert } = body;
    if (
      !order ||
      !alert ||
      !order.destination ||
      !order.packageTitle ||
      !alert.titleZh
    ) {
      res.status(400).json({ error: '缺少订单或气象预警上下文参数。' });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          '未检测到有效的 GEMINI_API_KEY，请在 Settings > Secrets 面板中确认已配置 API Key。',
        code: 'API_KEY_MISSING',
      });
      return;
    }

    const locale = body.locale === 'en' ? 'en' : 'zh';
    const steps = Array.isArray(order.steps) ? order.steps : [];
    const stepsSummary = steps
      .map(
        (s, idx) =>
          `${idx + 1}. stepId="${s.id ?? `step-${idx + 1}`}" | ${s.day ?? '第1天'} ${s.time ?? '全天'} | ${s.title ?? '活动'} | 商户:${s.merchant ?? ''} | 地点:${s.location ?? ''} | 状态:${s.verified ? '已核销' : '待履约'}`
      )
      .join('\n');

    const promptText = [
      locale === 'en'
        ? 'You are a senior travel operations & safety advisor for Yunqi Resort. Analyze the active severe weather alert and provide actionable, step-by-step itinerary adjustment advice in English.'
        : '请担任「云栖度假」高级行程调度与气象安全顾问，针对以下已预订订单遭遇的实时严重气象预警，逐一评估各服务节点的受影响程度，并给出可立即执行的简体中文避险与行程调整建议。',
      '',
      '【订单基本信息】',
      `- 订单号：${order.id ?? ''}`,
      `- 套餐名称：${order.packageTitle}`,
      `- 目的地：${order.destination}`,
      `- 入住/起始日期：${order.checkInDate ?? ''}（同行：${order.guests ?? '标准配置'}）`,
      '',
      '【实时气象预警】',
      `- 预警标题：${alert.titleZh}`,
      `- 关键指标：${alert.metricsLabel ?? '异常气象'}`,
      `- 影响日期：${Array.isArray(alert.affectedDates) && alert.affectedDates.length > 0 ? alert.affectedDates.join('、') : '行程期间'}`,
      `- 预警详情：${alert.summaryZh ?? ''}`,
      '',
      '【当前订单全部服务节点】',
      stepsSummary || '（暂无具体节点明细）',
      '',
      '【输出要求】',
      '1. headline：一句精炼的总调度标题（不超过 22 字），直指核心风控与应对方案。',
      '2. riskSummary：2-3 句综合分析此次气象变化对出海/登山/露台/接驳等环节的实际影响与最佳窗口期。',
      '3. stepAdjustments：针对上述每一个待履约（或受影响）节点逐一给出评估（尽量覆盖订单所有步骤，并保留真实 stepId 与 stepTitle）：',
      '   - impactLevel 仅限 "high" | "medium" | "low"',
      '   - actionType 仅限 "reschedule" | "indoor_backup" | "gear_prepare" | "keep"',
      '   - suggestedTime：若建议错峰调整时间，返回标准 24 小时制如 "09:30" 或 "15:00"；若无需改期可填 ""。',
      '   - advice：具体的执行建议（例如提前/延后船班、改为室内茶室/温泉体验等，1-2 句）。',
      '   - backupPlan：可执行的同目的地替代方案或应急预案（1 句）。',
      '4. gearAndSafetyTips：3-4 条随行物资、穿着或安全注意事项。',
      '5. conciergeActionNote：1 句供用户一键向专属礼宾管家同步的协同留言话术。',
    ].join('\n');

    try {
      const response = await generateWithFallback(ai, {
        contents: promptText,
        systemInstruction:
          locale === 'en'
            ? 'You are a resort itinerary safety advisor. Output strictly valid JSON matching the schema in concise English.'
            : '你是云栖度假行程安全与天气调度顾问。只输出严格符合 JSON schema 的简体中文内容，确保 stepId 与输入一致。',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            headline: { type: Type.STRING },
            riskSummary: { type: Type.STRING },
            conciergeActionNote: { type: Type.STRING },
            gearAndSafetyTips: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            stepAdjustments: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  stepId: { type: Type.STRING },
                  stepTitle: { type: Type.STRING },
                  impactLevel: { type: Type.STRING },
                  actionType: { type: Type.STRING },
                  suggestedTime: { type: Type.STRING },
                  advice: { type: Type.STRING },
                  backupPlan: { type: Type.STRING },
                },
                required: [
                  'stepId',
                  'stepTitle',
                  'impactLevel',
                  'actionType',
                  'suggestedTime',
                  'advice',
                  'backupPlan',
                ],
              },
            },
          },
          required: [
            'headline',
            'riskSummary',
            'conciergeActionNote',
            'gearAndSafetyTips',
            'stepAdjustments',
          ],
        },
      });

      const rawText = (response.text ?? '{}').trim();
      const parsed = JSON.parse(rawText) as {
        headline?: string;
        riskSummary?: string;
        conciergeActionNote?: string;
        gearAndSafetyTips?: string[];
        stepAdjustments?: Array<{
          stepId?: string;
          stepTitle?: string;
          impactLevel?: string;
          actionType?: string;
          suggestedTime?: string;
          advice?: string;
          backupPlan?: string;
        }>;
      };

      const stepAdjustments = Array.isArray(parsed.stepAdjustments)
        ? parsed.stepAdjustments
            .filter((item) => item && item.advice)
            .map((item, idx) => {
              const impact =
                item.impactLevel === 'high' ||
                item.impactLevel === 'medium' ||
                item.impactLevel === 'low'
                  ? item.impactLevel
                  : 'medium';
              const action =
                item.actionType === 'reschedule' ||
                item.actionType === 'indoor_backup' ||
                item.actionType === 'gear_prepare' ||
                item.actionType === 'keep'
                  ? item.actionType
                  : 'gear_prepare';
              return {
                stepId: String(item.stepId || steps[idx]?.id || `step-${idx + 1}`),
                stepTitle: String(
                  item.stepTitle || steps[idx]?.title || '行程节点'
                ),
                impactLevel: impact,
                actionType: action,
                suggestedTime: String(item.suggestedTime || '').trim(),
                advice: String(item.advice || ''),
                backupPlan: String(item.backupPlan || ''),
              };
            })
        : [];

      if (!parsed.headline || stepAdjustments.length === 0) {
        res.status(502).json({
          error: 'AI 暂未生成完整的气象调整建议，请重试一次。',
        });
        return;
      }

      res.json({
        headline: String(parsed.headline),
        riskSummary: String(parsed.riskSummary || ''),
        conciergeActionNote: String(parsed.conciergeActionNote || ''),
        gearAndSafetyTips: Array.isArray(parsed.gearAndSafetyTips)
          ? parsed.gearAndSafetyTips.slice(0, 5).map(String)
          : [],
        stepAdjustments,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      if (
        message.includes('PERMISSION_DENIED') ||
        message.includes('API_KEY_INVALID') ||
        message.includes('403')
      ) {
        res.status(403).json({
          error:
            'Gemini API 授权校验未通过，请前往 Settings > Secrets 面板检查您的 API Key 配置。',
          code: 'AUTH_ERROR',
        });
        return;
      }
      if (message.includes('RESOURCE_EXHAUSTED') || message.includes('429')) {
        res.status(429).json({
          error: '当前请求频率过高或配额不足，请稍后再试。',
          code: 'QUOTA_EXCEEDED',
        });
        return;
      }
      if (
        message.includes('503') ||
        message.includes('UNAVAILABLE') ||
        message.includes('TIMEOUT')
      ) {
        res.status(503).json({
          error: 'Gemini 服务当前访问高峰繁忙，请点击重试重新生成调度建议。',
          code: 'UPSTREAM_BUSY',
        });
        return;
      }
      res.status(500).json({
        error: `AI 气象调度建议生成失败：${message}`,
      });
    }
  });

  app.post('/api/butler/ai-assistant', async (req, res) => {
    const body = (req.body ?? {}) as {
      query?: string;
      intentCategory?: 'all' | 'recommend' | 'query' | 'action' | 'advice';
      history?: Array<{ sender?: string; text?: string }>;
      context?: {
        activeOrder?: {
          id?: string;
          packageTitle?: string;
          destination?: string;
          checkInDate?: string;
          status?: string;
          qrPassCode?: string;
          totalPrice?: number;
          guests?: string;
          steps?: Array<{
            id?: string;
            title?: string;
            day?: string;
            time?: string;
            merchant?: string;
            verified?: boolean;
            code?: string;
          }>;
        };
        allOrders?: Array<{
          id?: string;
          packageTitle?: string;
          destination?: string;
          status?: string;
          checkInDate?: string;
          verifiedCount?: number;
          totalSteps?: number;
        }>;
        travelers?: Array<{ name?: string; dietaryOrNeed?: string }>;
        pointsBalance?: number;
        coupons?: Array<{
          id?: string;
          title?: string;
          discount?: number;
          minSpend?: number;
        }>;
        vacationPersona?: {
          title?: string;
          tag?: string;
          traits?: string[];
          idealTheme?: string;
        } | null;
        browsingHistory?: Array<{
          id?: string;
          kind?: string;
          title?: string;
          destination?: string;
          theme?: string;
          dwellMs?: number;
          viewCount?: number;
          viewedAt?: number;
        }>;
        weather?: {
          condition?: string;
          tempMin?: number;
          tempMax?: number;
          regionLabel?: string;
        };
        catalogPackages?: Array<{
          id: string;
          title: string;
          destination: string;
          theme: string;
          price: number;
          summary: string;
          highlights?: string[];
        }>;
      };
    };

    const query = String(body.query ?? '').trim();
    if (!query) {
      res.status(400).json({ error: '请输入您需要咨询或处理的内容。' });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          '未检测到有效的 GEMINI_API_KEY，请在 Settings > Secrets 面板中确认已配置 API Key。',
        code: 'API_KEY_MISSING',
      });
      return;
    }

    const ctx = body.context ?? {};
    const intent = body.intentCategory ?? 'all';
    const activeOrder = ctx.activeOrder;
    const allOrders = ctx.allOrders ?? [];
    const travelers = ctx.travelers ?? [];
    const coupons = ctx.coupons ?? [];
    const pointsBalance = ctx.pointsBalance ?? 0;
    const persona = ctx.vacationPersona;
    const browsingHistory = Array.isArray(ctx.browsingHistory) ? ctx.browsingHistory : [];
    const weather = ctx.weather;
    const catalog = (ctx.catalogPackages ?? []).slice(0, 8);

    const thirtyDaysMs = 30 * 24 * 60 * 60 * 1000;
    const nowTs = Date.now();
    const recentDestFreq: Record<string, number> = {};
    for (const o of allOrders) {
      if (!o.destination) continue;
      const ordTs = o.checkInDate ? new Date(o.checkInDate).getTime() : nowTs;
      const isRecent = Number.isNaN(ordTs) || Math.abs(nowTs - ordTs) <= thirtyDaysMs || o.status === 'active';
      if (isRecent) {
        recentDestFreq[o.destination] = (recentDestFreq[o.destination] ?? 0) + 1;
      }
    }
    const browseSummary = browsingHistory
      .slice(0, 6)
      .map((b) => {
        const dwellSec = Math.round((b.dwellMs ?? 10000) / 1000);
        return `${b.destination ?? b.title ?? '未知'}(停留${dwellSec}秒/查看${b.viewCount ?? 1}次)`;
      })
      .join('、');

    const historyLines = (body.history ?? [])
      .slice(-6)
      .map((h) => `${h.sender === 'user' ? '用户' : '智能管家'}：${h.text}`)
      .join('\n');

    const promptText = [
      '【任务】',
      '请以「云栖度假」专属智能管家的身份，精准响应用户的需求。你具备 4 项核心 AI 能力：',
      '1. 推荐（recommend）：结合用户最近浏览时长、近 30 天订单目的地频次、当前目的地标签与度假人格画像，精准推荐匹配度最高的度假套餐，并用温暖且唯一的「为您量身定制：...」文案说明理由及目的地交通建议或限时礼遇。',
      '2. 查询（query）：查询用户的订单状态、通行核销码、子券核销进度、积分与优惠券资产、天气情况及开票资格。',
      '3. 处理（action）：当用户表达想要出示核销码、核销某项体验、查看某行程详情、开具发票、预约管家实体服务（接驳/行李/餐饮/摄影）时，生成对应的 actionCard，让用户可在卡片上一键执行。',
      '4. 建议（advice）：给出前瞻性度假建议，如天气与穿衣、避堵与最佳时段、出行人关怀、行李清单。',
      '',
      `【用户当前咨询/指令】：「${query}」`,
      intent !== 'all' ? `【关注重点维度】：${intent}` : '',
      historyLines ? `\n【近期对话上下文】\n${historyLines}\n` : '',
      '',
      '【用户当前账户与旅行资产画像】',
      activeOrder
        ? `- 当前聚焦行程：${activeOrder.packageTitle}（订单号:${activeOrder.id}，目的地:${activeOrder.destination}，出行日期:${activeOrder.checkInDate}，状态:${activeOrder.status}）`
        : '- 当前暂无进行中行程',
      activeOrder?.qrPassCode ? `- 全包统一通行码：${activeOrder.qrPassCode}` : '',
      activeOrder?.steps && activeOrder.steps.length > 0
        ? `- 行程各体验子券明细：${activeOrder.steps
            .map(
              (s) =>
                `[${s.id}] ${s.day} ${s.time} ${s.title}（合作方:${s.merchant} · 状态:${s.verified ? '已核销' : '待核销'} · 券码:${s.code || '已签发'}）`
            )
            .join('；')}`
        : '',
      `- 全部订单数：${allOrders.length} 笔（${allOrders
        .map((o) => `${o.destination}${o.packageTitle}[${o.status}]`)
        .join('、')}）`,
      Object.keys(recentDestFreq).length > 0
        ? `- 近 30 天订单目的地频次：${Object.entries(recentDestFreq)
            .map(([d, cnt]) => `${d}(${cnt}次)`)
            .join('、')}`
        : '',
      browseSummary ? `- 近期浏览足迹与停留时长：${browseSummary}` : '',
      `- 会员积分：${pointsBalance} 积分`,
      `- 可用优惠券：${coupons.length} 张（${coupons
        .map((c) => `${c.title} 减¥${c.discount}`)
        .join('、') || '暂无可用券'}）`,
      travelers.length > 0
        ? `- 出行人偏好备注：${travelers
            .map((t) => `${t.name}${t.dietaryOrNeed ? `(${t.dietaryOrNeed})` : ''}`)
            .join('、')}`
        : '',
      persona
        ? `- 度假人格画像：${persona.title ?? ''}${persona.tag ? ` (${persona.tag})` : ''}${persona.traits?.length ? ` · 特质: ${persona.traits.join('、')}` : ''}${persona.idealTheme ? ` · 偏好主题: ${persona.idealTheme}` : ''}`
        : '',
      persona
        ? `- 人格化沟通与情绪加权要求：请让回复语气与 emotion 选择契合该用户的度假人格——若偏「探索/冒险/秘境/踏浪」型，语气轻快有好奇心与发现感，多倾注 enthusiastic / surprised / playful；若偏「休憩/松弛/疗愈/慢旅/隐居」型，语气柔和舒缓、不疾不徐，多倾注 warm / attentive / thoughtful；若偏「审美/文艺/旅拍」型，注重光影与在地风物细节，偏 thoughtful / warm；若偏「欢聚/亲子/仪式感」型，偏 happy / festive / playful。`
        : '',
      weather
        ? `- 当前目的地天气：${weather.regionLabel ?? ''} ${weather.condition ?? '晴朗'}，${weather.tempMin ?? 15}°C ~ ${weather.tempMax ?? 24}°C`
        : '',
      '',
      '【平台在售度假套餐参考库】',
      catalog
        .map(
          (p) =>
            `- id="${p.id}" | 《${p.title}》 | 目的地:${p.destination} | 主题:${p.theme} | ¥${p.price} | 概要:${p.summary}`
        )
        .join('\n'),
      '',
      '【输出规范】',
      '1. reply：管家回复正文。语气亲切、专业、从容、细致，有呼应感，并贴合用户度假人格的语调倾向。若涉及订单或推荐，请具体报出产品名、核销码或节点名。不超过 200 字。',
      '2. capability：严格从 ["recommend", "query", "action", "advice"] 中选择最核心的一项。',
      '3. capabilityLabel：中文标签，如 "智能推荐"、"实时查询"、"业务处理"、"管家建议"。',
      '4. actionCard（选填，若需用户直接在界面上一键执行操作时务必提供，否则置空）：',
      '   - type 严格可选：',
      '     * "open_qr"（当用户想看统一核销码/通行证时）',
      '     * "verify_step"（当用户想核销某体验节点时，必须带 orderId 与 stepId）',
      '     * "view_order"（当用户想看某个行程订单时，带 orderId）',
      '     * "view_package"（当推荐特定套餐希望用户探索时，带 packageId）',
      '     * "open_invoice"（当用户咨询或想要开票时，带 orderId）',
      '     * "dispatch_service"（当用户需要实体管家接驳、行李、餐饮等派单时，带 serviceCategory 与 serviceNote）',
      '   - title：操作卡标题（如 "出示东极岛全包通行码"、"核销【竹林私汤】节点"）',
      '   - description：操作说明简述',
      '   - actionLabel：按钮文案（如 "立即打开核销码"、"一键核销此项"、"查看推荐套餐"）',
      '5. recommendations（选填，若是推荐类场景，可返回 1-2 个匹配的套餐推荐卡片）：',
      '   - packageId、title、destination、price、badge、reason',
      '6. suggestedQuestions：严格输出 3-4 个简明灵巧的后续追问或快捷操作提示词（每项不超过 14 字）。',
      '7. emotion：分析你当前回复句的整体情感与服务姿态倾向（结合用户度假人格画像的情感权重），严格从 ["happy", "warm", "enthusiastic", "thoughtful", "attentive", "reassuring", "festive", "surprised", "playful"] 中选择最匹配的一项：',
      '   - "happy"：开心愉悦、轻松欢快、顺遂达成或表达诚挚喜悦；',
      '   - "warm"：温情迎候、亲切问候、松弛疗愈或关怀老人儿童饮食细节；',
      '   - "enthusiastic"：热情推荐、探索目的地风貌、摄影打卡或高光体验；',
      '   - "surprised"：惊喜发现、高匹配爆款解锁、独家隐藏礼遇、免费升级或意外福利；',
      '   - "playful"：调皮俏皮、幽默轻松彩蛋、私藏小众攻略或心有灵犀暗号互动；',
      '   - "thoughtful"：细致思考、资产明细核算、对比分析或深度行程规划；',
      '   - "attentive"：贴心关切、天气变化提示、交通避峰建议、安全防滑叮嘱；',
      '   - "reassuring"：专业护航、核销完成、通行码调取、开票或派单确认等稳妥履约；',
      '   - "festive"：节庆欢喜、春节/中秋/圣诞/跨年/周年庆/生日蜜月等节日礼遇庆祝。',
      '8. emotionLabel：简明 2–4 字中文情绪标签（如 "开心伴游"、"温情迎候"、"惊喜发现"、"俏皮彩蛋"、"细致思考"、"贴心关切"、"专业护航"、"节庆欢喜"）。',
    ].join('\n');

    try {
      const response = await generateWithFallback(ai, {
        contents: promptText,
        systemInstruction:
          '你是云栖度假平台的资深智能管家。熟知住客旅行资产、在售度假产品与在地特色，善于通过推荐、查询、业务处理、建议四大能力为住客排忧解难。只返回符合 schema 的简体中文 JSON。',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            reply: { type: Type.STRING },
            capability: { type: Type.STRING },
            capabilityLabel: { type: Type.STRING },
            emotion: { type: Type.STRING },
            emotionLabel: { type: Type.STRING },
            actionCard: {
              type: Type.OBJECT,
              properties: {
                type: { type: Type.STRING },
                title: { type: Type.STRING },
                description: { type: Type.STRING },
                actionLabel: { type: Type.STRING },
                orderId: { type: Type.STRING },
                stepId: { type: Type.STRING },
                stepTitle: { type: Type.STRING },
                packageId: { type: Type.STRING },
                serviceCategory: { type: Type.STRING },
                serviceNote: { type: Type.STRING },
              },
            },
            recommendations: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  packageId: { type: Type.STRING },
                  title: { type: Type.STRING },
                  destination: { type: Type.STRING },
                  price: { type: Type.NUMBER },
                  badge: { type: Type.STRING },
                  reason: { type: Type.STRING },
                },
                required: ['title', 'destination', 'badge', 'reason'],
              },
            },
            suggestedQuestions: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
          },
          required: [
            'reply',
            'capability',
            'capabilityLabel',
            'emotion',
            'emotionLabel',
            'suggestedQuestions',
          ],
        },
      });

      const rawText = (response.text ?? '{}').trim();
      const parsed = JSON.parse(rawText) as {
        reply?: string;
        capability?: string;
        capabilityLabel?: string;
        emotion?: string;
        emotionLabel?: string;
        actionCard?: {
          type?: string;
          title?: string;
          description?: string;
          actionLabel?: string;
          orderId?: string;
          stepId?: string;
          stepTitle?: string;
          packageId?: string;
          serviceCategory?: string;
          serviceNote?: string;
        };
        recommendations?: Array<{
          packageId?: string;
          title?: string;
          destination?: string;
          price?: number;
          badge?: string;
          reason?: string;
        }>;
        suggestedQuestions?: string[];
      };

      const safeCap =
        parsed.capability === 'recommend' ||
        parsed.capability === 'query' ||
        parsed.capability === 'action' ||
        parsed.capability === 'advice'
          ? parsed.capability
          : 'advice';

      const safeCapLabel =
        parsed.capabilityLabel ||
        (safeCap === 'recommend'
          ? '智能推荐'
          : safeCap === 'query'
          ? '实时查询'
          : safeCap === 'action'
          ? '业务处理'
          : '管家建议');

      const actionCard =
        parsed.actionCard &&
        parsed.actionCard.type &&
        parsed.actionCard.title &&
        parsed.actionCard.actionLabel
          ? {
              type: parsed.actionCard.type,
              title: parsed.actionCard.title,
              description: parsed.actionCard.description || '',
              actionLabel: parsed.actionCard.actionLabel,
              orderId: parsed.actionCard.orderId,
              stepId: parsed.actionCard.stepId,
              stepTitle: parsed.actionCard.stepTitle,
              packageId: parsed.actionCard.packageId,
              serviceCategory: parsed.actionCard.serviceCategory,
              serviceNote: parsed.actionCard.serviceNote,
            }
          : undefined;

      const recommendations = Array.isArray(parsed.recommendations)
        ? parsed.recommendations
            .filter((r) => r && r.title)
            .slice(0, 2)
            .map((r) => ({
              packageId: r.packageId,
              title: r.title || '精选慢旅度假方案',
              destination: r.destination || '度假区',
              price: typeof r.price === 'number' ? r.price : 1680,
              badge: r.badge || '管家臻选',
              reason: r.reason || '契合您的出行偏好与当季风貌',
            }))
        : [];

      const suggestedQuestions =
        Array.isArray(parsed.suggestedQuestions) &&
        parsed.suggestedQuestions.length > 0
          ? parsed.suggestedQuestions.slice(0, 4).map(String)
          : [
              '出示我的核销通行码',
              '待出行的未核销项目',
              '推荐当季避世套餐',
              '今日目的地天气与穿衣',
            ];

      const allowedEmotions = [
        'happy',
        'warm',
        'enthusiastic',
        'thoughtful',
        'attentive',
        'reassuring',
        'festive',
        'surprised',
        'playful',
      ] as const;
      type ButlerEmotion = (typeof allowedEmotions)[number];
      const defaultEmotionByCap: Record<string, ButlerEmotion> = {
        recommend: 'enthusiastic',
        query: 'thoughtful',
        action: 'reassuring',
        advice: 'attentive',
      };
      const defaultEmotionLabelMap: Record<ButlerEmotion, string> = {
        happy: '开心伴游',
        warm: '温情迎候',
        enthusiastic: '惊喜甄选',
        thoughtful: '细致思考',
        attentive: '贴心关切',
        reassuring: '专业护航',
        festive: '节庆欢喜',
        surprised: '惊喜发现',
        playful: '俏皮彩蛋',
      };
      const safeEmotion: ButlerEmotion = (allowedEmotions as readonly string[]).includes(
        String(parsed.emotion ?? '')
      )
        ? (parsed.emotion as ButlerEmotion)
        : defaultEmotionByCap[safeCap] ?? 'warm';
      const safeEmotionLabel =
        (parsed.emotionLabel ?? '').trim().slice(0, 8) ||
        defaultEmotionLabelMap[safeEmotion];

      res.json({
        reply:
          parsed.reply ||
          '您好，我是您的云栖智能管家。我已为您全面核对当前行程与旅行资产，有任何推荐、查询、操作处理或出行建议需求，我随时在此为您服务。',
        capability: safeCap,
        capabilityLabel: safeCapLabel,
        emotion: safeEmotion,
        emotionLabel: safeEmotionLabel,
        actionCard,
        recommendations,
        suggestedQuestions,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      if (
        message.includes('PERMISSION_DENIED') ||
        message.includes('API_KEY_INVALID') ||
        message.includes('403')
      ) {
        res.status(403).json({
          error:
            'Gemini API 授权校验未通过，请前往 Settings > Secrets 面板检查您的 API Key 配置。',
          code: 'AUTH_ERROR',
        });
        return;
      }
      if (message.includes('RESOURCE_EXHAUSTED') || message.includes('429')) {
        res.status(429).json({
          error: '当前智能管家咨询频率过高，请稍后再试。',
          code: 'QUOTA_EXCEEDED',
        });
        return;
      }
      res.status(500).json({
        error: `智能管家回复失败：${message}`,
      });
    }
  });

  app.post('/api/butler/service-advisory', async (req, res) => {
    const body = (req.body ?? {}) as {
      destination?: string;
      theme?: string;
      category?: string;
      userNote?: string;
      packageTitle?: string;
      checkInDate?: string;
      scheduledTime?: string;
      butlerName?: string;
      vacationPersona?: {
        personaName?: string;
        personaTag?: string;
        personaSubTags?: string[];
      } | null;
      travelers?: Array<{ name?: string; dietaryOrNeed?: string }>;
    };

    const destination = String(body.destination ?? '').trim();
    const userNote = String(body.userNote ?? '').trim();
    if (!destination) {
      res.status(400).json({ error: '缺少目的地参数，无法生成实时气象与交通研判。' });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          '未检测到有效的 GEMINI_API_KEY，请在 Settings > Secrets 面板中确认已配置 API Key。',
        code: 'API_KEY_MISSING',
      });
      return;
    }

    const todayStr = new Date().toISOString().slice(0, 10);
    const personaLine = body.vacationPersona?.personaName
      ? `${body.vacationPersona.personaName}（${(body.vacationPersona.personaSubTags ?? []).join('、')}）`
      : '追求松弛慢旅体验的住客';
    const travelersLine =
      Array.isArray(body.travelers) && body.travelers.length > 0
        ? body.travelers
            .map((t) => `${t.name ?? '同行人'}${t.dietaryOrNeed ? `(${t.dietaryOrNeed})` : ''}`)
            .join('、')
        : '常规出行配置';

    const promptText = [
      `请以云栖度假驻地管家「${body.butlerName ?? '专属管家'}」的身份，针对刚受理的服务工单生成目的地实时气象、交通路况研判与可行应对预案。`,
      `- 当前日期：${todayStr}`,
      `- 目的地：${destination}（主题：${body.theme ?? '山野度假'}）`,
      body.packageTitle ? `- 关联套餐：${body.packageTitle}` : '',
      body.checkInDate ? `- 出行日期：${body.checkInDate}` : '',
      body.scheduledTime ? `- 预约服务时段：${body.scheduledTime}` : '',
      `- 服务类型：${body.category ?? 'consult'}`,
      `- 用户需求说明：${userNote || '标准行前接驳与行程履约保障'}`,
      `- 用户度假人格：${personaLine}`,
      `- 同行偏好：${travelersLine}`,
      '',
      '请返回结构化 JSON，包含 6 个简体中文字段（简洁务实、前4段每段不超过 90 字）：',
      '1. weatherSummary：结合当前时节与目的地微气候特征的气象判断与温差/着装提醒；',
      '2. trafficAnalysis：进出山/码头/高铁站/机场路段可能出现的拥堵、雾气、潮汐或盘山路况研判；',
      '3. mitigationAdvice：针对该天气与交通状况的可执行应对建议（如提前发车时间窗、备选室内路线、防滑/雨具准备）；',
      '4. bespokeClosing：贴合用户度假人格的一句温暖且有分寸的专属管家收尾提示；',
      '5. emotion：分析本次研判建议的整体情绪倾向，严格从 ["happy", "warm", "enthusiastic", "thoughtful", "attentive", "reassuring", "festive", "surprised", "playful"] 中选择最贴合的一项（含天气或交通避峰提示优先选 "attentive"，专业稳妥保障选 "reassuring"，节日庆典出行选 "festive"，惊喜礼遇选 "surprised"，轻松俏皮选 "playful"，温暖问候选 "warm"）；',
      '6. emotionLabel：简明 2–4 字中文情绪短标签（如 "贴心关切"、"专业护航"、"节庆欢喜"、"惊喜发现"、"俏皮彩蛋"、"细致思考"）。',
    ]
      .filter(Boolean)
      .join('\n');

    try {
      const response = await generateWithFallback(ai, {
        contents: promptText,
        systemInstruction:
          '你是云栖度假驻地资深礼宾管家，擅长结合目的地微气候与交通枢纽特征提供可执行、有人情味的行前研判。只返回符合 schema 的简体中文 JSON。',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            weatherSummary: { type: Type.STRING },
            trafficAnalysis: { type: Type.STRING },
            mitigationAdvice: { type: Type.STRING },
            bespokeClosing: { type: Type.STRING },
            emotion: { type: Type.STRING },
            emotionLabel: { type: Type.STRING },
          },
          required: [
            'weatherSummary',
            'trafficAnalysis',
            'mitigationAdvice',
            'bespokeClosing',
            'emotion',
            'emotionLabel',
          ],
        },
      });

      const rawText = (response.text ?? '{}').trim();
      const parsed = JSON.parse(rawText) as {
        weatherSummary?: string;
        trafficAnalysis?: string;
        mitigationAdvice?: string;
        bespokeClosing?: string;
        emotion?: string;
        emotionLabel?: string;
      };

      const weatherSummary =
        parsed.weatherSummary?.trim() || `${destination}今日昼夜温差明显，山风/水汽微凉。`;
      const trafficAnalysis =
        parsed.trafficAnalysis?.trim() || `${destination}景区接驳核心干道早晚高峰车流略缓。`;
      const mitigationAdvice =
        parsed.mitigationAdvice?.trim() || '建议提前 25 分钟乘坐管家联动接驳车，并随身携带轻便防风外套。';
      const bespokeClosing =
        parsed.bespokeClosing?.trim() || '一切路况与替补方案我都在实时盯控，您只需安心享受旅程。';

      const allowedAdvisoryEmotions = [
        'happy',
        'warm',
        'enthusiastic',
        'thoughtful',
        'attentive',
        'reassuring',
        'festive',
        'surprised',
        'playful',
      ] as const;
      type AdvisoryEmotion = (typeof allowedAdvisoryEmotions)[number];
      const advisoryEmotionLabelDefaults: Record<AdvisoryEmotion, string> = {
        happy: '开心伴游',
        warm: '温情关切',
        enthusiastic: '欣然伴游',
        thoughtful: '细致思考',
        attentive: '贴心关切',
        reassuring: '专业护航',
        festive: '节庆欢喜',
        surprised: '惊喜发现',
        playful: '俏皮彩蛋',
      };
      const safeEmotion: AdvisoryEmotion = (allowedAdvisoryEmotions as readonly string[]).includes(
        String(parsed.emotion ?? '')
      )
        ? (parsed.emotion as AdvisoryEmotion)
        : 'attentive';
      const safeEmotionLabel =
        (parsed.emotionLabel ?? '').trim().slice(0, 8) ||
        advisoryEmotionLabelDefaults[safeEmotion];

      const advisoryText = [
        `【${destination}实时气象与交通研判】`,
        `• 气象简报：${weatherSummary}`,
        `• 交通路况：${trafficAnalysis}`,
        `• 应对建议：${mitigationAdvice}`,
        `• ${bespokeClosing}`,
      ].join('\n');

      res.json({
        weatherSummary,
        trafficAnalysis,
        mitigationAdvice,
        bespokeClosing,
        advisoryText,
        emotion: safeEmotion,
        emotionLabel: safeEmotionLabel,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      if (
        message.includes('PERMISSION_DENIED') ||
        message.includes('API_KEY_INVALID') ||
        message.includes('403')
      ) {
        res.status(403).json({
          error:
            'Gemini API 授权校验未通过，请前往 Settings > Secrets 面板检查您的 API Key 配置。',
          code: 'AUTH_ERROR',
        });
        return;
      }
      if (message.includes('RESOURCE_EXHAUSTED') || message.includes('429')) {
        res.status(429).json({
          error: '实时气象与交通研判请求过于频繁，请稍后再试。',
          code: 'QUOTA_EXCEEDED',
        });
        return;
      }
      res.status(500).json({
        error: `实时气象与交通研判生成失败：${message}`,
      });
    }
  });

  app.post('/api/butler/voice-command', async (req, res) => {
    const body = (req.body ?? {}) as {
      audioBase64?: string;
      mimeType?: string;
      transcript?: string;
      prosody?: {
        durationMs?: number;
        rmsAvg?: number;
        rmsPeak?: number;
        activeSpeechRatio?: number;
        speakingRateHint?: string;
      };
      activeTab?: 'ai' | 'dispatch' | 'tickets';
      activeTicketId?: string | null;
      history?: Array<{ sender?: string; text?: string }>;
      context?: {
        activeOrder?: {
          id?: string;
          packageTitle?: string;
          destination?: string;
          checkInDate?: string;
          status?: string;
          qrPassCode?: string;
          totalPrice?: number;
          guests?: string;
          steps?: Array<{
            id?: string;
            title?: string;
            day?: string;
            time?: string;
            merchant?: string;
            verified?: boolean;
            code?: string;
          }>;
        };
        allOrders?: Array<{
          id?: string;
          packageTitle?: string;
          destination?: string;
          status?: string;
          checkInDate?: string;
          verifiedCount?: number;
          totalSteps?: number;
        }>;
        activeTickets?: Array<{
          id?: string;
          title?: string;
          category?: string;
          status?: string;
          destination?: string;
        }>;
        travelers?: Array<{ name?: string; dietaryOrNeed?: string }>;
        pointsBalance?: number;
        coupons?: Array<{
          id?: string;
          title?: string;
          discount?: number;
          minSpend?: number;
        }>;
        vacationPersona?: {
          title?: string;
          tag?: string;
          traits?: string[];
          idealTheme?: string;
        } | null;
        weather?: {
          condition?: string;
          tempMin?: number;
          tempMax?: number;
          regionLabel?: string;
        };
        catalogPackages?: Array<{
          id: string;
          title: string;
          destination: string;
          theme: string;
          price: number;
          summary: string;
        }>;
      };
    };

    const rawAudioBase64 =
      typeof body.audioBase64 === 'string' ? body.audioBase64.trim() : '';
    const liveTranscript =
      typeof body.transcript === 'string'
        ? body.transcript.trim().slice(0, 1000)
        : '';

    if (!rawAudioBase64 && !liveTranscript) {
      res.status(400).json({
        error: '请提供语音音频或语音转写指令文本。',
        code: 'EMPTY_SPEECH',
      });
      return;
    }

    if (rawAudioBase64.length > 6 * 1024 * 1024) {
      res.status(400).json({
        error: '单段语音过长，请控制在 30 秒以内重试。',
        code: 'AUDIO_TOO_LARGE',
      });
      return;
    }

    const rawMime = String(body.mimeType ?? 'audio/webm').trim().toLowerCase();
    const baseMime = rawMime.split(';')[0]?.trim() || 'audio/webm';
    const ALLOWED_AUDIO_MIMES = new Set([
      'audio/webm',
      'audio/mp4',
      'audio/mpeg',
      'audio/mp3',
      'audio/wav',
      'audio/wave',
      'audio/x-wav',
      'audio/ogg',
      'audio/aac',
    ]);
    const safeMimeType = ALLOWED_AUDIO_MIMES.has(baseMime)
      ? baseMime
      : 'audio/webm';

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          '未检测到有效的 GEMINI_API_KEY，请在 Settings > Secrets 面板中确认已配置 API Key。',
        code: 'API_KEY_MISSING',
      });
      return;
    }

    try {
      let recognizedTranscript = liveTranscript;

      if (rawAudioBase64) {
        const cleanBase64 = rawAudioBase64.replace(
          /^data:audio\/[a-z0-9.+-]+;base64,/i,
          ''
        );
        if (cleanBase64.length > 0) {
          try {
            const transcribeRes = await ai.models.generateContent({
              model: 'gemini-3.5-transcribe',
              contents: {
                parts: [
                  {
                    inlineData: {
                      mimeType: safeMimeType,
                      data: cleanBase64,
                    },
                  },
                  {
                    text: '请精准转写这段语音指令原文（简体中文或中英混合），尽量保留说话人的语气词、感叹词或停顿细节以供情绪判断；如果完全没有有效人声，只返回空内容。不要输出任何多余解释。',
                  },
                ],
              },
            });
            const transcribed = (transcribeRes.text ?? '').trim();
            if (transcribed && !/^(无有效人声|静音|空|none)$/i.test(transcribed)) {
              recognizedTranscript = transcribed.slice(0, 1000);
            }
          } catch (transcribeErr) {
            const tMsg =
              transcribeErr instanceof Error
                ? transcribeErr.message
                : String(transcribeErr);
            if (
              tMsg.includes('PERMISSION_DENIED') ||
              tMsg.includes('API_KEY_INVALID') ||
              tMsg.includes('403')
            ) {
              throw transcribeErr;
            }
            if (!recognizedTranscript) {
              throw transcribeErr;
            }
          }
        }
      }

      if (!recognizedTranscript) {
        res.status(400).json({
          error: '未识别到清晰人声，请靠近麦克风重试。',
          code: 'EMPTY_SPEECH',
        });
        return;
      }

      const ctx = body.context ?? {};
      const activeOrder = ctx.activeOrder;
      const activeTickets = Array.isArray(ctx.activeTickets)
        ? ctx.activeTickets.slice(0, 6)
        : [];
      const catalog = Array.isArray(ctx.catalogPackages)
        ? ctx.catalogPackages.slice(0, 8)
        : [];
      const prosody = body.prosody ?? {};
      const durationSec =
        typeof prosody.durationMs === 'number'
          ? Math.max(0.2, Math.round(prosody.durationMs / 100) / 10)
          : undefined;
      const historyLines = (body.history ?? [])
        .slice(-4)
        .map((h) => `${h.sender === 'user' ? '用户' : '智能管家'}：${h.text}`)
        .join('\n');

      const promptText = [
        '【任务目标】',
        '你是「云栖度假」专属智能语音管家核心解析引擎。用户刚通过麦克风语音下达指令，请你同步完成两项任务：',
        'A. 深度识别用户当前说话语气（结合语音用词、语气助词与声学韵律指标：音量能量/语速/停顿特征）；',
        'B. 识别用户是否下达了直接控制 Butler 服务台的动作指令，若识别到明确服务控制意图则生成可自动执行的 controlCommand，并给出贴合用户语气的有温度管家回复。',
        '',
        `【用户语音转写原文】：「${recognizedTranscript}」`,
        '【声学韵律特征采集】',
        durationSec !== undefined ? `- 录音时长：${durationSec} 秒` : '',
        typeof prosody.rmsAvg === 'number'
          ? `- 平均音量能量 (0-1)：${prosody.rmsAvg.toFixed(3)}`
          : '',
        typeof prosody.rmsPeak === 'number'
          ? `- 峰值响度 (0-1)：${prosody.rmsPeak.toFixed(3)}`
          : '',
        typeof prosody.activeSpeechRatio === 'number'
          ? `- 有效发声占比 (0-1)：${prosody.activeSpeechRatio.toFixed(2)}`
          : '',
        prosody.speakingRateHint
          ? `- 语速/节奏提示：${prosody.speakingRateHint}`
          : '',
        '',
        '【Butler 服务台当前状态与可用上下文】',
        `- 当前所在分页：${body.activeTab ?? 'ai'}`,
        body.activeTicketId
          ? `- 当前聚焦工单 ID：${body.activeTicketId}`
          : '- 当前暂无聚焦展开工单',
        activeOrder
          ? `- 当前聚焦行程：${activeOrder.packageTitle}（orderId:${activeOrder.id}，目的地:${activeOrder.destination}，日期:${activeOrder.checkInDate}，状态:${activeOrder.status}，通行码:${activeOrder.qrPassCode ?? '已签发'}）`
          : '- 当前暂无进行中行程',
        activeOrder?.steps && activeOrder.steps.length > 0
          ? `- 行程子项目：${activeOrder.steps
              .map(
                (s) =>
                  `[stepId=${s.id}] ${s.day} ${s.time} ${s.title}(${s.merchant}) - ${s.verified ? '已核销' : '待核销'}`
              )
              .join('；')}`
          : '',
        activeTickets.length > 0
          ? `- 进行中管家工单：${activeTickets
              .map((t) => `[ticketId=${t.id}] ${t.title}(${t.category}/${t.status})`)
              .join('；')}`
          : '- 暂无进行中管家工单',
        ctx.travelers && ctx.travelers.length > 0
          ? `- 出行人偏好：${ctx.travelers
              .map((t) => `${t.name}${t.dietaryOrNeed ? `(${t.dietaryOrNeed})` : ''}`)
              .join('、')}`
          : '',
        ctx.vacationPersona?.title
          ? `- 用户度假人格画像：${ctx.vacationPersona.title}${ctx.vacationPersona.tag ? ` (${ctx.vacationPersona.tag})` : ''}${ctx.vacationPersona.traits?.length ? ` · 特质: ${ctx.vacationPersona.traits.join('、')}` : ''}${ctx.vacationPersona.idealTheme ? ` · 偏好主题: ${ctx.vacationPersona.idealTheme}` : ''}`
          : '',
        `- 会员积分：${ctx.pointsBalance ?? 0} | 可用优惠券：${(ctx.coupons ?? []).length} 张`,
        ctx.weather
          ? `- 目的地天气：${ctx.weather.regionLabel ?? ''} ${ctx.weather.condition ?? ''} ${ctx.weather.tempMin ?? 14}~${ctx.weather.tempMax ?? 22}°C`
          : '',
        catalog.length > 0
          ? `- 在售度假套餐：\n${catalog
              .map(
                (p) =>
                  `  * packageId="${p.id}" | 《${p.title}》 | ${p.destination} | ¥${p.price}`
              )
              .join('\n')}`
          : '',
        historyLines ? `\n【近期对话上下文】\n${historyLines}` : '',
        '',
        '【输出字段要求】',
        '1. toneAnalysis（用户语气 AI 识别）：',
        '   - tone：严格从 ["calm", "happy", "excited", "urgent", "anxious", "tired", "confused", "playful", "dissatisfied"] 选一：',
        '     * urgent: 急切催促/赶时间/马上立刻；anxious: 担心焦虑/怕错过/天气担忧；dissatisfied: 不满抱怨/质疑；',
        '     * tired: 疲惫倦怠/想休息/辛苦；confused: 疑惑不确定/询问怎么操作；playful: 调皮玩笑/撒娇/轻松打趣；',
        '     * excited: 兴奋期待/赞叹；happy: 开心愉悦/友好；calm: 平静从容/条理清晰。',
        '   - toneLabel：2-4字中文语气词（如 "急切焦急"、"轻松愉悦"、"略显疲惫"、"疑惑确认"、"俏皮随和"、"沉稳从容"、"惊喜期待"、"关切担忧"、"催促不满"）。',
        '   - confidence：整数 65-99。',
        '   - valence：从 ["positive", "neutral", "urgent", "distressed"] 选一。',
        '   - speechTraits：2-3个简短特征词（每词不超过6字，如 ["语速偏快", "诉求明确", "声音洪亮"]）。',
        '   - toneSummary：1句简洁中文说明 AI 识别依据及管家安抚/响应策略（不超过 45 字）。',
        '',
        '2. controlCommand（语音直控 Butler 指令解析）：',
        '   - commandType：严格从 ["dispatch_service", "verify_step", "open_qr", "open_invoice", "view_order", "view_package", "switch_tab", "open_ar_vision", "reply_ticket", "filter_capability", "chat_only"] 选一：',
        '     * "dispatch_service": 用户明确要求预约专车接驳(shuttle)、搬运/寄存行李(luggage)、订餐/忌口安排(dining)、旅拍预约(photo)、生日布置等特殊需求(special)或人工跟进(consult) -> 务必填写 serviceCategory、serviceTitle、serviceNote、可选 scheduledTime（如 "今日 15:00"）。',
        '     * "verify_step": 用户要求核销某项或下一项行程体验 -> 尽量匹配精确 orderId、stepId、stepTitle。',
        '     * "open_qr": 用户要求打开/出示通行码/核销二维码 -> 填 orderId。',
        '     * "open_invoice": 用户要求开发票/查看电子发票 -> 填 orderId。',
        '     * "view_order": 用户要求跳转查看完整行程表 -> 填 orderId。',
        '     * "view_package": 用户明确要求打开某具体套餐详情页 -> 填 packageId。',
        '     * "switch_tab": 用户明确要求切换 Butler 页面 tab（如"看看工单"->"tickets"，"打开快捷派单"->"dispatch"，"回到对话"->"ai"）-> 填 targetTab。',
        '     * "open_ar_vision": 用户要求打开 AR 实景导览/管家眼镜视角。',
        '     * "reply_ticket": 用户要求向当前工单补充留言/改时间 -> 填 ticketReplyText。',
        '     * "filter_capability": 用户要求筛选管家能力维度（recommend/query/action/advice）-> 填 capabilityFilter。',
        '     * "chat_only": 纯咨询/提问/闲聊/推荐对比（无需直接变更界面或派单）。',
        '   - controlSummary：简洁描述即将执行或已触发的控制动作（如 "直达派单：预约专车接驳"、"已触发核销：竹林私汤"、"开启 AR 空间视界"、"实时问答与语气响应"）。',
        '',
        '3. 管家共振回复：',
        '   - reply：针对用户语气做共情回应并汇报控制/解答结果（不超过 180 字）。如用户急切/焦虑/不满，先安抚并给出确定结果；同时参考用户度假人格（探索型更明快跃动，休憩型更柔缓舒心，审美型更细腻诗意）。',
        '   - capability：["recommend", "query", "action", "advice"] 之一；capabilityLabel：中文标签。',
        '   - emotion：["happy", "warm", "enthusiastic", "thoughtful", "attentive", "reassuring", "festive", "surprised", "playful"] 之一（结合用户度假人格与当下语气偏好）；emotionLabel：2-4字标签。',
        '   - actionCard（可选，建议随指令附带卡片供二次确认或跳转）与 recommendations（可选，最多2个）与 suggestedQuestions（3条后续语音或快捷指令建议，每条<=12字）。',
      ]
        .filter(Boolean)
        .join('\n');

      const response = await generateWithFallback(ai, {
        contents: promptText,
        systemInstruction:
          '你是云栖度假声控智能管家与情感计算引擎。精准理解用户语音控制意图与说话语气，只返回严格符合 JSON schema 的简体中文结果。',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            toneAnalysis: {
              type: Type.OBJECT,
              properties: {
                tone: { type: Type.STRING },
                toneLabel: { type: Type.STRING },
                confidence: { type: Type.NUMBER },
                valence: { type: Type.STRING },
                speechTraits: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                toneSummary: { type: Type.STRING },
              },
              required: [
                'tone',
                'toneLabel',
                'confidence',
                'valence',
                'speechTraits',
                'toneSummary',
              ],
            },
            controlCommand: {
              type: Type.OBJECT,
              properties: {
                commandType: { type: Type.STRING },
                controlSummary: { type: Type.STRING },
                targetTab: { type: Type.STRING },
                capabilityFilter: { type: Type.STRING },
                orderId: { type: Type.STRING },
                stepId: { type: Type.STRING },
                stepTitle: { type: Type.STRING },
                packageId: { type: Type.STRING },
                serviceCategory: { type: Type.STRING },
                serviceTitle: { type: Type.STRING },
                serviceNote: { type: Type.STRING },
                scheduledTime: { type: Type.STRING },
                ticketReplyText: { type: Type.STRING },
              },
              required: ['commandType', 'controlSummary'],
            },
            reply: { type: Type.STRING },
            capability: { type: Type.STRING },
            capabilityLabel: { type: Type.STRING },
            emotion: { type: Type.STRING },
            emotionLabel: { type: Type.STRING },
            actionCard: {
              type: Type.OBJECT,
              properties: {
                type: { type: Type.STRING },
                title: { type: Type.STRING },
                description: { type: Type.STRING },
                actionLabel: { type: Type.STRING },
                orderId: { type: Type.STRING },
                stepId: { type: Type.STRING },
                stepTitle: { type: Type.STRING },
                packageId: { type: Type.STRING },
                serviceCategory: { type: Type.STRING },
                serviceNote: { type: Type.STRING },
              },
            },
            recommendations: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  packageId: { type: Type.STRING },
                  title: { type: Type.STRING },
                  destination: { type: Type.STRING },
                  price: { type: Type.NUMBER },
                  badge: { type: Type.STRING },
                  reason: { type: Type.STRING },
                },
                required: ['title', 'destination', 'badge', 'reason'],
              },
            },
            suggestedQuestions: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
          },
          required: [
            'toneAnalysis',
            'controlCommand',
            'reply',
            'capability',
            'capabilityLabel',
            'emotion',
            'emotionLabel',
            'suggestedQuestions',
          ],
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim()) as {
        toneAnalysis?: {
          tone?: string;
          toneLabel?: string;
          confidence?: number;
          valence?: string;
          speechTraits?: string[];
          toneSummary?: string;
        };
        controlCommand?: {
          commandType?: string;
          controlSummary?: string;
          targetTab?: string;
          capabilityFilter?: string;
          orderId?: string;
          stepId?: string;
          stepTitle?: string;
          packageId?: string;
          serviceCategory?: string;
          serviceTitle?: string;
          serviceNote?: string;
          scheduledTime?: string;
          ticketReplyText?: string;
        };
        reply?: string;
        capability?: string;
        capabilityLabel?: string;
        emotion?: string;
        emotionLabel?: string;
        actionCard?: {
          type?: string;
          title?: string;
          description?: string;
          actionLabel?: string;
          orderId?: string;
          stepId?: string;
          stepTitle?: string;
          packageId?: string;
          serviceCategory?: string;
          serviceNote?: string;
        };
        recommendations?: Array<{
          packageId?: string;
          title?: string;
          destination?: string;
          price?: number;
          badge?: string;
          reason?: string;
        }>;
        suggestedQuestions?: string[];
      };

      const ALLOWED_USER_TONES = [
        'calm',
        'happy',
        'excited',
        'urgent',
        'anxious',
        'tired',
        'confused',
        'playful',
        'dissatisfied',
      ] as const;
      type SafeUserTone = (typeof ALLOWED_USER_TONES)[number];
      const safeTone: SafeUserTone = (
        ALLOWED_USER_TONES as readonly string[]
      ).includes(String(parsed.toneAnalysis?.tone ?? ''))
        ? (parsed.toneAnalysis?.tone as SafeUserTone)
        : 'calm';

      const TONE_DEFAULT_LABELS: Record<SafeUserTone, string> = {
        calm: '沉稳从容',
        happy: '轻松愉悦',
        excited: '惊喜期待',
        urgent: '急切催促',
        anxious: '关切担忧',
        tired: '略显疲惫',
        confused: '疑惑确认',
        playful: '俏皮随和',
        dissatisfied: '不满催促',
      };

      const ALLOWED_VALENCE = [
        'positive',
        'neutral',
        'urgent',
        'distressed',
      ] as const;
      type SafeValence = (typeof ALLOWED_VALENCE)[number];
      const safeValence: SafeValence = (
        ALLOWED_VALENCE as readonly string[]
      ).includes(String(parsed.toneAnalysis?.valence ?? ''))
        ? (parsed.toneAnalysis?.valence as SafeValence)
        : safeTone === 'urgent'
        ? 'urgent'
        : safeTone === 'anxious' || safeTone === 'dissatisfied' || safeTone === 'tired'
        ? 'distressed'
        : safeTone === 'happy' || safeTone === 'excited' || safeTone === 'playful'
        ? 'positive'
        : 'neutral';

      const rawConf = Number(parsed.toneAnalysis?.confidence);
      const safeConfidence = Number.isFinite(rawConf)
        ? Math.max(60, Math.min(99, Math.round(rawConf)))
        : 86;

      const ALLOWED_COMMANDS = [
        'dispatch_service',
        'verify_step',
        'open_qr',
        'open_invoice',
        'view_order',
        'view_package',
        'switch_tab',
        'open_ar_vision',
        'reply_ticket',
        'filter_capability',
        'chat_only',
      ] as const;
      type SafeCmdType = (typeof ALLOWED_COMMANDS)[number];
      const safeCmdType: SafeCmdType = (
        ALLOWED_COMMANDS as readonly string[]
      ).includes(String(parsed.controlCommand?.commandType ?? ''))
        ? (parsed.controlCommand?.commandType as SafeCmdType)
        : 'chat_only';

      const ALLOWED_CATS = [
        'shuttle',
        'luggage',
        'dining',
        'photo',
        'special',
        'consult',
      ] as const;
      const safeCategory = (ALLOWED_CATS as readonly string[]).includes(
        String(parsed.controlCommand?.serviceCategory ?? '')
      )
        ? parsed.controlCommand?.serviceCategory
        : undefined;

      const safeCap =
        parsed.capability === 'recommend' ||
        parsed.capability === 'query' ||
        parsed.capability === 'action' ||
        parsed.capability === 'advice'
          ? parsed.capability
          : safeCmdType === 'chat_only'
          ? 'advice'
          : 'action';

      const safeCapLabel =
        parsed.capabilityLabel ||
        (safeCap === 'recommend'
          ? '智能推荐'
          : safeCap === 'query'
          ? '实时查询'
          : safeCap === 'action'
          ? '声控直办'
          : '管家建议');

      const allowedEmotions = [
        'happy',
        'warm',
        'enthusiastic',
        'thoughtful',
        'attentive',
        'reassuring',
        'festive',
        'surprised',
        'playful',
      ] as const;
      type ButlerEmotion = (typeof allowedEmotions)[number];
      const safeEmotion: ButlerEmotion = (
        allowedEmotions as readonly string[]
      ).includes(String(parsed.emotion ?? ''))
        ? (parsed.emotion as ButlerEmotion)
        : safeValence === 'urgent' || safeValence === 'distressed'
        ? 'reassuring'
        : safeTone === 'playful'
        ? 'playful'
        : 'warm';

      const actionCard =
        parsed.actionCard &&
        parsed.actionCard.type &&
        parsed.actionCard.title &&
        parsed.actionCard.actionLabel
          ? {
              type: parsed.actionCard.type,
              title: parsed.actionCard.title,
              description: parsed.actionCard.description || '',
              actionLabel: parsed.actionCard.actionLabel,
              orderId: parsed.actionCard.orderId,
              stepId: parsed.actionCard.stepId,
              stepTitle: parsed.actionCard.stepTitle,
              packageId: parsed.actionCard.packageId,
              serviceCategory: parsed.actionCard.serviceCategory,
              serviceNote: parsed.actionCard.serviceNote,
            }
          : undefined;

      res.json({
        transcript: recognizedTranscript,
        toneAnalysis: {
          tone: safeTone,
          toneLabel:
            parsed.toneAnalysis?.toneLabel?.trim().slice(0, 8) ||
            TONE_DEFAULT_LABELS[safeTone],
          confidence: safeConfidence,
          valence: safeValence,
          speechTraits: Array.isArray(parsed.toneAnalysis?.speechTraits)
            ? parsed.toneAnalysis.speechTraits.slice(0, 3).map(String)
            : ['人声清晰', '意图明确'],
          toneSummary:
            parsed.toneAnalysis?.toneSummary?.trim() ||
            `AI 识别您当前语气偏向「${TONE_DEFAULT_LABELS[safeTone]}」，已匹配对应管家服务节奏。`,
        },
        controlCommand: {
          commandType: safeCmdType,
          controlSummary:
            parsed.controlCommand?.controlSummary?.trim() ||
            '智能语音应答与管家护航',
          targetTab:
            parsed.controlCommand?.targetTab === 'ai' ||
            parsed.controlCommand?.targetTab === 'dispatch' ||
            parsed.controlCommand?.targetTab === 'tickets'
              ? parsed.controlCommand.targetTab
              : undefined,
          capabilityFilter:
            parsed.controlCommand?.capabilityFilter === 'all' ||
            parsed.controlCommand?.capabilityFilter === 'recommend' ||
            parsed.controlCommand?.capabilityFilter === 'query' ||
            parsed.controlCommand?.capabilityFilter === 'action' ||
            parsed.controlCommand?.capabilityFilter === 'advice'
              ? parsed.controlCommand.capabilityFilter
              : undefined,
          orderId: parsed.controlCommand?.orderId,
          stepId: parsed.controlCommand?.stepId,
          stepTitle: parsed.controlCommand?.stepTitle,
          packageId: parsed.controlCommand?.packageId,
          serviceCategory: safeCategory,
          serviceTitle: parsed.controlCommand?.serviceTitle,
          serviceNote: parsed.controlCommand?.serviceNote,
          scheduledTime: parsed.controlCommand?.scheduledTime,
          ticketReplyText: parsed.controlCommand?.ticketReplyText,
        },
        reply:
          parsed.reply?.trim() ||
          '已收到您的语音指令，我已同步为您核对行程并妥善安排。',
        capability: safeCap,
        capabilityLabel: safeCapLabel,
        emotion: safeEmotion,
        emotionLabel: parsed.emotionLabel?.trim().slice(0, 8) || '专业护航',
        actionCard,
        recommendations: Array.isArray(parsed.recommendations)
          ? parsed.recommendations.filter((r) => r && r.title).slice(0, 2)
          : [],
        suggestedQuestions:
          Array.isArray(parsed.suggestedQuestions) &&
          parsed.suggestedQuestions.length > 0
            ? parsed.suggestedQuestions.slice(0, 3).map(String)
            : ['出示我的核销码', '预约专车接驳', '查看进行中工单'],
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      if (
        message.includes('PERMISSION_DENIED') ||
        message.includes('API_KEY_INVALID') ||
        message.includes('403')
      ) {
        res.status(403).json({
          error:
            'Gemini API 授权校验未通过，请前往 Settings > Secrets 面板检查您的 API Key 配置。',
          code: 'AUTH_ERROR',
        });
        return;
      }
      if (message.includes('RESOURCE_EXHAUSTED') || message.includes('429')) {
        res.status(429).json({
          error: '语音识别与管家解析请求过于频繁，请稍后再试。',
          code: 'QUOTA_EXCEEDED',
        });
        return;
      }
      res.status(500).json({
        error: `语音指令识别失败：${message}`,
      });
    }
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.use((_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});

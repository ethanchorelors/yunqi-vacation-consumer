import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertCircle,
  ArrowRight,
  Briefcase,
  Camera,
  Clock,
  Compass,
  Flame,
  Gift,
  MapPin,
  Mic,
  MicOff,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Sparkles,
  Tag,
  Trash2,
  UserCheck,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { DESTINATIONS, PACKAGES, SCENES, THEME_LIBRARY } from '../data/resortData';
import { BookingOrder, PackageItem, SceneId, ThemeKey } from '../types/resort';
import { BrowsingHistoryEntry } from '../utils/browsingHistory';
import { buildPreferenceTagCloud, getPackageMetrics } from '../utils/productMetrics';
import { Highlight } from './Highlight';
import { LazyPackageCard } from './LazyPackageCard';
import { VacationPersonaResult } from './VacationPersonalityModule';
import { APPLE_EASE, APPLE_SPRING_SHEET } from '../utils/motionPrimitives';

export const BUDGET_MIN_BOUND = 500;
export const BUDGET_MAX_BOUND = 4500;
export const BUDGET_STEP = 100;
export const DEFAULT_BUDGET_RANGE: [number, number] = [
  BUDGET_MIN_BOUND,
  BUDGET_MAX_BOUND,
];

export type DynamicSceneFilter =
  | 'hot'
  | 'family'
  | 'couple'
  | 'secluded'
  | 'team'
  | 'allInclusive';

export const INSPIRATION_SCENE_CHIPS: Array<{
  key: DynamicSceneFilter;
  label: string;
}> = [
  { key: 'hot', label: '当前热门' },
  { key: 'family', label: '亲子友好' },
  { key: 'couple', label: '情侣出游' },
  { key: 'secluded', label: '静谧避世' },
  { key: 'team', label: '团队定制' },
  { key: 'allInclusive', label: '一价全包' },
];

const SCENE_ICONS: Record<
  SceneId,
  React.ComponentType<{ className?: string }>
> = {
  family: Users,
  team: Briefcase,
  welfare: Gift,
  private: Compass,
  couple: Camera,
};

interface SearchSuggestTag {
  label: string;
  keyword: string;
  theme?: string;
  reason: string;
}

interface VoiceIntentOption {
  label: string;
  query: string;
  reason: string;
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

export interface InspirationCenterModalProps {
  open: boolean;
  autoStartVoice?: boolean;
  isOnline: boolean;
  powerSavingMode?: boolean;
  aiFeaturesEnabled?: boolean;
  query: string;
  selectedPrefKeyword: string | null;
  selectedThemePreset: ThemeKey | null;
  selectedSceneChips: DynamicSceneFilter[];
  personaOnlyMode: boolean;
  budgetRange?: [number, number];
  recentKeywords: string[];
  vacationPersona: VacationPersonaResult | null;
  dynamicTagsById: Record<string, { tag: string; reason: string }>;
  browsingHistory: BrowsingHistoryEntry[];
  savedPackageIds: string[];
  bookings: BookingOrder[];
  clickBoosts: Record<string, number>;
  onChangeQuery: (next: string) => void;
  onSelectPrefTag: (keyword: string | null, theme?: ThemeKey) => void;
  onToggleSceneChip: (chip: DynamicSceneFilter) => void;
  onClearSceneChips: () => void;
  onTogglePersonaOnly: () => void;
  onChangeBudgetRange?: (next: [number, number]) => void;
  onResetBudgetRange?: () => void;
  onCommitSearch: (keyword: string) => void;
  onRemoveRecentKeyword: (keyword: string) => void;
  onClearRecentKeywords: () => void;
  onResetAllFilters: () => void;
  onSelectPackage: (pkg: PackageItem) => void;
  onToggleSave: (pkgId: string, originRect?: DOMRect) => void;
  onSharePoster: (pkg: PackageItem) => void;
  onOpenPriceCompare: (pkg: PackageItem) => void;
  onOpenAdvancedFilter: (preset?: {
    scene?: SceneId;
    destination?: string;
    theme?: ThemeKey;
  }) => void;
  onOpenAiPlanner?: () => void;
  onSwitchToEnterprise: () => void;
  onClose: () => void;
}

function matchesDynamicScene(pkg: PackageItem, filter: DynamicSceneFilter): boolean {
  if (filter === 'hot') return true;
  if (filter === 'family') return pkg.scenes.includes('family');
  if (filter === 'couple') return pkg.scenes.includes('couple');
  if (filter === 'team') return pkg.scenes.includes('team');
  if (filter === 'allInclusive') return pkg.serviceCount >= 7;
  if (filter === 'secluded') {
    return (
      pkg.theme === 'forest' ||
      pkg.theme === 'heritage' ||
      pkg.theme === 'desert' ||
      pkg.theme === 'autumn'
    );
  }
  return true;
}

function countMatchingPackagesForTag(tag: SearchSuggestTag): number {
  const kw = tag.keyword.trim().toLowerCase();
  const validTheme =
    tag.theme && tag.theme in THEME_LIBRARY
      ? (tag.theme as ThemeKey)
      : undefined;

  const exactCombined = PACKAGES.filter((pkg) => {
    if (validTheme && pkg.theme !== validTheme) return false;
    if (!kw) return true;
    const hay = [
      pkg.title,
      pkg.subtitle ?? '',
      pkg.destination,
      pkg.summary,
      pkg.sceneTag,
      THEME_LIBRARY[pkg.theme].name,
      ...pkg.highlights,
      ...pkg.services.map((s) => `${s.title} ${s.detail}`),
    ]
      .join(' ')
      .toLowerCase();
    return hay.includes(kw);
  });

  if (exactCombined.length > 0) return exactCombined.length;

  const looseKeyword = kw
    ? PACKAGES.filter((pkg) =>
        `${pkg.title} ${pkg.destination} ${pkg.summary} ${pkg.sceneTag} ${THEME_LIBRARY[pkg.theme].name}`
          .toLowerCase()
          .includes(kw)
      )
    : [];
  if (looseKeyword.length > 0) return looseKeyword.length;

  if (validTheme) {
    return PACKAGES.filter((pkg) => pkg.theme === validTheme).length;
  }
  return 0;
}

function buildLocalFallbackSuggestions(q: string): {
  tags: SearchSuggestTag[];
  matchedPackageIds: string[];
} {
  const lower = q.toLowerCase();
  const matched = PACKAGES.filter((p) => {
    const hay = `${p.title} ${p.destination} ${p.summary} ${p.subtitle ?? ''} ${THEME_LIBRARY[p.theme].name} ${p.highlights.join(' ')}`.toLowerCase();
    return hay.includes(lower);
  });

  if (q.includes('静') || q.includes('隐') || q.includes('避世')) {
    return {
      tags: [
        { label: '#静谧山林', keyword: '莫干山', theme: 'forest', reason: '竹海云端慢居' },
        { label: '#避世小众', keyword: '宏村', theme: 'heritage', reason: '古村老宅不赶路' },
        { label: '#沙海星夜', keyword: '腾格里', theme: 'desert', reason: '远离喧嚣观银河' },
        { label: '#金秋木屋', keyword: '喀纳斯', theme: 'autumn', reason: '晨雾白桦秘境' },
      ],
      matchedPackageIds: ['pkg-moganshan-cloud', 'pkg-huizhou-slow', 'pkg-kanas-autumn'],
    };
  }

  const tags: SearchSuggestTag[] = matched.slice(0, 4).map((p) => ({
    label: `#${p.destination}${THEME_LIBRARY[p.theme].name}`,
    keyword: p.destination,
    theme: p.theme,
    reason: p.subtitle || p.sceneTag,
  }));

  if (tags.length < 4) {
    const defaults: SearchSuggestTag[] = [
      { label: '#海岛听海', keyword: '东极岛', theme: 'ocean', reason: '出海海钓看日出' },
      { label: '#温泉滑雪', keyword: '长白山', theme: 'snow', reason: '火山汤泉+粉雪' },
      { label: '#亲子竹海', keyword: '莫干山', theme: 'forest', reason: '溪谷自然课堂' },
      { label: '#非遗古村', keyword: '宏村', theme: 'heritage', reason: '徽墨手作慢旅' },
    ];
    for (const d of defaults) {
      if (tags.length >= 4) break;
      if (!tags.some((t) => t.label === d.label)) tags.push(d);
    }
  }

  return {
    tags,
    matchedPackageIds: matched.slice(0, 3).map((p) => p.id),
  };
}

function buildLocalFallbackVoiceIntents(transcript: string): VoiceIntentOption[] {
  const clean = transcript.trim();
  if (/海|岛|东|舟山|钓/.test(clean)) {
    return [
      { label: '东极岛听海海钓两日', query: '东极岛', reason: '匹配海岛与海钓行程' },
      { label: '东极岛团队包船出海', query: '包船', reason: '匹配海上航行体验' },
      { label: '海洋风貌全部套餐', query: '海洋', reason: '浏览同风貌海滨产品' },
    ];
  }
  if (/山|林|竹|静|莫干|安吉/.test(clean)) {
    return [
      { label: '莫干山云海亲子两日', query: '莫干山', reason: '高匹配山林竹海宿集' },
      { label: '安吉竹林营地包场', query: '安吉', reason: '静谧山野团队包场' },
      { label: '徽州古村非遗慢活', query: '宏村', reason: '避世小众慢生活推荐' },
    ];
  }
  if (/雪|冰|温|泉|冬|长白/.test(clean)) {
    return [
      { label: '长白山亲子滑雪与温泉', query: '长白山', reason: '粉雪滑道+火山汤泉' },
      { label: '腾格里冬日暖阳观星', query: '腾格里', reason: '晴空大漠避寒备选' },
      { label: '喀纳斯壁炉木屋秘境', query: '喀纳斯', reason: '林海雪原木屋慢旅' },
    ];
  }
  return [
    { label: '东极岛听海两日游', query: '东极岛', reason: '近期点击热度最高海岛' },
    { label: '莫干山云海竹林宿集', query: '莫干山', reason: '高口碑亲子与静谧山居' },
    { label: '徽州古村非遗慢活', query: '宏村', reason: '一价全包文化慢度假' },
  ];
}

export const InspirationCenterModal: React.FC<InspirationCenterModalProps> = ({
  open,
  autoStartVoice = false,
  isOnline,
  powerSavingMode = false,
  aiFeaturesEnabled = true,
  query,
  selectedPrefKeyword,
  selectedThemePreset,
  selectedSceneChips,
  personaOnlyMode,
  budgetRange,
  recentKeywords,
  vacationPersona,
  dynamicTagsById,
  browsingHistory,
  savedPackageIds,
  bookings,
  clickBoosts,
  onChangeQuery,
  onSelectPrefTag,
  onToggleSceneChip,
  onClearSceneChips,
  onTogglePersonaOnly,
  onChangeBudgetRange,
  onResetBudgetRange,
  onCommitSearch,
  onRemoveRecentKeyword,
  onClearRecentKeywords,
  onResetAllFilters,
  onSelectPackage,
  onToggleSave,
  onSharePoster,
  onOpenPriceCompare,
  onOpenAdvancedFilter,
  onOpenAiPlanner,
  onSwitchToEnterprise,
  onClose,
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [internalBudgetRange, setInternalBudgetRange] = useState<
    [number, number]
  >(DEFAULT_BUDGET_RANGE);
  const activeBudgetRange = budgetRange ?? internalBudgetRange;
  const updateBudgetRange = (next: [number, number]) => {
    if (onChangeBudgetRange) onChangeBudgetRange(next);
    else setInternalBudgetRange(next);
  };
  const resetBudgetRange = () => {
    if (onResetBudgetRange) onResetBudgetRange();
    else updateBudgetRange(DEFAULT_BUDGET_RANGE);
  };
  const handleResetAll = () => {
    if (!onChangeBudgetRange) setInternalBudgetRange(DEFAULT_BUDGET_RANGE);
    onResetAllFilters();
  };

  const [backendBudgetState, setBackendBudgetState] = useState<{
    loading: boolean;
    source: 'server' | 'local';
    matchedIds: string[] | null;
    filteredOutCount: number;
    nearestSuggestion: { id: string; title: string; price: number } | null;
  }>({
    loading: false,
    source: 'local',
    matchedIds: null,
    filteredOutCount: 0,
    nearestSuggestion: null,
  });

  // 实时语义联想状态
  const [suggestLoading, setSuggestLoading] = useState(false);
  const [suggestTags, setSuggestTags] = useState<SearchSuggestTag[]>([]);
  const [matchedIds, setMatchedIds] = useState<string[]>([]);
  const [suggestSource, setSuggestSource] = useState<'gemini' | 'local'>('local');

  // Web Speech API 语音搜索状态
  const [isListening, setIsListening] = useState(false);
  const [interimTranscript, setInterimTranscript] = useState('');
  const [waveLevels, setWaveLevels] = useState<number[]>(() =>
    Array.from({ length: 14 }, () => 0.25)
  );
  const [voiceDisambiguation, setVoiceDisambiguation] = useState<{
    transcript: string;
    intents: VoiceIntentOption[];
  } | null>(null);
  const [voiceHint, setVoiceHint] = useState<string | null>(null);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const waveTimerRef = useRef<number | null>(null);
  const audioStreamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);

  const catalogMini = useMemo(
    () =>
      PACKAGES.map((p) => ({
        id: p.id,
        title: p.title,
        destination: p.destination,
        theme: p.theme,
        sceneTag: p.sceneTag,
        summary: p.summary,
      })),
    []
  );

  const prefTags = useMemo(
    () => buildPreferenceTagCloud(browsingHistory, savedPackageIds, bookings),
    [browsingHistory, savedPackageIds, bookings]
  );

  // 如果搜索框有输入，也实时高亮/筛选匹配的偏好标签
  const visiblePrefTags = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return prefTags;
    const matched = prefTags.filter(
      (t) =>
        t.label.toLowerCase().includes(q) ||
        t.keyword.toLowerCase().includes(q) ||
        t.reason.toLowerCase().includes(q)
    );
    return matched.length > 0 ? matched : prefTags;
  }, [prefTags, query]);

  const stopWaveformAndAudio = () => {
    if (waveTimerRef.current !== null) {
      window.clearInterval(waveTimerRef.current);
      waveTimerRef.current = null;
    }
    if (audioStreamRef.current) {
      audioStreamRef.current.getTracks().forEach((t) => t.stop());
      audioStreamRef.current = null;
    }
    if (audioCtxRef.current) {
      void audioCtxRef.current.close().catch(() => undefined);
      audioCtxRef.current = null;
    }
  };

  useEffect(() => {
    if (!open) {
      recognitionRef.current?.abort();
      setIsListening(false);
      setInterimTranscript('');
      stopWaveformAndAudio();
      return;
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);

    const focusTimer = window.setTimeout(() => {
      if (!autoStartVoice) {
        inputRef.current?.focus();
      }
    }, 90);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.clearTimeout(focusTimer);
    };
  }, [open, autoStartVoice, onClose]);

  useEffect(() => {
    return () => {
      recognitionRef.current?.abort();
      stopWaveformAndAudio();
    };
  }, []);

  // 输入时防抖调用 Gemini API 进行实时语义联想
  useEffect(() => {
    if (!open) return;
    const trimmed = query.trim();
    if (!trimmed) {
      setSuggestTags([]);
      setMatchedIds([]);
      setSuggestLoading(false);
      return;
    }

    const fallback = buildLocalFallbackSuggestions(trimmed);
    setSuggestTags(fallback.tags);
    setMatchedIds(fallback.matchedPackageIds);
    setSuggestSource('local');

    if (!isOnline || !aiFeaturesEnabled) {
      setSuggestLoading(false);
      return;
    }

    const controller = new AbortController();
    setSuggestLoading(true);
    const timer = window.setTimeout(async () => {
      try {
        const res = await fetch('/api/discover/search-suggest', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            query: trimmed,
            catalogPackages: catalogMini,
          }),
        });
        if (!res.ok) return;
        const data = (await res.json()) as {
          tags?: SearchSuggestTag[];
          matchedPackageIds?: string[];
        };
        if (Array.isArray(data.tags) && data.tags.length > 0) {
          setSuggestTags(data.tags);
          setSuggestSource('gemini');
        }
        if (Array.isArray(data.matchedPackageIds)) {
          setMatchedIds(data.matchedPackageIds);
        }
      } catch {
        // ignore abort/network error, local fallback stays active
      } finally {
        setSuggestLoading(false);
      }
    }, 340);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [open, query, isOnline, aiFeaturesEnabled, catalogMini]);

  const startWaveform = async () => {
    stopWaveformAndAudio();
    let analyser: AnalyserNode | null = null;
    let freqData: Uint8Array<ArrayBuffer> | null = null;

    if (
      typeof navigator !== 'undefined' &&
      navigator.mediaDevices?.getUserMedia
    ) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        audioStreamRef.current = stream;
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext })
            .webkitAudioContext;
        if (AudioCtx) {
          const ctx = new AudioCtx();
          audioCtxRef.current = ctx;
          const src = ctx.createMediaStreamSource(stream);
          analyser = ctx.createAnalyser();
          analyser.fftSize = 64;
          src.connect(analyser);
          freqData = new Uint8Array(
            new ArrayBuffer(analyser.frequencyBinCount)
          );
        }
      } catch {
        analyser = null;
      }
    }

    let phase = 0;
    waveTimerRef.current = window.setInterval(() => {
      phase += 0.35;
      if (analyser && freqData) {
        analyser.getByteFrequencyData(freqData);
        const bars = Array.from({ length: 14 }, (_, idx) => {
          const raw = freqData![(idx * 2) % freqData!.length] / 255;
          return Math.max(0.18, Math.min(1, raw * 1.35 + 0.12));
        });
        setWaveLevels(bars);
      } else {
        const bars = Array.from({ length: 14 }, (_, idx) => {
          const v =
            0.3 +
            Math.abs(Math.sin(phase + idx * 0.55)) * 0.55 +
            Math.abs(Math.cos(phase * 1.4 - idx * 0.3)) * 0.15;
          return Math.min(1, v);
        });
        setWaveLevels(bars);
      }
    }, 85);
  };

  const evaluateVoiceResult = async (transcript: string, confidence: number) => {
    const clean = transcript.replace(/[。，！？\s]+$/g, '').trim();
    if (!clean) return;

    onChangeQuery(clean);
    onCommitSearch(clean);

    const exactMatches = PACKAGES.filter((p) => {
      const hay = `${p.title} ${p.destination} ${p.sceneTag} ${THEME_LIBRARY[p.theme].name}`;
      return hay.includes(clean);
    });

    const isAmbiguous =
      confidence < 0.78 || clean.length <= 3 || exactMatches.length === 0;

    if (!isAmbiguous) {
      setVoiceDisambiguation(null);
      return;
    }

    const fallbackIntents = buildLocalFallbackVoiceIntents(clean);
    setVoiceDisambiguation({
      transcript: clean,
      intents: fallbackIntents,
    });

    if (!isOnline || !aiFeaturesEnabled) return;
    try {
      const res = await fetch('/api/discover/voice-correct', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          transcript: clean,
          confidence,
          catalogPackages: catalogMini,
        }),
      });
      if (!res.ok) return;
      const data = (await res.json()) as { intents?: VoiceIntentOption[] };
      if (Array.isArray(data.intents) && data.intents.length >= 3) {
        setVoiceDisambiguation({
          transcript: clean,
          intents: data.intents.slice(0, 3),
        });
      }
    } catch {
      // keep local fallback intents
    }
  };

  const triggerSimulatedVoiceSample = (samplePhrase: string, confidence = 0.62) => {
    setVoiceHint('当前浏览器环境未开启麦克风，已模拟语音波形与智能意图识别');
    setIsListening(true);
    setInterimTranscript('正在聆听...');
    void startWaveform();

    window.setTimeout(() => {
      setInterimTranscript(samplePhrase);
    }, 520);

    window.setTimeout(() => {
      setIsListening(false);
      setInterimTranscript('');
      stopWaveformAndAudio();
      void evaluateVoiceResult(samplePhrase, confidence);
    }, 1250);
  };

  const handleToggleVoiceSearch = () => {
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      setInterimTranscript('');
      stopWaveformAndAudio();
      return;
    }

    setVoiceHint(null);
    setVoiceDisambiguation(null);

    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!SpeechRec) {
      triggerSimulatedVoiceSample('静密山林亲子', 0.61);
      return;
    }

    try {
      const rec = new SpeechRec();
      recognitionRef.current = rec;
      rec.lang = 'zh-CN';
      rec.continuous = false;
      rec.interimResults = true;
      rec.maxAlternatives = 3;

      let finalTranscript = '';
      let finalConfidence = 0.72;

      setIsListening(true);
      setInterimTranscript('请说出目的地或度假偏好...');
      void startWaveform();

      rec.onresult = (event) => {
        const idx = event.results.length - 1;
        const result = event.results[idx];
        const alt = result?.[0];
        if (!alt) return;
        setInterimTranscript(alt.transcript);
        if (result.isFinal) {
          finalTranscript = alt.transcript;
          finalConfidence = alt.confidence || 0.72;
        }
      };

      rec.onerror = () => {
        setIsListening(false);
        setInterimTranscript('');
        stopWaveformAndAudio();
        triggerSimulatedVoiceSample('东极海掉', 0.58);
      };

      rec.onend = () => {
        setIsListening(false);
        setInterimTranscript('');
        stopWaveformAndAudio();
        if (finalTranscript.trim()) {
          void evaluateVoiceResult(finalTranscript, finalConfidence);
        }
      };

      rec.start();
    } catch {
      triggerSimulatedVoiceSample('静密山林', 0.62);
    }
  };

  // 若点击首屏搜索框上的语音按钮进入，自动唤醒语音听写
  const autoVoiceTriggeredRef = useRef(false);
  useEffect(() => {
    if (!open) {
      autoVoiceTriggeredRef.current = false;
      return;
    }
    if (autoStartVoice && !autoVoiceTriggeredRef.current) {
      autoVoiceTriggeredRef.current = true;
      handleToggleVoiceSearch();
    }
  });

  const activeQuery = (selectedPrefKeyword ?? query).trim().toLowerCase();
  const [minBudget, maxBudget] = activeBudgetRange;
  const hasBudgetFilter =
    minBudget > BUDGET_MIN_BOUND || maxBudget < BUDGET_MAX_BOUND;
  const hasActiveFilter =
    Boolean(activeQuery) ||
    Boolean(selectedThemePreset) ||
    selectedSceneChips.length > 0 ||
    hasBudgetFilter ||
    (personaOnlyMode && Boolean(vacationPersona));

  const personaRankMap = useMemo(() => {
    const map = new Map<string, number>();
    if (!vacationPersona) return map;
    vacationPersona.recommendations.forEach((rec, idx) => {
      map.set(rec.packageId, 200 - idx * 20);
    });
    return map;
  }, [vacationPersona]);

  const filterCatalogPayload = useMemo(
    () =>
      PACKAGES.map((p) => ({
        id: p.id,
        title: p.title,
        subtitle: p.subtitle,
        destination: p.destination,
        theme: p.theme,
        sceneTag: p.sceneTag,
        summary: p.summary,
        price: p.price,
        serviceCount: p.serviceCount,
        scenes: p.scenes,
        highlights: p.highlights,
        services: p.services.map((s) => ({ title: s.title, detail: s.detail })),
      })),
    []
  );

  // 联动后端实时过滤符合预算范围及当前筛选条件的度假产品
  useEffect(() => {
    if (!open || !hasActiveFilter) {
      setBackendBudgetState({
        loading: false,
        source: 'local',
        matchedIds: null,
        filteredOutCount: 0,
        nearestSuggestion: null,
      });
      return;
    }

    if (!isOnline) {
      setBackendBudgetState((prev) => ({
        ...prev,
        loading: false,
        source: 'local',
        matchedIds: null,
      }));
      return;
    }

    const controller = new AbortController();
    setBackendBudgetState((prev) => ({ ...prev, loading: true }));

    const timer = window.setTimeout(async () => {
      try {
        const res = await fetch('/api/discover/budget-filter', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            minBudget,
            maxBudget,
            query: activeQuery,
            themePreset: selectedThemePreset,
            sceneChips: selectedSceneChips,
            personaOnlyMode,
            personaIdealTheme: vacationPersona?.idealTheme ?? null,
            personaPackageIds:
              vacationPersona?.recommendations.map((r) => r.packageId) ?? [],
            packages: filterCatalogPayload,
          }),
        });
        if (!res.ok) throw new Error('BUDGET_FILTER_FAILED');
        const data = (await res.json()) as {
          matchedPackageIds?: string[];
          filteredOutCount?: number;
          nearestSuggestion?: { id: string; title: string; price: number } | null;
        };
        setBackendBudgetState({
          loading: false,
          source: 'server',
          matchedIds: Array.isArray(data.matchedPackageIds)
            ? data.matchedPackageIds
            : [],
          filteredOutCount: Number(data.filteredOutCount) || 0,
          nearestSuggestion: data.nearestSuggestion ?? null,
        });
      } catch (err) {
        if ((err as { name?: string })?.name === 'AbortError') return;
        setBackendBudgetState((prev) => ({
          ...prev,
          loading: false,
          source: 'local',
          matchedIds: null,
        }));
      }
    }, 150);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [
    open,
    hasActiveFilter,
    isOnline,
    minBudget,
    maxBudget,
    activeQuery,
    selectedThemePreset,
    selectedSceneChips,
    personaOnlyMode,
    vacationPersona,
    filterCatalogPayload,
  ]);

  const localMatchedInfo = useMemo(() => {
    if (!hasActiveFilter) {
      return { packages: [] as PackageItem[], filteredOutCount: 0 };
    }
    const nonBudgetList = PACKAGES.filter((pkg) => {
      if (selectedThemePreset && pkg.theme !== selectedThemePreset) {
        return false;
      }
      if (personaOnlyMode && vacationPersona) {
        const matchesPersona =
          personaRankMap.has(pkg.id) || pkg.theme === vacationPersona.idealTheme;
        if (!matchesPersona) return false;
      }
      if (activeQuery) {
        const sceneLabels = pkg.scenes
          .map((sid) => SCENES.find((s) => s.id === sid)?.label ?? sid)
          .join(' ');
        const hay = [
          pkg.title,
          pkg.subtitle ?? '',
          pkg.destination,
          pkg.summary,
          pkg.sceneTag,
          THEME_LIBRARY[pkg.theme].name,
          sceneLabels,
          ...pkg.highlights,
          ...pkg.services.map((s) => `${s.title} ${s.detail}`),
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(activeQuery)) return false;
      }
      for (const chip of selectedSceneChips) {
        if (!matchesDynamicScene(pkg, chip)) return false;
      }
      return true;
    });
    const inBudgetList = nonBudgetList.filter(
      (pkg) => pkg.price >= minBudget && pkg.price <= maxBudget
    );
    return {
      packages: inBudgetList,
      filteredOutCount: nonBudgetList.length - inBudgetList.length,
    };
  }, [
    hasActiveFilter,
    selectedThemePreset,
    personaOnlyMode,
    vacationPersona,
    personaRankMap,
    activeQuery,
    selectedSceneChips,
    minBudget,
    maxBudget,
  ]);

  const filteredList = useMemo(() => {
    if (!hasActiveFilter) return [];
    const basePackages =
      isOnline &&
      backendBudgetState.source === 'server' &&
      backendBudgetState.matchedIds !== null
        ? (() => {
            const allowed = new Set(backendBudgetState.matchedIds);
            return PACKAGES.filter((pkg) => allowed.has(pkg.id));
          })()
        : localMatchedInfo.packages;

    const list = basePackages.map((pkg) => {
      const personaScore = vacationPersona
        ? (personaRankMap.get(pkg.id) ?? 0) +
          (pkg.theme === vacationPersona.idealTheme ? 100 : 0)
        : 0;
      return {
        pkg,
        personaScore,
        metrics: getPackageMetrics(pkg.id, savedPackageIds, clickBoosts),
      };
    });

    list.sort((a, b) => {
      if (b.personaScore !== a.personaScore) {
        return b.personaScore - a.personaScore;
      }
      if (selectedSceneChips.includes('hot')) {
        return b.metrics.favoriteCount - a.metrics.favoriteCount;
      }
      return b.metrics.trendScore - a.metrics.trendScore;
    });
    return list;
  }, [
    hasActiveFilter,
    isOnline,
    backendBudgetState.source,
    backendBudgetState.matchedIds,
    localMatchedInfo.packages,
    vacationPersona,
    personaRankMap,
    selectedSceneChips,
    savedPackageIds,
    clickBoosts,
  ]);

  const effectiveFilteredOutCount =
    backendBudgetState.source === 'server'
      ? backendBudgetState.filteredOutCount
      : localMatchedInfo.filteredOutCount;

  const matchedSemanticPackages = useMemo(
    () =>
      matchedIds
        .map((id) => PACKAGES.find((p) => p.id === id))
        .filter((p): p is PackageItem => Boolean(p)),
    [matchedIds]
  );

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          key="inspiration-center-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: powerSavingMode ? 0.12 : 0.18 }}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={onClose}
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-end justify-center"
          role="dialog"
          aria-modal="true"
          aria-label="智能灵感中心"
        >
          <motion.div
            key="inspiration-center-sheet"
            initial={{ y: 40, opacity: 0.7 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 36, opacity: 0, transition: { duration: 0.18, ease: APPLE_EASE } }}
            transition={powerSavingMode ? { duration: 0.14 } : APPLE_SPRING_SHEET}
            onClick={(e) => e.stopPropagation()}
            className="bg-[var(--bg)] w-full max-w-[390px] sm:max-w-[480px] lg:max-w-[640px] h-[90vh] rounded-t-3xl overflow-hidden flex flex-col shadow-2xl border-t border-[var(--line)]"
          >
            {/* 顶部固定头与智能搜索框 */}
            <div className="bg-[var(--card)] border-b border-[var(--line)] px-4 pt-2.5 pb-3.5 space-y-3 shrink-0">
              <div className="w-10 h-1 rounded-full bg-[var(--line)] mx-auto" />

              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <h2 className="text-[15px] font-extrabold text-[var(--tx)] flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-[var(--acc)] shrink-0" />
                    <span>智能灵感中心</span>
                  </h2>
                  <p className="text-[10.5px] text-[var(--tx3)] mt-0.5 truncate">
                    标签搜索 · 历史记录 · 实时语义联想
                  </p>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {aiFeaturesEnabled && onOpenAiPlanner && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenAiPlanner();
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[var(--pri-xl)] border border-[var(--pri)]/25 text-[11px] font-extrabold text-[var(--pri-d)] dark:text-[var(--pri)] hover:bg-[var(--pri-l)] cursor-pointer min-h-[36px] whitespace-nowrap"
                    >
                      <Sparkles className="w-3.5 h-3.5 text-[var(--acc)] shrink-0" />
                      <span>AI 规划</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenAdvancedFilter();
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[var(--bg)] border border-[var(--line)] text-[11px] font-bold text-[var(--tx2)] hover:text-[var(--pri-d)] cursor-pointer min-h-[36px] whitespace-nowrap"
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" />
                    <span>全部筛选</span>
                  </button>
                  <button
                    type="button"
                    onClick={onClose}
                    aria-label="关闭智能灵感中心"
                    className="w-9 h-9 rounded-full bg-[var(--bg)] border border-[var(--line)] flex items-center justify-center text-[var(--tx2)] cursor-pointer shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* 统一智能搜索输入栏 + 语音按钮 */}
              <div className="flex items-center gap-1.5 bg-[var(--bg)] border border-[var(--line)] focus-within:border-[var(--pri)] rounded-full pl-3.5 pr-1.5 py-1 min-h-[46px]">
                <Search className="w-4 h-4 text-[var(--pri)] shrink-0" />
                <input
                  ref={inputRef}
                  type="text"
                  value={query}
                  onChange={(e) => {
                    onChangeQuery(e.target.value);
                    setVoiceDisambiguation(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && query.trim()) {
                      onCommitSearch(query.trim());
                    }
                  }}
                  placeholder="搜关键词、标签或风貌如「静谧」「东极岛」..."
                  aria-label="智能灵感中心搜索输入框"
                  className="flex-1 min-w-0 bg-transparent text-xs font-medium text-[var(--tx)] placeholder:text-[var(--tx3)] focus:outline-none"
                />

                {query && (
                  <button
                    type="button"
                    onClick={() => {
                      onChangeQuery('');
                      setVoiceDisambiguation(null);
                    }}
                    aria-label="清空输入"
                    className="w-7 h-7 rounded-full bg-[var(--card)] border border-[var(--line)] flex items-center justify-center text-[var(--tx3)] cursor-pointer shrink-0"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleToggleVoiceSearch}
                  aria-label={isListening ? '停止语音搜索' : '语音搜索'}
                  aria-pressed={isListening}
                  className={`w-9 h-9 rounded-full flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
                    isListening
                      ? 'bg-[var(--acc)] text-white animate-pulse'
                      : 'bg-[var(--pri-xl)] text-[var(--pri-d)] dark:text-[var(--pri)] hover:bg-[var(--pri-l)]'
                  }`}
                >
                  {isListening ? (
                    <MicOff className="w-4 h-4" />
                  ) : (
                    <Mic className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            {/* 可滚动主体区域 */}
            <div className="flex-1 overflow-y-auto overscroll-contain p-4 space-y-5">
              {/* 1. 语音聆听波形反馈 */}
              <AnimatePresence>
                {isListening && (
                  <motion.div
                    initial={{ opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.16 }}
                    className="rounded-2xl bg-[#182625] text-white px-3.5 py-3 space-y-2 shadow-md"
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="inline-flex items-center gap-1.5 font-bold text-emerald-300">
                        <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
                        <span>语音聆听中 · Web Speech API</span>
                      </span>
                      <button
                        type="button"
                        onClick={handleToggleVoiceSearch}
                        className="text-[10.5px] font-bold text-white/75 hover:text-white cursor-pointer"
                      >
                        结束
                      </button>
                    </div>
                    <div
                      className="h-8 flex items-center justify-center gap-1.5 px-2"
                      aria-hidden="true"
                    >
                      {waveLevels.map((lvl, idx) => (
                        <span
                          key={idx}
                          className="w-1.5 rounded-full bg-gradient-to-t from-emerald-400 to-teal-200 transition-[height] duration-75"
                          style={{ height: `${Math.round(6 + lvl * 24)}px` }}
                        />
                      ))}
                    </div>
                    <div className="text-center text-xs font-semibold text-white/90 truncate">
                      {interimTranscript || '请说出目的地、主题或同游人群...'}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* 2. 语音模糊意图纠错 */}
              <AnimatePresence>
                {voiceDisambiguation && (
                  <motion.div
                    initial={{ opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    className="rounded-2xl bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-700/45 p-3 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold text-amber-950 dark:text-amber-200">
                        <AlertCircle className="w-3.5 h-3.5 text-amber-700 dark:text-amber-300 shrink-0" />
                        <span>
                          语音「{voiceDisambiguation.transcript}」语义略模糊，为您猜想以下意图：
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setVoiceDisambiguation(null)}
                        aria-label="关闭语音纠错"
                        className="text-amber-800 dark:text-amber-300 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    {voiceHint && (
                      <div className="text-[10px] text-amber-800 dark:text-amber-300/90">
                        {voiceHint}
                      </div>
                    )}
                    <div className="space-y-1.5">
                      {voiceDisambiguation.intents.slice(0, 3).map((intent, idx) => (
                        <button
                          key={`${intent.query}-${idx}`}
                          type="button"
                          onClick={() => {
                            onChangeQuery(intent.query);
                            onSelectPrefTag(intent.query);
                            onCommitSearch(intent.query);
                            setVoiceDisambiguation(null);
                          }}
                          className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl bg-[var(--card)] border border-amber-200/80 dark:border-amber-700/40 hover:border-[var(--pri)] text-left cursor-pointer"
                        >
                          <div className="min-w-0">
                            <div className="text-[11.5px] font-extrabold text-[var(--tx)] truncate">
                              {intent.label}
                            </div>
                            <div className="text-[10px] text-[var(--tx3)] truncate">
                              {intent.reason}
                            </div>
                          </div>
                          <span className="text-[10.5px] font-bold text-[var(--pri-d)] dark:text-[var(--pri)] shrink-0">
                            搜此意图
                          </span>
                        </button>
                      ))}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* 3. 实时语义联想（输入关键词即刻触发） */}
              {query.trim().length > 0 && !isListening && !voiceDisambiguation && (
                <section
                  aria-label="实时语义联想"
                  className="rounded-2xl bg-[var(--card)] border border-[var(--line)] p-3 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="inline-flex items-center gap-1.5 font-extrabold text-[var(--pri-d)] dark:text-[var(--pri)]">
                      <Sparkles className="w-3.5 h-3.5 text-[var(--acc)] shrink-0" />
                      <span>
                        {suggestLoading
                          ? '正在进行实时语义联想...'
                          : suggestSource === 'gemini'
                          ? 'Gemini 实时语义联想'
                          : '实时语义联想'}
                      </span>
                    </span>
                    <span className="text-[10px] text-[var(--tx3)] tabular-nums">
                      {suggestTags.length} 个联想标签
                    </span>
                  </div>

                  {suggestTags.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {suggestTags.map((tag) => {
                        const matchCount = countMatchingPackagesForTag(tag);
                        return (
                          <button
                            key={tag.label}
                            type="button"
                            onClick={() => {
                              const validTheme =
                                tag.theme && tag.theme in THEME_LIBRARY
                                  ? (tag.theme as ThemeKey)
                                  : undefined;
                              onChangeQuery(tag.keyword);
                              onSelectPrefTag(tag.keyword, validTheme);
                              onCommitSearch(tag.keyword);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[var(--pri-xl)] hover:bg-[var(--pri-l)] border border-[var(--pri)]/25 text-[11px] font-bold text-[var(--pri-d)] dark:text-[var(--pri)] cursor-pointer transition-colors"
                          >
                            <span>
                              <Highlight text={tag.label} query={query} />
                            </span>
                            <span className="text-[10px] font-extrabold text-[var(--acc)] tabular-nums">
                              ({matchCount})
                            </span>
                            <span className="text-[10px] font-medium text-[var(--tx3)]">
                              · <Highlight text={tag.reason} query={query} />
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {matchedSemanticPackages.length > 0 && (
                    <div className="pt-2 border-t border-[var(--line2)] space-y-1">
                      {matchedSemanticPackages.map((pkg) => (
                        <button
                          key={pkg.id}
                          type="button"
                          onClick={() => {
                            if (query.trim()) onCommitSearch(query.trim());
                            onClose();
                            onSelectPackage(pkg);
                          }}
                          className="w-full flex items-center justify-between gap-2 px-2 py-2 rounded-xl hover:bg-[var(--bg)] text-left cursor-pointer min-h-[40px]"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className="w-2 h-2 rounded-full shrink-0"
                              style={{ backgroundColor: THEME_LIBRARY[pkg.theme].swatch }}
                            />
                            <span className="text-[11.5px] font-bold text-[var(--tx)] truncate">
                              <Highlight text={pkg.title} query={query} />
                            </span>
                          </div>
                          <span className="text-[11px] font-extrabold text-[var(--acc)] tabular-nums shrink-0">
                            ¥{pkg.price.toLocaleString()}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </section>
              )}

              {/* 4. 搜索历史记录 */}
              {recentKeywords.length > 0 && (
                <section aria-label="历史记录" className="space-y-2">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="inline-flex items-center gap-1.5 font-extrabold text-[var(--tx2)]">
                      <Clock className="w-3.5 h-3.5 text-[var(--tx3)] shrink-0" />
                      <span>搜索历史记录</span>
                    </span>
                    <button
                      type="button"
                      onClick={onClearRecentKeywords}
                      className="inline-flex items-center gap-1 text-[10.5px] font-bold text-[var(--tx3)] hover:text-[var(--tx)] cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>清空</span>
                    </button>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {recentKeywords.map((kw) => {
                      const active = query.trim() === kw || selectedPrefKeyword === kw;
                      return (
                        <div
                          key={kw}
                          className={`inline-flex items-center rounded-xl border text-[11px] font-bold transition-colors ${
                            active
                              ? 'bg-[var(--pri-d)] text-white border-[var(--pri-d)]'
                              : 'bg-[var(--card)] text-[var(--tx2)] border-[var(--line)] hover:border-[var(--pri)]/45'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              onChangeQuery(kw);
                              onSelectPrefTag(kw);
                              onCommitSearch(kw);
                            }}
                            className="px-2.5 py-1.5 cursor-pointer whitespace-nowrap"
                          >
                            {kw}
                          </button>
                          <button
                            type="button"
                            onClick={() => onRemoveRecentKeyword(kw)}
                            aria-label={`删除历史词 ${kw}`}
                            className={`pr-2 pl-0.5 py-1.5 cursor-pointer ${
                              active
                                ? 'text-white/80 hover:text-white'
                                : 'text-[var(--tx3)] hover:text-[var(--tx)]'
                            }`}
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </section>
              )}

              {/* 4.5 度假预算偏好设定区（双滑块自定义区间 + 联动后端实时过滤） */}
              {(() => {
                const span = BUDGET_MAX_BOUND - BUDGET_MIN_BOUND;
                const minPct = ((minBudget - BUDGET_MIN_BOUND) / span) * 100;
                const maxPct = ((maxBudget - BUDGET_MIN_BOUND) / span) * 100;
                const budgetPresets: Array<{
                  label: string;
                  range: [number, number];
                }> = [
                  { label: '¥1,500内轻享', range: [BUDGET_MIN_BOUND, 1500] },
                  { label: '¥1,500–3,000', range: [1500, 3000] },
                  { label: '¥3,000+奢享', range: [3000, BUDGET_MAX_BOUND] },
                ];

                return (
                  <section
                    aria-label="度假预算偏好"
                    onPointerDown={(e) => e.stopPropagation()}
                    className="rounded-2xl bg-[var(--card)] border border-[var(--line)] p-3.5 space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="inline-flex items-center gap-1.5 font-extrabold text-[var(--tx2)]">
                        <Wallet className="w-3.5 h-3.5 text-[var(--pri)] shrink-0" />
                        <span>度假预算偏好</span>
                      </span>

                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-extrabold text-[var(--pri-d)] dark:text-[var(--pri)] tabular-nums">
                          {hasBudgetFilter
                            ? `¥${minBudget.toLocaleString()} – ¥${maxBudget.toLocaleString()}`
                            : '不限预算'}
                        </span>
                        {hasBudgetFilter && (
                          <button
                            type="button"
                            onClick={resetBudgetRange}
                            className="text-[10.5px] font-bold text-[var(--tx3)] hover:text-[var(--tx)] cursor-pointer"
                          >
                            重置
                          </button>
                        )}
                      </div>
                    </div>

                    {/* 双滑块轨道 */}
                    <div className="pt-1 pb-0.5">
                      <div className="relative h-7 flex items-center">
                        <div className="absolute inset-x-0 h-1.5 rounded-full bg-[var(--line)]" />
                        <div
                          className="absolute h-1.5 rounded-full bg-[var(--pri-d)] dark:bg-[var(--pri)]"
                          style={{
                            left: `${minPct}%`,
                            width: `${Math.max(0, maxPct - minPct)}%`,
                          }}
                        />
                        <input
                          type="range"
                          min={BUDGET_MIN_BOUND}
                          max={BUDGET_MAX_BOUND}
                          step={BUDGET_STEP}
                          value={minBudget}
                          aria-label="最低预算滑块"
                          onChange={(e) => {
                            const nextMin = Math.min(
                              Number(e.target.value),
                              maxBudget - BUDGET_STEP * 2
                            );
                            updateBudgetRange([nextMin, maxBudget]);
                          }}
                          className="budget-range-input absolute inset-x-0 w-full m-0 z-20"
                        />
                        <input
                          type="range"
                          min={BUDGET_MIN_BOUND}
                          max={BUDGET_MAX_BOUND}
                          step={BUDGET_STEP}
                          value={maxBudget}
                          aria-label="最高预算滑块"
                          onChange={(e) => {
                            const nextMax = Math.max(
                              Number(e.target.value),
                              minBudget + BUDGET_STEP * 2
                            );
                            updateBudgetRange([minBudget, nextMax]);
                          }}
                          className="budget-range-input absolute inset-x-0 w-full m-0 z-30"
                        />
                      </div>
                      <div className="flex items-center justify-between text-[10px] text-[var(--tx3)] tabular-nums">
                        <span>¥500</span>
                        <span>¥1,500</span>
                        <span>¥2,500</span>
                        <span>¥3,500</span>
                        <span>¥4,500+</span>
                      </div>
                    </div>

                    {/* 快捷预算档位 */}
                    <div className="grid grid-cols-3 gap-1.5">
                      {budgetPresets.map((preset) => {
                        const active =
                          minBudget === preset.range[0] &&
                          maxBudget === preset.range[1];
                        return (
                          <button
                            key={preset.label}
                            type="button"
                            aria-pressed={active}
                            onClick={() =>
                              updateBudgetRange(
                                active ? DEFAULT_BUDGET_RANGE : preset.range
                              )
                            }
                            className={`py-1.5 px-2 rounded-xl border text-[10.5px] font-bold whitespace-nowrap cursor-pointer transition-colors tabular-nums ${
                              active
                                ? 'bg-[var(--pri-d)] text-white border-[var(--pri-d)]'
                                : 'bg-[var(--bg)] text-[var(--tx2)] border-[var(--line)] hover:border-[var(--pri)]/45'
                            }`}
                          >
                            {preset.label}
                          </button>
                        );
                      })}
                    </div>

                    {/* 后端实时过滤反馈 */}
                    <div className="text-[10.5px] text-[var(--tx3)] tabular-nums">
                      {backendBudgetState.loading ? (
                        <span className="text-[var(--pri-d)] dark:text-[var(--pri)] font-semibold">
                          正在同步后端筛选符合 ¥{minBudget.toLocaleString()}–¥
                          {maxBudget.toLocaleString()} 的方案...
                        </span>
                      ) : hasActiveFilter ? (
                        <span>
                          {backendBudgetState.source === 'server'
                            ? '后端实时筛选'
                            : '离线本地筛选'}{' '}
                          · 符合共 {filteredList.length} 款
                          {effectiveFilteredOutCount > 0
                            ? ` · 已排除 ${effectiveFilteredOutCount} 款超预算产品`
                            : ''}
                        </span>
                      ) : (
                        <span>拖动滑块设定预算，后端将实时过滤超预算度假方案</span>
                      )}
                    </div>
                  </section>
                );
              })()}

              {/* 5. 偏好标签云 + 性格匹配标签搜索 */}
              <section aria-label="偏好标签云与标签搜索" className="space-y-2">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="inline-flex items-center gap-1.5 font-extrabold text-[var(--tx2)]">
                    <Tag className="w-3.5 h-3.5 text-[var(--pri)] shrink-0" />
                    <span>偏好标签云 · 猜你喜欢</span>
                  </span>
                  {(selectedPrefKeyword || selectedThemePreset || personaOnlyMode) && (
                    <button
                      type="button"
                      onClick={() => {
                        if (personaOnlyMode) onTogglePersonaOnly();
                        onSelectPrefTag(null);
                        onChangeQuery('');
                      }}
                      className="text-[10.5px] font-bold text-[var(--pri-d)] dark:text-[var(--pri)] cursor-pointer"
                    >
                      重置标签
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {vacationPersona && (
                    <button
                      type="button"
                      aria-pressed={personaOnlyMode}
                      onClick={onTogglePersonaOnly}
                      className={`px-2.5 py-1.5 rounded-xl text-[11px] font-extrabold whitespace-nowrap border inline-flex items-center gap-1 transition-colors cursor-pointer ${
                        personaOnlyMode
                          ? 'bg-[var(--acc)] text-white border-[var(--acc)] shadow-2xs'
                          : 'bg-[var(--acc-l)] text-[var(--acc)] border-[var(--acc)]/30'
                      }`}
                    >
                      <UserCheck className="w-3.5 h-3.5 shrink-0" />
                      <span>性格匹配 {vacationPersona.personaTag}</span>
                    </button>
                  )}

                  {visiblePrefTags.map((tag) => {
                    const active =
                      (selectedPrefKeyword === tag.keyword &&
                        Boolean(selectedPrefKeyword)) ||
                      (Boolean(tag.theme) && selectedThemePreset === tag.theme);
                    return (
                      <button
                        key={tag.id}
                        type="button"
                        onClick={() => {
                          if (active) {
                            onSelectPrefTag(null);
                            onChangeQuery('');
                          } else {
                            onChangeQuery(tag.keyword);
                            onSelectPrefTag(tag.keyword, tag.theme);
                            onCommitSearch(tag.keyword);
                          }
                        }}
                        title={tag.reason}
                        className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold whitespace-nowrap border transition-colors cursor-pointer ${
                          active
                            ? 'bg-[var(--pri-d)] text-white border-[var(--pri-d)] shadow-2xs'
                            : 'bg-[var(--card)] text-[var(--pri-d)] dark:text-[var(--pri)] border-[var(--line)] hover:border-[var(--pri)]/45'
                        }`}
                      >
                        <Highlight text={tag.label} query={query} />
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* 6. 快捷搜索入口：场景多维筛选 + 5大客群场景 + 热门目的地 + 500km周边雷达 */}
              <section aria-label="快捷搜索入口" className="space-y-3">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="inline-flex items-center gap-1.5 font-extrabold text-[var(--tx2)]">
                    <Compass className="w-3.5 h-3.5 text-[var(--acc)] shrink-0" />
                    <span>快捷搜索入口</span>
                  </span>
                  {selectedSceneChips.length > 0 && (
                    <button
                      type="button"
                      onClick={onClearSceneChips}
                      className="text-[10.5px] font-bold text-[var(--tx3)] cursor-pointer"
                    >
                      清空场景
                    </button>
                  )}
                </div>

                {/* 5大客群快捷入口 */}
                <div className="grid grid-cols-5 gap-1.5 bg-[var(--card)] border border-[var(--line)] rounded-2xl p-2.5">
                  {SCENES.map((scene) => {
                    const Icon = SCENE_ICONS[scene.id];
                    const isEnterpriseScene =
                      scene.id === 'team' || scene.id === 'welfare';
                    return (
                      <button
                        key={scene.id}
                        type="button"
                        onClick={() => {
                          if (isEnterpriseScene) {
                            onClose();
                            onSwitchToEnterprise();
                          } else {
                            onClose();
                            onOpenAdvancedFilter({ scene: scene.id });
                          }
                        }}
                        className="flex flex-col items-center text-center py-1 rounded-xl active:scale-95 transition-transform cursor-pointer min-h-[44px]"
                      >
                        <div
                          className={`w-10 h-10 rounded-xl bg-gradient-to-br ${scene.gradientClass} flex items-center justify-center text-white shadow-2xs`}
                        >
                          <Icon className="w-4 h-4" />
                        </div>
                        <span className="mt-1 text-[10.5px] font-bold text-[var(--tx2)] whitespace-nowrap">
                          {scene.label}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* 场景化多维快捷筛选标签 */}
                <div className="flex flex-wrap gap-1.5">
                  {INSPIRATION_SCENE_CHIPS.map((chip) => {
                    const active = selectedSceneChips.includes(chip.key);
                    const isHot = chip.key === 'hot';
                    return (
                      <button
                        key={chip.key}
                        type="button"
                        aria-pressed={active}
                        onClick={() => onToggleSceneChip(chip.key)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-bold whitespace-nowrap border transition-all cursor-pointer ${
                          active
                            ? isHot
                              ? 'bg-[var(--acc)] text-white border-[var(--acc)] shadow-2xs'
                              : 'bg-[var(--pri-xl)] text-[var(--pri-d)] dark:text-[var(--pri)] border-[var(--pri)]'
                            : 'bg-[var(--card)] text-[var(--tx2)] border-[var(--line)] hover:border-[var(--pri)]/40'
                        }`}
                      >
                        {isHot && <Flame className="w-3 h-3 shrink-0" />}
                        <span>{chip.label}</span>
                      </button>
                    );
                  })}
                </div>

                {/* 热门目的地直达 */}
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                  <span className="inline-flex items-center gap-1 text-[10.5px] font-bold text-[var(--tx3)] shrink-0">
                    <MapPin className="w-3 h-3 shrink-0" />
                    <span>目的地</span>
                  </span>
                  {DESTINATIONS.map((dest) => {
                    const active = selectedPrefKeyword === dest.name;
                    return (
                      <button
                        key={dest.id}
                        type="button"
                        onClick={() => {
                          onChangeQuery(dest.name);
                          onSelectPrefTag(dest.name, dest.theme);
                          onCommitSearch(dest.name);
                        }}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-[11px] font-bold whitespace-nowrap shrink-0 border cursor-pointer transition-colors ${
                          active
                            ? 'bg-[var(--pri-d)] text-white border-[var(--pri-d)]'
                            : 'bg-[var(--card)] text-[var(--tx2)] border-[var(--line)] hover:border-[var(--pri)]/45'
                        }`}
                      >
                        <span
                          className="w-1.5 h-1.5 rounded-full shrink-0"
                          style={{
                            backgroundColor: THEME_LIBRARY[dest.theme].swatch,
                          }}
                        />
                        <span>{dest.name}</span>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* 7. 实时标签与搜索匹配结果列表 */}
              {hasActiveFilter && (
                <section
                  aria-label="灵感匹配结果"
                  className="pt-3 border-t border-[var(--line)] space-y-3"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <div className="font-extrabold text-[var(--tx)] flex items-center gap-1.5 min-w-0">
                      <span className="truncate">
                        已匹配 {filteredList.length} 个度假产品
                      </span>
                      {hasBudgetFilter && effectiveFilteredOutCount > 0 ? (
                        <span className="text-[10px] font-bold text-[var(--pri-d)] dark:text-[var(--pri)] shrink-0 tabular-nums">
                          · 已过滤 {effectiveFilteredOutCount} 款超预算
                        </span>
                      ) : vacationPersona ? (
                        <span className="text-[10px] font-bold text-[var(--acc)] shrink-0">
                          · 契合{vacationPersona.personaTag}置顶
                        </span>
                      ) : selectedSceneChips.includes('hot') ? (
                        <span className="text-[10px] font-bold text-[var(--acc)] shrink-0">
                          · 按收藏热度优先
                        </span>
                      ) : null}
                    </div>
                    <button
                      type="button"
                      onClick={handleResetAll}
                      className="inline-flex items-center gap-1 text-[10.5px] font-bold text-[var(--tx3)] hover:text-[var(--tx)] cursor-pointer shrink-0"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>重置条件</span>
                    </button>
                  </div>

                  {filteredList.length === 0 ? (
                    <div className="rounded-2xl bg-[var(--card)] border border-[var(--line)] py-6 px-4 text-center space-y-2.5">
                      <div className="text-xs font-bold text-[var(--tx)]">
                        暂无同时满足以上条件的产品
                      </div>
                      <div className="flex flex-wrap items-center justify-center gap-2">
                        {backendBudgetState.nearestSuggestion && hasBudgetFilter && (
                          <button
                            type="button"
                            onClick={() => {
                              const p = backendBudgetState.nearestSuggestion!.price;
                              const nextMin = Math.max(
                                BUDGET_MIN_BOUND,
                                Math.min(minBudget, Math.floor(p / 100) * 100)
                              );
                              const nextMax = Math.min(
                                BUDGET_MAX_BOUND,
                                Math.max(maxBudget, Math.ceil(p / 100) * 100)
                              );
                              updateBudgetRange([nextMin, nextMax]);
                            }}
                            className="px-3.5 py-2 rounded-full text-[11px] font-bold bg-[var(--pri-xl)] text-[var(--pri-d)] dark:text-[var(--pri)] border border-[var(--pri)]/25 cursor-pointer tabular-nums"
                          >
                            放宽至 ¥{backendBudgetState.nearestSuggestion.price.toLocaleString()} 看「
                            {backendBudgetState.nearestSuggestion.title}」
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={handleResetAll}
                          className="px-4 py-2 rounded-full text-xs font-bold text-white cursor-pointer"
                          style={{ backgroundColor: 'var(--pri-d)' }}
                        >
                          重置全部条件
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {filteredList.map(({ pkg, personaScore, metrics }) => (
                        <div key={pkg.id}>
                          {personaScore > 0 && vacationPersona && (
                            <div className="mb-1 text-[10.5px] font-extrabold text-[var(--acc)] flex items-center gap-1">
                              <UserCheck className="w-3 h-3 shrink-0" />
                              <span>
                                契合「{vacationPersona.personaName}」优先推荐
                              </span>
                            </div>
                          )}
                          <LazyPackageCard
                            pkg={pkg}
                            appliedTheme={pkg.theme}
                            isSaved={savedPackageIds.includes(pkg.id)}
                            favoriteCount={metrics.favoriteCount}
                            dynamicTrendTag={dynamicTagsById[pkg.id]?.tag}
                            dynamicTrendReason={dynamicTagsById[pkg.id]?.reason}
                            highlightQuery={activeQuery}
                            onToggleSave={onToggleSave}
                            onSelect={(item) => {
                              if (query.trim()) onCommitSearch(query.trim());
                              onClose();
                              onSelectPackage(item);
                            }}
                            onSharePoster={(item) => {
                              onClose();
                              onSharePoster(item);
                            }}
                            onOpenPriceCompare={(item) => {
                              onClose();
                              onOpenPriceCompare(item);
                            }}
                          />
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              )}
            </div>

            {/* 底部操作栏（当有已选筛选时便捷回发现页查看） */}
            {hasActiveFilter && (
              <div className="bg-[var(--card)] border-t border-[var(--line)] px-4 py-3 flex items-center justify-between gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleResetAll}
                  className="px-3.5 py-2.5 rounded-full bg-[var(--bg)] border border-[var(--line)] text-xs font-bold text-[var(--tx2)] cursor-pointer min-h-[42px]"
                >
                  清空筛选
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (query.trim()) onCommitSearch(query.trim());
                    onClose();
                  }}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-full text-xs font-extrabold text-white cursor-pointer min-h-[42px] shadow-xs"
                  style={{ backgroundColor: 'var(--pri-d)' }}
                >
                  <span>在发现页查看 {filteredList.length} 个结果</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
};

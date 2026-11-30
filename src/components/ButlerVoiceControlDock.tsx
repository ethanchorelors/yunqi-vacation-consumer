import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Activity,
  AlertCircle,
  CheckCircle2,
  Coffee,
  Flame,
  HelpCircle,
  Mic,
  MicOff,
  Radio,
  ShieldCheck,
  Smile,
  Sparkles,
  Square,
  Volume2,
  Waves,
  X,
  Zap,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ButlerVoiceControlCommand,
  ButlerVoiceToneAnalysis,
  UserVoiceTone,
} from '../types/butlerAi';
import { ButlerVoiceProsodyMetrics } from '../utils/butlerAiEngine';
import { triggerHapticFeedback } from '../utils/haptics';
import { APPLE_SPRING_SNAPPY } from '../utils/motionPrimitives';

interface SpeechRecognitionAlternativeLike {
  transcript?: string;
}

interface SpeechRecognitionResultLike {
  isFinal?: boolean;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort?: () => void;
}

export const USER_TONE_VISUAL_META: Record<
  UserVoiceTone,
  {
    label: string;
    badgeClass: string;
    cardClass: string;
    dotClass: string;
    Icon: React.ComponentType<{ className?: string }>;
  }
> = {
  calm: {
    label: '沉稳从容',
    badgeClass:
      'bg-teal-500/12 text-teal-800 dark:text-teal-200 border-teal-400/35',
    cardClass:
      'bg-teal-500/[0.06] border-teal-400/30',
    dotClass: 'bg-teal-500',
    Icon: ShieldCheck,
  },
  happy: {
    label: '轻松愉悦',
    badgeClass:
      'bg-emerald-500/12 text-emerald-800 dark:text-emerald-200 border-emerald-400/35',
    cardClass:
      'bg-emerald-500/[0.06] border-emerald-400/30',
    dotClass: 'bg-emerald-500',
    Icon: Smile,
  },
  excited: {
    label: '惊喜期待',
    badgeClass:
      'bg-amber-500/14 text-amber-900 dark:text-amber-200 border-amber-400/40',
    cardClass:
      'bg-amber-500/[0.07] border-amber-400/35',
    dotClass: 'bg-amber-500',
    Icon: Sparkles,
  },
  urgent: {
    label: '急切催促',
    badgeClass:
      'bg-orange-500/14 text-orange-900 dark:text-orange-200 border-orange-400/45',
    cardClass:
      'bg-orange-500/[0.08] border-orange-400/40',
    dotClass: 'bg-orange-500',
    Icon: Zap,
  },
  anxious: {
    label: '关切担忧',
    badgeClass:
      'bg-rose-500/14 text-rose-900 dark:text-rose-200 border-rose-400/40',
    cardClass:
      'bg-rose-500/[0.07] border-rose-400/35',
    dotClass: 'bg-rose-500',
    Icon: AlertCircle,
  },
  tired: {
    label: '略显疲惫',
    badgeClass:
      'bg-violet-500/12 text-violet-900 dark:text-violet-200 border-violet-400/35',
    cardClass:
      'bg-violet-500/[0.07] border-violet-400/30',
    dotClass: 'bg-violet-500',
    Icon: Coffee,
  },
  confused: {
    label: '疑惑确认',
    badgeClass:
      'bg-sky-500/12 text-sky-900 dark:text-sky-200 border-sky-400/35',
    cardClass:
      'bg-sky-500/[0.07] border-sky-400/30',
    dotClass: 'bg-sky-500',
    Icon: HelpCircle,
  },
  playful: {
    label: '俏皮随和',
    badgeClass:
      'bg-fuchsia-500/12 text-fuchsia-900 dark:text-fuchsia-200 border-fuchsia-400/35',
    cardClass:
      'bg-fuchsia-500/[0.07] border-fuchsia-400/30',
    dotClass: 'bg-fuchsia-500',
    Icon: Waves,
  },
  dissatisfied: {
    label: '不满催促',
    badgeClass:
      'bg-red-500/14 text-red-900 dark:text-red-200 border-red-400/45',
    cardClass:
      'bg-red-500/[0.08] border-red-400/40',
    dotClass: 'bg-red-500',
    Icon: Flame,
  },
};

export const UserVoiceToneBadge: React.FC<{
  analysis: ButlerVoiceToneAnalysis;
  compact?: boolean;
}> = ({ analysis, compact = false }) => {
  const meta = USER_TONE_VISUAL_META[analysis.tone] ?? USER_TONE_VISUAL_META.calm;
  const Icon = meta.Icon;
  return (
    <div
      className={`inline-flex items-center gap-1 rounded-full border font-extrabold leading-tight ${
        compact ? 'px-2 py-0.5 text-[9.5px]' : 'px-2.5 py-1 text-[10.5px]'
      } ${meta.badgeClass}`}
      title={analysis.toneSummary}
    >
      <span
        aria-hidden="true"
        className={`w-1.5 h-1.5 rounded-full shrink-0 ${meta.dotClass}`}
      />
      <Icon className="w-3 h-3 shrink-0" />
      <span>语气：{analysis.toneLabel || meta.label}</span>
      <span className="opacity-75 tabular-nums">{analysis.confidence}%</span>
    </div>
  );
};

export const VoiceCommandExecutionChip: React.FC<{
  command: ButlerVoiceControlCommand;
}> = ({ command }) => {
  if (command.commandType === 'chat_only') return null;
  return (
    <div
      className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-[10.5px] font-bold ${
        command.autoExecuted
          ? 'bg-emerald-500/10 border-emerald-400/35 text-emerald-800 dark:text-emerald-200'
          : 'bg-amber-500/10 border-amber-400/35 text-amber-800 dark:text-amber-200'
      }`}
    >
      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
      <span className="truncate">{command.controlSummary}</span>
      <span className="ml-auto px-1.5 py-0.5 rounded-md text-[9px] font-extrabold bg-white/60 dark:bg-black/25 shrink-0">
        {command.autoExecuted ? '声控已执行' : '指令已就绪'}
      </span>
    </div>
  );
};

export interface CapturedVoicePayload {
  audioBase64?: string;
  mimeType?: string;
  transcript?: string;
  prosody: ButlerVoiceProsodyMetrics;
}

interface ButlerVoiceControlDockProps {
  isOpen: boolean;
  isProcessing: boolean;
  autoExecute: boolean;
  onToggleAutoExecute: () => void;
  latestTone: ButlerVoiceToneAnalysis | null;
  latestCommand: ButlerVoiceControlCommand | null;
  latestTranscript?: string;
  powerSavingMode?: boolean;
  onSubmitVoicePayload: (payload: CapturedVoicePayload) => Promise<void>;
  onQuickVoicePrompt?: (prompt: string) => void;
  onClearToneBanner?: () => void;
  onCloseDock?: () => void;
  onNotify: (msg: string, tone?: 'default' | 'warning') => void;
  recordingSignal?: number;
}

const VOICE_EXAMPLE_COMMANDS = [
  '帮我预约下午两点专车接驳',
  '打开我的统一核销码',
  '核销下一个体验项目',
  '切换查看我的服务工单',
  '开启AR实景视角导览',
];

function formatRecordingTimer(ms: number): string {
  const sec = Math.max(0, Math.floor(ms / 1000));
  const mm = String(Math.floor(sec / 60)).padStart(2, '0');
  const ss = String(sec % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

function pickSupportedAudioMime(): string {
  if (typeof MediaRecorder === 'undefined') return 'audio/webm';
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/ogg;codecs=opus',
  ];
  for (const mime of candidates) {
    if (MediaRecorder.isTypeSupported(mime)) return mime;
  }
  return 'audio/webm';
}

async function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const idx = result.indexOf(',');
      resolve(idx >= 0 ? result.slice(idx + 1) : result);
    };
    reader.onerror = () => reject(new Error('音频数据读取失败'));
    reader.readAsDataURL(blob);
  });
}

export const ButlerVoiceControlDock: React.FC<ButlerVoiceControlDockProps> = ({
  isOpen,
  isProcessing,
  autoExecute,
  onToggleAutoExecute,
  latestTone,
  latestCommand,
  latestTranscript,
  powerSavingMode = false,
  onSubmitVoicePayload,
  onQuickVoicePrompt,
  onClearToneBanner,
  onCloseDock,
  onNotify,
  recordingSignal = 0,
}) => {
  const [isRecording, setIsRecording] = useState(false);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [liveCaption, setLiveCaption] = useState('');
  const [micError, setMicError] = useState<string | null>(null);
  const [waveBars, setWaveBars] = useState<number[]>(() =>
    Array.from({ length: 14 }, () => 0.14)
  );

  const mediaStreamRef = useRef<MediaStream | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const rafRef = useRef<number | null>(null);
  const timerRef = useRef<number | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const liveCaptionRef = useRef('');
  const startTsRef = useRef(0);
  const prosodyAccumRef = useRef({
    sampleCount: 0,
    rmsSum: 0,
    rmsPeak: 0,
    activeFrames: 0,
  });
  const cancelledRef = useRef(false);
  const prevSignalRef = useRef(recordingSignal);

  const cleanupCaptureResources = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (recognitionRef.current) {
      try {
        recognitionRef.current.abort?.();
        recognitionRef.current.stop();
      } catch {
        // ignore speech recognition teardown issues
      }
      recognitionRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => undefined);
      audioCtxRef.current = null;
    }
    analyserRef.current = null;
  }, []);

  useEffect(() => {
    return () => {
      cancelledRef.current = true;
      if (
        mediaRecorderRef.current &&
        mediaRecorderRef.current.state !== 'inactive'
      ) {
        try {
          mediaRecorderRef.current.stop();
        } catch {
          // ignore
        }
      }
      cleanupCaptureResources();
    };
  }, [cleanupCaptureResources]);

  const stopRecordingAndProcess = useCallback((cancel = false) => {
    cancelledRef.current = cancel;
    if (cancel) {
      setIsRecording(false);
      setElapsedMs(0);
      setLiveCaption('');
      liveCaptionRef.current = '';
    }

    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== 'inactive') {
      try {
        recorder.stop();
      } catch {
        cleanupCaptureResources();
        setIsRecording(false);
      }
    } else {
      cleanupCaptureResources();
      setIsRecording(false);
    }
  }, [cleanupCaptureResources]);

  const startRecording = useCallback(async () => {
    if (isProcessing || isRecording) return;
    setMicError(null);
    setLiveCaption('');
    liveCaptionRef.current = '';
    setElapsedMs(0);
    cancelledRef.current = false;
    audioChunksRef.current = [];
    prosodyAccumRef.current = {
      sampleCount: 0,
      rmsSum: 0,
      rmsPeak: 0,
      activeFrames: 0,
    };

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      !navigator.mediaDevices.getUserMedia
    ) {
      const msg = '当前浏览器或预览环境暂不支持麦克风音频接口。';
      setMicError(msg);
      onNotify(msg, 'warning');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      mediaStreamRef.current = stream;

      const mimeType = pickSupportedAudioMime();
      const recorder = new MediaRecorder(stream, { mimeType });
      mediaRecorderRef.current = recorder;

      // Setup Web Audio API real-time amplitude & prosody analyzer
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (AudioCtx) {
        const audioCtx = new AudioCtx();
        audioCtxRef.current = audioCtx;
        const source = audioCtx.createMediaStreamSource(stream);
        const analyser = audioCtx.createAnalyser();
        analyser.fftSize = 64;
        analyser.smoothingTimeConstant = 0.72;
        source.connect(analyser);
        analyserRef.current = analyser;

        const freqData = new Uint8Array(analyser.frequencyBinCount);
        const timeData = new Uint8Array(analyser.fftSize);

        const tickWave = () => {
          if (!analyserRef.current) return;
          analyserRef.current.getByteFrequencyData(freqData);
          analyserRef.current.getByteTimeDomainData(timeData);

          let sqSum = 0;
          for (let i = 0; i < timeData.length; i += 1) {
            const norm = (timeData[i] - 128) / 128;
            sqSum += norm * norm;
          }
          const rms = Math.min(1, Math.sqrt(sqSum / timeData.length) * 2.4);
          const acc = prosodyAccumRef.current;
          acc.sampleCount += 1;
          acc.rmsSum += rms;
          if (rms > acc.rmsPeak) acc.rmsPeak = rms;
          if (rms > 0.085) acc.activeFrames += 1;

          const bars = Array.from({ length: 14 }, (_, idx) => {
            const bin = freqData[Math.min(freqData.length - 1, idx + 1)] ?? 0;
            return Math.max(0.12, Math.min(1, bin / 190));
          });
          setWaveBars(bars);
          rafRef.current = requestAnimationFrame(tickWave);
        };
        rafRef.current = requestAnimationFrame(tickWave);
      }

      // Parallel browser SpeechRecognition for live interim captions
      const win = window as unknown as {
        SpeechRecognition?: new () => SpeechRecognitionLike;
        webkitSpeechRecognition?: new () => SpeechRecognitionLike;
      };
      const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
      if (SpeechRec) {
        try {
          const rec = new SpeechRec();
          rec.lang = 'zh-CN';
          rec.interimResults = true;
          rec.continuous = true;
          rec.maxAlternatives = 1;
          rec.onresult = (evt) => {
            let text = '';
            for (let i = 0; i < evt.results.length; i += 1) {
              const part = evt.results[i]?.[0]?.transcript ?? '';
              text += part;
            }
            const clean = text.trim();
            if (clean) {
              liveCaptionRef.current = clean;
              setLiveCaption(clean);
            }
          };
          rec.onerror = () => {
            // Audio blob transcription on server still captures speech seamlessly
          };
          rec.start();
          recognitionRef.current = rec;
        } catch {
          // Optional live caption fallback ignored safely
        }
      }

      startTsRef.current = Date.now();
      timerRef.current = window.setInterval(() => {
        const elapsed = Date.now() - startTsRef.current;
        setElapsedMs(elapsed);
        if (elapsed >= 28000) {
          stopRecordingAndProcess(false);
        }
      }, 120);

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          audioChunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = async () => {
        const durationMs = Math.max(250, Date.now() - startTsRef.current);
        const capturedTranscript = liveCaptionRef.current.trim();
        const acc = prosodyAccumRef.current;
        const rmsAvg =
          acc.sampleCount > 0 ? acc.rmsSum / acc.sampleCount : 0.18;
        const rmsPeak = acc.rmsPeak || rmsAvg;
        const activeSpeechRatio =
          acc.sampleCount > 0 ? acc.activeFrames / acc.sampleCount : 0.55;

        const charPerSec =
          capturedTranscript.length > 0
            ? capturedTranscript.length / (durationMs / 1000)
            : 0;
        const speakingRateHint =
          charPerSec >= 5.2
            ? '语速明显偏快'
            : charPerSec > 0 && charPerSec <= 2.4
            ? '语速舒缓偏慢'
            : rmsPeak >= 0.68
            ? '声音洪亮有强调重音'
            : activeSpeechRatio < 0.28
            ? '停顿较多或气息偏弱'
            : '语速自然平稳';

        cleanupCaptureResources();
        setIsRecording(false);
        setWaveBars(Array.from({ length: 14 }, () => 0.14));

        if (cancelledRef.current) {
          audioChunksRef.current = [];
          return;
        }

        const blob = new Blob(audioChunksRef.current, {
          type: recorder.mimeType || mimeType,
        });
        audioChunksRef.current = [];

        if (durationMs < 420 && !capturedTranscript) {
          const shortMsg = '按住或说话时间太短，请清晰说出您的管家指令。';
          setMicError(shortMsg);
          onNotify(shortMsg, 'warning');
          return;
        }

        try {
          const audioBase64 =
            blob.size > 200 ? await blobToBase64(blob) : undefined;
          await onSubmitVoicePayload({
            audioBase64,
            mimeType: blob.type || mimeType,
            transcript: capturedTranscript || undefined,
            prosody: {
              durationMs,
              rmsAvg: Number(rmsAvg.toFixed(3)),
              rmsPeak: Number(rmsPeak.toFixed(3)),
              activeSpeechRatio: Number(activeSpeechRatio.toFixed(2)),
              speakingRateHint,
            },
          });
        } catch (err) {
          const errMsg =
            err instanceof Error ? err.message : '语音发送解析失败，请重试';
          setMicError(errMsg);
          onNotify(errMsg, 'warning');
        }
      };

      recorder.start(250);
      setIsRecording(true);
      triggerHapticFeedback('tap', !powerSavingMode);
    } catch (err) {
      cleanupCaptureResources();
      setIsRecording(false);
      const errName = err instanceof DOMException ? err.name : '';
      const message =
        errName === 'NotAllowedError' || errName === 'PermissionDeniedError'
          ? '未获得麦克风权限，请在浏览器地址栏或设置中允许麦克风访问。'
          : errName === 'NotFoundError'
          ? '未检测到可用麦克风设备，请接入麦克风或使用下方示例指令。'
          : '无法开启麦克风录音，请检查系统音频权限。';
      setMicError(message);
      onNotify(message, 'warning');
    }
  }, [
    cleanupCaptureResources,
    isProcessing,
    isRecording,
    onNotify,
    onSubmitVoicePayload,
    powerSavingMode,
    stopRecordingAndProcess,
  ]);

  useEffect(() => {
    if (recordingSignal !== prevSignalRef.current) {
      prevSignalRef.current = recordingSignal;
      if (isRecording) {
        stopRecordingAndProcess(false);
      } else {
        void startRecording();
      }
    }
  }, [recordingSignal, isRecording, startRecording, stopRecordingAndProcess]);

  const showPanel = isOpen || isRecording || isProcessing || Boolean(latestTone) || Boolean(micError);

  if (!showPanel) return null;

  const toneMeta = latestTone
    ? USER_TONE_VISUAL_META[latestTone.tone] ?? USER_TONE_VISUAL_META.calm
    : null;

  return (
    <AnimatePresence>
      <motion.div
        initial={powerSavingMode ? false : { opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        exit={powerSavingMode ? undefined : { opacity: 0, y: 6 }}
        transition={APPLE_SPRING_SNAPPY}
        className="mx-3 mt-2 mb-1.5 shrink-0 rounded-2xl bg-[var(--card)] border border-[var(--line)] shadow-lg overflow-hidden"
      >
        {/* 顶栏：声控直达开关 + 关闭 */}
        <div className="px-3 py-2 border-b border-[var(--line2)] flex items-center justify-between gap-2 bg-[var(--bg)]/60">
          <div className="flex items-center gap-1.5 min-w-0">
            <span
              className={`w-2 h-2 rounded-full shrink-0 ${
                isRecording
                  ? 'bg-rose-500 animate-ping'
                  : isProcessing
                  ? 'bg-amber-500 animate-pulse'
                  : 'bg-emerald-500'
              }`}
            />
            <span className="text-[11px] font-extrabold text-[var(--tx)] truncate">
              {isRecording
                ? '正在聆听语音指令与声纹语气...'
                : isProcessing
                ? 'AI 正在转写、识别语气并调度管家...'
                : '麦克风声控直达与 AI 语气感知'}
            </span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onToggleAutoExecute}
              aria-pressed={autoExecute}
              className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold border transition-colors cursor-pointer ${
                autoExecute
                  ? 'bg-[var(--pri-xl)] border-[var(--pri)]/45 text-[var(--pri-d)] dark:text-[var(--pri)]'
                  : 'bg-[var(--bg)] border-[var(--line)] text-[var(--tx3)]'
              }`}
              title="开启后说出控制指令将直接操作管家服务台"
            >
              {autoExecute ? '声控直达：开启' : '声控直达：确认'}
            </button>
            {onCloseDock && !isRecording && !isProcessing && (
              <button
                type="button"
                onClick={onCloseDock}
                aria-label="收起语音控制台"
                className="w-6 h-6 rounded-full flex items-center justify-center text-[var(--tx3)] hover:text-[var(--tx)] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* 录音中实时声波 HUD */}
        {isRecording && (
          <div className="p-3 space-y-2.5 bg-gradient-to-br from-rose-500/[0.06] via-[var(--card)] to-teal-500/[0.06]">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-rose-500/15 border border-rose-400/40 text-rose-600 dark:text-rose-300 flex items-center justify-center shrink-0">
                  <Radio className="w-4 h-4 animate-pulse" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-extrabold text-[var(--tx)] tabular-nums">
                    录音中 · {formatRecordingTimer(elapsedMs)}
                  </div>
                  <div className="text-[10.5px] text-[var(--tx2)] truncate">
                    {liveCaption
                      ? `「${liveCaption}」`
                      : '请自然说出需求，AI 将同步感知您的语气'}
                  </div>
                </div>
              </div>

              <div
                aria-hidden="true"
                className="flex items-center gap-[3px] h-7 px-2 rounded-xl bg-[var(--bg)] border border-[var(--line2)] shrink-0"
              >
                {waveBars.map((level, idx) => (
                  <span
                    key={idx}
                    style={{ height: `${Math.round(level * 22)}px` }}
                    className="w-[3px] rounded-full bg-gradient-to-t from-[var(--pri-d)] to-rose-500 transition-[height] duration-75"
                  />
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => stopRecordingAndProcess(true)}
                className="min-h-[34px] px-3 rounded-xl bg-[var(--bg)] border border-[var(--line)] text-[11px] font-bold text-[var(--tx2)] hover:text-[var(--tx)] cursor-pointer"
              >
                取消
              </button>
              <button
                type="button"
                onClick={() => stopRecordingAndProcess(false)}
                className="flex-1 min-h-[34px] px-3 rounded-xl bg-[var(--acc)] text-white text-[11.5px] font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer shadow-xs active:scale-[0.98] transition-transform"
              >
                <Square className="w-3 h-3 fill-current" />
                <span>说完提交 · AI 识别语气并执行</span>
              </button>
            </div>
          </div>
        )}

        {/* AI 音频解析中 */}
        {!isRecording && isProcessing && (
          <div className="px-3.5 py-3 flex items-center gap-2.5">
            <Activity className="w-4 h-4 text-[var(--pri-d)] dark:text-[var(--pri)] animate-pulse shrink-0" />
            <div className="text-[11.5px] font-semibold text-[var(--tx2)]">
              正在识别语音原文、判断您当前的语气情绪并执行管家指令...
            </div>
          </div>
        )}

        {/* 最新 AI 用户语气识别结果 + 声控直达反馈 */}
        {!isRecording && !isProcessing && latestTone && toneMeta && (
          <div className={`p-3 space-y-2 border-b border-[var(--line2)] ${toneMeta.cardClass}`}>
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-1.5 flex-wrap">
                <UserVoiceToneBadge analysis={latestTone} />
                {latestTone.speechTraits.map((trait) => (
                  <span
                    key={trait}
                    className="px-1.5 py-0.5 rounded-md bg-[var(--card)] border border-[var(--line2)] text-[9.5px] font-bold text-[var(--tx2)]"
                  >
                    {trait}
                  </span>
                ))}
              </div>
              {onClearToneBanner && (
                <button
                  type="button"
                  onClick={onClearToneBanner}
                  aria-label="清除语气提示"
                  className="text-[10px] font-semibold text-[var(--tx3)] hover:text-[var(--tx)] cursor-pointer shrink-0"
                >
                  收起
                </button>
              )}
            </div>

            {latestTranscript && (
              <div className="flex items-center gap-1.5 text-[11px] text-[var(--tx)] font-semibold">
                <Volume2 className="w-3.5 h-3.5 text-[var(--tx3)] shrink-0" />
                <span className="truncate">“{latestTranscript}”</span>
              </div>
            )}

            <p className="text-[11px] text-[var(--tx2)] leading-snug">
              {latestTone.toneSummary}
            </p>

            {latestCommand && latestCommand.commandType !== 'chat_only' && (
              <VoiceCommandExecutionChip command={latestCommand} />
            )}
          </div>
        )}

        {/* 麦克风权限或硬件异常提示 */}
        {!isRecording && !isProcessing && micError && (
          <div className="px-3 py-2 bg-rose-500/8 border-b border-rose-400/25 flex items-center justify-between gap-2 text-[11px] text-rose-700 dark:text-rose-200">
            <div className="flex items-center gap-1.5 min-w-0">
              <MicOff className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{micError}</span>
            </div>
            <button
              type="button"
              onClick={() => void startRecording()}
              className="px-2 py-0.5 rounded-lg bg-rose-600 text-white text-[10px] font-bold shrink-0 cursor-pointer"
            >
              重试授权
            </button>
          </div>
        )}

        {/* 待命状态下的声控快捷控制面板与示例指令 */}
        {!isRecording && !isProcessing && isOpen && (
          <div className="p-3 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="text-[11px] text-[var(--tx2)]">
                点击右侧麦克风直接说话，例如预约接驳、出示核销码或切换工单：
              </div>
              <button
                type="button"
                onClick={() => void startRecording()}
                className="min-h-[34px] px-3 rounded-xl bg-[var(--acc)] text-white text-[11px] font-extrabold inline-flex items-center gap-1.5 shrink-0 cursor-pointer active:scale-95 transition-transform shadow-xs"
              >
                <Mic className="w-3.5 h-3.5" />
                <span>开始说话</span>
              </button>
            </div>

            {onQuickVoicePrompt && (
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-0.5">
                {VOICE_EXAMPLE_COMMANDS.map((cmd) => (
                  <button
                    key={cmd}
                    type="button"
                    onClick={() => onQuickVoicePrompt(cmd)}
                    className="min-h-[26px] px-2.5 py-0.5 rounded-full bg-[var(--bg)] border border-[var(--line)] text-[10.5px] font-semibold text-[var(--tx2)] hover:text-[var(--pri-d)] dark:hover:text-[var(--pri)] hover:border-[var(--pri)]/45 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    “{cmd}”
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </motion.div>
    </AnimatePresence>
  );
};

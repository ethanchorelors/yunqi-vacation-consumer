import type { ButlerReplyEmotion } from './resort';

export type { ButlerReplyEmotion };

export type ButlerAiCapability = 'recommend' | 'query' | 'action' | 'advice';

export interface ButlerAiActionCard {
  type:
    | 'verify_step'
    | 'open_qr'
    | 'view_order'
    | 'view_package'
    | 'open_invoice'
    | 'dispatch_service';
  title: string;
  description: string;
  actionLabel: string;
  orderId?: string;
  stepId?: string;
  stepTitle?: string;
  packageId?: string;
  serviceCategory?: string;
  serviceNote?: string;
}

export interface ButlerAiRecommendationItem {
  packageId?: string;
  title: string;
  destination: string;
  price: number;
  badge: string;
  reason: string;
}

export type UserVoiceTone =
  | 'calm'
  | 'happy'
  | 'excited'
  | 'urgent'
  | 'anxious'
  | 'tired'
  | 'confused'
  | 'playful'
  | 'dissatisfied';

export interface ButlerVoiceToneAnalysis {
  tone: UserVoiceTone;
  toneLabel: string;
  confidence: number;
  valence: 'positive' | 'neutral' | 'urgent' | 'distressed';
  speechTraits: string[];
  toneSummary: string;
}

export type ButlerVoiceCommandType =
  | 'dispatch_service'
  | 'verify_step'
  | 'open_qr'
  | 'open_invoice'
  | 'view_order'
  | 'view_package'
  | 'switch_tab'
  | 'open_ar_vision'
  | 'reply_ticket'
  | 'filter_capability'
  | 'chat_only';

export interface ButlerVoiceControlCommand {
  commandType: ButlerVoiceCommandType;
  controlSummary: string;
  targetTab?: 'ai' | 'dispatch' | 'tickets';
  capabilityFilter?: ButlerAiCapability | 'all';
  orderId?: string;
  stepId?: string;
  stepTitle?: string;
  packageId?: string;
  serviceCategory?:
    | 'shuttle'
    | 'luggage'
    | 'dining'
    | 'photo'
    | 'special'
    | 'consult';
  serviceTitle?: string;
  serviceNote?: string;
  scheduledTime?: string;
  ticketReplyText?: string;
  autoExecuted?: boolean;
}

export interface ButlerAiChatMessage {
  id: string;
  sender: 'user' | 'butler';
  text: string;
  createdAt: string;
  capability?: ButlerAiCapability;
  capabilityLabel?: string;
  emotion?: ButlerReplyEmotion;
  emotionLabel?: string;
  actionCard?: ButlerAiActionCard;
  recommendations?: ButlerAiRecommendationItem[];
  suggestedQuestions?: string[];
  actionExecuted?: boolean;
  isVoiceInput?: boolean;
  voiceDurationMs?: number;
  voiceTone?: ButlerVoiceToneAnalysis;
  voiceCommand?: ButlerVoiceControlCommand;
}

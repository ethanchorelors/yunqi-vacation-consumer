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
}

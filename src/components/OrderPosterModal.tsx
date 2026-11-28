import React from 'react';
import { BookingOrder, ThemeKey } from '../types/resort';
import { PosterShareModal } from './PosterShareModal';

interface OrderPosterModalProps {
  order: BookingOrder;
  appliedTheme: ThemeKey;
  onNotify: (msg: string, tone?: 'default' | 'warning') => void;
  onClose: () => void;
}

export const OrderPosterModal: React.FC<OrderPosterModalProps> = (props) => (
  <PosterShareModal mode="order" {...props} />
);

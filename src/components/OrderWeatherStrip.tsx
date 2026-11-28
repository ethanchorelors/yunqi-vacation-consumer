import React from 'react';
import { BookingOrder, ItineraryStep } from '../types/resort';
import { ItineraryLocale } from '../utils/itineraryI18n';
import { PreTripPrepHub } from './PreTripPrepHub';

interface OrderWeatherStripProps {
  order: BookingOrder;
  isOnline: boolean;
  powerSavingMode?: boolean;
  locale?: ItineraryLocale;
  onRequestReschedule?: (step: ItineraryStep) => void;
  onOpenRefundModal?: () => void;
}

export const OrderWeatherStrip: React.FC<OrderWeatherStripProps> = ({
  order,
  isOnline,
  powerSavingMode = false,
  locale = 'zh',
  onRequestReschedule,
  onOpenRefundModal,
}) => (
  <PreTripPrepHub
    mode="order"
    order={order}
    isOnline={isOnline}
    powerSavingMode={powerSavingMode}
    locale={locale}
    onRequestReschedule={onRequestReschedule}
    onOpenRefundModal={onOpenRefundModal}
  />
);

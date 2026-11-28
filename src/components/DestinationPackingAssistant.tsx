import React from 'react';
import { PackageItem } from '../types/resort';
import { PreTripPrepHub } from './PreTripPrepHub';

interface DestinationPackingAssistantProps {
  pkg: PackageItem;
  checkInDate: string;
  isOnline: boolean;
}

export const DestinationPackingAssistant: React.FC<
  DestinationPackingAssistantProps
> = ({ pkg, checkInDate, isOnline }) => (
  <PreTripPrepHub
    mode="preview"
    pkg={pkg}
    checkInDate={checkInDate}
    isOnline={isOnline}
  />
);

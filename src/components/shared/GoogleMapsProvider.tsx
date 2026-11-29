import React from 'react';
import { APIProvider } from '@vis.gl/react-google-maps';
import { MapPin, Navigation, WifiOff } from 'lucide-react';
import { Lang } from '../../types/store';
import { STORE_INFO } from '../../data/storeConfig';
import {
  buildGoogleMapsDirectionsUrl,
  formatCoordinatePair,
  hasConfiguredMapsApiKey,
  sanitizeCoordinates,
} from '../../utils/mapsLogic';

export function getGoogleMapsApiKey(): string {
  return (import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '').trim();
}

interface GoogleMapsProviderProps {
  lang: Lang;
  isOnline?: boolean;
  fallbackLat: number;
  fallbackLng: number;
  fallbackHeightClass?: string;
  children: React.ReactNode;
}

/**
 * Shared Google Maps Platform <APIProvider> wrapper configured with India locale/region (CF10)
 * and the modern 'marker' library for AdvancedMarkerElement.
 * Renders an informative offline / missing-key fallback without crashing when offline.
 */
export const GoogleMapsProvider: React.FC<GoogleMapsProviderProps> = ({
  lang,
  isOnline = true,
  fallbackLat,
  fallbackLng,
  fallbackHeightClass = 'h-[300px]',
  children,
}) => {
  const apiKey = getGoogleMapsApiKey();
  const keyReady = hasConfiguredMapsApiKey(apiKey);
  const safeCoords = sanitizeCoordinates(fallbackLat, fallbackLng);
  const directionsUrl = buildGoogleMapsDirectionsUrl(safeCoords.lat, safeCoords.lng);

  if (!keyReady || !isOnline) {
    return (
      <div
        data-testid="google-maps-fallback"
        className={`w-full ${fallbackHeightClass} bg-[#F0FDF4] flex flex-col items-center justify-center p-6 text-center gap-3 border-y border-emerald-100`}
      >
        <div className="w-11 h-11 rounded-2xl bg-emerald-100 text-[#15803D] flex items-center justify-center">
          {!isOnline ? <WifiOff className="w-5 h-5" /> : <MapPin className="w-5 h-5" />}
        </div>
        <div className="max-w-sm space-y-1">
          <div className="text-sm font-extrabold text-[#14532D]">
            {!isOnline
              ? lang === 'bn'
                ? 'অফলাইন মোডে লাইভ Google Maps উপলব্ধ নয়'
                : 'Live Google Maps Unavailable Offline'
              : lang === 'bn'
                ? 'Google Maps API Key যুক্ত করা হয়নি'
                : 'Google Maps API Key Not Yet Loaded'}
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">
            {STORE_INFO.name} · {STORE_INFO.location}
          </p>
          <p className="font-mono text-[11px] font-semibold text-[#15803D]">
            {formatCoordinatePair(safeCoords.lat, safeCoords.lng)}
          </p>
        </div>
        <a
          href={directionsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#15803D] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#14532D] transition-colors"
        >
          <Navigation className="w-3.5 h-3.5" />
          <span>{lang === 'bn' ? 'Google Maps-এ খুলুন' : 'Open in Google Maps'}</span>
        </a>
      </div>
    );
  }

  return (
    <APIProvider
      apiKey={apiKey}
      libraries={['marker']}
      language={lang === 'bn' ? 'bn' : 'en'}
      region="IN"
    >
      {children}
    </APIProvider>
  );
};

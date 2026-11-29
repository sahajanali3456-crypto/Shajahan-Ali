import React, { useEffect, useState } from 'react';
import {
  AdvancedMarker,
  Circle,
  InfoWindow,
  Map as GoogleMap,
  useAdvancedMarkerRef,
  useMap,
} from '@vis.gl/react-google-maps';
import { Crosshair, MapPin, Store } from 'lucide-react';
import { Lang } from '../../types/store';
import {
  DeliveryRiderOperationsSummary,
  formatRelativeUpdatedTime,
} from '../../utils/operationsLogic';
import {
  computeDeliveryRadiusMeters,
  computeMapZoomForRadiusKm,
  formatCoordinatePair,
  GMP_ATTRIBUTION_IDS,
  GMP_DEFAULT_MAP_ID,
  LatLngPoint,
  sanitizeCoordinates,
} from '../../utils/mapsLogic';
import { GoogleMapsProvider } from '../shared/GoogleMapsProvider';

interface LiveRiderMapProps {
  riders: DeliveryRiderOperationsSummary[];
  storeLat: number;
  storeLng: number;
  deliveryRadiusKm: number;
  focusedRiderId: string | null;
  onClearFocus: () => void;
  lang: Lang;
  nowMs: number;
}

interface RiderMarkerItemProps {
  rider: DeliveryRiderOperationsSummary;
  isFocused: boolean;
  isSelected: boolean;
  onSelect: (riderId: string) => void;
  onClose: () => void;
  lang: Lang;
  nowMs: number;
}

const RiderMarkerItem: React.FC<RiderMarkerItemProps> = ({
  rider,
  isFocused,
  isSelected,
  onSelect,
  onClose,
  lang,
  nowMs,
}) => {
  const [markerRef, marker] = useAdvancedMarkerRef();

  if (rider.lat === null || rider.lng === null) return null;

  const position: LatLngPoint = { lat: rider.lat, lng: rider.lng };
  const shortName = rider.name.split(' ')[0] || rider.name;
  const relTime = formatRelativeUpdatedTime(rider.lastUpdated, lang, nowMs);
  const statusLabel = rider.dutyOn
    ? lang === 'bn'
      ? 'ডিউটি চালু (ON)'
      : 'ON Duty'
    : lang === 'bn'
      ? 'ডিউটি বন্ধ (OFF)'
      : 'OFF Duty';

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={position}
        title={rider.name}
        zIndex={isFocused || isSelected ? 60 : rider.dutyOn ? 45 : 35}
        onClick={() => onSelect(rider.id)}
      >
        <div
          data-rider-pin={rider.id}
          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold text-white shadow-md whitespace-nowrap cursor-pointer border-2 transition-transform ${
            rider.dutyOn ? 'bg-[#15803D]' : 'bg-slate-500'
          } ${isFocused ? 'border-yellow-400 scale-105' : 'border-white'}`}
        >
          <span
            className={`w-2 h-2 rounded-full inline-block ${
              rider.dutyOn ? 'bg-emerald-300' : 'bg-slate-300'
            }`}
          />
          <span>{shortName}</span>
        </div>
      </AdvancedMarker>

      {isSelected && marker && (
        <InfoWindow anchor={marker} maxWidth={230} onCloseClick={onClose}>
          <div className="p-1 text-xs space-y-1 min-w-[175px]">
            <div className="font-extrabold text-slate-900">{rider.name}</div>
            <div
              className={`text-[11px] font-bold ${
                rider.dutyOn ? 'text-[#15803D]' : 'text-slate-500'
              }`}
            >
              {statusLabel} · {rider.activeOrders.length}{' '}
              {lang === 'bn' ? 'সক্রিয় অর্ডার' : 'active'}
            </div>
            <div className="font-mono text-[11px] text-slate-700">
              {rider.lat.toFixed(6)}, {rider.lng.toFixed(6)}
            </div>
            <div className="text-[11px] text-slate-500">{relTime}</div>
            {rider.googleMapsUrl && (
              <a
                href={rider.googleMapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-block pt-1 text-[#15803D] font-bold underline"
              >
                {lang === 'bn' ? 'Google Maps-এ দেখুন ↗' : 'Open in Google Maps ↗'}
              </a>
            )}
          </div>
        </InfoWindow>
      )}
    </>
  );
};

interface RiderMapInnerProps {
  mapIdKey: string;
  riders: DeliveryRiderOperationsSummary[];
  storeCenter: LatLngPoint;
  deliveryRadiusKm: number;
  radiusMeters: number;
  defaultZoom: number;
  focusedRiderId: string | null;
  recenterNonce: number;
  lang: Lang;
  nowMs: number;
}

const RiderMapInner: React.FC<RiderMapInnerProps> = ({
  mapIdKey,
  riders,
  storeCenter,
  deliveryRadiusKm,
  radiusMeters,
  defaultZoom,
  focusedRiderId,
  recenterNonce,
  lang,
  nowMs,
}) => {
  const map = useMap(mapIdKey);
  const [storeMarkerRef, storeMarker] = useAdvancedMarkerRef();
  const [storeInfoOpen, setStoreInfoOpen] = useState(false);
  const [selectedRiderId, setSelectedRiderId] = useState<string | null>(null);

  // Pan smoothly to focused rider when selected from Operations Dashboard cards
  useEffect(() => {
    if (!focusedRiderId) return;
    const rider = riders.find((r) => r.id === focusedRiderId);
    if (!rider || rider.lat === null || rider.lng === null) return;
    setStoreInfoOpen(false);
    setSelectedRiderId(rider.id);
    if (map) {
      map.panTo({ lat: rider.lat, lng: rider.lng });
      map.setZoom(15);
    }
  }, [focusedRiderId, map, riders]);

  // Recenter smoothly on Jathigram store
  useEffect(() => {
    if (!map || recenterNonce === 0) return;
    setSelectedRiderId(null);
    map.panTo(storeCenter);
    map.setZoom(defaultZoom);
  }, [defaultZoom, map, recenterNonce, storeCenter]);

  return (
    <>
      <Circle
        center={storeCenter}
        radius={radiusMeters}
        strokeColor="#15803D"
        strokeOpacity={0.8}
        strokeWeight={2}
        fillColor="#15803D"
        fillOpacity={0.07}
      />

      <AdvancedMarker
        ref={storeMarkerRef}
        position={storeCenter}
        title="SHAJAHAN MINI SUPER STORE"
        zIndex={25}
        onClick={() => {
          setSelectedRiderId(null);
          setStoreInfoOpen((prev) => !prev);
        }}
      >
        <div
          data-testid="ops-store-pin"
          className="inline-flex items-center gap-1 rounded-lg bg-[#14532D] text-white font-extrabold text-[11px] px-2.5 py-1 border-2 border-white shadow-md whitespace-nowrap cursor-pointer"
        >
          <Store className="w-3 h-3 text-emerald-300 shrink-0" />
          <span>STORE</span>
        </div>
      </AdvancedMarker>

      {storeInfoOpen && storeMarker && (
        <InfoWindow
          anchor={storeMarker}
          maxWidth={240}
          onCloseClick={() => setStoreInfoOpen(false)}
        >
          <div className="p-1 text-xs space-y-1">
            <div className="font-extrabold text-[#14532D]">SHAJAHAN MINI SUPER STORE</div>
            <div className="text-slate-600">
              Jathigram, West Bengal · {deliveryRadiusKm} km Zone
            </div>
            <div className="font-mono text-[11px] text-[#15803D]">
              {formatCoordinatePair(storeCenter.lat, storeCenter.lng)}
            </div>
          </div>
        </InfoWindow>
      )}

      {riders.map((rider) => (
        <RiderMarkerItem
          key={rider.id}
          rider={rider}
          isFocused={focusedRiderId === rider.id}
          isSelected={selectedRiderId === rider.id}
          onSelect={(id) => {
            setStoreInfoOpen(false);
            setSelectedRiderId((prev) => (prev === id ? null : id));
          }}
          onClose={() => setSelectedRiderId(null)}
          lang={lang}
          nowMs={nowMs}
        />
      ))}
    </>
  );
};

export const LiveRiderMap: React.FC<LiveRiderMapProps> = ({
  riders,
  storeLat,
  storeLng,
  deliveryRadiusKm,
  focusedRiderId,
  onClearFocus,
  lang,
  nowMs,
}) => {
  const [recenterNonce, setRecenterNonce] = useState(0);
  const storeCenter = sanitizeCoordinates(storeLat, storeLng);
  const radiusMeters = computeDeliveryRadiusMeters(deliveryRadiusKm);
  // Zoom 14 separates nearby Jathigram riders cleanly while keeping the delivery zone clear
  const defaultZoom = Math.max(14, computeMapZoomForRadiusKm(deliveryRadiusKm));
  const ridersWithCoords = riders.filter((r) => r.lat !== null && r.lng !== null);
  const mapIdKey = 'ops-live-rider-google-map';

  const handleRecenterStore = () => {
    onClearFocus();
    setRecenterNonce((n) => n + 1);
  };

  return (
    <div
      className="rounded-2xl bg-white border border-slate-200 overflow-hidden"
      data-testid="ops-live-rider-map-card"
    >
      <div className="px-4 py-3 border-b border-slate-100 bg-[#F0FDF4]/60 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <MapPin className="w-4 h-4 text-[#15803D] shrink-0" />
          <div className="min-w-0">
            <h3 className="text-sm font-extrabold text-[#14532D] truncate">
              {lang === 'bn'
                ? 'লাইভ ডেলিভারি রাইডার ম্যাপ — Google Maps (জাঠিগ্রাম)'
                : 'Live Delivery Rider Map — Google Maps (Jathigram)'}
            </h3>
            <p className="text-[11px] text-slate-600">
              {lang === 'bn'
                ? `${ridersWithCoords.length} জন রাইডার ম্যাপে পিন করা আছে · ${deliveryRadiusKm} কিমি ডেলিভারি এলাকা`
                : `${ridersWithCoords.length} rider(s) pinned live · ${deliveryRadiusKm} km delivery radius`}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleRecenterStore}
          data-testid="ops-map-recenter-btn"
          className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-white px-2.5 py-1.5 text-xs font-bold text-[#14532D] hover:bg-[#F0FDF4] transition-colors"
        >
          <Crosshair className="w-3.5 h-3.5 text-[#15803D]" />
          <span>{lang === 'bn' ? 'জাঠিগ্রাম কেন্দ্র' : 'Center Jathigram'}</span>
        </button>
      </div>

      <GoogleMapsProvider
        lang={lang}
        fallbackLat={storeCenter.lat}
        fallbackLng={storeCenter.lng}
        fallbackHeightClass="h-[300px] sm:h-[350px]"
      >
        <div
          data-testid="ops-google-map"
          className="w-full h-[300px] sm:h-[350px] bg-[#F0FDF4] relative z-0"
        >
          <GoogleMap
            id={mapIdKey}
            mapId={GMP_DEFAULT_MAP_ID}
            internalUsageAttributionIds={GMP_ATTRIBUTION_IDS}
            defaultCenter={storeCenter}
            defaultZoom={defaultZoom}
            gestureHandling="cooperative"
            mapTypeControl={true}
            streetViewControl={false}
            fullscreenControl={true}
            className="w-full h-full"
          >
            <RiderMapInner
              mapIdKey={mapIdKey}
              riders={riders}
              storeCenter={storeCenter}
              deliveryRadiusKm={deliveryRadiusKm}
              radiusMeters={radiusMeters}
              defaultZoom={defaultZoom}
              focusedRiderId={focusedRiderId}
              recenterNonce={recenterNonce}
              lang={lang}
              nowMs={nowMs}
            />
          </GoogleMap>
        </div>
      </GoogleMapsProvider>

      <div className="px-4 py-2.5 border-t border-slate-100 bg-white flex flex-wrap items-center gap-x-5 gap-y-1.5 text-[11px] font-semibold text-slate-600">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-sm bg-[#14532D] inline-block" />
          <span>{lang === 'bn' ? 'দোকান (জাঠিগ্রাম)' : 'Store (Jathigram)'}</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[#15803D] inline-block" />
          <span>{lang === 'bn' ? 'সক্রিয় রাইডার (ON)' : 'Active Rider (ON Duty)'}</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-slate-500 inline-block" />
          <span>{lang === 'bn' ? 'অফলাইন রাইডার (OFF)' : 'Offline Rider (OFF Duty)'}</span>
        </span>
        <span className="ml-auto font-mono text-[11px] text-slate-500">
          {storeCenter.lat.toFixed(4)}, {storeCenter.lng.toFixed(4)}
        </span>
      </div>
    </div>
  );
};

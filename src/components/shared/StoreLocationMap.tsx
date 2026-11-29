import React, { useEffect, useState } from 'react';
import {
  AdvancedMarker,
  Circle,
  InfoWindow,
  Map as GoogleMap,
  useAdvancedMarkerRef,
  useMap,
} from '@vis.gl/react-google-maps';
import { Crosshair, MapPin, Navigation, Store } from 'lucide-react';
import { Lang } from '../../types/store';
import { STORE_INFO } from '../../data/storeConfig';
import {
  buildGoogleMapsDirectionsUrl,
  computeDeliveryRadiusMeters,
  computeMapZoomForRadiusKm,
  formatCoordinatePair,
  GMP_ATTRIBUTION_IDS,
  GMP_DEFAULT_MAP_ID,
  LatLngPoint,
  sanitizeCoordinates,
} from '../../utils/mapsLogic';
import { formatRadiusLabel, toBengaliDigits } from '../../utils/storeLogic';
import { GoogleMapsProvider } from './GoogleMapsProvider';

interface StoreLocationMapProps {
  storeLat: number;
  storeLng: number;
  deliveryRadiusKm: number;
  lang: Lang;
  isOnline?: boolean;
  customerPoint?: LatLngPoint | null;
  customerDistanceKm?: number | null;
  withinRadius?: boolean | null;
  compact?: boolean;
  testId?: string;
}

interface StoreMapInnerProps {
  mapIdKey: string;
  storeCenter: LatLngPoint;
  radiusMeters: number;
  deliveryRadiusKm: number;
  defaultZoom: number;
  lang: Lang;
  customerPoint?: LatLngPoint | null;
  customerDistanceKm?: number | null;
  withinRadius?: boolean | null;
  recenterNonce: number;
}

const StoreMapInner: React.FC<StoreMapInnerProps> = ({
  mapIdKey,
  storeCenter,
  radiusMeters,
  deliveryRadiusKm,
  defaultZoom,
  lang,
  customerPoint,
  customerDistanceKm,
  withinRadius,
  recenterNonce,
}) => {
  const map = useMap(mapIdKey);
  const [storeMarkerRef, storeMarker] = useAdvancedMarkerRef();
  const [customerMarkerRef, customerMarker] = useAdvancedMarkerRef();
  const [storeInfoOpen, setStoreInfoOpen] = useState(false);
  const [customerInfoOpen, setCustomerInfoOpen] = useState(false);

  const directionsUrl = buildGoogleMapsDirectionsUrl(
    storeCenter.lat,
    storeCenter.lng,
    customerPoint || undefined
  );

  // Recenter smoothly when user clicks Center Store button
  useEffect(() => {
    if (!map || recenterNonce === 0) return;
    map.panTo(storeCenter);
    map.setZoom(defaultZoom);
  }, [defaultZoom, map, recenterNonce, storeCenter]);

  // Fit bounds cleanly when customer GPS coordinates are acquired (POJO bounds literal per CF6)
  useEffect(() => {
    if (!map || !customerPoint) return;
    const north = Math.max(storeCenter.lat, customerPoint.lat);
    const south = Math.min(storeCenter.lat, customerPoint.lat);
    const east = Math.max(storeCenter.lng, customerPoint.lng);
    const west = Math.min(storeCenter.lng, customerPoint.lng);
    if (north === south && east === west) {
      map.panTo(customerPoint);
      map.setZoom(15);
    } else {
      map.fitBounds({ north, south, east, west }, 56);
    }
    setCustomerInfoOpen(true);
  }, [customerPoint, map, storeCenter]);

  return (
    <>
      <Circle
        center={storeCenter}
        radius={radiusMeters}
        strokeColor="#15803D"
        strokeOpacity={0.85}
        strokeWeight={2}
        fillColor="#15803D"
        fillOpacity={0.08}
      />

      <AdvancedMarker
        ref={storeMarkerRef}
        position={storeCenter}
        title={STORE_INFO.name}
        onClick={() => {
          setCustomerInfoOpen(false);
          setStoreInfoOpen((prev) => !prev);
        }}
      >
        <div
          data-testid="gmp-store-marker"
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#14532D] text-white px-2.5 py-1.5 text-[11px] font-extrabold border-2 border-white shadow-lg whitespace-nowrap cursor-pointer"
        >
          <Store className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
          <span>{lang === 'bn' ? 'দোকান (জাঠিগ্রাম)' : 'SHAJAHAN STORE'}</span>
        </div>
      </AdvancedMarker>

      {storeInfoOpen && storeMarker && (
        <InfoWindow
          anchor={storeMarker}
          maxWidth={260}
          onCloseClick={() => setStoreInfoOpen(false)}
        >
          <div className="p-1 text-xs space-y-1.5">
            <div className="font-extrabold text-[#14532D]">{STORE_INFO.name}</div>
            <div className="text-slate-600">{STORE_INFO.location}</div>
            <div className="text-[11px] font-semibold text-[#15803D]">
              {lang === 'bn'
                ? `${formatRadiusLabel(deliveryRadiusKm, 'bn')} কিমি ফাস্ট হোম ডেলিভারি জোন`
                : `${formatRadiusLabel(deliveryRadiusKm, 'en')} km Fast Home Delivery Zone`}
            </div>
            <div className="font-mono text-[11px] text-slate-500">
              {formatCoordinatePair(storeCenter.lat, storeCenter.lng)}
            </div>
            <a
              href={directionsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[#15803D] font-bold underline pt-0.5"
            >
              <span>{lang === 'bn' ? 'দিকনির্দেশনা দেখুন ↗' : 'Get Directions ↗'}</span>
            </a>
          </div>
        </InfoWindow>
      )}

      {customerPoint && (
        <>
          <AdvancedMarker
            ref={customerMarkerRef}
            position={customerPoint}
            title={lang === 'bn' ? 'আপনার অবস্থান' : 'Your Location'}
            onClick={() => {
              setStoreInfoOpen(false);
              setCustomerInfoOpen((prev) => !prev);
            }}
          >
            <div
              data-testid="gmp-customer-marker"
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold text-white border-2 border-white shadow-lg whitespace-nowrap cursor-pointer ${
                withinRadius === false ? 'bg-amber-600' : 'bg-blue-600'
              }`}
            >
              <span className="w-2 h-2 rounded-full bg-white inline-block" />
              <span>{lang === 'bn' ? 'আপনি' : 'You'}</span>
            </div>
          </AdvancedMarker>

          {customerInfoOpen && customerMarker && (
            <InfoWindow
              anchor={customerMarker}
              maxWidth={240}
              onCloseClick={() => setCustomerInfoOpen(false)}
            >
              <div className="p-1 text-xs space-y-1">
                <div className="font-extrabold text-slate-900">
                  {lang === 'bn' ? 'আপনার GPS অবস্থান' : 'Your GPS Location'}
                </div>
                {typeof customerDistanceKm === 'number' && (
                  <div
                    className={`text-[11px] font-bold ${
                      withinRadius === false ? 'text-amber-700' : 'text-[#15803D]'
                    }`}
                  >
                    {lang === 'bn'
                      ? `দোকান থেকে দূরত্ব: ${toBengaliDigits(customerDistanceKm)} কিমি`
                      : `${customerDistanceKm} km from store`}
                  </div>
                )}
                <div className="font-mono text-[11px] text-slate-500">
                  {formatCoordinatePair(customerPoint.lat, customerPoint.lng)}
                </div>
              </div>
            </InfoWindow>
          )}
        </>
      )}
    </>
  );
};

export const StoreLocationMap: React.FC<StoreLocationMapProps> = ({
  storeLat,
  storeLng,
  deliveryRadiusKm,
  lang,
  isOnline = true,
  customerPoint = null,
  customerDistanceKm = null,
  withinRadius = null,
  compact = false,
  testId = 'store-location-google-map',
}) => {
  const [recenterNonce, setRecenterNonce] = useState(0);
  const storeCenter = sanitizeCoordinates(storeLat, storeLng);
  const radiusMeters = computeDeliveryRadiusMeters(deliveryRadiusKm);
  const defaultZoom = computeMapZoomForRadiusKm(deliveryRadiusKm);
  const directionsUrl = buildGoogleMapsDirectionsUrl(
    storeCenter.lat,
    storeCenter.lng,
    customerPoint || undefined
  );
  const mapIdKey = compact ? 'checkout-store-map' : 'contact-store-map';
  const heightClass = compact ? 'h-[230px] sm:h-[260px]' : 'h-[320px] sm:h-[380px]';

  return (
    <div
      data-testid={testId}
      className="rounded-2xl bg-white border border-slate-200 overflow-hidden"
    >
      <div className="px-4 py-3 border-b border-slate-100 bg-[#F0FDF4]/70 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <MapPin className="w-4 h-4 text-[#15803D] shrink-0" />
          <div className="min-w-0">
            <h3 className="text-sm font-extrabold text-[#14532D] truncate">
              {lang === 'bn'
                ? `দোকানের অবস্থান ও ${formatRadiusLabel(deliveryRadiusKm, 'bn')} কিমি ডেলিভারি এলাকা`
                : `Store Location & ${formatRadiusLabel(deliveryRadiusKm, 'en')} km Delivery Zone`}
            </h3>
            <p className="text-[11px] text-slate-600 truncate">
              {STORE_INFO.name} · {STORE_INFO.location}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setRecenterNonce((n) => n + 1)}
            data-testid={`${testId}-recenter-btn`}
            className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-white px-2.5 py-1.5 text-xs font-bold text-[#14532D] hover:bg-[#F0FDF4] transition-colors"
          >
            <Crosshair className="w-3.5 h-3.5 text-[#15803D]" />
            <span>{lang === 'bn' ? 'জাঠিগ্রাম কেন্দ্র' : 'Center Store'}</span>
          </button>
          <a
            href={directionsUrl}
            target="_blank"
            rel="noopener noreferrer"
            data-testid={`${testId}-directions-link`}
            className="inline-flex items-center gap-1 rounded-lg bg-[#15803D] px-2.5 py-1.5 text-xs font-bold text-white hover:bg-[#14532D] transition-colors"
          >
            <Navigation className="w-3.5 h-3.5" />
            <span>{lang === 'bn' ? 'দিকনির্দেশনা' : 'Directions'}</span>
          </a>
        </div>
      </div>

      <GoogleMapsProvider
        lang={lang}
        isOnline={isOnline}
        fallbackLat={storeCenter.lat}
        fallbackLng={storeCenter.lng}
        fallbackHeightClass={heightClass}
      >
        <div className={`w-full ${heightClass} relative`} data-testid={`${testId}-canvas`}>
          <GoogleMap
            id={mapIdKey}
            mapId={GMP_DEFAULT_MAP_ID}
            internalUsageAttributionIds={GMP_ATTRIBUTION_IDS}
            defaultCenter={storeCenter}
            defaultZoom={defaultZoom}
            gestureHandling="cooperative"
            mapTypeControl={!compact}
            streetViewControl={false}
            fullscreenControl={!compact}
            className="w-full h-full"
          >
            <StoreMapInner
              mapIdKey={mapIdKey}
              storeCenter={storeCenter}
              radiusMeters={radiusMeters}
              deliveryRadiusKm={deliveryRadiusKm}
              defaultZoom={defaultZoom}
              lang={lang}
              customerPoint={customerPoint}
              customerDistanceKm={customerDistanceKm}
              withinRadius={withinRadius}
              recenterNonce={recenterNonce}
            />
          </GoogleMap>
        </div>
      </GoogleMapsProvider>

      <div className="px-4 py-2 border-t border-slate-100 bg-white flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-semibold text-slate-600">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-sm bg-[#14532D] inline-block" />
          <span>{lang === 'bn' ? 'দোকান (জাঠিগ্রাম)' : 'Store (Jathigram)'}</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full border-2 border-[#15803D] bg-[#15803D]/20 inline-block" />
          <span>
            {lang === 'bn'
              ? `${formatRadiusLabel(deliveryRadiusKm, 'bn')} কিমি ডেলিভারি জোন`
              : `${formatRadiusLabel(deliveryRadiusKm, 'en')} km Delivery Zone`}
          </span>
        </span>
        {customerPoint && (
          <span className="inline-flex items-center gap-1.5">
            <span
              className={`w-2.5 h-2.5 rounded-full inline-block ${
                withinRadius === false ? 'bg-amber-600' : 'bg-blue-600'
              }`}
            />
            <span>{lang === 'bn' ? 'আপনার GPS পিন' : 'Your GPS Pin'}</span>
          </span>
        )}
        <span className="ml-auto font-mono text-[11px] text-slate-500">
          {formatCoordinatePair(storeCenter.lat, storeCenter.lng, 4)}
        </span>
      </div>
    </div>
  );
};

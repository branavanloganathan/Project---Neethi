import React, { useCallback, useEffect, useState } from 'react';
import { APIProvider, AdvancedMarker, InfoWindow, Map as GoogleMap } from '@vis.gl/react-google-maps';
import { LocateFixed, MapPin, Phone, ExternalLink } from 'lucide-react';
import type { Lang } from '../lib/i18n';

interface AttorneyPlace {
  id: string;
  name: string;
  address: string;
  lat: number;
  lng: number;
  phone: string;
  website: string;
  rating?: number | null;
  source: string;
}

interface NearbyAttorneyFinderProps {
  lang: Lang;
  areaName: string;
}

const COLOMBO_DEFAULT = { lat: 6.9271, lng: 79.8612 };

export const NearbyAttorneyFinder: React.FC<NearbyAttorneyFinderProps> = ({ lang, areaName }) => {
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';
  const [center, setCenter] = useState(COLOMBO_DEFAULT);
  const [places, setPlaces] = useState<AttorneyPlace[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [quotaBlocked, setQuotaBlocked] = useState(false);
  const [locationLabel, setLocationLabel] = useState('Colombo / Hulftsdorp (Default)');

  useEffect(() => {
    const onQuota = () => setQuotaBlocked(true);
    window.addEventListener('gmp-quota-exceeded', onQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuota);
  }, []);

  const fetchNearby = useCallback(
    async (lat: number, lng: number) => {
      setLoading(true);
      try {
        const res = await fetch(
          `/api/public/lawyers-nearby?lat=${encodeURIComponent(lat)}&lng=${encodeURIComponent(lng)}&area=${encodeURIComponent(areaName)}`
        );
        if (res.status === 429) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
          setQuotaBlocked(true);
          return;
        }
        const data = (await res.json()) as { places?: AttorneyPlace[] };
        setPlaces(Array.isArray(data.places) ? data.places : []);
      } catch {
        setPlaces([]);
      } finally {
        setLoading(false);
      }
    },
    [areaName]
  );

  useEffect(() => {
    fetchNearby(center.lat, center.lng);
  }, [center.lat, center.lng, fetchNearby]);

  const handleUseMyLocation = () => {
    if (!('geolocation' in navigator)) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const next = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setCenter(next);
        setLocationLabel(`${next.lat.toFixed(3)}, ${next.lng.toFixed(3)}`);
      },
      () => {
        setLocationLabel('GPS permission unavailable — showing Hulftsdorp & District Hubs');
      },
      { enableHighAccuracy: false, timeout: 6000 }
    );
  };

  const selectedPlace = places.find((p) => p.id === selectedId) || null;

  return (
    <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h4 className="text-sm font-bold text-zinc-950 dark:text-white flex items-center gap-2">
            <MapPin className="h-4 w-4 shrink-0" />
            <span>
              {lang === 'si'
                ? 'ආසන්න නීතිඥවරු සහ නීති ආධාර මධ්‍යස්ථාන (GPS)'
                : lang === 'ta'
                  ? 'அருகிலுள்ள வழக்கறிஞர்கள் & சட்ட உதவி நிலையங்கள் (GPS)'
                  : 'Nearby Enrolled Attorneys & Legal Aid Centres (GPS)'}
            </span>
          </h4>
          <p className="text-xs text-zinc-500 mt-0.5">
            Neutral public & BASL/Places directory · No paid referral ranking · {locationLabel}
          </p>
        </div>

        <button
          type="button"
          onClick={handleUseMyLocation}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 dark:border-zinc-700 px-3 py-1.5 text-xs font-semibold hover:bg-zinc-100 dark:hover:bg-zinc-800 whitespace-nowrap shrink-0"
        >
          <LocateFixed className="h-3.5 w-3.5" />
          <span>{loading ? 'Searching...' : 'Use My GPS Location'}</span>
        </button>
      </div>

      {apiKey && !quotaBlocked ? (
        <div className="h-64 w-full overflow-hidden rounded-lg border border-zinc-200 dark:border-zinc-800">
          <APIProvider apiKey={apiKey} language={lang} region="LK">
            <GoogleMap
              center={center}
              defaultZoom={12}
              mapId="DEMO_MAP_ID"
              gestureHandling="cooperative"
              internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
              style={{ width: '100%', height: '100%' }}
            >
              {places.map((p) => (
                <AdvancedMarker
                  key={p.id}
                  position={{ lat: p.lat, lng: p.lng }}
                  title={p.name}
                  onClick={() => setSelectedId(p.id)}
                />
              ))}

              {selectedPlace && (
                <InfoWindow
                  position={{ lat: selectedPlace.lat, lng: selectedPlace.lng }}
                  onCloseClick={() => setSelectedId(null)}
                >
                  <div className="max-w-[220px] text-zinc-950 p-1 space-y-1">
                    <div className="text-xs font-bold">{selectedPlace.name}</div>
                    <div className="text-[11px] text-zinc-600">{selectedPlace.address}</div>
                    {selectedPlace.phone && (
                      <div className="text-[11px] font-mono">{selectedPlace.phone}</div>
                    )}
                  </div>
                </InfoWindow>
              )}
            </GoogleMap>
          </APIProvider>
        </div>
      ) : (
        <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 px-3.5 py-2.5 text-xs text-zinc-600 dark:text-zinc-400">
          {quotaBlocked
            ? 'Interactive map temporarily paused due to Maps demo quota. Verified Sri Lankan Legal Aid & BASL directory below remains active.'
            : 'Showing verified Sri Lankan Legal Aid & BASL registry entries.'}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {places.map((p) => (
          <div
            key={p.id}
            onClick={() => {
              setSelectedId(p.id);
              setCenter({ lat: p.lat, lng: p.lng });
            }}
            className={`cursor-pointer rounded-lg border p-3 transition-colors ${
              selectedId === p.id
                ? 'border-zinc-950 dark:border-white bg-zinc-50 dark:bg-zinc-950'
                : 'border-zinc-200 dark:border-zinc-800 hover:border-zinc-400 dark:hover:border-zinc-700'
            }`}
          >
            <div className="text-xs font-bold text-zinc-950 dark:text-white">{p.name}</div>
            <div className="text-[11px] text-zinc-600 dark:text-zinc-400 mt-1">{p.address}</div>
            <div className="mt-2 flex flex-wrap items-center gap-3 text-[11px] text-zinc-500">
              {p.phone && (
                <span className="inline-flex items-center gap-1 font-mono">
                  <Phone className="h-3 w-3" />
                  {p.phone}
                </span>
              )}
              {p.website && (
                <a
                  href={p.website}
                  target="_blank"
                  rel="noreferrer"
                  onClick={(e) => e.stopPropagation()}
                  className="inline-flex items-center gap-1 underline hover:text-zinc-950 dark:hover:text-white"
                >
                  <span>Website</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

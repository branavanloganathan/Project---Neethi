import React, { useCallback, useEffect, useState } from 'react';
import { APIProvider, AdvancedMarker, InfoWindow, Map as GoogleMap } from '@vis.gl/react-google-maps';
import {
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  LocateFixed,
  Mail,
  MapPin,
  Navigation,
  Phone,
  Scale,
} from 'lucide-react';
import type { Lang } from '../lib/i18n';
import { downloadOfficialDocumentPdf } from '../lib/pdf';

interface AttorneyPlace {
  id: string;
  kind: 'lac_centre' | 'basl_chamber' | 'attorney' | string;
  name: string;
  district: string;
  address: string;
  phone: string;
  email: string;
  website: string;
  specialties: string[];
  specialtyMatch: boolean;
  lat: number;
  lng: number;
  distanceKm: number;
  source: string;
}

interface NearbyAttorneyFinderProps {
  lang: Lang;
  areaSlug: string;
  areaName: string;
  trackingRef?: string;
  shareSummary?: string;
}

const COLOMBO_DEFAULT = { lat: 6.9271, lng: 79.8612 };

export const NearbyAttorneyFinder: React.FC<NearbyAttorneyFinderProps> = ({
  lang,
  areaSlug,
  areaName,
  trackingRef = 'INQUIRY',
  shareSummary = '',
}) => {
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';
  const [center, setCenter] = useState(COLOMBO_DEFAULT);
  const [places, setPlaces] = useState<AttorneyPlace[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [quotaBlocked, setQuotaBlocked] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [locationLabel, setLocationLabel] = useState(
    lang === 'si'
      ? 'කොළඹ / හල්ෆ්ට්ස්ඩෝප් (මූලික)'
      : lang === 'ta'
        ? 'கொழும்பு / ஹல்ஃப்ட்ஸ்டோர்ப் (இயல்புநிலை)'
        : 'Colombo / Hulftsdorp (Default)'
  );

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
          `/api/public/lawyers-nearby?lat=${encodeURIComponent(lat)}&lng=${encodeURIComponent(lng)}&areaSlug=${encodeURIComponent(areaSlug)}&lang=${encodeURIComponent(lang)}`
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
    [areaSlug, lang]
  );

  useEffect(() => {
    fetchNearby(center.lat, center.lng);
  }, [center.lat, center.lng, fetchNearby]);

  const handleUseMyLocation = useCallback(() => {
    if (!('geolocation' in navigator)) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const next = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setCenter(next);
        setLocationLabel(`GPS ${next.lat.toFixed(3)}, ${next.lng.toFixed(3)}`);
      },
      () => {
        setLocationLabel('GPS unavailable - Ranked from Hulftsdorp & District Hubs');
      },
      { enableHighAccuracy: false, timeout: 6000 }
    );
  }, []);

  useEffect(() => {
    if ('geolocation' in navigator) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const next = { lat: pos.coords.latitude, lng: pos.coords.longitude };
          setCenter(next);
          setLocationLabel(`GPS ${next.lat.toFixed(3)}, ${next.lng.toFixed(3)}`);
        },
        () => {
          // keep default center cleanly
        },
        { enableHighAccuracy: false, timeout: 4500 }
      );
    }
  }, []);

  const handleCopyBrief = async (placeId: string, placeName: string) => {
    const text = `TO: ${placeName}\nREF: ${trackingRef} (${areaName})\n\n${shareSummary || 'Citizen consultation request under Sri Lankan law.'}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(placeId);
      window.setTimeout(() => setCopiedId(null), 2200);
    } catch {
      // ignore clipboard errors
    }
  };

  const selectedPlace = places.find((p) => p.id === selectedId) || null;

  const kindLabel = (kind: string) => {
    if (kind === 'lac_centre') {
      return lang === 'si' ? 'නීති ආධාර කොමිසම' : lang === 'ta' ? 'சட்ட உதவி ஆணைக்குழு' : 'Legal Aid Commission';
    }
    if (kind === 'basl_chamber') {
      return lang === 'si' ? 'BASL නීතිඥ මණ්ඩලය' : lang === 'ta' ? 'BASL சட்டத்தரணி சபை' : 'BASL Bar Branch';
    }
    return lang === 'si' ? 'ලියාපදිංචි නීතිඥ' : lang === 'ta' ? 'பதிவு செய்த வழக்கறிஞர்' : 'Enrolled Attorney';
  };

  return (
    <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h4 className="text-sm font-bold text-zinc-950 dark:text-white flex items-center gap-2">
            <MapPin className="h-4 w-4 shrink-0" />
            <span>
              {lang === 'si'
                ? 'සත්‍යාපිත BASL නීතිඥවරු සහ නීති ආධාර මධ්‍යස්ථාන (GPS)'
                : lang === 'ta'
                  ? 'உறுதிப்படுத்தப்பட்ட BASL வழக்கறிஞர்கள் & சட்ட உதவி நிலையங்கள் (GPS)'
                  : 'Verified BASL Attorneys & Legal Aid Centres (GPS)'}
            </span>
          </h4>
          <p className="text-xs text-zinc-500 mt-0.5">
            {lang === 'si'
              ? `සත්‍යාපිත ශ්‍රී ලංකා ලේඛනය - දිස්ත්‍රික්කය හා විෂය අනුව පෙළගැස්වීම - ${locationLabel}`
              : lang === 'ta'
                ? `உறுதிப்படுத்தப்பட்ட இலங்கைப் பதிவேடு - துறை & தூரம் அடிப்படையில் - ${locationLabel}`
                : `Verified Sri Lankan BASL & Legal Aid registry - Ranked by area match & distance - ${locationLabel}`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {shareSummary && (
            <button
              type="button"
              onClick={() =>
                downloadOfficialDocumentPdf({
                  fileName: `${trackingRef}-legal-brief.pdf`,
                  heading: `${trackingRef} - Citizen Legal Brief for Court / Counsel`,
                  subHeading: `${areaName} - Ref: ${trackingRef}`,
                  refCode: trackingRef,
                  content: shareSummary,
                })
              }
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 dark:border-zinc-700 px-3 py-1.5 text-xs font-semibold hover:bg-zinc-100 dark:hover:bg-zinc-800 whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" />
              <span>
                {lang === 'si'
                  ? 'නඩු සාරාංශය (.pdf)'
                  : lang === 'ta'
                    ? 'வழக்குச் சுருக்கம் (.pdf)'
                    : 'Case Brief (.pdf)'}
              </span>
            </button>
          )}
          <button
            type="button"
            onClick={handleUseMyLocation}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 dark:border-zinc-700 px-3 py-1.5 text-xs font-semibold hover:bg-zinc-100 dark:hover:bg-zinc-800 whitespace-nowrap shrink-0"
          >
            <LocateFixed className="h-3.5 w-3.5" />
            <span>
              {loading
                ? lang === 'si'
                  ? 'සොයමින්...'
                  : lang === 'ta'
                    ? 'தேடுகிறது...'
                    : 'Locating...'
                : lang === 'si'
                  ? 'මගේ GPS භාවිතා කරන්න'
                  : lang === 'ta'
                    ? 'எனது GPS ஐப் பயன்படுத்து'
                    : 'Use My GPS Location'}
            </span>
          </button>
        </div>
      </div>

      {apiKey && !quotaBlocked ? (
        <div className="h-72 w-full overflow-hidden rounded-lg border border-zinc-200 dark:border-zinc-800">
          <APIProvider apiKey={apiKey} language={lang} region="LK">
            <GoogleMap
              center={center}
              defaultZoom={11}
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
                  <div className="max-w-[240px] text-zinc-950 p-1 space-y-1.5">
                    <div className="text-xs font-bold leading-snug">{selectedPlace.name}</div>
                    <div className="text-[11px] text-zinc-600">
                      {selectedPlace.address} ({selectedPlace.distanceKm.toFixed(1)} km)
                    </div>
                    <div className="flex flex-wrap gap-2 pt-0.5 text-[11px]">
                      {selectedPlace.phone && (
                        <a
                          href={`tel:${selectedPlace.phone.replace(/[^\d+]/g, '')}`}
                          className="font-mono font-semibold underline text-zinc-950"
                        >
                          Call {selectedPlace.phone}
                        </a>
                      )}
                      <a
                        href={`https://www.google.com/maps/dir/?api=1&destination=${selectedPlace.lat},${selectedPlace.lng}`}
                        target="_blank"
                        rel="noreferrer"
                        className="font-semibold underline text-zinc-800"
                      >
                        Directions
                      </a>
                    </div>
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
            : 'Showing verified Sri Lankan Legal Aid Commission & BASL directory entries below.'}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {places.slice(0, 8).map((p) => {
          const telHref = `tel:${p.phone.replace(/[^\d+]/g, '')}`;
          const mailSubject = encodeURIComponent(`[${trackingRef}] Consultation Inquiry - ${areaName}`);
          const mailBody = encodeURIComponent(
            `Dear Counsel / Officer (${p.name}),\n\nI wish to seek legal assistance regarding the matter summarized below:\n\nReference: ${trackingRef}\nLegal Area: ${areaName}\n\n${shareSummary || ''}`
          );
          const directionsUrl = `https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}`;

          return (
            <div
              key={p.id}
              onClick={() => {
                setSelectedId(p.id);
                setCenter({ lat: p.lat, lng: p.lng });
              }}
              className={`cursor-pointer rounded-xl border p-3.5 transition-colors space-y-2 ${
                selectedId === p.id
                  ? 'border-zinc-950 dark:border-white bg-zinc-50 dark:bg-zinc-950'
                  : 'border-zinc-200 dark:border-zinc-800 hover:border-zinc-400 dark:hover:border-zinc-700'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-1.5 text-[10px] font-mono">
                <span className="rounded border border-zinc-300 dark:border-zinc-700 px-1.5 py-0.5 font-semibold text-zinc-700 dark:text-zinc-300">
                  {kindLabel(p.kind)} - {p.district}
                </span>
                <div className="flex items-center gap-1.5">
                  {p.specialtyMatch && (
                    <span className="inline-flex items-center gap-1 rounded bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 px-1.5 py-0.5 font-semibold">
                      <Scale className="h-2.5 w-2.5" />
                      <span>{areaName}</span>
                    </span>
                  )}
                  <span className="font-semibold text-zinc-600 dark:text-zinc-400">{p.distanceKm.toFixed(1)} km</span>
                </div>
              </div>

              <div className="text-xs font-bold text-zinc-950 dark:text-white">{p.name}</div>
              <div className="text-[11px] text-zinc-600 dark:text-zinc-400">{p.address}</div>

              {p.specialties.length > 0 && (
                <div className="text-[11px] text-zinc-500">
                  <span className="font-semibold text-zinc-700 dark:text-zinc-300">Practice:</span>{' '}
                  {p.specialties.join(' - ')}
                </div>
              )}

              <div className="pt-2 border-t border-zinc-100 dark:border-zinc-800 flex flex-wrap items-center gap-2 text-[11px]">
                {p.phone && (
                  <a
                    href={telHref}
                    onClick={(e) => e.stopPropagation()}
                    className="inline-flex items-center gap-1 rounded-md bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 px-2.5 py-1 font-mono font-semibold hover:opacity-90"
                  >
                    <Phone className="h-3 w-3" />
                    <span>{p.phone}</span>
                  </a>
                )}

                {p.email && (
                  <a
                    href={`mailto:${p.email}?subject=${mailSubject}&body=${mailBody}`}
                    onClick={(e) => e.stopPropagation()}
                    className="inline-flex items-center gap-1 rounded-md border border-zinc-300 dark:border-zinc-700 px-2.5 py-1 font-semibold hover:bg-zinc-100 dark:hover:bg-zinc-800"
                  >
                    <Mail className="h-3 w-3" />
                    <span>{lang === 'si' ? 'විස්තර යවන්න' : lang === 'ta' ? 'விபரம் அனுப்பு' : 'Email Brief'}</span>
                  </a>
                )}

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleCopyBrief(p.id, p.name);
                  }}
                  className="inline-flex items-center gap-1 rounded-md border border-zinc-300 dark:border-zinc-700 px-2.5 py-1 font-semibold hover:bg-zinc-100 dark:hover:bg-zinc-800"
                >
                  {copiedId === p.id ? <CheckCircle2 className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                  <span>
                    {copiedId === p.id
                      ? lang === 'si'
                        ? 'පිටපත් විය'
                        : lang === 'ta'
                          ? 'நகலெடுக்கப்பட்டது'
                          : 'Copied'
                      : lang === 'si'
                        ? 'සාරාංශය පිටපත්'
                        : lang === 'ta'
                          ? 'சுருக்கத்தை நகலெடு'
                          : 'Copy Brief'}
                  </span>
                </button>

                <a
                  href={directionsUrl}
                  target="_blank"
                  rel="noreferrer"
                  onClick={(e) => e.stopPropagation()}
                  className="inline-flex items-center gap-1 rounded-md border border-zinc-300 dark:border-zinc-700 px-2.5 py-1 font-semibold hover:bg-zinc-100 dark:hover:bg-zinc-800"
                >
                  <Navigation className="h-3 w-3" />
                  <span>{lang === 'si' ? 'මාර්ගය' : lang === 'ta' ? 'வழி' : 'Directions'}</span>
                </a>

                {p.website && (
                  <a
                    href={p.website}
                    target="_blank"
                    rel="noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    className="inline-flex items-center gap-1 text-zinc-600 dark:text-zinc-400 underline hover:text-zinc-950 dark:hover:text-white"
                  >
                    <span>Web</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

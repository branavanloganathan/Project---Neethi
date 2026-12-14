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
import { useApp } from '../contexts/AppContext';
import type { Lang } from '../lib/i18n';
import { downloadCaseBriefPdf, downloadOfficialDocumentPdf } from '../lib/pdf';
import {
  requestLiveDeviceGps,
  resolveNearestDistrictFromCoords,
  type LiveGpsResolution,
} from '../lib/pricing-and-districts';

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
  sourceUrl?: string;
}

export interface StructuredCaseBriefData {
  trackingRef: string;
  matterTitle: string;
  areaName: string;
  district?: string;
  authorityName: string;
  authorityContact?: string;
  complainantName: string;
  complainantPhone?: string;
  complainantEmail?: string;
  complainantAddress?: string;
  respondentName?: string;
  respondentAddress?: string;
  incidentDate?: string;
  claimAmountLkr?: string;
  summaryOfFacts: string;
  chronology?: Array<{ date: string; event: string }>;
  reliefRequested: string;
  yourRights?: string;
  remedies?: string[];
  deadlines?: string;
  citations?: Array<{ reference: string; relevance: string; checkedDate?: string }>;
  pathwayMode?: string;
}

interface NearbyAttorneyFinderProps {
  lang: Lang;
  areaSlug: string;
  areaName: string;
  trackingRef?: string;
  shareSummary?: string;
  caseBriefData?: StructuredCaseBriefData;
  externalGps?: LiveGpsResolution | null;
  onGpsUpdated?: (gps: LiveGpsResolution) => void;
}

const COLOMBO_DEFAULT = { lat: 6.9271, lng: 79.8612 };

export const NearbyAttorneyFinder: React.FC<NearbyAttorneyFinderProps> = ({
  lang,
  areaSlug,
  areaName,
  trackingRef = 'INQUIRY',
  shareSummary = '',
  caseBriefData,
  externalGps,
  onGpsUpdated,
}) => {
  const { profile } = useApp();
  const savedDistrictCoords =
    typeof profile?.permanentLat === 'number' && typeof profile?.permanentLng === 'number'
      ? { lat: profile.permanentLat, lng: profile.permanentLng }
      : COLOMBO_DEFAULT;
  const savedDistrictName = profile?.permanentDistrict?.trim() || 'Colombo';

  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';
  const [center, setCenter] = useState(
    externalGps ? { lat: externalGps.lat, lng: externalGps.lng } : savedDistrictCoords
  );
  const [resolvedDistrict, setResolvedDistrict] = useState(
    externalGps?.district || savedDistrictName
  );
  const [attorneys, setAttorneys] = useState<AttorneyPlace[]>([]);
  const [legalAidCentres, setLegalAidCentres] = useState<AttorneyPlace[]>([]);
  const [groundingSources, setGroundingSources] = useState<Array<{ title: string; uri: string }>>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [quotaBlocked, setQuotaBlocked] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [locationLabel, setLocationLabel] = useState(
    externalGps
      ? `${externalGps.district} District (${externalGps.lat.toFixed(3)}, ${externalGps.lng.toFixed(3)})`
      : `${savedDistrictName} District`
  );

  useEffect(() => {
    if (externalGps) {
      setCenter({ lat: externalGps.lat, lng: externalGps.lng });
      setResolvedDistrict(externalGps.district);
      const gpsMode =
        externalGps.source === 'gps_high' || externalGps.source === 'gps_network'
          ? `Live GPS (${externalGps.lat.toFixed(4)}, ${externalGps.lng.toFixed(4)})`
          : `Saved District (${externalGps.district})`;
      setLocationLabel(`${externalGps.district} District - ${gpsMode}`);
    }
  }, [externalGps]);

  useEffect(() => {
    const onQuota = () => setQuotaBlocked(true);
    window.addEventListener('gmp-quota-exceeded', onQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuota);
  }, []);

  const fetchNearby = useCallback(
    async (lat: number, lng: number, districtHint?: string) => {
      setLoading(true);
      try {
        const districtName = districtHint || resolveNearestDistrictFromCoords(lat, lng).nameEn;
        const res = await fetch(
          `/api/public/lawyers-nearby?lat=${encodeURIComponent(lat)}&lng=${encodeURIComponent(
            lng
          )}&district=${encodeURIComponent(districtName)}&areaSlug=${encodeURIComponent(
            areaSlug
          )}&lang=${encodeURIComponent(lang)}`
        );
        if (res.status === 429) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
          setQuotaBlocked(true);
          return;
        }
        const data = (await res.json()) as {
          district?: string;
          attorneys?: AttorneyPlace[];
          legalAidCentres?: AttorneyPlace[];
          places?: AttorneyPlace[];
          groundingSources?: Array<{ title: string; uri: string }>;
        };
        const dName = data.district || districtName;
        setResolvedDistrict(dName);
        if (Array.isArray(data.attorneys)) {
          setAttorneys(data.attorneys);
          setLegalAidCentres(Array.isArray(data.legalAidCentres) ? data.legalAidCentres : []);
        } else {
          const all = Array.isArray(data.places) ? data.places : [];
          setAttorneys(all.filter((p) => p.kind !== 'lac_centre'));
          setLegalAidCentres(all.filter((p) => p.kind === 'lac_centre'));
        }
        setGroundingSources(Array.isArray(data.groundingSources) ? data.groundingSources : []);
      } catch {
        setAttorneys([]);
        setLegalAidCentres([]);
      } finally {
        setLoading(false);
      }
    },
    [areaSlug, lang]
  );

  useEffect(() => {
    fetchNearby(center.lat, center.lng, resolvedDistrict);
  }, [center.lat, center.lng, resolvedDistrict, fetchNearby]);

  const handleUseMyLocation = useCallback(async () => {
    setLoading(true);
    const gps = await requestLiveDeviceGps(profile?.permanentDistrict);
    setCenter({ lat: gps.lat, lng: gps.lng });
    setResolvedDistrict(gps.district);
    const modeLabel =
      gps.source === 'gps_high' || gps.source === 'gps_network'
        ? `Live GPS (${gps.lat.toFixed(4)}, ${gps.lng.toFixed(4)})`
        : `Saved District (${gps.district})`;
    setLocationLabel(`${gps.district} District - ${modeLabel}`);
    onGpsUpdated?.(gps);
    setLoading(false);
  }, [profile?.permanentDistrict, onGpsUpdated]);

  useEffect(() => {
    if (!externalGps) {
      requestLiveDeviceGps(profile?.permanentDistrict).then((gps) => {
        setCenter({ lat: gps.lat, lng: gps.lng });
        setResolvedDistrict(gps.district);
        const modeLabel =
          gps.source === 'gps_high' || gps.source === 'gps_network'
            ? `Live GPS (${gps.lat.toFixed(4)}, ${gps.lng.toFixed(4)})`
            : `Saved District (${gps.district})`;
        setLocationLabel(`${gps.district} District - ${modeLabel}`);
        onGpsUpdated?.(gps);
      });
    }
  }, [externalGps, profile?.permanentDistrict, onGpsUpdated]);

  const handleCopyBrief = async (placeId: string, placeName: string) => {
    const text = caseBriefData
      ? `TO: ${placeName}\nSUBJECT: ${caseBriefData.matterTitle} (${areaName})\nDISTRICT: ${resolvedDistrict}\n\nMATERIAL FACTS:\n${caseBriefData.summaryOfFacts}\n\nRELIEF SOUGHT:\n${caseBriefData.reliefRequested}`
      : `TO: ${placeName}\nLEGAL AREA: ${areaName}\nDISTRICT: ${resolvedDistrict}\n\n${
          shareSummary || 'Citizen consultation request under Sri Lankan law.'
        }`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(placeId);
      window.setTimeout(() => setCopiedId(null), 2200);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleDownloadCaseBrief = async () => {
    if (caseBriefData) {
      await downloadCaseBriefPdf({
        ...caseBriefData,
        district: resolvedDistrict || caseBriefData.district || savedDistrictName,
      });
      return;
    }
    await downloadOfficialDocumentPdf({
      fileName: `${trackingRef}-case-brief.pdf`,
      heading: `${trackingRef} - Case Brief`,
      subHeading: `${areaName} - ${resolvedDistrict} District`,
      refCode: trackingRef,
      preserveAppOrRef: true,
      content: shareSummary || 'Citizen legal brief prepared for Counsel review.',
    });
  };

  const allPlaces = [...attorneys, ...legalAidCentres];
  const selectedPlace = allPlaces.find((p) => p.id === selectedId) || null;
  const hasLegalAidInDistrict = legalAidCentres.length > 0;

  const kindLabel = (kind: string) => {
    if (kind === 'lac_centre') {
      return lang === 'si' ? 'නීති ආධාර කොමිසම' : lang === 'ta' ? 'சட்ட உதவி ஆணைக்குழு' : 'Legal Aid Commission';
    }
    if (kind === 'basl_chamber') {
      return lang === 'si' ? 'BASL නීතිඥ මණ්ඩලය' : lang === 'ta' ? 'BASL சட்டத்தரணி சபை' : 'BASL Bar Branch';
    }
    return lang === 'si' ? 'ලියාපදිංචි නීතිඥ' : lang === 'ta' ? 'பதிவு செய்த வழக்கறிஞர்' : 'Enrolled Attorney';
  };

  const renderPlaceCard = (p: AttorneyPlace) => {
    const telHref = p.phone ? `tel:${p.phone.replace(/[^\d+]/g, '')}` : '';
    const mailSubject = encodeURIComponent(`Consultation Inquiry - ${areaName} (${resolvedDistrict})`);
    const mailBody = encodeURIComponent(
      `Dear Counsel / Officer (${p.name}),\n\nI wish to seek legal assistance regarding the matter summarized below:\n\nLegal Area: ${areaName}\nDistrict: ${resolvedDistrict}\n\n${
        caseBriefData?.summaryOfFacts || shareSummary || ''
      }`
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
            <span className="font-semibold text-zinc-600 dark:text-zinc-400">
              {p.distanceKm.toFixed(1)} km
            </span>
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
  };

  return (
    <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h4 className="text-sm font-bold text-zinc-950 dark:text-white flex items-center gap-2">
            <MapPin className="h-4 w-4 shrink-0" />
            <span>
              {lang === 'si'
                ? 'සත්‍යාපිත BASL නීතිඥවරු සහ නීති ආධාර මධ්‍යස්ථාන'
                : lang === 'ta'
                  ? 'உறுதிப்படுத்தப்பட்ட BASL வழக்கறிஞர்கள் & சட்ட உதவி நிலையங்கள்'
                  : 'Verified BASL Attorneys & Legal Aid Centres'}
            </span>
          </h4>
          <p className="text-xs text-zinc-500 mt-0.5">
            {lang === 'si'
              ? `${resolvedDistrict} දිස්ත්‍රික්කයට පමණක් පෙරහන් කරන ලද ලේඛනය - ${locationLabel}`
              : lang === 'ta'
                ? `${resolvedDistrict} மாவட்டத்திற்கு மட்டும் வடிகட்டப்பட்ட பதிவேடு - ${locationLabel}`
                : `Filtered strictly for ${resolvedDistrict} District - ${locationLabel}`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(caseBriefData || shareSummary) && (
            <button
              type="button"
              onClick={handleDownloadCaseBrief}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 dark:border-zinc-700 px-3 py-1.5 text-xs font-semibold hover:bg-zinc-100 dark:hover:bg-zinc-800 whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" />
              <span>
                {lang === 'si'
                  ? 'නඩු සාරාංශය'
                  : lang === 'ta'
                    ? 'வழக்குச் சுருக்கம்'
                    : 'Case Brief'}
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
                  ? 'මගේ GPS ස්ථානය යාවත්කාලීන කරන්න'
                  : lang === 'ta'
                    ? 'எனது GPS இடத்தைப் புதுப்பி'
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
              {allPlaces.map((p) => (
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
            ? `Interactive map temporarily paused due to Maps demo quota. Verified ${resolvedDistrict} District BASL & Legal Aid directory below remains active.`
            : `Showing verified ${resolvedDistrict} District BASL & Legal Aid directory entries below.`}
        </div>
      )}

      {/* District-Filtered Split Layout: BASL Attorneys on Left, Legal Aid Centres on Right (or BASL expands full width if district has no LAC centre) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className={`${hasLegalAidInDistrict ? 'lg:col-span-6' : 'lg:col-span-12'} space-y-2.5`}>
          <div className="flex items-center justify-between border-b border-zinc-200 dark:border-zinc-800 pb-1.5">
            <h5 className="text-xs font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-300">
              {lang === 'si'
                ? `BASL නීතිඥවරු සහ නීති කුටි (${resolvedDistrict})`
                : lang === 'ta'
                  ? `BASL வழக்கறிஞர்கள் & அறைகள் (${resolvedDistrict})`
                  : `BASL Attorneys & District Chambers (${resolvedDistrict})`}
            </h5>
            <span className="text-[11px] font-mono text-zinc-500">{attorneys.length}</span>
          </div>

          {attorneys.length === 0 ? (
            <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 p-4 text-xs text-zinc-500">
              {loading
                ? `Searching open-source BASL directory for ${resolvedDistrict} District...`
                : `No additional BASL listings returned for ${resolvedDistrict} District.`}
            </div>
          ) : (
            <div className={`grid gap-3 ${hasLegalAidInDistrict ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-2'}`}>
              {attorneys.map((p) => renderPlaceCard(p))}
            </div>
          )}
        </div>

        {hasLegalAidInDistrict && (
          <div className="lg:col-span-6 space-y-2.5">
            <div className="flex items-center justify-between border-b border-zinc-200 dark:border-zinc-800 pb-1.5">
              <h5 className="text-xs font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-300">
                {lang === 'si'
                  ? `නීති ආධාර මධ්‍යස්ථාන (${resolvedDistrict})`
                  : lang === 'ta'
                    ? `சட்ட உதவி நிலையங்கள் (${resolvedDistrict})`
                    : `Legal Aid Centres (${resolvedDistrict})`}
              </h5>
              <span className="text-[11px] font-mono text-zinc-500">{legalAidCentres.length}</span>
            </div>
            <div className="grid grid-cols-1 gap-3">
              {legalAidCentres.map((p) => renderPlaceCard(p))}
            </div>
          </div>
        )}
      </div>

      {groundingSources.length > 0 && (
        <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-[11px] text-zinc-500 flex flex-wrap items-center gap-2">
          <span className="font-semibold text-zinc-700 dark:text-zinc-300">Open BASL Lookup Sources:</span>
          {groundingSources.map((src, i) => (
            <a
              key={`${src.uri}-${i}`}
              href={src.uri}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 underline hover:text-zinc-900 dark:hover:text-white"
            >
              <span>{src.title}</span>
              <ExternalLink className="h-2.5 w-2.5" />
            </a>
          ))}
        </div>
      )}
    </div>
  );
};

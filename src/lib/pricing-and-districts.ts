export type BillingCycle = 'monthly' | 'half_year' | 'annual';

export const PUBLIC_DOC_FEE_LKR = 299;

export type PrimaryDeskCode = 'practice' | 'corporate' | 'banking' | 'adr' | 'study';

export type AddonCode =
  | 'doc_reader'
  | 'doc_generator'
  | 'phrase_translator'
  | 'doc_translator'
  | 'legal_dictionary';

export const BILLING_CYCLES: Record<
  BillingCycle,
  {
    id: BillingCycle;
    days: number;
    labelEn: string;
    labelSi: string;
    labelTa: string;
  }
> = {
  monthly: {
    id: 'monthly',
    days: 30,
    labelEn: 'Monthly',
    labelSi: 'මාසික',
    labelTa: 'மாதாந்திரம்',
  },
  half_year: {
    id: 'half_year',
    days: 180,
    labelEn: 'Half an Year',
    labelSi: 'අර්ධ වාර්ෂික',
    labelTa: 'அரையாண்டு',
  },
  annual: {
    id: 'annual',
    days: 365,
    labelEn: 'Annual',
    labelSi: 'වාර්ෂික',
    labelTa: 'ஆண்டு',
  },
};

export const PRIMARY_DESK_PRICES_LKR: Record<PrimaryDeskCode, Record<BillingCycle, number>> = {
  practice: { monthly: 1999, half_year: 7999, annual: 14999 },
  corporate: { monthly: 999, half_year: 4999, annual: 9999 },
  banking: { monthly: 999, half_year: 4999, annual: 9999 },
  adr: { monthly: 499, half_year: 2999, annual: 4999 },
  study: { monthly: 499, half_year: 2999, annual: 4999 },
};

export const ADDON_PRICES_LKR: Record<AddonCode, Record<BillingCycle, number>> = {
  doc_reader: { monthly: 299, half_year: 1299, annual: 2499 },
  doc_generator: { monthly: 299, half_year: 1299, annual: 2499 },
  phrase_translator: { monthly: 299, half_year: 1299, annual: 2499 },
  doc_translator: { monthly: 299, half_year: 1299, annual: 2499 },
  legal_dictionary: { monthly: 299, half_year: 1299, annual: 2499 },
};

export const PRIMARY_DESK_CATALOG: Array<{
  id: PrimaryDeskCode;
  nameEn: string;
  nameSi: string;
  nameTa: string;
}> = [
  {
    id: 'practice',
    nameEn: 'Practice Your Case',
    nameSi: 'නඩු පුහුණු මැදිරිය',
    nameTa: 'வழக்குப் பயிற்சி அறை',
  },
  {
    id: 'corporate',
    nameEn: 'Corporate Desk',
    nameSi: 'ආයතනික නීති මැදිරිය',
    nameTa: 'நிறுவன சட்டப் பிரிவு',
  },
  {
    id: 'banking',
    nameEn: 'Banking Desk',
    nameSi: 'බැංකු නීති මැදිරිය',
    nameTa: 'வங்கி சட்டப் பிரிவு',
  },
  {
    id: 'adr',
    nameEn: 'ADR Desk',
    nameSi: 'විකල්ප ආරවුල් විසඳුම් මැදිරිය',
    nameTa: 'மாற்றுப் பிணக்குத் தீர்வுப் பிரிவு',
  },
  {
    id: 'study',
    nameEn: 'Legal Study Desk',
    nameSi: 'නීති අධ්‍යයන මැදිරිය',
    nameTa: 'சட்டக் கல்விப் பிரிவு',
  },
];

export const ADDON_CATALOG: Array<{
  id: AddonCode;
  nameEn: string;
  nameSi: string;
  nameTa: string;
}> = [
  {
    id: 'doc_reader',
    nameEn: 'Legal Document Reader',
    nameSi: 'නීති ලේඛන කියවනය',
    nameTa: 'சட்ட ஆவண வாசிப்பான்',
  },
  {
    id: 'doc_generator',
    nameEn: 'Legal Document Generator',
    nameSi: 'නීති ලේඛන උත්පාදකය',
    nameTa: 'சட்ட ஆவண உருவாக்கி',
  },
  {
    id: 'phrase_translator',
    nameEn: 'Legal Translator',
    nameSi: 'නීති පරිවර්තකය',
    nameTa: 'சட்ட மொழிபெயர்ப்பாளர்',
  },
  {
    id: 'doc_translator',
    nameEn: 'Legal Document Translator (PDF)',
    nameSi: 'සම්පූර්ණ ලේඛන පරිවර්තකය (PDF)',
    nameTa: 'முழு ஆவண மொழிபெயர்ப்பாளர் (PDF)',
  },
  {
    id: 'legal_dictionary',
    nameEn: 'Legal Dictionary',
    nameSi: 'නීති ශබ්දකෝෂය',
    nameTa: 'சட்ட அகராதி',
  },
];

export function isValidBillingCycle(value: unknown): value is BillingCycle {
  return value === 'monthly' || value === 'half_year' || value === 'annual';
}

export function isValidPrimaryDesk(value: unknown): value is PrimaryDeskCode {
  return (
    value === 'practice' ||
    value === 'corporate' ||
    value === 'banking' ||
    value === 'adr' ||
    value === 'study'
  );
}

export function isValidAddonCode(value: unknown): value is AddonCode {
  return (
    value === 'doc_reader' ||
    value === 'doc_generator' ||
    value === 'phrase_translator' ||
    value === 'doc_translator' ||
    value === 'legal_dictionary'
  );
}

export function computePlanTotals(
  cycle: BillingCycle,
  primaryDesks: PrimaryDeskCode[],
  addons: AddonCode[]
): {
  cycle: BillingCycle;
  primaryDesks: PrimaryDeskCode[];
  addons: AddonCode[];
  desksSubtotalLkr: number;
  addonsSubtotalLkr: number;
  totalLkr: number;
} {
  const uniqueDesks = Array.from(new Set(primaryDesks.filter(isValidPrimaryDesk)));
  const uniqueAddons = Array.from(new Set(addons.filter(isValidAddonCode)));
  const desksSubtotalLkr = uniqueDesks.reduce(
    (sum, desk) => sum + PRIMARY_DESK_PRICES_LKR[desk][cycle],
    0
  );
  const addonsSubtotalLkr = uniqueAddons.reduce(
    (sum, addon) => sum + ADDON_PRICES_LKR[addon][cycle],
    0
  );
  return {
    cycle,
    primaryDesks: uniqueDesks,
    addons: uniqueAddons,
    desksSubtotalLkr,
    addonsSubtotalLkr,
    totalLkr: desksSubtotalLkr + addonsSubtotalLkr,
  };
}

export interface SriLankaDistrictEntry {
  nameEn: string;
  nameSi: string;
  nameTa: string;
  province: string;
  lat: number;
  lng: number;
}

export const SRI_LANKA_DISTRICTS: SriLankaDistrictEntry[] = [
  { nameEn: 'Colombo', nameSi: 'කොළඹ', nameTa: 'கொழும்பு', province: 'Western', lat: 6.9271, lng: 79.8612 },
  { nameEn: 'Gampaha', nameSi: 'ගම්පහ', nameTa: 'கம்பஹா', province: 'Western', lat: 7.0873, lng: 79.9924 },
  { nameEn: 'Kalutara', nameSi: 'කළුතර', nameTa: 'களுத்துறை', province: 'Western', lat: 6.5854, lng: 79.9607 },
  { nameEn: 'Kandy', nameSi: 'මහනුවර', nameTa: 'கண்டி', province: 'Central', lat: 7.2906, lng: 80.6337 },
  { nameEn: 'Matale', nameSi: 'මාතලේ', nameTa: 'மாத்தளை', province: 'Central', lat: 7.4675, lng: 80.6234 },
  { nameEn: 'Nuwara Eliya', nameSi: 'නුවරඑළිය', nameTa: 'நுவரெலியா', province: 'Central', lat: 6.9497, lng: 80.7891 },
  { nameEn: 'Galle', nameSi: 'ගාල්ල', nameTa: 'காலி', province: 'Southern', lat: 6.0535, lng: 80.221 },
  { nameEn: 'Matara', nameSi: 'මාතර', nameTa: 'மாத்தறை', province: 'Southern', lat: 5.9549, lng: 80.555 },
  { nameEn: 'Hambantota', nameSi: 'හම්බන්තොට', nameTa: 'அம்பாந்தோட்டை', province: 'Southern', lat: 6.1241, lng: 81.1185 },
  { nameEn: 'Jaffna', nameSi: 'යාපනය', nameTa: 'யாழ்ப்பாணம்', province: 'Northern', lat: 9.6615, lng: 80.0255 },
  { nameEn: 'Kilinochchi', nameSi: 'කිලිනොච්චි', nameTa: 'கிளிநொச்சி', province: 'Northern', lat: 9.3803, lng: 80.377 },
  { nameEn: 'Mannar', nameSi: 'මන්නාරම', nameTa: 'மன்னார்', province: 'Northern', lat: 8.981, lng: 79.9044 },
  { nameEn: 'Mullaitivu', nameSi: 'මුලතිව්', nameTa: 'முல்லைத்தீவு', province: 'Northern', lat: 9.2671, lng: 80.8142 },
  { nameEn: 'Vavuniya', nameSi: 'වවුනියාව', nameTa: 'வவுனியா', province: 'Northern', lat: 8.7514, lng: 80.4971 },
  { nameEn: 'Trincomalee', nameSi: 'ත්‍රිකුණාමලය', nameTa: 'திருகோணமலை', province: 'Eastern', lat: 8.5874, lng: 81.2152 },
  { nameEn: 'Batticaloa', nameSi: 'මඩකලපුව', nameTa: 'மட்டக்களப்பு', province: 'Eastern', lat: 7.731, lng: 81.6747 },
  { nameEn: 'Ampara', nameSi: 'අම්පාර', nameTa: 'அம்பாறை', province: 'Eastern', lat: 7.2975, lng: 81.682 },
  { nameEn: 'Kurunegala', nameSi: 'කුරුණෑගල', nameTa: 'குருநாகல்', province: 'North Western', lat: 7.4863, lng: 80.3647 },
  { nameEn: 'Puttalam', nameSi: 'පුත්තලම', nameTa: 'புத்தளம்', province: 'North Western', lat: 8.0408, lng: 79.8394 },
  { nameEn: 'Anuradhapura', nameSi: 'අනුරාධපුරය', nameTa: 'அனுராதபுரம்', province: 'North Central', lat: 8.3114, lng: 80.4037 },
  { nameEn: 'Polonnaruwa', nameSi: 'පොළොන්නරුව', nameTa: 'பொலன்னறுவை', province: 'North Central', lat: 7.9403, lng: 81.0188 },
  { nameEn: 'Badulla', nameSi: 'බදුල්ල', nameTa: 'பதுளை', province: 'Uva', lat: 6.9934, lng: 81.055 },
  { nameEn: 'Monaragala', nameSi: 'මොණරාගල', nameTa: 'மொணராகலை', province: 'Uva', lat: 6.8728, lng: 81.3507 },
  { nameEn: 'Ratnapura', nameSi: 'රත්නපුර', nameTa: 'இரத்தினபுரி', province: 'Sabaragamuwa', lat: 6.6828, lng: 80.3992 },
  { nameEn: 'Kegalle', nameSi: 'කෑගල්ල', nameTa: 'கேகாலை', province: 'Sabaragamuwa', lat: 7.2513, lng: 80.3464 },
];

export function resolveDistrictCoords(districtName?: string | null): SriLankaDistrictEntry | null {
  if (!districtName || !districtName.trim()) return null;
  const clean = districtName.trim().toLowerCase();
  return SRI_LANKA_DISTRICTS.find((d) => d.nameEn.toLowerCase() === clean) || null;
}

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function resolveNearestDistrictFromCoords(
  lat: number,
  lng: number
): SriLankaDistrictEntry {
  let nearest = SRI_LANKA_DISTRICTS[0];
  let bestDist = Number.POSITIVE_INFINITY;
  for (const district of SRI_LANKA_DISTRICTS) {
    const dist = haversineKm(lat, lng, district.lat, district.lng);
    if (dist < bestDist) {
      bestDist = dist;
      nearest = district;
    }
  }
  return nearest;
}

export interface LiveGpsResolution {
  lat: number;
  lng: number;
  district: string;
  source: 'gps_high' | 'gps_network' | 'profile_fallback' | 'default_colombo';
  accuracyMeters?: number;
}

export async function requestLiveDeviceGps(
  profileFallbackDistrict?: string | null
): Promise<LiveGpsResolution> {
  const tryGeo = (highAccuracy: boolean, timeoutMs: number): Promise<GeolocationPosition> =>
    new Promise((resolve, reject) => {
      if (typeof navigator === 'undefined' || !navigator.geolocation) {
        reject(new Error('Geolocation not supported'));
        return;
      }
      navigator.geolocation.getCurrentPosition(resolve, reject, {
        enableHighAccuracy: highAccuracy,
        maximumAge: highAccuracy ? 0 : 15000,
        timeout: timeoutMs,
      });
    });

  try {
    const pos = await tryGeo(true, 10000);
    const lat = Number(pos.coords.latitude.toFixed(6));
    const lng = Number(pos.coords.longitude.toFixed(6));
    const nearest = resolveNearestDistrictFromCoords(lat, lng);
    return {
      lat,
      lng,
      district: nearest.nameEn,
      source: 'gps_high',
      accuracyMeters: Math.round(pos.coords.accuracy || 0),
    };
  } catch {
    try {
      const pos = await tryGeo(false, 8000);
      const lat = Number(pos.coords.latitude.toFixed(6));
      const lng = Number(pos.coords.longitude.toFixed(6));
      const nearest = resolveNearestDistrictFromCoords(lat, lng);
      return {
        lat,
        lng,
        district: nearest.nameEn,
        source: 'gps_network',
        accuracyMeters: Math.round(pos.coords.accuracy || 0),
      };
    } catch {
      const fallback = resolveDistrictCoords(profileFallbackDistrict);
      if (fallback) {
        return {
          lat: fallback.lat,
          lng: fallback.lng,
          district: fallback.nameEn,
          source: 'profile_fallback',
        };
      }
      const colombo = SRI_LANKA_DISTRICTS[0];
      return {
        lat: colombo.lat,
        lng: colombo.lng,
        district: colombo.nameEn,
        source: 'default_colombo',
      };
    }
  }
}

export function getSubscriptionStatus(params: {
  activePrimaryDesksJson?: unknown;
  activeAddonsJson?: unknown;
  subscriptionExpiresAt?: string | Date | null;
  expiryNoticeAckAt?: string | Date | null;
  premiumPlan?: string | null;
}): {
  activeDesks: PrimaryDeskCode[];
  activeAddons: AddonCode[];
  hasAnyModule: boolean;
  cycle: BillingCycle;
  expiresAtIso: string | null;
  daysRemaining: number | null;
  isExpired: boolean;
  isExpiringSoon: boolean;
  showRenewalBanner: boolean;
  isEntitled: boolean;
} {
  const activeDesks = Array.isArray(params.activePrimaryDesksJson)
    ? params.activePrimaryDesksJson.filter(isValidPrimaryDesk)
    : [];
  const activeAddons = Array.isArray(params.activeAddonsJson)
    ? params.activeAddonsJson.filter(isValidAddonCode)
    : [];
  const hasAnyModule = activeDesks.length > 0 || activeAddons.length > 0;
  const cycle: BillingCycle = isValidBillingCycle(params.premiumPlan) ? params.premiumPlan : 'monthly';

  const expiresDate = params.subscriptionExpiresAt ? new Date(params.subscriptionExpiresAt) : null;
  const expiresMs = expiresDate && !Number.isNaN(expiresDate.getTime()) ? expiresDate.getTime() : null;
  const nowMs = Date.now();
  const daysRemaining = expiresMs !== null ? Math.ceil((expiresMs - nowMs) / 86_400_000) : null;
  const isExpired = Boolean(hasAnyModule && expiresMs !== null && expiresMs <= nowMs);
  const isExpiringSoon = Boolean(
    hasAnyModule && !isExpired && daysRemaining !== null && daysRemaining <= 7
  );

  const ackDate = params.expiryNoticeAckAt ? new Date(params.expiryNoticeAckAt) : null;
  const ackMs = ackDate && !Number.isNaN(ackDate.getTime()) ? ackDate.getTime() : null;
  // Once expired, always keep the crimson renewal banner visible; within 7 days, hide if user dismissed after entering the 7-day window
  const sevenDayWindowStartMs = expiresMs !== null ? expiresMs - 7 * 86_400_000 : null;
  const acknowledgedCurrentWindow = Boolean(
    ackMs !== null && sevenDayWindowStartMs !== null && ackMs >= sevenDayWindowStartMs
  );

  const showRenewalBanner = Boolean(
    hasAnyModule && (isExpired || (isExpiringSoon && !acknowledgedCurrentWindow))
  );

  return {
    activeDesks,
    activeAddons,
    hasAnyModule,
    cycle,
    expiresAtIso: expiresDate && !Number.isNaN(expiresDate.getTime()) ? expiresDate.toISOString() : null,
    daysRemaining,
    isExpired,
    isExpiringSoon,
    showRenewalBanner,
    isEntitled: Boolean(hasAnyModule && !isExpired),
  };
}

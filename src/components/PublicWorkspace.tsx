import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Building2,
  Camera,
  CheckCircle2,
  CreditCard,
  Download,
  Edit3,
  ExternalLink,
  Eye,
  FileText,
  Flag,
  Globe,
  HelpCircle,
  LocateFixed,
  Lock,
  Mail,
  MapPin,
  MessageCircle,
  Mic,
  MicOff,
  Navigation,
  Phone,
  Plus,
  Printer,
  RefreshCw,
  Scale,
  Send,
  ShieldCheck,
  Star,
  Trash2,
  Unlock,
  X,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { useLiveDateTime } from '../lib/datetime';
import { UI_TEXT, type Lang } from '../lib/i18n';
import {
  cleanOfficialText,
  downloadCaseSummaryPdf,
  downloadComplaintPackPdf,
  downloadOfficialDocumentPdf,
} from '../lib/pdf';
import { NearbyAttorneyFinder } from './NearbyAttorneyFinder';

export interface DistrictOfficeItem {
  id: string;
  district: string;
  province: string;
  officeNameEn: string;
  officeNameSi: string;
  officeNameTa: string;
  addressEn: string;
  addressSi: string;
  addressTa: string;
  phone: string;
  whatsapp?: string;
  email?: string;
  hoursEn: string;
  hoursSi: string;
  hoursTa: string;
  lat: number;
  lng: number;
  isHeadOffice?: boolean;
}

export interface LocalizedDistrictOffice extends DistrictOfficeItem {
  officeName: string;
  address: string;
  hours: string;
  distanceKm: number;
}

export interface PrecedentClaimItem {
  id: string;
  titleEn: string;
  titleSi: string;
  titleTa: string;
  claimPeriodEn: string;
  claimPeriodSi: string;
  claimPeriodTa: string;
  awardedOutcomeEn: string;
  awardedOutcomeSi: string;
  awardedOutcomeTa: string;
  wrongdoerConsequencesEn: string;
  wrongdoerConsequencesSi: string;
  wrongdoerConsequencesTa: string;
}

export interface LocalizedPrecedentClaim extends PrecedentClaimItem {
  title: string;
  claimPeriod: string;
  awardedOutcome: string;
  wrongdoerConsequences: string;
}

export interface OfflineGuidesItem {
  counterOfficerEn: string;
  counterOfficerSi: string;
  counterOfficerTa: string;
  physicalCounterEn: string[];
  physicalCounterSi: string[];
  physicalCounterTa: string[];
  registeredPostEn: string[];
  registeredPostSi: string[];
  registeredPostTa: string[];
  requiredAnnexuresEn: string[];
  requiredAnnexuresSi: string[];
  requiredAnnexuresTa: string[];
}

export interface RightsMapItem {
  id: number;
  areaSlug: string;
  sortOrder: number;
  nameEn: string;
  nameSi: string;
  nameTa: string;
  summaryEn: string;
  summarySi: string;
  summaryTa: string;
  authorityNameEn: string;
  authorityNameSi: string;
  authorityNameTa: string;
  authorityContact: string;
  supportsOnlinePortal: boolean;
  onlineChannel: 'portal' | 'email' | 'whatsapp' | 'none';
  authorityEmail: string;
  authorityPortalUrl: string;
  authorityWhatsapp: string;
  courtOnly: boolean;
  supportsMonetaryClaim: boolean;
  deadlineRuleEn: string;
  deadlineRuleSi: string;
  deadlineRuleTa: string;
  primaryStatutes: string[];
  faqs: Array<{ qEn: string; qSi: string; qTa: string; aEn: string; aSi: string; aTa: string }>;
  docTemplates: Array<{ id: string; nameEn: string; nameSi: string; nameTa: string; templateType: string }>;
  districtOfficesJson: DistrictOfficeItem[];
  precedentsJson: PrecedentClaimItem[];
  offlineGuidesJson: OfflineGuidesItem;
  dateChecked: string;
}

export interface AskResult {
  title: string;
  detectedAreaSlug?: string;
  areaSlug: string;
  areaName?: string;
  whatHappened: string;
  yourRights: string;
  remedies: string[];
  deadlines: string;
  recommendedRoute: string;
  recommendedAuthority: string;
  recommendedOutcomeSummary?: string;
  requiresCourtDirectly?: boolean;
  involvesMonetaryClaim?: boolean;
  courtOnly?: boolean;
  supportsMonetaryClaim?: boolean;
  onlineChannel?: 'portal' | 'email' | 'whatsapp' | 'none';
  citations: Array<{ reference: string; relevance: string; checkedDate: string }>;
  sourceVerified: boolean;
  disclaimer: string;
  authorityContact: string;
  authorityEmail?: string;
  authorityPortalUrl?: string;
  authorityWhatsapp?: string;
  docTemplates: RightsMapItem['docTemplates'];
  tokensRemaining: number | null;
}

export interface DocPackEntry {
  id: string;
  title: string;
  templateType: string;
  content: string;
  generatedAt: string;
  verified?: boolean;
}

export interface ChronologyEntry {
  date: string;
  event: string;
}

export interface MatterMilestone {
  id: string;
  stage: string;
  label: string;
  note: string;
  timestamp: string;
  source: string;
}

export interface MatterRecord {
  id: number;
  trackingRef: string;
  areaSlug: string;
  language: string;
  title: string;
  enquiryText: string;
  aiResponseJson?: AskResult | null;
  activeWindow: number;
  selectedRoute: string;
  selectedAuthority: string;
  courtOnly?: boolean;
  userFactsJson?: Record<string, string>;
  chronologyJson?: ChronologyEntry[];
  documentDraftText: string;
  docPackJson?: DocPackEntry[];
  documentUnlocked: boolean;
  pathwayMode: 'online' | 'offline';
  authorityAccountJson?: {
    portalUrl?: string;
    portalUsername?: string;
    portalRef?: string;
    authorityEmail?: string;
    authorityWhatsapp?: string;
    courierMethod?: string;
    offlineMethod?: 'physical_counter' | 'registered_post' | 'route_to_court';
  };
  milestonesJson?: MatterMilestone[];
  gmailMessageId?: string;
  gmailThreadId?: string;
  sentConfirmed: boolean;
  sentChannel: string;
  status: string;
  deadlineDate: string;
  outcomeNotes: string;
  appRating?: number | null;
  appRatingFeedback?: string;
  completedAt?: string | null;
  updatedAt: string;
}

interface DistrictAuthorityPayload {
  areaSlug: string;
  nearestOffice: LocalizedDistrictOffice | null;
  headOffice: LocalizedDistrictOffice | null;
  allOffices: LocalizedDistrictOffice[];
  precedents: LocalizedPrecedentClaim[];
  withinDistrictRadius: boolean;
}

function cleanDash(value: string): string {
  return (value || '').replace(/\u2014|\u2013/g, '-');
}

function pickLocalized(row: Record<string, unknown>, base: string, lang: Lang): string {
  const s = lang === 'si' ? 'Si' : lang === 'ta' ? 'Ta' : 'En';
  const v = row[`${base}${s}`];
  if (typeof v === 'string' && v.trim()) return cleanDash(v);
  const fallback = row[`${base}En`];
  return typeof fallback === 'string' ? cleanDash(fallback) : '';
}

function pickLocalizedList(row: Record<string, unknown>, base: string, lang: Lang): string[] {
  const s = lang === 'si' ? 'Si' : lang === 'ta' ? 'Ta' : 'En';
  const v = row[`${base}${s}`];
  if (Array.isArray(v) && v.length > 0) return v.map((x) => cleanDash(String(x)));
  const fallback = row[`${base}En`];
  return Array.isArray(fallback) ? fallback.map((x) => cleanDash(String(x))) : [];
}

interface PublicWorkspaceProps {
  activeSubTab?: 'areas' | 'track';
  resumeMatter?: MatterRecord | null;
  onClearResumeMatter?: () => void;
}

export const PublicWorkspace: React.FC<PublicWorkspaceProps> = ({
  activeSubTab = 'areas',
  resumeMatter = null,
  onClearResumeMatter,
}) => {
  const {
    lang,
    user,
    isAuthenticated,
    isFirstSignIn,
    profile,
    gmailAccessToken,
    connectGmailAccess,
    apiFetch,
    refreshProfile,
    refreshNotifications,
  } = useApp();
  const t = UI_TEXT[lang];
  const liveClock = useLiveDateTime(lang);

  const [rightsMaps, setRightsMaps] = useState<RightsMapItem[]>([]);
  const [matters, setMatters] = useState<MatterRecord[]>([]);
  const [selectedSlug, setSelectedSlug] = useState<string>('consumer-affairs');
  const [currentWindow, setCurrentWindow] = useState<number>(1);
  const [activeMatter, setActiveMatter] = useState<MatterRecord | null>(null);
  const [endActionNotice, setEndActionNotice] = useState<string | null>(null);

  // Step 1 - Ask Your Question
  const [queryText, setQueryText] = useState('');
  const [asking, setAsking] = useState(false);
  const [askError, setAskError] = useState<string | null>(null);
  const [askResult, setAskResult] = useState<AskResult | null>(null);
  const [imageBase64, setImageBase64] = useState<string | undefined>();
  const [imageMimeType, setImageMimeType] = useState<string | undefined>();
  const [imageName, setImageName] = useState<string>('');
  const [listening, setListening] = useState(false);
  const [faqFilter, setFaqFilter] = useState('');
  const recognitionRef = useRef<{ stop?: () => void } | null>(null);

  // Step 2 - Flag Wrong Answer & End Action
  const [flagOpen, setFlagOpen] = useState(false);
  const [flagReason, setFlagReason] = useState('');
  const [flagSaved, setFlagSaved] = useState(false);
  const [endingActionBusy, setEndingActionBusy] = useState(false);

  // Step 3 - GPS District Authority & Precedents
  const [userCoords, setUserCoords] = useState<{ lat: number; lng: number }>({ lat: 6.9271, lng: 79.8612 });
  const [gpsStatus, setGpsStatus] = useState<string>('');
  const [districtData, setDistrictData] = useState<DistrictAuthorityPayload | null>(null);
  const [loadingDistrict, setLoadingDistrict] = useState(false);
  const [showAllBranches, setShowAllBranches] = useState(false);

  // Step 4 - Documentation Facts, Chronology Matrix & LKR 500 Unlock
  const [facts, setFacts] = useState({
    complainantName: '',
    complainantAddress: '',
    respondentName: '',
    respondentAddress: '',
    incidentDate: new Date().toISOString().slice(0, 10),
    claimAmountLkr: '',
    summaryOfFacts: '',
    reliefRequested: '',
  });
  const [chronology, setChronology] = useState<ChronologyEntry[]>([
    { date: new Date().toISOString().slice(0, 10), event: '' },
  ]);
  const [paymentMethod, setPaymentMethod] = useState<'card' | 'lankaqr' | 'wallet'>('card');
  const [checkoutBusy, setCheckoutBusy] = useState(false);
  const [checkoutMsg, setCheckoutMsg] = useState<string | null>(null);

  // Step 5 - Complaint Document Pack Verification & Regeneration
  const [docPack, setDocPack] = useState<DocPackEntry[]>([]);
  const [selectedDocIdx, setSelectedDocIdx] = useState(0);
  const [previewDoc, setPreviewDoc] = useState<DocPackEntry | null>(null);
  const [verifyingDocId, setVerifyingDocId] = useState<string | null>(null);
  const [editingDocId, setEditingDocId] = useState<string | null>(null);
  const [revisionInstruction, setRevisionInstruction] = useState('');
  const [revisingDocBusy, setRevisingDocBusy] = useState(false);
  const [docActionMsg, setDocActionMsg] = useState<string | null>(null);

  // Step 6 - Filing Pathway (Dynamic Portal / Email / WhatsApp + Offline 3 Modes)
  const [portalUsername, setPortalUsername] = useState('');
  const [portalRef, setPortalRef] = useState('');
  const [authorityEmailInput, setAuthorityEmailInput] = useState('');
  const [emailSubject, setEmailSubject] = useState('');
  const [emailBody, setEmailBody] = useState('');
  const [offlineMethod, setOfflineMethod] = useState<'physical_counter' | 'registered_post' | 'route_to_court'>(
    'physical_counter'
  );
  const [confirmModalOpen, setConfirmModalOpen] = useState(false);
  const [dispatchBusy, setDispatchBusy] = useState(false);
  const [pathwayFeedback, setPathwayFeedback] = useState<string | null>(null);

  // Step 7 - Track & Follow-up
  const [milestoneLabel, setMilestoneLabel] = useState('Marked Received by Authority / Registry');
  const [milestoneStage, setMilestoneStage] = useState('received');
  const [milestoneNote, setMilestoneNote] = useState('');
  const [trackingBusy, setTrackingBusy] = useState(false);
  const [gmailSyncInfo, setGmailSyncInfo] = useState<string | null>(null);

  // Step 8 - Completion & Mandatory Rating
  const [rating, setRating] = useState<number>(0);
  const [ratingFeedback, setRatingFeedback] = useState('');
  const [outcomeNotes, setOutcomeNotes] = useState('');
  const [completingBusy, setCompletingBusy] = useState(false);
  const [completionError, setCompletionError] = useState<string | null>(null);

  const loadCorpusAndMatters = useCallback(async () => {
    try {
      const mapsRes = await fetch('/api/rights-maps');
      if (mapsRes.ok) {
        const list = (await mapsRes.json()) as RightsMapItem[];
        setRightsMaps(list);
        try {
          localStorage.setItem('neethi_cached_rights_maps', JSON.stringify(list));
        } catch {
          // ignore quota error
        }
      }
    } catch {
      const cached = localStorage.getItem('neethi_cached_rights_maps');
      if (cached) setRightsMaps(JSON.parse(cached) as RightsMapItem[]);
    }

    if (isAuthenticated) {
      try {
        const rows = await apiFetch<MatterRecord[]>('/api/matters');
        setMatters(rows);
      } catch {
        // ignore transient fetch failure
      }
    }
  }, [isAuthenticated, apiFetch]);

  useEffect(() => {
    loadCorpusAndMatters();
  }, [loadCorpusAndMatters]);

  useEffect(() => {
    if (profile?.displayName || profile?.contactAddress) {
      setFacts((prev) => ({
        ...prev,
        complainantName: prev.complainantName || profile?.displayName || '',
        complainantAddress: prev.complainantAddress || profile?.contactAddress || '',
      }));
    }
  }, [profile?.displayName, profile?.contactAddress]);

  const activeArea = useMemo(
    () => rightsMaps.find((r) => r.areaSlug === selectedSlug) || rightsMaps[0] || null,
    [rightsMaps, selectedSlug]
  );

  const activeCourtOnly = Boolean(
    activeMatter?.courtOnly ?? askResult?.courtOnly ?? askResult?.requiresCourtDirectly ?? activeArea?.courtOnly
  );
  const activeMonetarySupported = Boolean(
    askResult?.supportsMonetaryClaim ?? askResult?.involvesMonetaryClaim ?? activeArea?.supportsMonetaryClaim ?? true
  );

  const fetchDistrictAuthority = useCallback(
    async (slug: string, coords: { lat: number; lng: number }, language: Lang) => {
      if (!slug) return;
      setLoadingDistrict(true);
      try {
        const res = await fetch(
          `/api/public/district-authority?areaSlug=${encodeURIComponent(slug)}&lat=${encodeURIComponent(coords.lat)}&lng=${encodeURIComponent(coords.lng)}&lang=${encodeURIComponent(language)}`
        );
        if (res.ok) {
          const payload = (await res.json()) as DistrictAuthorityPayload;
          setDistrictData(payload);
        }
      } catch {
        // fallback cleanly to activeArea
      } finally {
        setLoadingDistrict(false);
      }
    },
    []
  );

  const detectGpsForStep3 = useCallback(() => {
    if (!('geolocation' in navigator)) {
      setGpsStatus('Colombo / Head Office Default (GPS unavailable in browser)');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const next = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setUserCoords(next);
        setGpsStatus(`Live GPS (${next.lat.toFixed(3)}, ${next.lng.toFixed(3)})`);
      },
      () => {
        setGpsStatus('Colombo / Head Office Fallback (Enable GPS permission for district match)');
      },
      { enableHighAccuracy: false, timeout: 6000 }
    );
  }, []);

  useEffect(() => {
    if (currentWindow === 3 || currentWindow === 6) {
      detectGpsForStep3();
    }
  }, [currentWindow, detectGpsForStep3]);

  useEffect(() => {
    if ((currentWindow === 3 || currentWindow === 6) && selectedSlug) {
      fetchDistrictAuthority(selectedSlug, userCoords, lang);
    }
  }, [currentWindow, selectedSlug, userCoords, lang, fetchDistrictAuthority]);

  const hydrateFromMatter = useCallback(
    (m: MatterRecord, targetWindow?: number) => {
      setActiveMatter(m);
      setSelectedSlug(m.areaSlug);
      setQueryText(cleanDash(m.enquiryText));
      if (m.aiResponseJson) {
        setAskResult(m.aiResponseJson as AskResult);
      } else {
        setAskResult(null);
      }

      if (m.userFactsJson && Object.keys(m.userFactsJson).length > 0) {
        setFacts((prev) => ({ ...prev, ...m.userFactsJson }));
      } else {
        setFacts((prev) => ({
          ...prev,
          complainantName: prev.complainantName || profile?.displayName || '',
          complainantAddress: prev.complainantAddress || profile?.contactAddress || '',
          summaryOfFacts: cleanDash(m.enquiryText),
        }));
      }

      if (Array.isArray(m.chronologyJson) && m.chronologyJson.length > 0) {
        setChronology(m.chronologyJson);
      } else {
        setChronology([
          {
            date: m.userFactsJson?.incidentDate || new Date().toISOString().slice(0, 10),
            event: cleanDash(m.userFactsJson?.summaryOfFacts || m.enquiryText),
          },
        ]);
      }

      const docs =
        Array.isArray(m.docPackJson) && m.docPackJson.length > 0
          ? m.docPackJson.map((d) => ({ ...d, verified: Boolean(d.verified) }))
          : m.documentDraftText
            ? [
                {
                  id: 'draft-1',
                  title: `${m.trackingRef} Complaint Document`,
                  templateType: 'complaint',
                  content: cleanDash(m.documentDraftText),
                  generatedAt: m.updatedAt,
                  verified: true,
                },
              ]
            : [];
      setDocPack(docs);
      setSelectedDocIdx(0);
      setAuthorityEmailInput(m.authorityAccountJson?.authorityEmail || '');
      setPortalUsername(m.authorityAccountJson?.portalUsername || '');
      setPortalRef(m.authorityAccountJson?.portalRef || '');
      setOfflineMethod(
        m.courtOnly
          ? 'route_to_court'
          : m.authorityAccountJson?.offlineMethod || 'physical_counter'
      );
      setEmailSubject(cleanDash(`[${m.trackingRef}] ${m.title}`));
      setEmailBody(cleanDash(m.documentDraftText || m.enquiryText));
      if (m.appRating) setRating(m.appRating);
      setRatingFeedback(cleanDash(m.appRatingFeedback || ''));
      setOutcomeNotes(cleanDash(m.outcomeNotes || ''));

      let resolvedWin = targetWindow ?? m.activeWindow ?? 2;
      if (m.courtOnly && (resolvedWin === 4 || resolvedWin === 5)) {
        resolvedWin = 6;
      }
      setCurrentWindow(resolvedWin);
      setEndActionNotice(null);
    },
    [profile?.displayName, profile?.contactAddress]
  );

  useEffect(() => {
    if (activeSubTab === 'track' && matters.length > 0 && currentWindow === 1) {
      const firstOpen = matters.find((m) => m.status !== 'completed' && m.status !== 'info_completed') || matters[0];
      hydrateFromMatter(firstOpen, firstOpen.activeWindow >= 6 ? firstOpen.activeWindow : 7);
    }
  }, [activeSubTab, matters, currentWindow, hydrateFromMatter]);

  useEffect(() => {
    if (resumeMatter) {
      hydrateFromMatter(resumeMatter);
      onClearResumeMatter?.();
    }
  }, [resumeMatter, hydrateFromMatter, onClearResumeMatter]);

  useEffect(() => {
    if (activeArea && !authorityEmailInput) {
      setAuthorityEmailInput(activeArea.authorityEmail || '');
    }
  }, [activeArea, authorityEmailInput]);

  const startFreshComplaint = () => {
    setActiveMatter(null);
    setAskResult(null);
    setAskError(null);
    setQueryText('');
    setImageBase64(undefined);
    setImageMimeType(undefined);
    setImageName('');
    setDocPack([]);
    setSelectedDocIdx(0);
    setCheckoutMsg(null);
    setDocActionMsg(null);
    setPathwayFeedback(null);
    setRating(0);
    setRatingFeedback('');
    setOutcomeNotes('');
    setOfflineMethod('physical_counter');
    setChronology([{ date: new Date().toISOString().slice(0, 10), event: '' }]);
    setFacts({
      complainantName: profile?.displayName || '',
      complainantAddress: profile?.contactAddress || '',
      respondentName: '',
      respondentAddress: '',
      incidentDate: new Date().toISOString().slice(0, 10),
      claimAmountLkr: '',
      summaryOfFacts: '',
      reliefRequested: '',
    });
    setCurrentWindow(1);
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      setAskError('Image exceeds 4 MB limit. Please upload a smaller photo.');
      return;
    }
    setImageName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const [header, b64] = dataUrl.split(',');
      const mimeMatch = header?.match(/data:(.*);base64/);
      setImageBase64(b64);
      setImageMimeType(mimeMatch?.[1] || file.type || 'image/jpeg');
    };
    reader.readAsDataURL(file);
  };

  const toggleVoiceInput = () => {
    if (listening && recognitionRef.current?.stop) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }
    const SpeechRec =
      (window as unknown as Record<string, unknown>).SpeechRecognition ||
      (window as unknown as Record<string, unknown>).webkitSpeechRecognition;
    if (!SpeechRec || typeof SpeechRec !== 'function') {
      setAskError('Voice dictation is not supported in this browser.');
      return;
    }
    const rec = new (SpeechRec as new () => {
      lang: string;
      interimResults: boolean;
      onresult: (ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
      onerror: () => void;
      onend: () => void;
      start: () => void;
      stop: () => void;
    })();
    rec.lang = lang === 'si' ? 'si-LK' : lang === 'ta' ? 'ta-LK' : 'en-US';
    rec.interimResults = false;
    rec.onresult = (ev) => {
      const transcript = Array.from(ev.results)
        .map((r) => r[0]?.transcript || '')
        .join(' ');
      setQueryText((prev) => `${prev ? `${prev} ` : ''}${transcript}`.trim());
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    recognitionRef.current = rec;
    setListening(true);
    rec.start();
  };

  const handleAnalyzeQuestion = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!queryText.trim()) {
      setAskError(
        lang === 'si'
          ? 'කරුණාකර ඔබේ ගැටලුව ඇතුළත් කරන්න හෝ පහත උදාහරණයක් තෝරන්න.'
          : lang === 'ta'
            ? 'தயவுசெய்து உங்கள் கேள்வியை உள்ளிடவும் அல்லது கீழே உள்ள உதாரணத்தைத் தேர்ந்தெடுக்கவும்.'
            : 'Please enter your question or select a sample question below.'
      );
      return;
    }
    setAskError(null);
    setEndActionNotice(null);
    setAsking(true);
    setFlagSaved(false);
    try {
      const result = await apiFetch<AskResult>('/api/public/ask', {
        method: 'POST',
        body: JSON.stringify({
          query: queryText.trim(),
          language: lang,
          imageBase64,
          imageMimeType,
        }),
      });

      const resolvedSlug = result.areaSlug || result.detectedAreaSlug || 'consumer-affairs';
      const isCourt = Boolean(result.courtOnly || result.requiresCourtDirectly);
      setSelectedSlug(resolvedSlug);
      setAskResult(result);
      setAuthorityEmailInput(result.authorityEmail || '');
      if (isCourt) {
        setOfflineMethod('route_to_court');
      }

      const todayStr = new Date().toISOString().slice(0, 10);
      const initialChronology: ChronologyEntry[] = [{ date: todayStr, event: cleanDash(queryText.trim()) }];
      setChronology(initialChronology);
      setFacts((prev) => ({
        ...prev,
        summaryOfFacts: cleanDash(queryText.trim()),
        reliefRequested: cleanDash(result.remedies[0] || ''),
      }));

      if (isAuthenticated) {
        const matchedArea = rightsMaps.find((r) => r.areaSlug === resolvedSlug);
        const defaultPathway =
          isCourt || matchedArea?.onlineChannel === 'none' || !matchedArea?.supportsOnlinePortal ? 'offline' : 'online';

        if (!activeMatter) {
          const created = await apiFetch<MatterRecord>('/api/matters', {
            method: 'POST',
            body: JSON.stringify({
              areaSlug: resolvedSlug,
              language: lang,
              title: cleanDash(result.title || 'Citizen Legal Matter'),
              enquiryText: cleanDash(queryText.trim()),
              aiResponseJson: result,
              activeWindow: 2,
              selectedRoute: cleanDash(result.recommendedRoute),
              selectedAuthority: cleanDash(result.recommendedAuthority),
              courtOnly: isCourt,
              deadlineDate: cleanDash(result.deadlines),
              chronologyJson: initialChronology,
              pathwayMode: defaultPathway,
              authorityAccountJson: {
                portalUrl: result.authorityPortalUrl || '',
                authorityEmail: result.authorityEmail || '',
                authorityWhatsapp: result.authorityWhatsapp || '',
                offlineMethod: isCourt ? 'route_to_court' : 'physical_counter',
              },
            }),
          });
          setActiveMatter(created);
          setMatters((prev) => [created, ...prev]);
        } else {
          const updated = await apiFetch<MatterRecord>(`/api/matters/${activeMatter.id}`, {
            method: 'PATCH',
            body: JSON.stringify({
              activeWindow: Math.max(activeMatter.activeWindow, 2),
              selectedAuthority: cleanDash(result.recommendedAuthority),
              courtOnly: isCourt,
              deadlineDate: cleanDash(result.deadlines),
            }),
          });
          setActiveMatter(updated);
        }
        await refreshProfile();
      }
      setCurrentWindow(2);
    } catch (err: unknown) {
      setAskError(err instanceof Error ? err.message : 'Unable to analyze legal question.');
    } finally {
      setAsking(false);
    }
  };

  const handleEndActionInStep2 = async () => {
    setEndingActionBusy(true);
    try {
      if (activeMatter && isAuthenticated) {
        const updated = await apiFetch<MatterRecord>(`/api/public/matters/${activeMatter.id}/end-action`, {
          method: 'POST',
        });
        setMatters((prev) => [updated, ...prev.filter((m) => m.id !== updated.id)]);
        await refreshNotifications();
      }
      startFreshComplaint();
      setEndActionNotice(
        lang === 'si'
          ? 'ඔබේ නීතිමය විමසුම පැමිණිලි ඉතිහාසයේ සුරැකුණි. අවශ්‍ය නම් නව ගැටලුවක් විමසිය හැක.'
          : lang === 'ta'
            ? 'உங்கள் சட்ட விசாரணை முறைப்பாட்டு வரலாற்றில் சேமிக்கப்பட்டது. புதிய கேள்வியைக் கேட்கலாம்.'
            : 'Inquiry saved to Complaint History. You can ask a new legal question anytime.'
      );
    } catch {
      startFreshComplaint();
    } finally {
      setEndingActionBusy(false);
    }
  };

  const handleFlagWrongAnswer = async () => {
    try {
      await apiFetch('/api/public/wrong-answer', {
        method: 'POST',
        body: JSON.stringify({
          areaSlug: selectedSlug,
          queryText,
          aiResponseExcerpt: askResult ? `${askResult.whatHappened}\n${askResult.yourRights}` : '',
          reason: flagReason.trim() || 'Inaccurate or unclear statutory summary',
        }),
      });
      setFlagSaved(true);
      setFlagOpen(false);
      setFlagReason('');
    } catch {
      // ignore
    }
  };

  const serializedChronologyText = useMemo(() => {
    const valid = chronology.filter((c) => c.event.trim().length > 0);
    if (valid.length === 0) return facts.summaryOfFacts;
    return valid.map((c) => `${c.date || facts.incidentDate}: ${cleanDash(c.event.trim())}`).join('\n');
  }, [chronology, facts.incidentDate, facts.summaryOfFacts]);

  const goToWindow = async (win: number) => {
    if (activeCourtOnly && (win === 4 || win === 5)) {
      win = 6;
    }
    setCurrentWindow(win);
    if (activeMatter) {
      const updatedFacts = {
        ...facts,
        summaryOfFacts: serializedChronologyText || facts.summaryOfFacts,
      };
      apiFetch<MatterRecord>(`/api/matters/${activeMatter.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          activeWindow: win,
          userFactsJson: updatedFacts,
          chronologyJson: chronology.filter((c) => c.event.trim().length > 0),
        }),
      })
        .then((u) => {
          setActiveMatter(u);
          setMatters((prev) => prev.map((x) => (x.id === u.id ? u : x)));
        })
        .catch(() => {});
    }
  };

  const handleCourtOnlyProceedDirect = async () => {
    setOfflineMethod('route_to_court');
    if (activeMatter) {
      try {
        const updated = await apiFetch<MatterRecord>(`/api/matters/${activeMatter.id}`, {
          method: 'PATCH',
          body: JSON.stringify({
            pathwayMode: 'offline',
            courtOnly: true,
            activeWindow: 6,
            authorityAccountJson: {
              ...(activeMatter.authorityAccountJson || {}),
              offlineMethod: 'route_to_court',
            },
          }),
        });
        setActiveMatter(updated);
        setMatters((prev) => prev.map((x) => (x.id === updated.id ? updated : x)));
      } catch {
        // navigate cleanly anyway
      }
    }
    setCurrentWindow(6);
  };

  const handlePayAndUnlockPack = async () => {
    const combinedSummary = serializedChronologyText.trim();
    if (!facts.complainantName.trim() || !facts.respondentName.trim() || !combinedSummary) {
      setCheckoutMsg(
        lang === 'si'
          ? 'කරුණාකර පැමිණිලිකරුගේ නම, විරුද්ධ පාර්ශ්වයේ නම සහ අවම වශයෙන් එක් කාලානුක්‍රමික සිදුවීමක්වත් සම්පූර්ණ කරන්න.'
          : lang === 'ta'
            ? 'முறைப்பாட்டாளர் பெயர், எதிர்மனுதாரர் பெயர் மற்றும் குறைந்தது ஒரு காலவரிசை நிகழ்வை உள்ளிடவும்.'
            : 'Please fill Complainant Name, Respondent Name, and at least one Chronological Event before generating documents.'
      );
      return;
    }
    setCheckoutBusy(true);
    setCheckoutMsg(null);
    const cleanedFacts = {
      ...facts,
      summaryOfFacts: cleanDash(combinedSummary),
      claimAmountLkr: activeMonetarySupported ? facts.claimAmountLkr : '',
    };
    const cleanedChronology = chronology
      .filter((c) => c.event.trim().length > 0)
      .map((c) => ({ date: c.date || facts.incidentDate, event: cleanDash(c.event.trim()) }));

    try {
      let targetMatter = activeMatter;
      if (!targetMatter) {
        targetMatter = await apiFetch<MatterRecord>('/api/matters', {
          method: 'POST',
          body: JSON.stringify({
            areaSlug: selectedSlug,
            language: lang,
            title: cleanDash(askResult?.title || `${facts.respondentName} Complaint`),
            enquiryText: cleanDash(queryText.trim() || combinedSummary),
            aiResponseJson: askResult || undefined,
            activeWindow: 4,
            selectedAuthority: activeArea
              ? pickLocalized(activeArea as unknown as Record<string, unknown>, 'authorityName', lang)
              : '',
            userFactsJson: cleanedFacts,
            chronologyJson: cleanedChronology,
            pathwayMode: activeArea?.supportsOnlinePortal ? 'online' : 'offline',
          }),
        });
      }

      const res = await apiFetch<{
        transaction?: { gatewayRef: string; status: string };
        alreadyUnlocked: boolean;
        matter?: MatterRecord;
        docPack: DocPackEntry[];
        documentText: string;
        refunded: boolean;
      }>('/api/payments/checkout', {
        method: 'POST',
        body: JSON.stringify({
          purpose: 'public_doc_attempt',
          matterId: targetMatter.id,
          paymentMethod,
          language: lang,
          areaSlug: selectedSlug,
          userFacts: cleanedFacts,
          chronology: cleanedChronology,
        }),
      });

      const preparedPack = (res.docPack || []).map((d) => ({ ...d, verified: Boolean(d.verified) }));
      setDocPack(preparedPack);
      setSelectedDocIdx(0);
      setDocActionMsg(null);
      if (res.matter) {
        setActiveMatter(res.matter);
        setMatters((prev) => [res.matter!, ...prev.filter((x) => x.id !== res.matter!.id)]);
        setEmailSubject(cleanDash(`[${res.matter.trackingRef}] ${res.matter.title}`));
        setEmailBody(cleanDash(res.documentText || combinedSummary));
      }
      setCheckoutMsg(
        res.alreadyUnlocked
          ? `Regenerated all ${preparedPack.length} official documents (LKR 0 charged).`
          : `Paid LKR 500 (${res.transaction?.gatewayRef || 'PAID'}). Your ${preparedPack.length} official documents are ready for review in Step 5.`
      );
      await refreshProfile();
      await refreshNotifications();
      setCurrentWindow(5);
    } catch (err: unknown) {
      setCheckoutMsg(err instanceof Error ? err.message : 'Document generation failed.');
      await refreshProfile();
      await refreshNotifications();
    } finally {
      setCheckoutBusy(false);
    }
  };

  const handleToggleVerifyDoc = async (doc: DocPackEntry) => {
    if (!activeMatter) return;
    const nextVerified = !doc.verified;
    setVerifyingDocId(doc.id);
    setDocActionMsg(null);
    try {
      const updated = await apiFetch<MatterRecord>(`/api/public/matters/${activeMatter.id}/verify-doc`, {
        method: 'POST',
        body: JSON.stringify({ docId: doc.id, verified: nextVerified }),
      });
      setActiveMatter(updated);
      if (Array.isArray(updated.docPackJson)) {
        setDocPack(updated.docPackJson.map((d) => ({ ...d, verified: Boolean(d.verified) })));
      }
    } catch (err: unknown) {
      setDocActionMsg(err instanceof Error ? err.message : 'Unable to save verification status.');
    } finally {
      setVerifyingDocId(null);
    }
  };

  const handleRegenerateSingleDoc = async (docId: string) => {
    if (!activeMatter || !revisionInstruction.trim()) return;
    setRevisingDocBusy(true);
    setDocActionMsg(null);
    try {
      const res = await apiFetch<{ matter: MatterRecord; revisedDocId: string }>(
        `/api/public/matters/${activeMatter.id}/regenerate-doc`,
        {
          method: 'POST',
          body: JSON.stringify({
            docId,
            instruction: revisionInstruction.trim(),
            language: lang,
          }),
        }
      );
      setActiveMatter(res.matter);
      setMatters((prev) => prev.map((x) => (x.id === res.matter.id ? res.matter : x)));
      const nextPack = (res.matter.docPackJson || []).map((d) => ({ ...d, verified: Boolean(d.verified) }));
      setDocPack(nextPack);
      const idx = nextPack.findIndex((d) => d.id === docId);
      if (idx >= 0) setSelectedDocIdx(idx);
      setEmailBody(cleanDash(res.matter.documentDraftText || emailBody));
      setEditingDocId(null);
      setRevisionInstruction('');
      setDocActionMsg(
        lang === 'si'
          ? 'ලේඛනය නොමිලේ (රු. 0) යාවත්කාලීන කරන ලදී. කරුණාකර පරීක්ෂා කර තහවුරු කරන්න.'
          : lang === 'ta'
            ? 'ஆவணம் இலவசமாக (ரூ. 0) புதுப்பிக்கப்பட்டது. தயவுசெய்து சரிபார்த்து உறுதிப்படுத்தவும்.'
            : 'Document updated at LKR 0. Please review and click Verify Document to confirm.'
      );
    } catch (err: unknown) {
      setDocActionMsg(err instanceof Error ? err.message : 'Unable to update document.');
    } finally {
      setRevisingDocBusy(false);
    }
  };

  const handleSwitchPathway = async (mode: 'online' | 'offline') => {
    if (!activeMatter) return;
    if (mode === 'online' && (activeCourtOnly || activeArea?.onlineChannel === 'none')) {
      setPathwayFeedback('This authority/court requires the Offline Pathway.');
      return;
    }
    setPathwayFeedback(null);
    try {
      const updated = await apiFetch<MatterRecord>(`/api/matters/${activeMatter.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          pathwayMode: mode,
          authorityAccountJson: {
            ...(activeMatter.authorityAccountJson || {}),
            portalUrl: activeArea?.authorityPortalUrl || '',
            portalUsername,
            portalRef,
            authorityEmail: authorityEmailInput,
            authorityWhatsapp: activeArea?.authorityWhatsapp || '',
            offlineMethod,
          },
        }),
      });
      setActiveMatter(updated);
      setMatters((prev) => prev.map((x) => (x.id === updated.id ? updated : x)));
      setPathwayFeedback(
        mode === 'online'
          ? 'Switched to Online Filing Pathway.'
          : 'Switched to Offline Filing Pathway.'
      );
      await refreshNotifications();
    } catch (err: unknown) {
      setPathwayFeedback(err instanceof Error ? err.message : 'Unable to switch pathway.');
    }
  };

  const handleChangeOfflineMethod = async (
    nextMethod: 'physical_counter' | 'registered_post' | 'route_to_court'
  ) => {
    setOfflineMethod(nextMethod);
    if (activeMatter) {
      apiFetch<MatterRecord>(`/api/matters/${activeMatter.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          pathwayMode: 'offline',
          authorityAccountJson: {
            ...(activeMatter.authorityAccountJson || {}),
            offlineMethod: nextMethod,
          },
        }),
      })
        .then((u) => {
          setActiveMatter(u);
          setMatters((prev) => prev.map((x) => (x.id === u.id ? u : x)));
        })
        .catch(() => {});
    }
  };

  const activeOnlineChannel: 'portal' | 'email' | 'whatsapp' | 'none' = useMemo(() => {
    if (activeCourtOnly) return 'none';
    return activeArea?.onlineChannel || (activeArea?.supportsOnlinePortal ? 'email' : 'none');
  }, [activeArea, activeCourtOnly]);

  const buildWhatsappText = () => {
    const cleanNum = (activeArea?.authorityWhatsapp || '').replace(/[^\d]/g, '');
    const summaryLine = cleanDash(serializedChronologyText || facts.summaryOfFacts || activeMatter?.enquiryText || '');
    const msg = [
      `COMPLAINT SUBMISSION - ${activeMatter?.trackingRef || 'CITIZEN'}`,
      `Legal Area: ${areaTitle}`,
      `Complainant: ${facts.complainantName || profile?.displayName || ''}`,
      `Contact: ${profile?.contactPhone || ''} / ${profile?.email || ''}`,
      `Respondent: ${facts.respondentName || 'Concerned Party'}`,
      `Summary: ${summaryLine.slice(0, 700)}`,
      `Relief Requested: ${cleanDash(facts.reliefRequested || 'Statutory redress')}`,
    ].join('\n');
    return { cleanNum, msg };
  };

  const handleConfirmOnlineProceed = async () => {
    if (!activeMatter) return;
    setDispatchBusy(true);
    setPathwayFeedback(null);
    try {
      if (activeOnlineChannel === 'email') {
        const res = await apiFetch<{ dispatched: boolean; matter: MatterRecord }>(
          `/api/public/matters/${activeMatter.id}/dispatch-email`,
          {
            method: 'POST',
            body: JSON.stringify({
              confirmed: true,
              toEmail: authorityEmailInput.trim(),
              subject: cleanDash(emailSubject.trim()),
              bodyText: cleanDash(emailBody),
              portalUrl: activeArea?.authorityPortalUrl || '',
              portalUsername: portalUsername.trim(),
              portalRef: portalRef.trim(),
              method: 'gmail_oauth',
            }),
          }
        );
        setConfirmModalOpen(false);
        setActiveMatter(res.matter);
        setMatters((prev) => prev.map((x) => (x.id === res.matter.id ? res.matter : x)));
        setCurrentWindow(7);
        await refreshNotifications();
      } else if (activeOnlineChannel === 'whatsapp') {
        const { cleanNum, msg } = buildWhatsappText();
        const waUrl = `https://wa.me/${cleanNum}?text=${encodeURIComponent(msg)}`;
        const link = document.createElement('a');
        link.href = waUrl;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.click();

        const res = await apiFetch<{ dispatched: boolean; matter: MatterRecord }>(
          `/api/public/matters/${activeMatter.id}/dispatch-channel`,
          {
            method: 'POST',
            body: JSON.stringify({
              confirmed: true,
              channel: 'whatsapp',
              authorityWhatsapp: activeArea?.authorityWhatsapp || '',
              note: `Prepared complaint dispatched to official WhatsApp ${activeArea?.authorityWhatsapp || ''}.`,
            }),
          }
        );
        setConfirmModalOpen(false);
        setActiveMatter(res.matter);
        setMatters((prev) => prev.map((x) => (x.id === res.matter.id ? res.matter : x)));
        setCurrentWindow(7);
        await refreshNotifications();
      } else if (activeOnlineChannel === 'portal') {
        const res = await apiFetch<{ dispatched: boolean; matter: MatterRecord }>(
          `/api/public/matters/${activeMatter.id}/dispatch-channel`,
          {
            method: 'POST',
            body: JSON.stringify({
              confirmed: true,
              channel: 'portal',
              portalUrl: activeArea?.authorityPortalUrl || '',
              portalUsername: portalUsername.trim(),
              portalRef: portalRef.trim(),
              note: `Filed via official online portal (${activeArea?.authorityPortalUrl || ''}).`,
            }),
          }
        );
        setConfirmModalOpen(false);
        setActiveMatter(res.matter);
        setMatters((prev) => prev.map((x) => (x.id === res.matter.id ? res.matter : x)));
        setCurrentWindow(7);
        await refreshNotifications();
      }
    } catch (err: unknown) {
      setConfirmModalOpen(false);
      setPathwayFeedback(err instanceof Error ? err.message : 'Unable to proceed with online dispatch.');
    } finally {
      setDispatchBusy(false);
    }
  };

  const handleConfirmOfflineFiled = async () => {
    if (!activeMatter) return;
    setDispatchBusy(true);
    setPathwayFeedback(null);
    const methodLabel =
      offlineMethod === 'registered_post'
        ? 'Registered Post (AD) Dispatch Confirmed'
        : offlineMethod === 'route_to_court'
          ? 'Route to Court / Enrolled Counsel Consultation Initiated'
          : 'Physical Counter Submission Confirmed';
    const targetOfficeName = districtData?.nearestOffice?.officeName || authorityTitle;
    try {
      const updated = await apiFetch<MatterRecord>(`/api/public/matters/${activeMatter.id}/milestone`, {
        method: 'POST',
        body: JSON.stringify({
          stage: 'sent',
          nextStatus: 'sent',
          label: methodLabel,
          note:
            offlineMethod === 'route_to_court'
              ? `Matter routed via verified BASL / Legal Aid directory under ${areaTitle}.`
              : `Submitted via ${offlineMethod.replace('_', ' ')} to ${targetOfficeName}.`,
        }),
      });
      setActiveMatter(updated);
      setMatters((prev) => prev.map((x) => (x.id === updated.id ? updated : x)));
      setCurrentWindow(7);
      await refreshNotifications();
    } catch (err: unknown) {
      setPathwayFeedback(err instanceof Error ? err.message : 'Unable to log offline submission.');
    } finally {
      setDispatchBusy(false);
    }
  };

  const handleCheckGmailReplies = async () => {
    if (!activeMatter) return;
    setTrackingBusy(true);
    setGmailSyncInfo(null);
    try {
      const res = await apiFetch<{
        checked: boolean;
        messageCount: number;
        replyDetected: boolean;
        latestSnippet: string;
        matter: MatterRecord;
      }>(`/api/public/matters/${activeMatter.id}/check-gmail-replies`, {
        method: 'POST',
      });
      setActiveMatter(res.matter);
      setMatters((prev) => prev.map((x) => (x.id === res.matter.id ? res.matter : x)));
      setGmailSyncInfo(
        res.replyDetected
          ? `Reply detected (${res.messageCount} messages in thread): "${cleanDash(res.latestSnippet)}"`
          : `Checked Gmail thread (${res.messageCount} message). No reply from authority yet.`
      );
      await refreshNotifications();
    } catch (err: unknown) {
      setGmailSyncInfo(err instanceof Error ? err.message : 'Unable to check Gmail thread.');
    } finally {
      setTrackingBusy(false);
    }
  };

  const handleLogMilestone = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeMatter) return;
    setTrackingBusy(true);
    try {
      const updated = await apiFetch<MatterRecord>(`/api/public/matters/${activeMatter.id}/milestone`, {
        method: 'POST',
        body: JSON.stringify({
          stage: milestoneStage,
          nextStatus: milestoneStage,
          label: cleanDash(milestoneLabel),
          note: cleanDash(milestoneNote),
        }),
      });
      setActiveMatter(updated);
      setMatters((prev) => prev.map((x) => (x.id === updated.id ? updated : x)));
      setMilestoneNote('');
      await refreshNotifications();
    } finally {
      setTrackingBusy(false);
    }
  };

  const handleCompleteMatter = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeMatter) return;
    if (rating < 1 || rating > 5) {
      setCompletionError('Please select a 1 to 5 star Neethi App Rating before completing this complaint.');
      return;
    }
    setCompletionError(null);
    setCompletingBusy(true);
    try {
      const updated = await apiFetch<MatterRecord>(`/api/public/matters/${activeMatter.id}/complete`, {
        method: 'POST',
        body: JSON.stringify({
          rating,
          feedback: cleanDash(ratingFeedback),
          outcomeNotes: cleanDash(outcomeNotes),
        }),
      });
      setActiveMatter(updated);
      setMatters((prev) => prev.map((x) => (x.id === updated.id ? updated : x)));
      await refreshNotifications();
    } catch (err: unknown) {
      setCompletionError(err instanceof Error ? err.message : 'Unable to close complaint.');
    } finally {
      setCompletingBusy(false);
    }
  };

  const windowTitles = [
    t.win1Title,
    t.win2Title,
    t.win3Title,
    t.win4Title,
    t.win5Title,
    t.win6Title,
    t.win7Title,
    t.win8Title,
  ];

  const areaTitle =
    cleanDash(askResult?.areaName || '') ||
    (activeArea ? pickLocalized(activeArea as unknown as Record<string, unknown>, 'name', lang) : '');
  const authorityTitle = activeArea
    ? pickLocalized(activeArea as unknown as Record<string, unknown>, 'authorityName', lang)
    : '';
  const deadlineRule = activeArea
    ? pickLocalized(activeArea as unknown as Record<string, unknown>, 'deadlineRule', lang)
    : '';
  const currentPathway: 'online' | 'offline' =
    activeCourtOnly || activeOnlineChannel === 'none'
      ? 'offline'
      : activeMatter?.pathwayMode || (activeArea?.supportsOnlinePortal ? 'online' : 'offline');

  const verifiedCount = docPack.filter((d) => Boolean(d.verified)).length;
  const allDocsVerified = docPack.length > 0 && verifiedCount === docPack.length;
  const activeDoc = docPack[selectedDocIdx] || docPack[0];

  const firstName =
    profile?.firstName?.trim() || profile?.displayName?.trim().split(/\s+/)[0] || 'Citizen';
  const greetingText = isFirstSignIn ? `Welcome ${firstName}!` : `Welcome Back ${firstName}!`;

  const curatedSampleFaqs = useMemo(() => {
    const rows: Array<{
      areaSlug: string;
      areaName: string;
      question: string;
      answer: string;
    }> = [];
    for (const area of rightsMaps) {
      const aName = pickLocalized(area as unknown as Record<string, unknown>, 'name', lang);
      for (const f of area.faqs || []) {
        const q = pickLocalized(f as unknown as Record<string, unknown>, 'q', lang);
        const a = pickLocalized(f as unknown as Record<string, unknown>, 'a', lang);
        if (q) rows.push({ areaSlug: area.areaSlug, areaName: aName, question: q, answer: a });
      }
    }
    const qLower = faqFilter.trim().toLowerCase();
    if (!qLower) return rows.slice(0, 8);
    return rows
      .filter(
        (r) =>
          r.question.toLowerCase().includes(qLower) ||
          r.areaName.toLowerCase().includes(qLower) ||
          r.answer.toLowerCase().includes(qLower)
      )
      .slice(0, 12);
  }, [rightsMaps, lang, faqFilter]);

  const offlineGuides = activeArea?.offlineGuidesJson;
  const counterOfficerTitle = offlineGuides
    ? pickLocalized(offlineGuides as unknown as Record<string, unknown>, 'counterOfficer', lang)
    : 'Duty Intake Officer';
  const physicalSteps = offlineGuides
    ? pickLocalizedList(offlineGuides as unknown as Record<string, unknown>, 'physicalCounter', lang)
    : [];
  const registeredPostSteps = offlineGuides
    ? pickLocalizedList(offlineGuides as unknown as Record<string, unknown>, 'registeredPost', lang)
    : [];
  const requiredAnnexures = offlineGuides
    ? pickLocalizedList(offlineGuides as unknown as Record<string, unknown>, 'requiredAnnexures', lang)
    : [];

  const displayOffice = districtData?.nearestOffice || districtData?.headOffice || null;
  const shareBriefText = useMemo(() => {
    const parts = [
      `Matter Title: ${cleanDash(activeMatter?.title || askResult?.title || 'Legal Assistance Request')}`,
      `Legal Area: ${areaTitle}`,
      `Tracking Reference: ${activeMatter?.trackingRef || 'INQUIRY'}`,
      `Complainant: ${facts.complainantName || profile?.displayName || ''} (${profile?.contactPhone || ''} / ${profile?.email || ''})`,
      `Summary of Facts:\n${cleanDash(serializedChronologyText || activeMatter?.enquiryText || queryText || '')}`,
    ];
    if (askResult?.deadlines) parts.push(`Deadlines / Prescription: ${cleanDash(askResult.deadlines)}`);
    return parts.join('\n\n');
  }, [activeMatter, askResult, areaTitle, facts.complainantName, profile, serializedChronologyText, queryText]);

  return (
    <main className="mx-auto max-w-[1280px] px-4 py-6 pb-24 md:px-6 space-y-6">
      {currentWindow === 1 && (
        <section className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-950 text-white px-5 py-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg sm:text-xl font-bold tracking-tight">{greetingText}</h2>
            <p className="text-xs text-zinc-300 mt-0.5">
              {lang === 'si'
                ? 'ශ්‍රී ලංකා මහජන නීති සහාය - අසීමිත නොමිලේ විමසුම් සහ නිල පැමිණිලි ලේඛන.'
                : lang === 'ta'
                  ? 'இலங்கை பொது சட்ட உதவி - வரம்பற்ற இலவச கேள்விகள் மற்றும் அதிகாரப்பூர்வ ஆவணங்கள்.'
                  : 'Public Tier legal assistance - unlimited free legal inquiries and formal complaint preparation.'}
            </p>
          </div>
          <div className="text-[11px] font-mono text-zinc-300 border border-zinc-800 rounded-lg px-3 py-1.5">
            {liveClock.fullStamp}
          </div>
        </section>
      )}

      {/* Top Context Bar + 8-Step Stepper (Completed = Ash, Active = Black, Future = White) */}
      <section className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-500">
              <span className="font-semibold text-zinc-950 dark:text-white">{t.navPublic}</span>
              <span>·</span>
              <span>{t.tokensRemaining}</span>
              {activeMatter && (
                <>
                  <span>·</span>
                  <span className="font-mono font-semibold text-zinc-950 dark:text-white">{activeMatter.trackingRef}</span>
                </>
              )}
            </div>
            <h1 className="mt-1 text-xl sm:text-2xl font-bold tracking-tight text-zinc-950 dark:text-white">
              {windowTitles[currentWindow - 1]}
            </h1>
          </div>

          <div className="flex items-center gap-2">
            {currentWindow > 1 && (
              <button
                type="button"
                onClick={() => {
                  const prevWin = activeCourtOnly && currentWindow === 6 ? 3 : currentWindow - 1;
                  goToWindow(prevWin);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 dark:border-zinc-700 px-3 py-1.5 text-xs font-semibold hover:bg-zinc-100 dark:hover:bg-zinc-800 whitespace-nowrap"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Back</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => startFreshComplaint()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-950 dark:bg-white px-3 py-1.5 text-xs font-semibold text-white dark:text-zinc-950 hover:opacity-90 whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>New Inquiry</span>
            </button>
          </div>
        </div>

        {/* 8 Dedicated Steps Indicator: Completed = Ash, Active = Black, Unattempted = White */}
        <div className="grid grid-cols-4 sm:grid-cols-8 gap-1.5 pt-1">
          {windowTitles.map((label, idx) => {
            const step = idx + 1;
            const isActive = currentWindow === step;
            const isCourtSkipped = activeCourtOnly && (step === 4 || step === 5);

            const canJumpStep = (() => {
              if (isCourtSkipped) return false;
              if (step === 1) return true;
              if (!askResult && !activeMatter) return false;
              if (step === 2 || step === 3) return true;
              if (step === 4) return !activeCourtOnly;
              if (step === 5) return !activeCourtOnly && (docPack.length > 0 || Boolean(activeMatter?.documentUnlocked));
              if (step === 6) {
                return (
                  activeCourtOnly ||
                  allDocsVerified ||
                  Boolean(activeMatter && activeMatter.activeWindow >= 6) ||
                  Boolean(activeMatter?.sentConfirmed)
                );
              }
              if (step === 7 || step === 8) {
                return Boolean(activeMatter && (activeMatter.sentConfirmed || activeMatter.activeWindow >= 7 || activeMatter.status === 'completed'));
              }
              return false;
            })();

            const isCompleted =
              !isActive &&
              !isCourtSkipped &&
              (step < currentWindow ||
                (step === 5 && allDocsVerified && currentWindow >= 5) ||
                (activeMatter?.status === 'completed' && step <= 8) ||
                Boolean(activeMatter && step < activeMatter.activeWindow && canJumpStep));

            const pillClasses = isCourtSkipped
              ? 'border-zinc-200 bg-zinc-100 text-zinc-400 opacity-55 cursor-not-allowed dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-600'
              : isActive
                ? 'border-black bg-black text-white shadow-sm dark:border-zinc-300'
                : isCompleted
                  ? 'border-zinc-400 bg-zinc-300 text-zinc-900 hover:bg-zinc-400/70 dark:border-zinc-600 dark:bg-zinc-700 dark:text-zinc-100'
                  : canJumpStep
                    ? 'border-zinc-300 bg-white text-zinc-900 hover:bg-zinc-100 dark:border-zinc-300 dark:bg-white dark:text-zinc-900'
                    : 'border-zinc-300 bg-white text-zinc-500 opacity-75 cursor-not-allowed dark:border-zinc-400 dark:bg-white dark:text-zinc-600';

            return (
              <button
                key={step}
                type="button"
                disabled={!canJumpStep}
                onClick={() => goToWindow(step)}
                className={`rounded-lg border px-2 py-2 text-left transition-colors ${pillClasses}`}
              >
                <div className="flex items-center justify-between text-[10px] font-mono opacity-85">
                  <span>0{step}</span>
                  {isCourtSkipped && <span>Skip</span>}
                </div>
                <div className="text-[11px] font-semibold truncate">{label.replace(/^\d+\.\s*/, '')}</div>
              </button>
            );
          })}
        </div>
      </section>

      {/* ================= STEP 01: ASK YOUR QUESTION ================= */}
      {currentWindow === 1 && (
        <section className="space-y-6">
          {endActionNotice && (
            <div className="rounded-xl border border-zinc-300 dark:border-zinc-700 bg-zinc-100 dark:bg-zinc-900 px-4 py-3 text-xs font-semibold flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>{endActionNotice}</span>
              </div>
              <button type="button" onClick={() => setEndActionNotice(null)} aria-label="Dismiss notice">
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {matters.length > 0 && (
            <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4 sm:p-5 space-y-3">
              <h2 className="text-sm font-bold text-zinc-950 dark:text-white">
                {lang === 'si'
                  ? 'ඔබගේ සක්‍රිය සහ පෙර පැමිණිලි'
                  : lang === 'ta'
                    ? 'உங்கள் செயலில் உள்ள மற்றும் முந்தைய முறைப்பாடுகள்'
                    : 'Resume Your Active & Past Complaints'}
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {matters.slice(0, 6).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => hydrateFromMatter(m)}
                    className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 p-3.5 text-left hover:border-zinc-950 dark:hover:border-white transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-zinc-500">
                      <span>{m.trackingRef}</span>
                      <span>
                        Step 0{m.activeWindow || 2} ·{' '}
                        {m.status === 'info_completed' ? 'INFO SAVED' : m.status.toUpperCase()}
                      </span>
                    </div>
                    <div className="mt-1 text-sm font-semibold text-zinc-950 dark:text-white line-clamp-1">
                      {cleanDash(m.title)}
                    </div>
                    <div className="mt-1 text-xs text-zinc-500">
                      {m.courtOnly
                        ? 'Court-Only Route'
                        : m.pathwayMode === 'offline'
                          ? 'Offline Pathway'
                          : 'Online Pathway'}
                      {!m.courtOnly && (m.documentUnlocked ? ' · Docs Ready' : ' · LKR 500 Pending')}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 sm:p-6 space-y-5">
            <div className="border-b border-zinc-200 dark:border-zinc-800 pb-4">
              <div className="text-xs font-mono text-zinc-500">
                {lang === 'si'
                  ? 'ස්වයංක්‍රීය නීති ක්ෂේත්‍ර හඳුනාගැනීම'
                  : lang === 'ta'
                    ? 'தானியங்கி சட்டத் துறை வகைப்படுத்தல்'
                    : 'Automatic Sri Lankan Legal Area Classification'}
              </div>
              <h2 className="mt-1 text-lg font-bold text-zinc-950 dark:text-white">{t.selectArea}</h2>
            </div>

            <form onSubmit={handleAnalyzeQuestion} className="space-y-4">
              <textarea
                rows={5}
                value={queryText}
                onChange={(e) => setQueryText(e.target.value)}
                placeholder={t.askPlaceholder}
                className="w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 p-4 text-sm outline-none focus:border-zinc-950 dark:focus:border-white"
              />

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={toggleVoiceInput}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold whitespace-nowrap ${
                      listening
                        ? 'border-red-600 bg-red-600 text-white'
                        : 'border-zinc-300 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                    }`}
                  >
                    {listening ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
                    <span>{listening ? 'Stop Voice' : t.voiceInput}</span>
                  </button>

                  <label className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 dark:border-zinc-700 px-3 py-2 text-xs font-semibold hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer whitespace-nowrap">
                    <Camera className="h-3.5 w-3.5" />
                    <span>{imageName ? imageName : t.attachPhoto}</span>
                    <input type="file" accept="image/*" onChange={handlePhotoUpload} className="hidden" />
                  </label>
                </div>

                <button
                  type="submit"
                  disabled={asking}
                  className="inline-flex items-center gap-2 rounded-lg bg-zinc-950 dark:bg-white px-5 py-2.5 text-xs font-semibold text-white dark:text-zinc-950 hover:opacity-90 disabled:opacity-60 whitespace-nowrap"
                >
                  <Scale className="h-4 w-4" />
                  <span>{asking ? t.analyzing : t.askButton}</span>
                </button>
              </div>

              {askError && (
                <div className="rounded-lg border border-red-300 dark:border-red-900 bg-red-50 dark:bg-red-950/40 px-3.5 py-2.5 text-xs text-red-700 dark:text-red-300">
                  {askError}
                </div>
              )}
            </form>

            {/* Sample Verified Questions Across Sri Lankan Law */}
            {curatedSampleFaqs.length > 0 && (
              <div className="pt-5 border-t border-zinc-200 dark:border-zinc-800 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-500 flex items-center gap-1.5">
                    <HelpCircle className="h-3.5 w-3.5" />
                    <span>
                      {lang === 'si'
                        ? 'ශ්‍රී ලංකා නීතිය යටතේ බහුලව අසන සත්‍යාපිත ප්‍රශ්න'
                        : lang === 'ta'
                          ? 'இலங்கைச் சட்டத்தின் கீழ் பொதுவான சரிபார்க்கப்பட்ட கேள்விகள்'
                          : 'Verified Sri Lankan Sample Legal Questions'}
                    </span>
                  </h3>
                  <input
                    type="text"
                    value={faqFilter}
                    onChange={(e) => setFaqFilter(e.target.value)}
                    placeholder={
                      lang === 'si'
                        ? 'උදාහරණ සොයන්න...'
                        : lang === 'ta'
                          ? 'உதாரணங்களைத் தேடுங்கள்...'
                          : 'Filter sample questions...'
                    }
                    className="w-full sm:w-64 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-1.5 text-xs outline-none"
                  />
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {curatedSampleFaqs.map((faq, i) => (
                    <div
                      key={`${faq.areaSlug}-${i}`}
                      className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 p-3.5 space-y-2"
                    >
                      <div className="text-[10px] font-mono uppercase text-zinc-500">{faq.areaName}</div>
                      <div className="text-xs font-bold text-zinc-950 dark:text-white">{faq.question}</div>
                      <p className="text-xs text-zinc-600 dark:text-zinc-400 line-clamp-2">{faq.answer}</p>
                      <button
                        type="button"
                        onClick={() => setQueryText(faq.question)}
                        className="text-[11px] font-semibold underline text-zinc-900 dark:text-zinc-100"
                      >
                        {lang === 'si'
                          ? 'මෙම ප්‍රශ්නය භාවිතා කරන්න'
                          : lang === 'ta'
                            ? 'இந்தக் கேள்வியைப் பயன்படுத்து'
                            : 'Use this question'}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {/* ================= STEP 02: LEGALITY (KNOW YOUR RIGHT) ================= */}
      {currentWindow === 2 && (
        <section className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 sm:p-6 space-y-5">
          {!askResult ? (
            <div className="py-10 text-center space-y-3">
              <p className="text-sm text-zinc-600 dark:text-zinc-400">
                Submit a question in Step 1 first to inspect your verified rights analysis.
              </p>
              <button
                type="button"
                onClick={() => setCurrentWindow(1)}
                className="rounded-lg bg-zinc-950 dark:bg-white px-4 py-2 text-xs font-semibold text-white dark:text-zinc-950"
              >
                Go to Step 1 - Ask Your Question
              </button>
            </div>
          ) : (
            <>
              {/* Prominent Auto-Classified Legal Area Banner */}
              <div className="rounded-xl border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-[10px] font-mono uppercase tracking-wider text-zinc-500">
                    {t.legalAreaLabel}
                  </div>
                  <div className="text-base sm:text-lg font-bold text-zinc-950 dark:text-white mt-0.5">
                    {areaTitle}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2.5 py-1 text-[11px] font-semibold">
                    {activeCourtOnly
                      ? lang === 'si'
                        ? 'අධිකරණ ක්‍රියාමාර්ග පමණි'
                        : lang === 'ta'
                          ? 'நீதிமன்ற நடவடிக்கை மட்டும்'
                          : 'Court-Only Jurisdiction'
                      : activeOnlineChannel !== 'none'
                        ? `Online (${activeOnlineChannel.toUpperCase()}) & Offline`
                        : 'Offline Filing Pathway'}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-zinc-200 dark:border-zinc-800 pb-4">
                <div>
                  <div className="text-xs text-zinc-500">
                    {askResult.sourceVerified ? 'Source Verified · Sri Lankan Corpus' : 'General Information · Legal Aid Advised'}
                  </div>
                  <h2 className="mt-1 text-xl font-bold text-zinc-950 dark:text-white">{cleanDash(askResult.title)}</h2>
                </div>
                <button
                  type="button"
                  onClick={() => setFlagOpen((v) => !v)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 dark:border-zinc-700 px-3 py-1.5 text-xs font-semibold hover:bg-zinc-100 dark:hover:bg-zinc-800 whitespace-nowrap"
                >
                  <Flag className="h-3.5 w-3.5" />
                  <span>{t.flagWrong}</span>
                </button>
              </div>

              {flagSaved && (
                <div className="rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3.5 py-2 text-xs">
                  Thank you - inaccuracy report recorded for legal corpus review.
                </div>
              )}

              {flagOpen && (
                <div className="rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 p-3.5 space-y-2">
                  <label className="block text-xs font-semibold">Describe what looks inaccurate or missing</label>
                  <div className="flex flex-wrap gap-2">
                    <input
                      type="text"
                      value={flagReason}
                      onChange={(e) => setFlagReason(e.target.value)}
                      placeholder="e.g., wrong deadline or outdated section"
                      className="flex-1 min-w-[200px] rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-1.5 text-xs"
                    />
                    <button
                      type="button"
                      onClick={handleFlagWrongAnswer}
                      className="rounded-lg bg-zinc-950 dark:bg-white px-3.5 py-1.5 text-xs font-semibold text-white dark:text-zinc-950"
                    >
                      Submit Report
                    </button>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 p-4 space-y-1.5">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-500">{t.whatHappened}</h3>
                  <p className="text-sm text-zinc-800 dark:text-zinc-200 leading-relaxed">{cleanDash(askResult.whatHappened)}</p>
                </div>

                <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 p-4 space-y-1.5">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-500">{t.yourRights}</h3>
                  <p className="text-sm text-zinc-800 dark:text-zinc-200 leading-relaxed">{cleanDash(askResult.yourRights)}</p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 p-4 space-y-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-500">{t.remedies}</h3>
                  <ul className="space-y-1.5 text-sm list-disc pl-5 text-zinc-800 dark:text-zinc-200">
                    {askResult.remedies.map((rem, idx) => (
                      <li key={idx}>{cleanDash(rem)}</li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 p-4 space-y-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-500">{t.citationsTitle}</h3>
                  <div className="space-y-2">
                    {askResult.citations.length > 0 ? (
                      askResult.citations.map((c, idx) => (
                        <div key={idx} className="text-xs border-b border-zinc-100 dark:border-zinc-800 pb-2 last:border-0">
                          <div className="font-semibold text-zinc-950 dark:text-white">{cleanDash(c.reference)}</div>
                          <div className="text-zinc-600 dark:text-zinc-400">{cleanDash(c.relevance)}</div>
                          <div className="font-mono text-[10px] text-zinc-500">Checked: {c.checkedDate || '2026-12-08'}</div>
                        </div>
                      ))
                    ) : (
                      <div className="text-xs text-zinc-600 dark:text-zinc-400">
                        Verify specific facts with the Legal Aid Commission of Sri Lanka (011-2433618).
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Parallel End Action + Continue to Recommended Action */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-200 dark:border-zinc-800 pt-4">
                <p className="text-xs text-zinc-500 max-w-md">{t.disclaimer}</p>
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    disabled={endingActionBusy}
                    onClick={handleEndActionInStep2}
                    className="inline-flex items-center gap-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-4 py-2.5 text-xs font-semibold text-zinc-900 dark:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 whitespace-nowrap"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    <span>{endingActionBusy ? 'Saving...' : t.endActionBtn}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => goToWindow(3)}
                    className="inline-flex items-center gap-2 rounded-lg bg-zinc-950 dark:bg-white px-5 py-2.5 text-xs font-semibold text-white dark:text-zinc-950 hover:opacity-90 whitespace-nowrap"
                  >
                    <span>{t.continueToActionBtn}</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </>
          )}
        </section>
      )}

      {/* ================= STEP 03: RECOMMEND ACTION (GPS DISTRICT OFFICE + PRECEDENT CLAIMS; NO ATTORNEYS) ================= */}
      {currentWindow === 3 && activeArea && (
        <section className="space-y-5">
          <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 sm:p-6 space-y-5">
            {/* Live GPS Nearest Authority Card */}
            <div className="rounded-xl border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-[10px] font-mono uppercase tracking-wider text-zinc-500 flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5" />
                    <span>
                      {lang === 'si'
                        ? 'ආසන්නතම දිස්ත්‍රික් / ප්‍රාදේශීය අධිකාරිය (GPS)'
                        : lang === 'ta'
                          ? 'அருகிலுள்ள மாவட்ட / பிராந்திய அதிகாரி (GPS)'
                          : 'Nearest Competent District / Regional Authority (GPS)'}
                    </span>
                  </div>
                  <h2 className="mt-1 text-lg sm:text-xl font-bold text-zinc-950 dark:text-white">
                    {displayOffice?.officeName || cleanDash(askResult?.recommendedAuthority || authorityTitle)}
                  </h2>
                </div>

                <button
                  type="button"
                  onClick={detectGpsForStep3}
                  disabled={loadingDistrict}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-1.5 text-xs font-semibold hover:bg-zinc-100 dark:hover:bg-zinc-800 whitespace-nowrap"
                >
                  <LocateFixed className="h-3.5 w-3.5" />
                  <span>{loadingDistrict ? 'Updating...' : 'Refresh GPS'}</span>
                </button>
              </div>

              {displayOffice ? (
                <div className="space-y-2 text-xs">
                  <div className="flex flex-wrap items-center gap-2 text-[11px]">
                    <span className="rounded bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 px-2 py-0.5 font-semibold">
                      {districtData?.withinDistrictRadius
                        ? `District Match (${displayOffice.district})`
                        : `Nearby Regional / Head Office Fallback (${displayOffice.district})`}
                    </span>
                    <span className="font-mono text-zinc-600 dark:text-zinc-400">
                      {displayOffice.distanceKm.toFixed(1)} km - {gpsStatus || 'Sri Lanka'}
                    </span>
                  </div>
                  <p className="text-zinc-700 dark:text-zinc-300 font-medium">{displayOffice.address}</p>
                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    {displayOffice.phone && (
                      <a
                        href={`tel:${displayOffice.phone.replace(/[^\d+]/g, '')}`}
                        className="inline-flex items-center gap-1 font-mono font-semibold underline text-zinc-950 dark:text-white"
                      >
                        <Phone className="h-3 w-3" />
                        <span>{displayOffice.phone}</span>
                      </a>
                    )}
                    {displayOffice.email && (
                      <span className="inline-flex items-center gap-1 text-zinc-600 dark:text-zinc-400">
                        <Mail className="h-3 w-3" />
                        <span>{displayOffice.email}</span>
                      </span>
                    )}
                    {displayOffice.whatsapp && (
                      <span className="inline-flex items-center gap-1 text-zinc-600 dark:text-zinc-400 font-mono">
                        <MessageCircle className="h-3 w-3" />
                        <span>WhatsApp: {displayOffice.whatsapp}</span>
                      </span>
                    )}
                    <a
                      href={`https://www.google.com/maps/dir/?api=1&destination=${displayOffice.lat},${displayOffice.lng}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 font-semibold underline text-zinc-800 dark:text-zinc-200"
                    >
                      <Navigation className="h-3 w-3" />
                      <span>Directions</span>
                    </a>
                  </div>
                  {displayOffice.hours && (
                    <div className="text-[11px] text-zinc-500">Hours: {displayOffice.hours}</div>
                  )}
                </div>
              ) : (
                <p className="text-xs text-zinc-600 dark:text-zinc-400">{cleanDash(activeArea.authorityContact)}</p>
              )}

              {districtData && districtData.allOffices.length > 1 && (
                <div className="pt-2 border-t border-zinc-200 dark:border-zinc-800">
                  <button
                    type="button"
                    onClick={() => setShowAllBranches((v) => !v)}
                    className="text-[11px] font-semibold underline text-zinc-700 dark:text-zinc-300"
                  >
                    {showAllBranches
                      ? 'Hide other regional / district offices'
                      : `View all ${districtData.allOffices.length} regional / district offices`}
                  </button>
                  {showAllBranches && (
                    <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {districtData.allOffices.map((o) => (
                        <div
                          key={o.id}
                          className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-2.5 text-[11px] space-y-0.5"
                        >
                          <div className="font-bold flex items-center justify-between">
                            <span>{o.officeName}</span>
                            <span className="font-mono text-zinc-500">{o.distanceKm.toFixed(1)} km</span>
                          </div>
                          <div className="text-zinc-600 dark:text-zinc-400">{o.address}</div>
                          <div className="font-mono">{o.phone}</div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Deadlines & Pathway Compatibility */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 p-4 space-y-1.5">
                <div className="text-xs font-bold uppercase tracking-wider text-zinc-500">{t.deadlines}</div>
                <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                  {cleanDash(askResult?.deadlines || deadlineRule)}
                </p>
              </div>

              <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 p-4 space-y-1.5">
                <div className="text-xs font-bold uppercase tracking-wider text-zinc-500">
                  Filing Pathway Compatibility
                </div>
                <p className="text-sm text-zinc-800 dark:text-zinc-200">
                  {activeCourtOnly
                    ? t.courtOnlyNotice
                    : activeOnlineChannel === 'portal'
                      ? `Online Authority Portal (${activeArea.authorityPortalUrl}) plus Offline Physical Counter / Registered Post / Route to Court.`
                      : activeOnlineChannel === 'whatsapp'
                        ? `Official Authority WhatsApp (${activeArea.authorityWhatsapp}) plus Offline Physical Counter / Registered Post / Route to Court.`
                        : activeOnlineChannel === 'email'
                          ? `Official Gmail Dispatch (${activeArea.authorityEmail}) plus Offline Physical Counter / Registered Post / Route to Court.`
                          : 'Offline Filing Pathway (Physical Counter, Registered Post AD, or Route to Court).'}
                </p>
              </div>
            </div>

            {/* Recommended Action & Precedent Claims */}
            <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-bold uppercase tracking-wider text-zinc-500">
                  {lang === 'si'
                    ? 'නිර්දේශිත ක්‍රියාමාර්ගය සහ පූර්වාදර්ශී හිමිකම් / දඬුවම්'
                    : lang === 'ta'
                      ? 'பரிந்துரைக்கப்பட்ட நடவடிக்கை & முன்னோடி நிவாரணங்கள்'
                      : 'Recommended Action & Precedent Remedies'}
                </div>
                <span className="text-[11px] font-mono text-zinc-500">{areaTitle}</span>
              </div>

              {askResult?.recommendedOutcomeSummary && (
                <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 p-3 text-xs leading-relaxed text-zinc-800 dark:text-zinc-200">
                  <strong>Expected Remedy If Facts Proven:</strong> {cleanDash(askResult.recommendedOutcomeSummary)}
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {(districtData?.precedents || []).map((p) => (
                  <div
                    key={p.id}
                    className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 p-3.5 space-y-1.5 text-xs"
                  >
                    <div className="font-bold text-zinc-950 dark:text-white">{p.title}</div>
                    <div className="text-[11px] font-mono text-zinc-500">Claim Period: {p.claimPeriod}</div>
                    <div className="text-zinc-700 dark:text-zinc-300">
                      <strong>Remedy / Claim Awarded:</strong> {p.awardedOutcome}
                    </div>
                    <div className="text-zinc-700 dark:text-zinc-300">
                      <strong>Wrongdoer Penalties & Consequences:</strong> {p.wrongdoerConsequences}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Documents Prepared OR Court-Only Direct Fast-Track Notice */}
            {activeCourtOnly ? (
              <div className="rounded-xl border border-zinc-950 dark:border-white bg-zinc-50 dark:bg-zinc-950 p-4 space-y-2">
                <div className="text-xs font-bold uppercase tracking-wider text-zinc-950 dark:text-white flex items-center gap-1.5">
                  <Scale className="h-4 w-4" />
                  <span>Direct Court & BASL Counsel Routing (LKR 0 Document Fee)</span>
                </div>
                <p className="text-xs text-zinc-700 dark:text-zinc-300">{t.courtOnlyNotice}</p>
              </div>
            ) : (
              <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 p-4 space-y-2">
                <div className="text-xs font-bold uppercase tracking-wider text-zinc-500">
                  Documents Prepared Under LKR 500 Unlock For This Complaint
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {activeArea.docTemplates.map((tpl) => (
                    <div
                      key={tpl.id}
                      className="flex items-center gap-2 rounded-lg border border-zinc-200 dark:border-zinc-800 px-3 py-2 text-xs font-medium"
                    >
                      <FileText className="h-3.5 w-3.5 shrink-0 text-zinc-500" />
                      <span>{pickLocalized(tpl as unknown as Record<string, unknown>, 'name', lang)}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex flex-wrap justify-end gap-3 pt-2">
              {activeCourtOnly ? (
                <button
                  type="button"
                  onClick={handleCourtOnlyProceedDirect}
                  className="inline-flex items-center gap-2 rounded-lg bg-zinc-950 dark:bg-white px-5 py-2.5 text-xs font-semibold text-white dark:text-zinc-950 hover:opacity-90 whitespace-nowrap"
                >
                  <span>Proceed Directly to Route to Court (Free - No Doc Fee)</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => goToWindow(4)}
                  className="inline-flex items-center gap-2 rounded-lg bg-zinc-950 dark:bg-white px-5 py-2.5 text-xs font-semibold text-white dark:text-zinc-950 hover:opacity-90 whitespace-nowrap"
                >
                  <span>Prepare Formal Documents (Step 4)</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>
        </section>
      )}

      {/* ================= STEP 04: DOCUMENTATION & LKR 500 FEE (CHRONOLOGY BUILDER + NAMED LOCKED PREVIEW) ================= */}
      {currentWindow === 4 && activeArea && !activeCourtOnly && (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 space-y-4">
            <div className="border-b border-zinc-200 dark:border-zinc-800 pb-3">
              <h2 className="text-base font-bold text-zinc-950 dark:text-white">{t.win4Title}</h2>
              <p className="text-xs text-zinc-500 mt-1">{t.blurredHint}</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Complainant Full Name *</label>
                <input
                  type="text"
                  value={facts.complainantName}
                  onChange={(e) => setFacts({ ...facts, complainantName: e.target.value })}
                  className="w-full rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Complainant Address *</label>
                <input
                  type="text"
                  value={facts.complainantAddress}
                  onChange={(e) => setFacts({ ...facts, complainantAddress: e.target.value })}
                  placeholder="No., Street, Town, District"
                  className="w-full rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Respondent / Employer / Seller *</label>
                <input
                  type="text"
                  value={facts.respondentName}
                  onChange={(e) => setFacts({ ...facts, respondentName: e.target.value })}
                  className="w-full rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Respondent Address</label>
                <input
                  type="text"
                  value={facts.respondentAddress}
                  onChange={(e) => setFacts({ ...facts, respondentAddress: e.target.value })}
                  className="w-full rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Primary Incident Date</label>
                <input
                  type="date"
                  value={facts.incidentDate}
                  onChange={(e) => setFacts({ ...facts, incidentDate: e.target.value })}
                  className="w-full rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-xs"
                />
              </div>
              {activeMonetarySupported && (
                <div>
                  <label className="block text-xs font-semibold mb-1">Claim Value (LKR, optional)</label>
                  <input
                    type="text"
                    value={facts.claimAmountLkr}
                    onChange={(e) => setFacts({ ...facts, claimAmountLkr: e.target.value })}
                    placeholder="e.g. 185,000"
                    className="w-full rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-xs"
                  />
                </div>
              )}
            </div>

            {/* Parallel Date + Event Chronological Summary Builder */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <label className="block text-xs font-semibold">Chronological Summary of Facts *</label>
                <button
                  type="button"
                  onClick={() =>
                    setChronology((prev) => [
                      ...prev,
                      { date: facts.incidentDate || new Date().toISOString().slice(0, 10), event: '' },
                    ])
                  }
                  className="inline-flex items-center gap-1 rounded-md border border-zinc-300 dark:border-zinc-700 px-2.5 py-1 text-[11px] font-semibold hover:bg-zinc-100 dark:hover:bg-zinc-800"
                >
                  <Plus className="h-3 w-3" />
                  <span>{t.addNextEventBtn}</span>
                </button>
              </div>
              <div className="space-y-2">
                {chronology.map((entry, idx) => (
                  <div key={idx} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                    <input
                      type="date"
                      value={entry.date}
                      onChange={(e) => {
                        const val = e.target.value;
                        setChronology((prev) =>
                          prev.map((row, i) => (i === idx ? { ...row, date: val } : row))
                        );
                      }}
                      aria-label={`Event ${idx + 1} Date`}
                      className="sm:col-span-4 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-2.5 py-2 text-xs"
                    />
                    <div className="sm:col-span-8 flex items-center gap-2">
                      <input
                        type="text"
                        value={entry.event}
                        onChange={(e) => {
                          const val = e.target.value;
                          setChronology((prev) =>
                            prev.map((row, i) => (i === idx ? { ...row, event: val } : row))
                          );
                        }}
                        placeholder={`Event ${idx + 1}: Describe what happened on this date...`}
                        className="flex-1 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-xs"
                      />
                      {chronology.length > 1 && (
                        <button
                          type="button"
                          onClick={() => setChronology((prev) => prev.filter((_, i) => i !== idx))}
                          aria-label="Remove chronology entry"
                          className="rounded-lg border border-zinc-200 dark:border-zinc-800 p-2 text-zinc-500 hover:text-red-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Relief / Remedy Requested *</label>
              <input
                type="text"
                value={facts.reliefRequested}
                onChange={(e) => setFacts({ ...facts, reliefRequested: e.target.value })}
                placeholder="e.g. Full refund of LKR 185,000 or reinstatement + unpaid salary"
                className="w-full rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-xs"
              />
            </div>

            {/* Single LKR 500 Fixed Fee Unlock */}
            <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-bold">
                  {activeMatter?.documentUnlocked ? (
                    <Unlock className="h-4 w-4 text-zinc-950 dark:text-white" />
                  ) : (
                    <Lock className="h-4 w-4 text-zinc-500" />
                  )}
                  <span>
                    {activeMatter?.documentUnlocked
                      ? 'This Complaint is Unlocked - Regenerate Pack at LKR 0'
                      : 'LKR 500 Fixed Charge (Unlocks Full Document Pack)'}
                  </span>
                </div>

                {!activeMatter?.documentUnlocked && (
                  <div className="flex items-center gap-1.5">
                    {(['card', 'lankaqr', 'wallet'] as const).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setPaymentMethod(m)}
                        className={`rounded-md px-2.5 py-1 text-[11px] font-semibold uppercase ${
                          paymentMethod === m
                            ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950'
                            : 'border border-zinc-300 dark:border-zinc-700 text-zinc-600 dark:text-zinc-300'
                        }`}
                      >
                        {m}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <button
                type="button"
                disabled={checkoutBusy}
                onClick={handlePayAndUnlockPack}
                className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-zinc-950 dark:bg-white px-4 py-2.5 text-xs font-semibold text-white dark:text-zinc-950 hover:opacity-90 disabled:opacity-60"
              >
                <CreditCard className="h-4 w-4" />
                <span>
                  {checkoutBusy
                    ? 'Generating Official Document Pack...'
                    : activeMatter?.documentUnlocked
                      ? t.unlockedAlreadyBtn
                      : t.unlockBtn}
                </span>
              </button>

              {checkoutMsg && <p className="text-xs text-zinc-700 dark:text-zinc-300">{checkoutMsg}</p>}
            </div>
          </div>

          {/* Right: Clean Named Locked Document List (No Fake Blurred Text) */}
          <div className="lg:col-span-5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 flex flex-col justify-between space-y-4">
            <div className="space-y-3">
              <div>
                <h3 className="text-sm font-bold text-zinc-950 dark:text-white">
                  Complaint Document Pack ({activeArea.docTemplates.length} Documents)
                </h3>
                <p className="text-[11px] text-zinc-500 mt-0.5">
                  Each document below is individually locked for view, download, print, and share until payment completes.
                </p>
              </div>

              <div className="space-y-2.5">
                {activeArea.docTemplates.map((tpl) => {
                  const tplTitle = pickLocalized(tpl as unknown as Record<string, unknown>, 'name', lang);
                  const unlocked = Boolean(activeMatter?.documentUnlocked && docPack.length > 0);
                  return (
                    <div
                      key={tpl.id}
                      className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 p-3.5 space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2 text-xs font-bold text-zinc-950 dark:text-white">
                          <FileText className="h-4 w-4 shrink-0" />
                          <span>{tplTitle}</span>
                        </div>
                        <span className="inline-flex items-center gap-1 rounded border border-zinc-300 dark:border-zinc-700 px-2 py-0.5 text-[10px] font-mono text-zinc-600 dark:text-zinc-400 shrink-0">
                          {unlocked ? <Unlock className="h-3 w-3" /> : <Lock className="h-3 w-3" />}
                          <span>{unlocked ? 'Unlocked' : 'Locked · LKR 500'}</span>
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1.5 text-[10px] font-medium text-zinc-500">
                        {(['View', 'Download PDF', 'Print', 'Share'] as const).map((action) => (
                          <span
                            key={action}
                            className="inline-flex items-center gap-1 rounded border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-2 py-0.5"
                          >
                            {!unlocked && <Lock className="h-2.5 w-2.5" />}
                            <span>{action}</span>
                          </span>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {activeMatter?.documentUnlocked && docPack.length > 0 && (
              <button
                type="button"
                onClick={() => goToWindow(5)}
                className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-zinc-950 dark:bg-white px-4 py-2.5 text-xs font-semibold text-white dark:text-zinc-950 hover:opacity-90"
              >
                <span>Open Complaint Document Pack (Step 5)</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            )}
          </div>
        </section>
      )}

      {/* ================= STEP 05: COMPLAINT DOCUMENT PACK (VERIFICATION GATE, A4 VIEW, TARGETED REGEN) ================= */}
      {currentWindow === 5 && activeArea && !activeCourtOnly && (
        <section className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 sm:p-6 space-y-5">
          {docPack.length === 0 ? (
            <div className="py-10 text-center space-y-3">
              <p className="text-sm text-zinc-600 dark:text-zinc-400">
                Complete Step 4 first to generate and unlock your official complaint documents.
              </p>
              <button
                type="button"
                onClick={() => setCurrentWindow(4)}
                className="rounded-lg bg-zinc-950 dark:bg-white px-4 py-2 text-xs font-semibold text-white dark:text-zinc-950"
              >
                Go to Step 4 - Documentation & LKR 500 Fee
              </button>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 dark:border-zinc-800 pb-4">
                <div>
                  <div className="text-xs font-mono text-zinc-500">
                    {activeMatter?.trackingRef} · {verifiedCount} of {docPack.length} Documents Verified
                  </div>
                  <h2 className="mt-1 text-lg font-bold text-zinc-950 dark:text-white">
                    Complaint Document Pack ({docPack.length} Documents)
                  </h2>
                  <p className="text-xs text-zinc-500 mt-0.5">
                    Inspect each document below and mark every document Verified before downloading PDFs or choosing your filing pathway.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={!allDocsVerified || !activeDoc}
                    onClick={() =>
                      activeDoc &&
                      downloadOfficialDocumentPdf({
                        fileName: `${activeMatter?.trackingRef || 'complaint'}-${activeDoc.id}.pdf`,
                        heading: activeDoc.title,
                        subHeading: `${areaTitle} - Ref: ${activeMatter?.trackingRef || 'FORMAL SUBMISSION'}`,
                        refCode: activeMatter?.trackingRef || 'FORMAL SUBMISSION',
                        content: activeDoc.content,
                      })
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 dark:border-zinc-700 px-3 py-2 text-xs font-semibold hover:bg-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-45 disabled:cursor-not-allowed"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Download Selected (.pdf)</span>
                  </button>

                  <button
                    type="button"
                    disabled={!allDocsVerified}
                    onClick={() =>
                      downloadComplaintPackPdf({
                        trackingRef: activeMatter?.trackingRef || 'LEGAL-PACK',
                        areaName: areaTitle,
                        docs: docPack,
                      })
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-950 dark:bg-white px-3.5 py-2 text-xs font-semibold text-white dark:text-zinc-950 disabled:opacity-45 disabled:cursor-not-allowed"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Download All (.pdf)</span>
                  </button>
                </div>
              </div>

              {docActionMsg && (
                <div className="rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-4 py-2.5 text-xs">
                  {docActionMsg}
                </div>
              )}

              <div className="space-y-3">
                {docPack.map((doc, idx) => {
                  const isEditing = editingDocId === doc.id;
                  return (
                    <div
                      key={doc.id}
                      onClick={() => setSelectedDocIdx(idx)}
                      className={`rounded-xl border p-4 space-y-3 transition-colors ${
                        selectedDocIdx === idx
                          ? 'border-zinc-950 dark:border-white bg-zinc-50 dark:bg-zinc-950'
                          : 'border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-start gap-2.5">
                          <FileText className="h-4 w-4 mt-0.5 shrink-0 text-zinc-700 dark:text-zinc-300" />
                          <div>
                            <div className="text-sm font-bold text-zinc-950 dark:text-white">{cleanDash(doc.title)}</div>
                            <div className="text-[11px] font-mono text-zinc-500">
                              Updated: {doc.generatedAt.slice(0, 16).replace('T', ' ')}
                            </div>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setPreviewDoc(doc);
                            }}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-1.5 text-xs font-semibold hover:bg-zinc-100 dark:hover:bg-zinc-800"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            <span>View</span>
                          </button>

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setEditingDocId(isEditing ? null : doc.id);
                              setRevisionInstruction('');
                            }}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-1.5 text-xs font-semibold hover:bg-zinc-100 dark:hover:bg-zinc-800"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                            <span>{t.changeDetailsBtn} (LKR 0)</span>
                          </button>

                          <button
                            type="button"
                            disabled={verifyingDocId === doc.id}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleToggleVerifyDoc(doc);
                            }}
                            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${
                              doc.verified
                                ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950'
                                : 'border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                            }`}
                          >
                            <ShieldCheck className="h-3.5 w-3.5" />
                            <span>{doc.verified ? t.verifiedBadge : t.verifyDocBtn}</span>
                          </button>
                        </div>
                      </div>

                      {isEditing && (
                        <div
                          onClick={(e) => e.stopPropagation()}
                          className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-3 space-y-2"
                        >
                          <label className="block text-xs font-semibold">
                            Specify details or corrections for this document (Free LKR 0 update)
                          </label>
                          <div className="flex flex-wrap gap-2">
                            <input
                              type="text"
                              value={revisionInstruction}
                              onChange={(e) => setRevisionInstruction(e.target.value)}
                              placeholder="e.g. Correct invoice number to INV-4421 or change respondent address..."
                              className="flex-1 min-w-[220px] rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-xs"
                            />
                            <button
                              type="button"
                              disabled={revisingDocBusy || !revisionInstruction.trim()}
                              onClick={() => handleRegenerateSingleDoc(doc.id)}
                              className="rounded-lg bg-zinc-950 dark:bg-white px-4 py-2 text-xs font-semibold text-white dark:text-zinc-950 disabled:opacity-50"
                            >
                              {revisingDocBusy ? 'Updating...' : 'Apply Change (LKR 0)'}
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-200 dark:border-zinc-800 pt-4">
                <div className="text-xs text-zinc-600 dark:text-zinc-400">
                  {allDocsVerified
                    ? 'All documents verified. PDF downloads and Filing Pathway are unlocked.'
                    : `Verify all ${docPack.length} documents above (${verifiedCount}/${docPack.length} verified) to enable PDF export and Step 6.`}
                </div>
                <button
                  type="button"
                  disabled={!allDocsVerified}
                  onClick={() => goToWindow(6)}
                  className="inline-flex items-center gap-2 rounded-lg bg-zinc-950 dark:bg-white px-5 py-2.5 text-xs font-semibold text-white dark:text-zinc-950 hover:opacity-90 disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap"
                >
                  <span>Choose Online or Offline Pathway (Step 6)</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </>
          )}

          {/* In-Browser Official A4 Document Preview Modal */}
          {previewDoc && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 overflow-y-auto">
              <div className="w-full max-w-3xl rounded-2xl border border-zinc-300 dark:border-zinc-700 bg-white text-zinc-950 shadow-2xl overflow-hidden my-6">
                <div className="flex items-center justify-between gap-3 border-b border-zinc-200 bg-zinc-50 px-5 py-3.5 no-print">
                  <div className="min-w-0">
                    <div className="text-xs font-mono text-zinc-500">
                      Ref: {activeMatter?.trackingRef || 'OFFICIAL DRAFT'}
                    </div>
                    <h3 className="text-sm font-bold truncate">{cleanDash(previewDoc.title)}</h3>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="inline-flex items-center gap-1 rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-xs font-semibold hover:bg-zinc-100"
                    >
                      <Printer className="h-3.5 w-3.5" />
                      <span>Print</span>
                    </button>
                    <button
                      type="button"
                      disabled={!allDocsVerified}
                      onClick={() =>
                        downloadOfficialDocumentPdf({
                          fileName: `${activeMatter?.trackingRef || 'complaint'}-${previewDoc.id}.pdf`,
                          heading: previewDoc.title,
                          subHeading: `${areaTitle} - Ref: ${activeMatter?.trackingRef || 'FORMAL SUBMISSION'}`,
                          refCode: activeMatter?.trackingRef || 'FORMAL SUBMISSION',
                          content: previewDoc.content,
                        })
                      }
                      className="inline-flex items-center gap-1 rounded-lg bg-zinc-950 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-40"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>Download PDF</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewDoc(null)}
                      aria-label="Close document preview"
                      className="rounded-lg border border-zinc-300 p-1.5 hover:bg-zinc-100"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {/* Formatted A4 Paper Sheet (Zero Neethi Branding) */}
                <div className="p-8 sm:p-10 max-h-[75vh] overflow-y-auto bg-white text-zinc-950 font-serif space-y-4">
                  <div className="flex items-center justify-between border-b-2 border-zinc-950 pb-2 text-xs font-sans">
                    <span className="font-bold uppercase">{areaTitle}</span>
                    <span>Date: {liveClock.fullStamp.slice(0, 16)}</span>
                  </div>
                  <h4 className="text-lg font-bold font-sans">{cleanOfficialText(previewDoc.title)}</h4>
                  <pre className="whitespace-pre-wrap font-sans text-sm leading-relaxed text-zinc-900">
                    {cleanOfficialText(previewDoc.content)}
                  </pre>
                </div>
              </div>
            </div>
          )}
        </section>
      )}

      {/* ================= STEP 06: FILING PATHWAY (DYNAMIC ONLINE OR 3-MODE OFFLINE + BASL GPS MAP) ================= */}
      {currentWindow === 6 && activeArea && activeMatter && (
        <section className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 dark:border-zinc-800 pb-4">
            <div>
              <div className="text-xs font-mono text-zinc-500">
                {activeMatter.trackingRef} · Active Mode: {currentPathway.toUpperCase()}
              </div>
              <h2 className="mt-1 text-lg font-bold text-zinc-950 dark:text-white">{t.win6Title}</h2>
            </div>

            <div className="flex items-center gap-2 rounded-lg bg-zinc-100 dark:bg-zinc-800 p-1">
              <button
                type="button"
                disabled={activeCourtOnly || activeOnlineChannel === 'none'}
                onClick={() => handleSwitchPathway('online')}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap ${
                  currentPathway === 'online'
                    ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950'
                    : 'text-zinc-600 dark:text-zinc-300 disabled:opacity-40 disabled:cursor-not-allowed'
                }`}
              >
                <Globe className="h-3.5 w-3.5" />
                <span>Online Pathway</span>
              </button>
              <button
                type="button"
                onClick={() => handleSwitchPathway('offline')}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap ${
                  currentPathway === 'offline'
                    ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950'
                    : 'text-zinc-600 dark:text-zinc-300'
                }`}
              >
                <Building2 className="h-3.5 w-3.5" />
                <span>Offline Pathway</span>
              </button>
            </div>
          </div>

          {(activeCourtOnly || activeOnlineChannel === 'none') && (
            <div className="rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 px-4 py-3 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>
                <strong>Authority / Court Notice:</strong>{' '}
                {activeCourtOnly ? t.courtOnlyNotice : `${authorityTitle} operates via the Offline Filing Pathway.`}
              </span>
            </div>
          )}

          {pathwayFeedback && (
            <div className="rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-4 py-2.5 text-xs">
              {pathwayFeedback}
            </div>
          )}

          {currentPathway === 'online' ? (
            <div className="space-y-5">
              {/* DYNAMIC CHANNEL A: OFFICIAL GOVERNMENT PORTAL */}
              {activeOnlineChannel === 'portal' && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                  <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 p-4 space-y-4">
                    <h3 className="text-sm font-bold text-zinc-950 dark:text-white">
                      Official Government Portal Filing
                    </h3>
                    <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-3.5 space-y-2 text-xs">
                      <div className="font-bold">{authorityTitle}</div>
                      <div className="text-[11px] font-mono text-zinc-500">{activeArea.authorityPortalUrl}</div>
                      <ol className="list-decimal pl-4 space-y-1 text-zinc-700 dark:text-zinc-300">
                        <li>Open the official portal link below and create or sign in to your citizen account.</li>
                        <li>Upload your verified PDF documents from Step 5 as required attachments.</li>
                        <li>Record your Portal Username and Reference Number below, then click Proceed to log tracking.</li>
                      </ol>
                      {activeArea.authorityPortalUrl && (
                        <a
                          href={activeArea.authorityPortalUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 dark:border-zinc-700 px-3 py-1.5 text-xs font-semibold hover:bg-zinc-100 dark:hover:bg-zinc-800"
                        >
                          <span>Open Official Authority Portal</span>
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      )}
                    </div>
                  </div>

                  <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 p-4 space-y-3">
                    <div className="text-xs font-bold uppercase tracking-wider text-zinc-500">
                      Portal Account & Proceed Confirmation
                    </div>
                    <input
                      type="text"
                      value={portalUsername}
                      onChange={(e) => setPortalUsername(e.target.value)}
                      placeholder="Your Authority Portal Username / NIC"
                      className="w-full rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-xs"
                    />
                    <input
                      type="text"
                      value={portalRef}
                      onChange={(e) => setPortalRef(e.target.value)}
                      placeholder="Portal Submission Reference # (if issued)"
                      className="w-full rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => setConfirmModalOpen(true)}
                      className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-zinc-950 dark:bg-white px-4 py-2.5 text-xs font-semibold text-white dark:text-zinc-950 hover:opacity-90"
                    >
                      <Send className="h-4 w-4" />
                      <span>{t.proceedBtn}</span>
                    </button>
                  </div>
                </div>
              )}

              {/* DYNAMIC CHANNEL B: OFFICIAL EMAIL VIA GMAIL OAUTH ONLY */}
              {activeOnlineChannel === 'email' && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                  <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 p-4 space-y-4">
                    <h3 className="text-sm font-bold text-zinc-950 dark:text-white">
                      Official Authority Email via Your Gmail
                    </h3>
                    <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-3.5 space-y-2 text-xs">
                      <div className="font-semibold">Sender Gmail Account</div>
                      <div className="font-mono text-zinc-600 dark:text-zinc-400">
                        {profile?.email || user?.email || 'Connect Gmail account below'}
                      </div>
                      <div className="pt-2 border-t border-zinc-200 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-2">
                        <span>
                          {gmailAccessToken
                            ? 'Gmail send permission active for this session'
                            : 'Connect Gmail OAuth permission to dispatch directly'}
                        </span>
                        <button
                          type="button"
                          onClick={connectGmailAccess}
                          className="rounded-md bg-zinc-950 dark:bg-white px-3 py-1.5 text-[11px] font-semibold text-white dark:text-zinc-950"
                        >
                          {gmailAccessToken ? 'Reconnect Gmail' : 'Connect Gmail Access'}
                        </button>
                      </div>
                    </div>

                    {docPack.length > 0 && (
                      <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-3.5 space-y-2 text-xs">
                        <div className="font-semibold">PDF Attachment Tip</div>
                        <p className="text-zinc-600 dark:text-zinc-400">
                          Your formal complaint body is prefilled on the right. Download the full PDF pack to keep an archive copy or attach manually if needed.
                        </p>
                        <button
                          type="button"
                          onClick={() =>
                            downloadComplaintPackPdf({
                              trackingRef: activeMatter.trackingRef,
                              areaName: areaTitle,
                              docs: docPack,
                            })
                          }
                          className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 dark:border-zinc-700 px-3 py-1.5 text-xs font-semibold hover:bg-zinc-100 dark:hover:bg-zinc-800"
                        >
                          <Download className="h-3.5 w-3.5" />
                          <span>Download Full Pack (.pdf)</span>
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 p-4 space-y-3">
                    <div className="text-xs font-bold uppercase tracking-wider text-zinc-500">
                      Compose Authority Email Dispatch
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">Official Recipient Email *</label>
                      <input
                        type="email"
                        value={authorityEmailInput}
                        onChange={(e) => setAuthorityEmailInput(e.target.value)}
                        className="w-full rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">Subject</label>
                      <input
                        type="text"
                        value={emailSubject}
                        onChange={(e) => setEmailSubject(e.target.value)}
                        className="w-full rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">Official Complaint Body</label>
                      <textarea
                        rows={7}
                        value={emailBody}
                        onChange={(e) => setEmailBody(e.target.value)}
                        className="w-full rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 p-3 text-xs font-mono"
                      />
                    </div>
                    <button
                      type="button"
                      disabled={!gmailAccessToken}
                      onClick={() => setConfirmModalOpen(true)}
                      className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-zinc-950 dark:bg-white px-4 py-2.5 text-xs font-semibold text-white dark:text-zinc-950 hover:opacity-90 disabled:opacity-45 disabled:cursor-not-allowed"
                    >
                      <Send className="h-4 w-4" />
                      <span>{gmailAccessToken ? t.proceedBtn : 'Connect Gmail Above to Proceed'}</span>
                    </button>
                  </div>
                </div>
              )}

              {/* DYNAMIC CHANNEL C: OFFICIAL AUTHORITY WHATSAPP */}
              {activeOnlineChannel === 'whatsapp' && (
                <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-bold text-zinc-950 dark:text-white flex items-center gap-2">
                        <MessageCircle className="h-4 w-4" />
                        <span>Official Authority WhatsApp Desk - {authorityTitle}</span>
                      </h3>
                      <p className="text-xs font-mono text-zinc-500 mt-0.5">
                        Official Number: {activeArea.authorityWhatsapp}
                      </p>
                    </div>
                    {docPack.length > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          downloadComplaintPackPdf({
                            trackingRef: activeMatter.trackingRef,
                            areaName: areaTitle,
                            docs: docPack,
                          })
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-1.5 text-xs font-semibold hover:bg-zinc-100 dark:hover:bg-zinc-800"
                      >
                        <Download className="h-3.5 w-3.5" />
                        <span>Download PDF Pack to Attach</span>
                      </button>
                    )}
                  </div>

                  <pre className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-3.5 text-xs whitespace-pre-wrap font-mono text-zinc-800 dark:text-zinc-200">
                    {buildWhatsappText().msg}
                  </pre>

                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => setConfirmModalOpen(true)}
                      className="inline-flex items-center gap-2 rounded-lg bg-zinc-950 dark:bg-white px-5 py-2.5 text-xs font-semibold text-white dark:text-zinc-950 hover:opacity-90"
                    >
                      <MessageCircle className="h-4 w-4" />
                      <span>{t.proceedBtn} to Authority WhatsApp</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            /* OFFLINE PATHWAY: 3 SELECTABLE MODES (PHYSICAL COUNTER | REGISTERED POST (AD) | ROUTE TO COURT) */
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="text-sm font-bold text-zinc-950 dark:text-white">{t.offlinePathwayTitle}</h3>
                <div className="flex flex-wrap items-center gap-2">
                  <label htmlFor="offline-method-select" className="text-xs font-semibold text-zinc-600 dark:text-zinc-400">
                    Submission Mode:
                  </label>
                  <select
                    id="offline-method-select"
                    value={offlineMethod}
                    disabled={activeCourtOnly}
                    onChange={(e) =>
                      handleChangeOfflineMethod(
                        e.target.value as 'physical_counter' | 'registered_post' | 'route_to_court'
                      )
                    }
                    className="rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-xs font-semibold disabled:opacity-70"
                  >
                    {!activeCourtOnly && <option value="physical_counter">{t.physicalCounterLabel}</option>}
                    {!activeCourtOnly && <option value="registered_post">{t.registeredPostLabel}</option>}
                    <option value="route_to_court">{t.routeToCourtLabel}</option>
                  </select>
                </div>
              </div>

              {offlineMethod === 'physical_counter' && !activeCourtOnly && (
                <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-bold uppercase tracking-wider text-zinc-500">
                        {t.physicalCounterLabel} - {areaTitle}
                      </div>
                      <h4 className="text-sm font-bold text-zinc-950 dark:text-white mt-0.5">
                        Counter Officer: {counterOfficerTitle}
                      </h4>
                    </div>
                    {displayOffice && (
                      <div className="text-xs text-right">
                        <div className="font-semibold">{displayOffice.officeName}</div>
                        <div className="text-zinc-500">{displayOffice.address}</div>
                      </div>
                    )}
                  </div>

                  <ol className="list-decimal pl-5 space-y-1.5 text-xs text-zinc-700 dark:text-zinc-300 leading-relaxed">
                    {physicalSteps.map((stepText, idx) => (
                      <li key={idx}>{stepText}</li>
                    ))}
                  </ol>

                  {requiredAnnexures.length > 0 && (
                    <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-3 text-xs space-y-1">
                      <div className="font-bold">Required Annexures Checklist:</div>
                      <ul className="list-disc pl-4 text-zinc-600 dark:text-zinc-400">
                        {requiredAnnexures.map((item, i) => (
                          <li key={i}>{item}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-3 pt-2">
                    {docPack.length > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          downloadComplaintPackPdf({
                            trackingRef: activeMatter.trackingRef,
                            areaName: areaTitle,
                            docs: docPack,
                          })
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-4 py-2 text-xs font-semibold hover:bg-zinc-100 dark:hover:bg-zinc-800"
                      >
                        <Download className="h-3.5 w-3.5" />
                        <span>Print / Download Full PDF Pack</span>
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={dispatchBusy}
                      onClick={handleConfirmOfflineFiled}
                      className="inline-flex items-center gap-2 rounded-lg bg-zinc-950 dark:bg-white px-5 py-2 text-xs font-semibold text-white dark:text-zinc-950 hover:opacity-90"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      <span>{dispatchBusy ? 'Saving...' : 'Confirm Physical Counter Filing & Track (Step 7)'}</span>
                    </button>
                  </div>
                </div>
              )}

              {offlineMethod === 'registered_post' && !activeCourtOnly && (
                <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 p-5 space-y-4">
                  <div>
                    <div className="text-xs font-bold uppercase tracking-wider text-zinc-500">
                      {t.registeredPostLabel} - {areaTitle}
                    </div>
                    <div className="mt-2 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-3 text-xs space-y-0.5">
                      <div className="font-bold">Postal Recipient Block:</div>
                      <div>{counterOfficerTitle}</div>
                      <div>{displayOffice?.officeName || authorityTitle}</div>
                      <div className="text-zinc-600 dark:text-zinc-400">
                        {displayOffice?.address || activeArea.authorityContact}
                      </div>
                    </div>
                  </div>

                  <ol className="list-decimal pl-5 space-y-1.5 text-xs text-zinc-700 dark:text-zinc-300 leading-relaxed">
                    {registeredPostSteps.map((stepText, idx) => (
                      <li key={idx}>{stepText}</li>
                    ))}
                  </ol>

                  <div className="flex flex-wrap items-center gap-3 pt-2">
                    {docPack.length > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          downloadComplaintPackPdf({
                            trackingRef: activeMatter.trackingRef,
                            areaName: areaTitle,
                            docs: docPack,
                          })
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-4 py-2 text-xs font-semibold hover:bg-zinc-100 dark:hover:bg-zinc-800"
                      >
                        <Download className="h-3.5 w-3.5" />
                        <span>Print / Download Full PDF Pack</span>
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={dispatchBusy}
                      onClick={handleConfirmOfflineFiled}
                      className="inline-flex items-center gap-2 rounded-lg bg-zinc-950 dark:bg-white px-5 py-2 text-xs font-semibold text-white dark:text-zinc-950 hover:opacity-90"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      <span>{dispatchBusy ? 'Saving...' : 'Confirm Registered Post Dispatch & Track (Step 7)'}</span>
                    </button>
                  </div>
                </div>
              )}

              {offlineMethod === 'route_to_court' && (
                <div className="space-y-4">
                  <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 p-4 text-xs space-y-1.5">
                    <div className="font-bold text-zinc-950 dark:text-white">{t.routeToCourtLabel}</div>
                    <p className="text-zinc-700 dark:text-zinc-300">
                      Select a verified BASL enrolled attorney or Legal Aid Commission centre below based on your GPS distance and practice match. You can dial directly, view directions, or copy/email your inquiry brief.
                    </p>
                  </div>

                  <NearbyAttorneyFinder
                    lang={lang}
                    areaSlug={selectedSlug}
                    areaName={areaTitle}
                    trackingRef={activeMatter.trackingRef}
                    shareSummary={shareBriefText}
                  />

                  <div className="flex flex-wrap justify-end gap-3">
                    <button
                      type="button"
                      disabled={dispatchBusy}
                      onClick={handleConfirmOfflineFiled}
                      className="inline-flex items-center gap-2 rounded-lg bg-zinc-950 dark:bg-white px-5 py-2.5 text-xs font-semibold text-white dark:text-zinc-950 hover:opacity-90"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      <span>{dispatchBusy ? 'Saving...' : 'Confirm Counsel / Court Filing & Track (Step 7)'}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Explicit Proceed Confirmation Dialog */}
          {confirmModalOpen && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
              <div className="w-full max-w-md rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6 space-y-4 shadow-xl">
                <h3 className="text-base font-bold text-zinc-950 dark:text-white">{t.dispatchConfirmTitle}</h3>
                <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 p-3 text-xs space-y-1">
                  <div>
                    <strong>Channel:</strong>{' '}
                    {activeOnlineChannel === 'whatsapp'
                      ? `Official WhatsApp (${activeArea.authorityWhatsapp})`
                      : activeOnlineChannel === 'portal'
                        ? `Official Authority Portal (${activeArea.authorityPortalUrl})`
                        : `Gmail OAuth (${authorityEmailInput || 'Missing'})`}
                  </div>
                  <div>
                    <strong>Tracking Ref:</strong> {activeMatter.trackingRef}
                  </div>
                  {activeOnlineChannel === 'email' && (
                    <div>
                      <strong>Subject:</strong> {emailSubject}
                    </div>
                  )}
                </div>
                <p className="text-xs text-zinc-600 dark:text-zinc-400">
                  {activeOnlineChannel === 'whatsapp'
                    ? 'Clicking Proceed will open the prefilled official WhatsApp chat and log this dispatch in your notifications and case tracker.'
                    : activeOnlineChannel === 'portal'
                      ? 'Clicking Proceed logs your official portal filing confirmation in your notifications and advances to Milestone Tracking.'
                      : 'Clicking Proceed sends this email directly from your connected Gmail account and tracks authority replies.'}
                </p>
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmModalOpen(false)}
                    className="rounded-lg border border-zinc-300 dark:border-zinc-700 px-3.5 py-2 text-xs font-semibold"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={dispatchBusy}
                    onClick={handleConfirmOnlineProceed}
                    className="rounded-lg bg-zinc-950 dark:bg-white px-4 py-2 text-xs font-semibold text-white dark:text-zinc-950"
                  >
                    {dispatchBusy ? 'Processing...' : t.confirmSendBtn}
                  </button>
                </div>
              </div>
            </div>
          )}
        </section>
      )}

      {/* ================= STEP 07: TRACK & FOLLOW-UP ================= */}
      {currentWindow === 7 && activeMatter && (
        <section className="space-y-5">
          <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 dark:border-zinc-800 pb-4">
              <div>
                <div className="text-xs font-mono text-zinc-500">
                  {activeMatter.trackingRef} · {activeMatter.pathwayMode.toUpperCase()} · Status:{' '}
                  {activeMatter.status.toUpperCase()}
                </div>
                <h2 className="mt-1 text-lg font-bold text-zinc-950 dark:text-white">{cleanDash(activeMatter.title)}</h2>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {activeMatter.gmailThreadId && (
                  <button
                    type="button"
                    disabled={trackingBusy}
                    onClick={handleCheckGmailReplies}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 dark:border-zinc-700 px-3 py-1.5 text-xs font-semibold hover:bg-zinc-100 dark:hover:bg-zinc-800"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${trackingBusy ? 'animate-spin' : ''}`} />
                    <span>Sync Gmail Replies</span>
                  </button>
                )}

                {!activeCourtOnly && activeOnlineChannel !== 'none' && (
                  <button
                    type="button"
                    onClick={() =>
                      handleSwitchPathway(activeMatter.pathwayMode === 'online' ? 'offline' : 'online')
                    }
                    className="rounded-lg border border-zinc-300 dark:border-zinc-700 px-3 py-1.5 text-xs font-semibold hover:bg-zinc-100 dark:hover:bg-zinc-800"
                  >
                    {t.switchPathwayBtn}
                  </button>
                )}
              </div>
            </div>

            {/* Visual Progress Rail */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {(
                [
                  ['sent', 'Dispatched / Filed'],
                  ['received', 'Marked Received'],
                  ['under_inquiry', 'Under Inquiry / Hearing'],
                  ['remedy_claimed', 'Remedy Claimed'],
                ] as const
              ).map(([stageKey, stageTitle], idx) => {
                const orderMap: Record<string, number> = {
                  sent: 0,
                  received: 1,
                  under_inquiry: 2,
                  decision: 3,
                  remedy_claimed: 3,
                  completed: 3,
                };
                const currentRank = orderMap[activeMatter.status] ?? 0;
                const reached = idx <= currentRank;
                return (
                  <div
                    key={stageKey}
                    className={`rounded-lg border px-3 py-2 text-xs font-semibold ${
                      reached
                        ? 'border-zinc-950 bg-zinc-950 text-white dark:border-white dark:bg-white dark:text-zinc-950'
                        : 'border-zinc-200 dark:border-zinc-800 text-zinc-500'
                    }`}
                  >
                    <div className="text-[10px] font-mono opacity-80">STAGE 0{idx + 1}</div>
                    <div className="truncate">{stageTitle}</div>
                  </div>
                );
              })}
            </div>

            {gmailSyncInfo && (
              <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 px-4 py-2.5 text-xs">
                {gmailSyncInfo}
              </div>
            )}

            {/* Milestone Timeline */}
            <div className="space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-500">Complaint Progress Timeline</h3>
              <div className="space-y-2">
                {(activeMatter.milestonesJson || []).map((m) => (
                  <div
                    key={m.id}
                    className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 px-4 py-3 flex flex-wrap items-start justify-between gap-2"
                  >
                    <div>
                      <div className="text-xs font-bold text-zinc-950 dark:text-white">{cleanDash(m.label)}</div>
                      {m.note && <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-0.5">{cleanDash(m.note)}</p>}
                    </div>
                    <div className="text-[11px] font-mono text-zinc-500">{m.timestamp.slice(0, 16).replace('T', ' ')}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* Log Follow-up Milestone */}
            <form
              onSubmit={handleLogMilestone}
              className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 p-4 space-y-3"
            >
              <div className="text-xs font-bold text-zinc-950 dark:text-white">
                Log Follow-Up or Claim Update
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <select
                  value={milestoneStage}
                  onChange={(e) => {
                    const st = e.target.value;
                    setMilestoneStage(st);
                    const mapLabels: Record<string, string> = {
                      received: 'Marked Received by Authority / Registry',
                      under_inquiry: 'Under Investigation / Hearing Scheduled',
                      decision: 'Decision / Settlement Reached',
                      remedy_claimed: 'Remedy / Compensation Claimed',
                    };
                    setMilestoneLabel(mapLabels[st] || 'Follow-Up Update');
                  }}
                  className="rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-2 text-xs"
                >
                  <option value="received">Received / Counter Receipt Issued</option>
                  <option value="under_inquiry">Under Inquiry / Calling Date Set</option>
                  <option value="decision">Order / Decision Issued</option>
                  <option value="remedy_claimed">Remedy Claimed Successfully</option>
                </select>
                <input
                  type="text"
                  value={milestoneNote}
                  onChange={(e) => setMilestoneNote(e.target.value)}
                  placeholder="Receipt #, hearing date, officer name, or outcome note"
                  className="rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-2 text-xs"
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="submit"
                  disabled={trackingBusy}
                  className="rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-4 py-2 text-xs font-semibold hover:bg-zinc-100 dark:hover:bg-zinc-800"
                >
                  Save Milestone Update
                </button>

                <button
                  type="button"
                  onClick={() => goToWindow(8)}
                  className="inline-flex items-center gap-2 rounded-lg bg-zinc-950 dark:bg-white px-5 py-2 text-xs font-semibold text-white dark:text-zinc-950 hover:opacity-90"
                >
                  <span>Complete & Rate App (Step 8)</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </form>
          </div>
        </section>
      )}

      {/* ================= STEP 08: COMPLETE & MANDATORY APP RATING ================= */}
      {currentWindow === 8 && activeMatter && (
        <section className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 sm:p-6 space-y-5">
          <div className="border-b border-zinc-200 dark:border-zinc-800 pb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-xs font-mono text-zinc-500">
                {activeMatter.trackingRef} · {activeMatter.status === 'completed' ? 'COMPLETED' : 'READY TO CLOSE'}
              </div>
              <h2 className="mt-1 text-lg font-bold text-zinc-950 dark:text-white">{t.win8Title}</h2>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() =>
                  downloadCaseSummaryPdf({
                    trackingRef: activeMatter.trackingRef,
                    title: activeMatter.title,
                    areaName: areaTitle,
                    pathwayMode: activeMatter.pathwayMode,
                    status: activeMatter.status,
                    authority: activeMatter.selectedAuthority || authorityTitle,
                    enquiryText: activeMatter.enquiryText,
                    milestones: activeMatter.milestonesJson || [],
                    outcomeNotes: outcomeNotes || activeMatter.outcomeNotes || '',
                    rating: rating || activeMatter.appRating,
                  })
                }
                className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 dark:border-zinc-700 px-3 py-2 text-xs font-semibold hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Download Case Summary (.pdf)</span>
              </button>

              {docPack.length > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    downloadComplaintPackPdf({
                      trackingRef: activeMatter.trackingRef,
                      areaName: areaTitle,
                      docs: docPack,
                    })
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 dark:border-zinc-700 px-3 py-2 text-xs font-semibold hover:bg-zinc-100 dark:hover:bg-zinc-800"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Download Full Doc Pack (.pdf)</span>
                </button>
              )}
            </div>
          </div>

          {activeMatter.status === 'completed' ? (
            <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 p-5 space-y-3">
              <div className="flex items-center gap-2 text-sm font-bold text-zinc-950 dark:text-white">
                <CheckCircle2 className="h-5 w-5" />
                <span>Complaint Closed · App Rating: {activeMatter.appRating}/5 Stars</span>
              </div>
              <p className="text-xs text-zinc-600 dark:text-zinc-400">
                Thank you for rating. Your full Case Summary and Document Pack remain archived in History & Downloads.
              </p>
              <button
                type="button"
                onClick={() => startFreshComplaint()}
                className="rounded-lg bg-zinc-950 dark:bg-white px-4 py-2 text-xs font-semibold text-white dark:text-zinc-950"
              >
                Start Another Inquiry
              </button>
            </div>
          ) : (
            <form onSubmit={handleCompleteMatter} className="space-y-4">
              <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 p-4 space-y-3">
                <div className="text-sm font-bold text-zinc-950 dark:text-white">
                  {t.ratingMandatoryTitle} *
                </div>
                <p className="text-xs text-zinc-500">
                  Please rate your experience from 1 to 5 stars before closing this complaint (applies to both Online and Offline
                  pathways).
                </p>
                <div className="flex items-center gap-2">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setRating(star)}
                      aria-label={`Rate ${star} stars`}
                      className="p-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:border-zinc-950 dark:hover:border-white"
                    >
                      <Star
                        className={`h-6 w-6 ${
                          star <= rating
                            ? 'fill-zinc-950 text-zinc-950 dark:fill-white dark:text-white'
                            : 'text-zinc-300 dark:text-zinc-700'
                        }`}
                      />
                    </button>
                  ))}
                  {rating > 0 && <span className="ml-2 text-xs font-semibold">{rating} / 5 Stars</span>}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Final Outcome Summary</label>
                  <input
                    type="text"
                    value={outcomeNotes}
                    onChange={(e) => setOutcomeNotes(e.target.value)}
                    placeholder="e.g. Refund received, mediation settled, or filed in court"
                    className="w-full rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Feedback (Optional)</label>
                  <input
                    type="text"
                    value={ratingFeedback}
                    onChange={(e) => setRatingFeedback(e.target.value)}
                    placeholder="Share suggestions to improve citizen legal guidance"
                    className="w-full rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-xs"
                  />
                </div>
              </div>

              {completionError && (
                <div className="rounded-lg border border-red-300 dark:border-red-900 bg-red-50 dark:bg-red-950/40 px-3.5 py-2 text-xs text-red-700 dark:text-red-300">
                  {completionError}
                </div>
              )}

              <button
                type="submit"
                disabled={completingBusy}
                className="inline-flex items-center gap-2 rounded-lg bg-zinc-950 dark:bg-white px-5 py-2.5 text-xs font-semibold text-white dark:text-zinc-950 hover:opacity-90 disabled:opacity-60"
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>{completingBusy ? 'Closing...' : t.ratingSubmitBtn}</span>
              </button>
            </form>
          )}
        </section>
      )}
    </main>
  );
};

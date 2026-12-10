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
  ExternalLink,
  FileText,
  Flag,
  Globe,
  HelpCircle,
  Lock,
  Mail,
  Mic,
  MicOff,
  Plus,
  RefreshCw,
  Scale,
  Search,
  Send,
  Star,
  Truck,
  Unlock,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { useLiveDateTime } from '../lib/datetime';
import { UI_TEXT, type Lang } from '../lib/i18n';
import {
  downloadCaseSummaryPdf,
  downloadComplaintPackPdf,
  downloadOfficialDocumentPdf,
} from '../lib/pdf';
import { NearbyAttorneyFinder } from './NearbyAttorneyFinder';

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
  authorityEmail: string;
  authorityPortalUrl: string;
  deadlineRuleEn: string;
  deadlineRuleSi: string;
  deadlineRuleTa: string;
  primaryStatutes: string[];
  faqs: Array<{ qEn: string; qSi: string; qTa: string; aEn: string; aSi: string; aTa: string }>;
  docTemplates: Array<{ id: string; nameEn: string; nameSi: string; nameTa: string; templateType: string }>;
  dateChecked: string;
}

export interface AskResult {
  title: string;
  whatHappened: string;
  yourRights: string;
  remedies: string[];
  deadlines: string;
  recommendedRoute: string;
  recommendedAuthority: string;
  citations: Array<{ reference: string; relevance: string; checkedDate: string }>;
  sourceVerified: boolean;
  disclaimer: string;
  areaSlug: string;
  authorityContact: string;
  docTemplates: RightsMapItem['docTemplates'];
  tokensRemaining: number | null;
}

export interface DocPackEntry {
  id: string;
  title: string;
  templateType: string;
  content: string;
  generatedAt: string;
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
  userFactsJson?: Record<string, string>;
  documentDraftText: string;
  docPackJson?: DocPackEntry[];
  documentUnlocked: boolean;
  pathwayMode: 'online' | 'offline';
  authorityAccountJson?: {
    portalUrl?: string;
    portalUsername?: string;
    portalRef?: string;
    authorityEmail?: string;
    courierMethod?: string;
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

function pickLocalized(row: Record<string, unknown>, base: string, lang: Lang): string {
  const s = lang === 'si' ? 'Si' : lang === 'ta' ? 'Ta' : 'En';
  const v = row[`${base}${s}`];
  if (typeof v === 'string' && v.trim()) return v;
  const fallback = row[`${base}En`];
  return typeof fallback === 'string' ? fallback : '';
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
  const [areaSearch, setAreaSearch] = useState('');
  const [selectedSlug, setSelectedSlug] = useState<string>('consumer-affairs');
  const [currentWindow, setCurrentWindow] = useState<number>(1);
  const [activeMatter, setActiveMatter] = useState<MatterRecord | null>(null);

  // Window 2 - Ask
  const [queryText, setQueryText] = useState('');
  const [asking, setAsking] = useState(false);
  const [askError, setAskError] = useState<string | null>(null);
  const [askResult, setAskResult] = useState<AskResult | null>(null);
  const [imageBase64, setImageBase64] = useState<string | undefined>();
  const [imageMimeType, setImageMimeType] = useState<string | undefined>();
  const [imageName, setImageName] = useState<string>('');
  const [listening, setListening] = useState(false);
  const recognitionRef = useRef<{ stop?: () => void } | null>(null);

  // Window 3 - Flag Wrong Answer
  const [flagOpen, setFlagOpen] = useState(false);
  const [flagReason, setFlagReason] = useState('');
  const [flagSaved, setFlagSaved] = useState(false);

  // Window 5 - Complaint Form Facts & LKR 500 Unlock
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
  const [paymentMethod, setPaymentMethod] = useState<'card' | 'lankaqr' | 'wallet'>('card');
  const [checkoutBusy, setCheckoutBusy] = useState(false);
  const [checkoutMsg, setCheckoutMsg] = useState<string | null>(null);
  const [docPack, setDocPack] = useState<DocPackEntry[]>([]);
  const [selectedDocIdx, setSelectedDocIdx] = useState(0);

  // Window 6 - Online & Offline Pathway
  const [portalUsername, setPortalUsername] = useState('');
  const [portalRef, setPortalRef] = useState('');
  const [authorityEmailInput, setAuthorityEmailInput] = useState('');
  const [emailSubject, setEmailSubject] = useState('');
  const [emailBody, setEmailBody] = useState('');
  const [onlineMethod, setOnlineMethod] = useState<'gmail_oauth' | 'reply_to_courier'>('gmail_oauth');
  const [confirmModalOpen, setConfirmModalOpen] = useState(false);
  const [dispatchBusy, setDispatchBusy] = useState(false);
  const [pathwayFeedback, setPathwayFeedback] = useState<string | null>(null);

  // Window 7 - Track & Follow-up
  const [milestoneLabel, setMilestoneLabel] = useState('Marked Received by Authority');
  const [milestoneStage, setMilestoneStage] = useState('received');
  const [milestoneNote, setMilestoneNote] = useState('');
  const [trackingBusy, setTrackingBusy] = useState(false);
  const [gmailSyncInfo, setGmailSyncInfo] = useState<string | null>(null);

  // Window 8 - Completion & Mandatory Rating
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
          // ignore storage quota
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
        // ignore transient error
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

  useEffect(() => {
    if (activeSubTab === 'track' && matters.length > 0 && currentWindow === 1) {
      const firstOpen = matters.find((m) => m.status !== 'completed') || matters[0];
      hydrateFromMatter(firstOpen, firstOpen.activeWindow >= 6 ? firstOpen.activeWindow : 7);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeSubTab]);

  const activeArea = useMemo(
    () => rightsMaps.find((r) => r.areaSlug === selectedSlug) || rightsMaps[0] || null,
    [rightsMaps, selectedSlug]
  );

  const filteredAreas = useMemo(() => {
    const q = areaSearch.trim().toLowerCase();
    if (!q) return rightsMaps;
    return rightsMaps.filter(
      (a) =>
        a.nameEn.toLowerCase().includes(q) ||
        a.nameSi.includes(q) ||
        a.nameTa.includes(q) ||
        a.summaryEn.toLowerCase().includes(q)
    );
  }, [rightsMaps, areaSearch]);

  const hydrateFromMatter = useCallback(
    (m: MatterRecord, targetWindow?: number) => {
      setActiveMatter(m);
      setSelectedSlug(m.areaSlug);
      setQueryText(m.enquiryText);
      if (m.aiResponseJson) {
        setAskResult(m.aiResponseJson as AskResult);
      }
      if (m.userFactsJson && Object.keys(m.userFactsJson).length > 0) {
        setFacts((prev) => ({ ...prev, ...m.userFactsJson }));
      } else {
        setFacts((prev) => ({
          ...prev,
          complainantName: prev.complainantName || profile?.displayName || '',
          summaryOfFacts: m.enquiryText,
        }));
      }
      const docs = Array.isArray(m.docPackJson) && m.docPackJson.length > 0
        ? m.docPackJson
        : m.documentDraftText
          ? [
              {
                id: 'draft-1',
                title: `${m.trackingRef} Complaint Document`,
                templateType: 'complaint',
                content: m.documentDraftText,
                generatedAt: m.updatedAt,
              },
            ]
          : [];
      setDocPack(docs);
      setSelectedDocIdx(0);
      setAuthorityEmailInput(m.authorityAccountJson?.authorityEmail || '');
      setPortalUsername(m.authorityAccountJson?.portalUsername || '');
      setPortalRef(m.authorityAccountJson?.portalRef || '');
      setEmailSubject(`[${m.trackingRef}] ${m.title}`);
      setEmailBody(m.documentDraftText || m.enquiryText);
      if (m.appRating) setRating(m.appRating);
      setRatingFeedback(m.appRatingFeedback || '');
      setOutcomeNotes(m.outcomeNotes || '');
      setCurrentWindow(targetWindow ?? m.activeWindow ?? 3);
    },
    [profile?.displayName]
  );

  useEffect(() => {
    if (resumeMatter) {
      hydrateFromMatter(resumeMatter);
      onClearResumeMatter?.();
    }
  }, [resumeMatter, hydrateFromMatter, onClearResumeMatter]);

  const startFreshComplaint = (slug?: string) => {
    setActiveMatter(null);
    setAskResult(null);
    setAskError(null);
    setQueryText('');
    setDocPack([]);
    setCheckoutMsg(null);
    setPathwayFeedback(null);
    setRating(0);
    setRatingFeedback('');
    setOutcomeNotes('');
    setFacts({
      complainantName: profile?.displayName || '',
      complainantAddress: '',
      respondentName: '',
      respondentAddress: '',
      incidentDate: new Date().toISOString().slice(0, 10),
      claimAmountLkr: '',
      summaryOfFacts: '',
      reliefRequested: '',
    });
    if (slug) {
      setSelectedSlug(slug);
      setCurrentWindow(2);
    } else {
      setCurrentWindow(1);
    }
  };

  // Update defaults whenever selected area changes and no saved email yet
  useEffect(() => {
    if (activeArea && !authorityEmailInput) {
      setAuthorityEmailInput(activeArea.authorityEmail || '');
    }
  }, [activeArea, authorityEmailInput]);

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
      setAskError('Please enter your question or select an FAQ below.');
      return;
    }
    setAskError(null);
    setAsking(true);
    setFlagSaved(false);
    try {
      const result = await apiFetch<AskResult>('/api/public/ask', {
        method: 'POST',
        body: JSON.stringify({
          areaSlug: selectedSlug,
          query: queryText.trim(),
          language: lang,
          imageBase64,
          imageMimeType,
        }),
      });
      setAskResult(result);
      setFacts((prev) => ({
        ...prev,
        summaryOfFacts: prev.summaryOfFacts || queryText.trim(),
        reliefRequested: prev.reliefRequested || result.remedies[0] || '',
      }));

      // Automatically persist or update complaint matter at Window 3
      if (isAuthenticated) {
        if (!activeMatter) {
          const created = await apiFetch<MatterRecord>('/api/matters', {
            method: 'POST',
            body: JSON.stringify({
              areaSlug: selectedSlug,
              language: lang,
              title: result.title || 'Citizen Legal Matter',
              enquiryText: queryText.trim(),
              aiResponseJson: result,
              activeWindow: 3,
              selectedRoute: result.recommendedRoute,
              selectedAuthority: result.recommendedAuthority,
              deadlineDate: result.deadlines,
              pathwayMode: activeArea?.supportsOnlinePortal ? 'online' : 'offline',
            }),
          });
          setActiveMatter(created);
          setMatters((prev) => [created, ...prev]);
        } else {
          const updated = await apiFetch<MatterRecord>(`/api/matters/${activeMatter.id}`, {
            method: 'PATCH',
            body: JSON.stringify({
              activeWindow: Math.max(activeMatter.activeWindow, 3),
              selectedAuthority: result.recommendedAuthority,
              deadlineDate: result.deadlines,
            }),
          });
          setActiveMatter(updated);
        }
        await refreshProfile();
      }
      setCurrentWindow(3);
    } catch (err: unknown) {
      setAskError(err instanceof Error ? err.message : 'Unable to analyze legal question.');
    } finally {
      setAsking(false);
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

  const goToWindow = async (win: number) => {
    setCurrentWindow(win);
    if (activeMatter) {
      apiFetch<MatterRecord>(`/api/matters/${activeMatter.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ activeWindow: win, userFactsJson: facts }),
      })
        .then((u) => setActiveMatter(u))
        .catch(() => {});
    }
  };

  const handlePayAndUnlockPack = async () => {
    if (!facts.complainantName.trim() || !facts.respondentName.trim() || !facts.summaryOfFacts.trim()) {
      setCheckoutMsg('Please fill Complainant Name, Respondent Name, and Factual Summary before generating documents.');
      return;
    }
    setCheckoutBusy(true);
    setCheckoutMsg(null);
    try {
      // Ensure matter exists first
      let targetMatter = activeMatter;
      if (!targetMatter) {
        targetMatter = await apiFetch<MatterRecord>('/api/matters', {
          method: 'POST',
          body: JSON.stringify({
            areaSlug: selectedSlug,
            language: lang,
            title: askResult?.title || `${facts.respondentName} Complaint`,
            enquiryText: queryText.trim() || facts.summaryOfFacts,
            aiResponseJson: askResult || undefined,
            activeWindow: 5,
            selectedAuthority: activeArea ? pickLocalized(activeArea as unknown as Record<string, unknown>, 'authorityName', lang) : '',
            userFactsJson: facts,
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
          userFacts: facts,
        }),
      });

      setDocPack(res.docPack || []);
      setSelectedDocIdx(0);
      if (res.matter) {
        setActiveMatter(res.matter);
        setMatters((prev) => [res.matter!, ...prev.filter((x) => x.id !== res.matter!.id)]);
        setEmailSubject(`[${res.matter.trackingRef}] ${res.matter.title}`);
        setEmailBody(res.documentText || facts.summaryOfFacts);
      }
      setCheckoutMsg(
        res.alreadyUnlocked
          ? `Regenerated all ${res.docPack.length} complaint documents under your existing LKR 500 unlock (LKR 0 charged).`
          : `Paid LKR 500 (${res.transaction?.gatewayRef || 'PAID'}). All ${res.docPack.length} documents for this complaint are unlocked.`
      );
      await refreshProfile();
      await refreshNotifications();
    } catch (err: unknown) {
      setCheckoutMsg(err instanceof Error ? err.message : 'Document generation failed.');
      await refreshProfile();
      await refreshNotifications();
    } finally {
      setCheckoutBusy(false);
    }
  };

  const handleSwitchPathway = async (mode: 'online' | 'offline') => {
    if (!activeMatter) return;
    setPathwayFeedback(null);
    try {
      const updated = await apiFetch<MatterRecord>(`/api/matters/${activeMatter.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          pathwayMode: mode,
          authorityAccountJson: {
            portalUrl: activeArea?.authorityPortalUrl || '',
            portalUsername,
            portalRef,
            authorityEmail: authorityEmailInput,
          },
        }),
      });
      setActiveMatter(updated);
      setMatters((prev) => prev.map((x) => (x.id === updated.id ? updated : x)));
      setPathwayFeedback(
        mode === 'online'
          ? 'Switched to Online Pathway (Authority Portal + Gmail / Reply-To Courier).'
          : 'Switched to Offline Pathway (Physical Counter / Registered Post + Milestone Tracking).'
      );
      await refreshNotifications();
    } catch (err: unknown) {
      setPathwayFeedback(err instanceof Error ? err.message : 'Unable to switch pathway.');
    }
  };

  const handleDispatchOnlineEmail = async () => {
    if (!activeMatter) return;
    setDispatchBusy(true);
    setPathwayFeedback(null);
    try {
      const res = await apiFetch<{ dispatched: boolean; matter: MatterRecord }>(
        `/api/public/matters/${activeMatter.id}/dispatch-email`,
        {
          method: 'POST',
          body: JSON.stringify({
            confirmed: true,
            toEmail: authorityEmailInput.trim(),
            subject: emailSubject.trim(),
            bodyText: emailBody,
            portalUrl: activeArea?.authorityPortalUrl || '',
            portalUsername: portalUsername.trim(),
            portalRef: portalRef.trim(),
            method: onlineMethod,
          }),
        }
      );
      setConfirmModalOpen(false);
      setActiveMatter(res.matter);
      setMatters((prev) => prev.map((x) => (x.id === res.matter.id ? res.matter : x)));
      setCurrentWindow(7);
      await refreshNotifications();
    } catch (err: unknown) {
      setConfirmModalOpen(false);
      setPathwayFeedback(err instanceof Error ? err.message : 'Failed to dispatch online complaint.');
    } finally {
      setDispatchBusy(false);
    }
  };

  const handleConfirmOfflineFiled = async () => {
    if (!activeMatter) return;
    setDispatchBusy(true);
    setPathwayFeedback(null);
    try {
      const updated = await apiFetch<MatterRecord>(`/api/public/matters/${activeMatter.id}/milestone`, {
        method: 'POST',
        body: JSON.stringify({
          stage: 'sent',
          nextStatus: 'sent',
          label: 'Offline Physical / Registered Post Submission Confirmed',
          note: `Submitted at ${activeArea ? pickLocalized(activeArea as unknown as Record<string, unknown>, 'authorityName', lang) : 'Authority Counter'} using downloaded PDF pack.`,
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
          ? `Reply detected (${res.messageCount} messages in thread): "${res.latestSnippet}"`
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
          label: milestoneLabel,
          note: milestoneNote,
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
          feedback: ratingFeedback,
          outcomeNotes,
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

  const areaTitle = activeArea ? pickLocalized(activeArea as unknown as Record<string, unknown>, 'name', lang) : '';
  const authorityTitle = activeArea
    ? pickLocalized(activeArea as unknown as Record<string, unknown>, 'authorityName', lang)
    : '';
  const deadlineRule = activeArea
    ? pickLocalized(activeArea as unknown as Record<string, unknown>, 'deadlineRule', lang)
    : '';
  const currentPathway: 'online' | 'offline' =
    activeMatter?.pathwayMode || (activeArea?.supportsOnlinePortal ? 'online' : 'offline');

  const activeDoc = docPack[selectedDocIdx] || docPack[0];

  const firstName =
    profile?.firstName?.trim() || profile?.displayName?.trim().split(/\s+/)[0] || 'Citizen';
  const greetingText = isFirstSignIn ? `Welcome ${firstName}!` : `Welcome Back ${firstName}!`;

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

      {/* Top Context Bar + 8-Window Stepper */}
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
                onClick={() => goToWindow(currentWindow - 1)}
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
              <span>New Complaint</span>
            </button>
          </div>
        </div>

        {/* 8 Dedicated Step Windows Selector */}
        <div className="grid grid-cols-4 sm:grid-cols-8 gap-1.5 pt-1">
          {windowTitles.map((label, idx) => {
            const step = idx + 1;
            const isActive = currentWindow === step;
            const maxReachable = activeMatter
              ? Math.max(activeMatter.activeWindow || 1, activeMatter.documentUnlocked ? 8 : 5)
              : askResult
                ? 5
                : 2;
            const enabled = step <= maxReachable || step === 1;
            return (
              <button
                key={step}
                type="button"
                disabled={!enabled}
                onClick={() => goToWindow(step)}
                className={`rounded-lg border px-2 py-2 text-left transition-colors ${
                  isActive
                    ? 'border-zinc-950 bg-zinc-950 text-white dark:border-white dark:bg-white dark:text-zinc-950'
                    : enabled
                      ? 'border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 text-zinc-700 dark:text-zinc-300 hover:border-zinc-400'
                      : 'border-zinc-200 dark:border-zinc-800/60 opacity-45 cursor-not-allowed text-zinc-500'
                }`}
              >
                <div className="text-[10px] font-mono opacity-80">0{step}</div>
                <div className="text-[11px] font-semibold truncate">{label.replace(/^\d+\.\s*/, '')}</div>
              </button>
            );
          })}
        </div>
      </section>

      {/* ================= WINDOW 1: SELECT LEGAL AREA ================= */}
      {currentWindow === 1 && (
        <section id="legal-areas-grid" className="space-y-6">
          {matters.length > 0 && (
            <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4 sm:p-5 space-y-3">
              <h2 className="text-sm font-bold text-zinc-950 dark:text-white">Resume Your Active & Past Complaints</h2>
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
                      <span>Step 0{m.activeWindow || 3} · {m.status.toUpperCase()}</span>
                    </div>
                    <div className="mt-1 text-sm font-semibold text-zinc-950 dark:text-white line-clamp-1">
                      {m.title}
                    </div>
                    <div className="mt-1 text-xs text-zinc-500">
                      {m.pathwayMode === 'offline' ? 'Offline Pathway' : 'Online Pathway'}
                      {m.documentUnlocked ? ' · PDFs Unlocked' : ' · LKR 500 Pending'}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-zinc-950 dark:text-white">{t.selectArea}</h2>
                <p className="text-xs text-zinc-500 mt-0.5">
                  Pick the legal area that matches your situation to begin your inquiry.
                </p>
              </div>
              <div className="relative w-full sm:w-72">
                <Search className="h-4 w-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={areaSearch}
                  onChange={(e) => setAreaSearch(e.target.value)}
                  placeholder="Search 12 legal areas..."
                  className="w-full rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 pl-9 pr-3 py-2 text-xs outline-none focus:border-zinc-950 dark:focus:border-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {filteredAreas.map((area) => {
                const name = pickLocalized(area as unknown as Record<string, unknown>, 'name', lang);
                const summary = pickLocalized(area as unknown as Record<string, unknown>, 'summary', lang);
                const authority = pickLocalized(area as unknown as Record<string, unknown>, 'authorityName', lang);
                return (
                  <button
                    key={area.areaSlug}
                    type="button"
                    onClick={() => {
                      setSelectedSlug(area.areaSlug);
                      setAuthorityEmailInput(area.authorityEmail || '');
                      setCurrentWindow(2);
                    }}
                    className={`rounded-xl border p-4 text-left transition-colors flex flex-col justify-between gap-3 ${
                      selectedSlug === area.areaSlug
                        ? 'border-zinc-950 dark:border-white bg-zinc-50 dark:bg-zinc-950'
                        : 'border-zinc-200 dark:border-zinc-800 hover:border-zinc-400 dark:hover:border-zinc-600'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-zinc-500">
                        <span>AREA {String(area.sortOrder).padStart(2, '0')}</span>
                        <span>{area.supportsOnlinePortal ? 'Online & Offline' : 'Offline Recommended'}</span>
                      </div>
                      <h3 className="mt-1.5 text-sm font-bold text-zinc-950 dark:text-white">{name}</h3>
                      <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400 line-clamp-2">{summary}</p>
                    </div>
                    <div className="pt-2 border-t border-zinc-100 dark:border-zinc-800 flex items-center justify-between text-[11px] font-semibold text-zinc-700 dark:text-zinc-300">
                      <span className="truncate">{authority}</span>
                      <ArrowRight className="h-3.5 w-3.5 shrink-0" />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* ================= WINDOW 2: ASK (ENQUIRY / VOICE / PHOTO / FAQ) ================= */}
      {currentWindow === 2 && activeArea && (
        <section className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 sm:p-6 space-y-5">
          <div className="border-b border-zinc-200 dark:border-zinc-800 pb-4">
            <div className="text-xs font-mono text-zinc-500">Selected Area · {areaTitle}</div>
            <h2 className="mt-1 text-lg font-bold text-zinc-950 dark:text-white">{t.win2Title}</h2>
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

          {/* Verified FAQs */}
          {activeArea.faqs.length > 0 && (
            <div className="pt-4 border-t border-zinc-200 dark:border-zinc-800 space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-500 flex items-center gap-1.5">
                <HelpCircle className="h-3.5 w-3.5" />
                <span>Common Verified Questions - {areaTitle}</span>
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {activeArea.faqs.map((faq, i) => {
                  const q = pickLocalized(faq as unknown as Record<string, unknown>, 'q', lang);
                  const a = pickLocalized(faq as unknown as Record<string, unknown>, 'a', lang);
                  return (
                    <div
                      key={i}
                      className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 p-3.5 space-y-2"
                    >
                      <div className="text-xs font-bold text-zinc-950 dark:text-white">{q}</div>
                      <p className="text-xs text-zinc-600 dark:text-zinc-400">{a}</p>
                      <button
                        type="button"
                        onClick={() => setQueryText(q)}
                        className="text-[11px] font-semibold underline text-zinc-900 dark:text-zinc-100"
                      >
                        Use this question
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </section>
      )}

      {/* ================= WINDOW 3: LEGALITY (KNOW YOUR RIGHT) ================= */}
      {currentWindow === 3 && (
        <section className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 sm:p-6 space-y-5">
          {!askResult ? (
            <div className="py-10 text-center space-y-3">
              <p className="text-sm text-zinc-600 dark:text-zinc-400">
                Submit an inquiry in Window 2 first to inspect your verified rights analysis.
              </p>
              <button
                type="button"
                onClick={() => setCurrentWindow(2)}
                className="rounded-lg bg-zinc-950 dark:bg-white px-4 py-2 text-xs font-semibold text-white dark:text-zinc-950"
              >
                Go to Step 2 - Ask
              </button>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-zinc-200 dark:border-zinc-800 pb-4">
                <div>
                  <div className="text-xs text-zinc-500">
                    {askResult.sourceVerified ? 'Source Verified · Sri Lankan Corpus' : 'General Information · Legal Aid Advised'}
                  </div>
                  <h2 className="mt-1 text-xl font-bold text-zinc-950 dark:text-white">{askResult.title}</h2>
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
                  <p className="text-sm text-zinc-800 dark:text-zinc-200 leading-relaxed">{askResult.whatHappened}</p>
                </div>

                <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 p-4 space-y-1.5">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-500">{t.yourRights}</h3>
                  <p className="text-sm text-zinc-800 dark:text-zinc-200 leading-relaxed">{askResult.yourRights}</p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 p-4 space-y-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-500">{t.remedies}</h3>
                  <ul className="space-y-1.5 text-sm list-disc pl-5 text-zinc-800 dark:text-zinc-200">
                    {askResult.remedies.map((rem, idx) => (
                      <li key={idx}>{rem}</li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 p-4 space-y-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-500">{t.citationsTitle}</h3>
                  <div className="space-y-2">
                    {askResult.citations.length > 0 ? (
                      askResult.citations.map((c, idx) => (
                        <div key={idx} className="text-xs border-b border-zinc-100 dark:border-zinc-800 pb-2 last:border-0">
                          <div className="font-semibold text-zinc-950 dark:text-white">{c.reference}</div>
                          <div className="text-zinc-600 dark:text-zinc-400">{c.relevance}</div>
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

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-200 dark:border-zinc-800 pt-4">
                <p className="text-xs text-zinc-500">{t.disclaimer}</p>
                <button
                  type="button"
                  onClick={() => goToWindow(4)}
                  className="inline-flex items-center gap-2 rounded-lg bg-zinc-950 dark:bg-white px-5 py-2.5 text-xs font-semibold text-white dark:text-zinc-950 hover:opacity-90 whitespace-nowrap"
                >
                  <span>Continue to Recommended Action</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </>
          )}
        </section>
      )}

      {/* ================= WINDOW 4: RECOMMEND ACTION + GPS NEARBY ATTORNEYS ================= */}
      {currentWindow === 4 && activeArea && (
        <section className="space-y-5">
          <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 sm:p-6 space-y-5">
            <div className="border-b border-zinc-200 dark:border-zinc-800 pb-4">
              <div className="text-xs text-zinc-500">Recommended Forum & Action Plan · {areaTitle}</div>
              <h2 className="mt-1 text-xl font-bold text-zinc-950 dark:text-white">
                {askResult?.recommendedAuthority || authorityTitle}
              </h2>
              <p className="mt-1 text-xs text-zinc-500">{activeArea.authorityContact}</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 p-4 space-y-1.5">
                <div className="text-xs font-bold uppercase tracking-wider text-zinc-500">{t.deadlines}</div>
                <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                  {askResult?.deadlines || deadlineRule}
                </p>
              </div>

              <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 p-4 space-y-1.5">
                <div className="text-xs font-bold uppercase tracking-wider text-zinc-500">
                  Filing Pathway Compatibility
                </div>
                <p className="text-sm text-zinc-800 dark:text-zinc-200">
                  {activeArea.supportsOnlinePortal
                    ? `Supports Online Filing (${activeArea.authorityEmail}) and Offline Physical / Post Submission.`
                    : 'This authority/court requires Physical Counter or Registered Post filing (Offline Pathway recommended).'}
                </p>
              </div>
            </div>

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

            <div className="flex flex-wrap justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => goToWindow(5)}
                className="inline-flex items-center gap-2 rounded-lg bg-zinc-950 dark:bg-white px-5 py-2.5 text-xs font-semibold text-white dark:text-zinc-950 hover:opacity-90 whitespace-nowrap"
              >
                <span>Prepare Formal Documents (Step 5)</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          <NearbyAttorneyFinder lang={lang} areaName={areaTitle} />
        </section>
      )}

      {/* ================= WINDOW 5: DOCUMENTATION & LKR 500 FIXED FEE ================= */}
      {currentWindow === 5 && activeArea && (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 space-y-4">
            <div className="border-b border-zinc-200 dark:border-zinc-800 pb-3">
              <h2 className="text-base font-bold text-zinc-950 dark:text-white">{t.win5Title}</h2>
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
                <label className="block text-xs font-semibold mb-1">Incident Date</label>
                <input
                  type="date"
                  value={facts.incidentDate}
                  onChange={(e) => setFacts({ ...facts, incidentDate: e.target.value })}
                  className="w-full rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-xs"
                />
              </div>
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
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Chronological Summary of Facts *</label>
              <textarea
                rows={3}
                value={facts.summaryOfFacts}
                onChange={(e) => setFacts({ ...facts, summaryOfFacts: e.target.value })}
                className="w-full rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 p-3 text-xs"
              />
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

            {/* Payment Method & Single LKR 500 Fixed Fee Unlock */}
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
                      ? 'This Complaint is Unlocked - All Documents Covered'
                      : 'LKR 500 Fixed Charge (Unlocks All Documents for This Complaint)'}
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
                    ? 'Generating All Complaint Documents...'
                    : activeMatter?.documentUnlocked
                      ? t.unlockedAlreadyBtn
                      : t.unlockBtn}
                </span>
              </button>

              {checkoutMsg && <p className="text-xs text-zinc-700 dark:text-zinc-300">{checkoutMsg}</p>}
            </div>
          </div>

          {/* Right: Live Blurred Preview or Unlocked Multi-Document Pack */}
          <div className="lg:col-span-5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 flex flex-col justify-between space-y-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-zinc-950 dark:text-white">
                  Complaint Document Pack ({activeArea.docTemplates.length} Documents)
                </h3>
                {docPack.length > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      downloadComplaintPackPdf({
                        trackingRef: activeMatter?.trackingRef || 'LEGAL-PACK',
                        areaName: areaTitle,
                        docs: docPack,
                      })
                    }
                    className="inline-flex items-center gap-1 rounded-lg bg-zinc-950 dark:bg-white px-2.5 py-1.5 text-[11px] font-semibold text-white dark:text-zinc-950 whitespace-nowrap"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>All Docs (.pdf)</span>
                  </button>
                )}
              </div>

              {docPack.length > 0 ? (
                <>
                  <div className="flex flex-wrap gap-1.5">
                    {docPack.map((d, idx) => (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => setSelectedDocIdx(idx)}
                        className={`rounded-md px-2.5 py-1 text-[11px] font-semibold ${
                          selectedDocIdx === idx
                            ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950'
                            : 'border border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-300'
                        }`}
                      >
                        Doc {idx + 1}: {d.title}
                      </button>
                    ))}
                  </div>

                  {activeDoc && (
                    <div className="space-y-2">
                      <textarea
                        rows={11}
                        value={activeDoc.content}
                        onChange={(e) => {
                          const val = e.target.value;
                          setDocPack((prev) =>
                            prev.map((item, idx) => (idx === selectedDocIdx ? { ...item, content: val } : item))
                          );
                        }}
                        className="w-full rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 p-3 text-xs font-mono leading-relaxed"
                      />
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            downloadOfficialDocumentPdf({
                              fileName: `${activeMatter?.trackingRef || 'complaint'}-${activeDoc.id}.pdf`,
                              heading: activeDoc.title,
                              subHeading: `${areaTitle} - Ref: ${activeMatter?.trackingRef || 'FORMAL SUBMISSION'}`,
                              refCode: activeMatter?.trackingRef || 'FORMAL SUBMISSION',
                              content: activeDoc.content,
                            })
                          }
                          className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 dark:border-zinc-700 px-3 py-1.5 text-xs font-semibold hover:bg-zinc-100 dark:hover:bg-zinc-800"
                        >
                          <Download className="h-3.5 w-3.5" />
                          <span>Download Selected (.pdf)</span>
                        </button>
                      </div>
                    </div>
                  )}
                </>
              ) : (
                <div className="relative rounded-lg border border-dashed border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 p-4 min-h-[260px] overflow-hidden">
                  <div className="select-none blur-[4px] opacity-60 text-xs font-mono space-y-2">
                    <p>BEFORE THE {authorityTitle.toUpperCase()}</p>
                    <p>Complainant: {facts.complainantName || 'Citizen Complainant'}</p>
                    <p>Respondent: {facts.respondentName || 'Respondent Party'}</p>
                    <p>1. That on {facts.incidentDate}, the Respondent acted in breach of applicable Sri Lankan law...</p>
                    <p>2. Demand for statutory cure and relief within 14 days...</p>
                  </div>
                  <div className="absolute inset-0 flex flex-col items-center justify-center p-4 text-center">
                    <Lock className="h-6 w-6 text-zinc-700 dark:text-zinc-300 mb-2" />
                    <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                      Preview Locked Until LKR 500 Complaint Unlock
                    </p>
                    <p className="text-[11px] text-zinc-500 mt-1">
                      Unlocks all {activeArea.docTemplates.length} templates + bilingual/trilingual PDFs for this complaint.
                    </p>
                  </div>
                </div>
              )}
            </div>

            {activeMatter?.documentUnlocked && (
              <button
                type="button"
                onClick={() => goToWindow(6)}
                className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-zinc-950 dark:bg-white px-4 py-2.5 text-xs font-semibold text-white dark:text-zinc-950 hover:opacity-90"
              >
                <span>Choose Online or Offline Pathway (Step 6)</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            )}
          </div>
        </section>
      )}

      {/* ================= WINDOW 6: PATHWAY CHOICE (ONLINE vs OFFLINE + SWITCHING) ================= */}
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
                onClick={() => handleSwitchPathway('online')}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap ${
                  currentPathway === 'online'
                    ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950'
                    : 'text-zinc-600 dark:text-zinc-300'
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

          {!activeArea.supportsOnlinePortal && (
            <div className="rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 px-4 py-3 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>
                <strong>Authority Notice:</strong> {authorityTitle} does not accept direct online court/tribunal filing. The{' '}
                <strong>Offline Pathway</strong> is automatically recommended.
              </span>
            </div>
          )}

          {pathwayFeedback && (
            <div className="rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-4 py-2.5 text-xs">
              {pathwayFeedback}
            </div>
          )}

          {currentPathway === 'online' ? (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {/* Left: Guided Authority Account Linking + Gmail Connection */}
              <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 p-4 space-y-4">
                <h3 className="text-sm font-bold text-zinc-950 dark:text-white">{t.onlinePathwayTitle}</h3>

                <div className="space-y-2 text-xs">
                  <div className="font-semibold text-zinc-700 dark:text-zinc-300">
                    1 · Link Official Authority Portal Account
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-3">
                    <div>
                      <div className="font-semibold">{authorityTitle}</div>
                      <div className="text-[11px] text-zinc-500">{activeArea.authorityPortalUrl || 'Official Portal'}</div>
                    </div>
                    {activeArea.authorityPortalUrl && (
                      <a
                        href={activeArea.authorityPortalUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 rounded-md border border-zinc-300 dark:border-zinc-700 px-2.5 py-1 text-[11px] font-semibold hover:bg-zinc-100 dark:hover:bg-zinc-800"
                      >
                        <span>Open Portal</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                    <input
                      type="text"
                      value={portalUsername}
                      onChange={(e) => setPortalUsername(e.target.value)}
                      placeholder="Your Authority Portal Username / NIC"
                      className="rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-2 text-xs"
                    />
                    <input
                      type="text"
                      value={portalRef}
                      onChange={(e) => setPortalRef(e.target.value)}
                      placeholder="Portal Ref # (if registered)"
                      className="rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-2 text-xs"
                    />
                  </div>
                </div>

                <div className="space-y-2 text-xs pt-2 border-t border-zinc-200 dark:border-zinc-800">
                  <div className="font-semibold text-zinc-700 dark:text-zinc-300">
                    2 · Choose Email Dispatch Method
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setOnlineMethod('gmail_oauth')}
                      className={`rounded-lg border p-3 text-left ${
                        onlineMethod === 'gmail_oauth'
                          ? 'border-zinc-950 dark:border-white bg-white dark:bg-zinc-900'
                          : 'border-zinc-200 dark:border-zinc-800'
                      }`}
                    >
                      <div className="font-bold flex items-center gap-1.5">
                        <Mail className="h-3.5 w-3.5" />
                        <span>Your Gmail (OAuth)</span>
                      </div>
                      <p className="text-[11px] text-zinc-500 mt-1">
                        Dispatches directly from your Gmail & syncs replies.
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => setOnlineMethod('reply_to_courier')}
                      className={`rounded-lg border p-3 text-left ${
                        onlineMethod === 'reply_to_courier'
                          ? 'border-zinc-950 dark:border-white bg-white dark:bg-zinc-900'
                          : 'border-zinc-200 dark:border-zinc-800'
                      }`}
                    >
                      <div className="font-bold flex items-center gap-1.5">
                        <Truck className="h-3.5 w-3.5" />
                        <span>Reply-To Courier</span>
                      </div>
                      <p className="text-[11px] text-zinc-500 mt-1">
                        Logs complaint packet with Reply-To {profile?.email || user?.email || 'your email'}.
                      </p>
                    </button>
                  </div>

                  {onlineMethod === 'gmail_oauth' && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-3">
                      <span className="text-xs">
                        {gmailAccessToken ? 'Gmail access active in session' : 'Connect Gmail permission to send'}
                      </span>
                      <button
                        type="button"
                        onClick={connectGmailAccess}
                        className="rounded-md bg-zinc-950 dark:bg-white px-3 py-1.5 text-[11px] font-semibold text-white dark:text-zinc-950"
                      >
                        {gmailAccessToken ? 'Reconnect Gmail' : 'Connect Gmail Access'}
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* Right: Recipient Email + Confirmation Gate */}
              <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 p-4 space-y-3">
                <div className="text-xs font-bold uppercase tracking-wider text-zinc-500">
                  Compose Authority Dispatch
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Authority / Recipient Email *</label>
                  <input
                    type="email"
                    value={authorityEmailInput}
                    onChange={(e) => setAuthorityEmailInput(e.target.value)}
                    placeholder="complaints@authority.gov.lk"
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
                  <label className="block text-xs font-semibold mb-1">Complaint Body</label>
                  <textarea
                    rows={6}
                    value={emailBody}
                    onChange={(e) => setEmailBody(e.target.value)}
                    className="w-full rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 p-3 text-xs font-mono"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setConfirmModalOpen(true)}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-zinc-950 dark:bg-white px-4 py-2.5 text-xs font-semibold text-white dark:text-zinc-950 hover:opacity-90"
                >
                  <Send className="h-4 w-4" />
                  <span>Review & Confirm Electronic Dispatch</span>
                </button>
              </div>
            </div>
          ) : (
            /* OFFLINE PATHWAY */
            <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 p-5 space-y-4">
              <h3 className="text-sm font-bold text-zinc-950 dark:text-white">{t.offlinePathwayTitle}</h3>
              <ol className="list-decimal pl-5 space-y-2 text-xs text-zinc-700 dark:text-zinc-300 leading-relaxed">
                <li>
                  Download and print the complete PDF Complaint Pack below ({docPack.length || 1} tailored documents in{' '}
                  {lang.toUpperCase()}).
                </li>
                <li>
                  Attach photocopies of receipts, letters, NIC, or contracts and sign where indicated before a Justice of the
                  Peace / Notary if required.
                </li>
                <li>
                  Deliver in person or send via Sri Lanka Registered Post with Acknowledgement Due to:{' '}
                  <strong>{authorityTitle}</strong> ({activeArea.authorityContact}).
                </li>
                <li>Keep the Registered Post receipt / Counter Stamp Number and confirm below to track milestones.</li>
              </ol>

              <div className="flex flex-wrap items-center gap-3 pt-2">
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

                <button
                  type="button"
                  disabled={dispatchBusy}
                  onClick={handleConfirmOfflineFiled}
                  className="inline-flex items-center gap-2 rounded-lg bg-zinc-950 dark:bg-white px-5 py-2 text-xs font-semibold text-white dark:text-zinc-950 hover:opacity-90"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  <span>{dispatchBusy ? 'Saving...' : 'Confirm Physical / Post Filing & Track (Step 7)'}</span>
                </button>
              </div>
            </div>
          )}

          {/* Explicit Confirmation Dialog Before Sending Online */}
          {confirmModalOpen && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
              <div className="w-full max-w-md rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6 space-y-4 shadow-xl">
                <h3 className="text-base font-bold text-zinc-950 dark:text-white">{t.dispatchConfirmTitle}</h3>
                <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 p-3 text-xs space-y-1">
                  <div>
                    <strong>Method:</strong> {onlineMethod === 'gmail_oauth' ? 'Direct Gmail OAuth' : 'Reply-To Courier'}
                  </div>
                  <div>
                    <strong>Recipient:</strong> {authorityEmailInput || 'Missing'}
                  </div>
                  <div>
                    <strong>Subject:</strong> {emailSubject}
                  </div>
                  <div>
                    <strong>Tracking Ref:</strong> {activeMatter.trackingRef}
                  </div>
                </div>
                <p className="text-xs text-zinc-600 dark:text-zinc-400">
                  By confirming, you authorize sending this complaint using your selected electronic method.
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
                    onClick={handleDispatchOnlineEmail}
                    className="rounded-lg bg-zinc-950 dark:bg-white px-4 py-2 text-xs font-semibold text-white dark:text-zinc-950"
                  >
                    {dispatchBusy ? 'Sending...' : t.confirmSendBtn}
                  </button>
                </div>
              </div>
            </div>
          )}
        </section>
      )}

      {/* ================= WINDOW 7: TRACK, FOLLOW-UP & CLAIM ================= */}
      {currentWindow === 7 && activeMatter && (
        <section className="space-y-5">
          <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 dark:border-zinc-800 pb-4">
              <div>
                <div className="text-xs font-mono text-zinc-500">
                  {activeMatter.trackingRef} · {activeMatter.pathwayMode.toUpperCase()} · Status: {activeMatter.status.toUpperCase()}
                </div>
                <h2 className="mt-1 text-lg font-bold text-zinc-950 dark:text-white">{activeMatter.title}</h2>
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

                <button
                  type="button"
                  onClick={() =>
                    handleSwitchPathway(activeMatter.pathwayMode === 'online' ? 'offline' : 'online')
                  }
                  className="rounded-lg border border-zinc-300 dark:border-zinc-700 px-3 py-1.5 text-xs font-semibold hover:bg-zinc-100 dark:hover:bg-zinc-800"
                >
                  {t.switchPathwayBtn}
                </button>
              </div>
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
                      <div className="text-xs font-bold text-zinc-950 dark:text-white">{m.label}</div>
                      {m.note && <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-0.5">{m.note}</p>}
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

      {/* ================= WINDOW 8: COMPLETE & MANDATORY APP RATING ================= */}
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
                Start Another Complaint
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
                  <label className="block text-xs font-semibold mb-1">Feedback on Neethi (Optional)</label>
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

import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Bot,
  Building2,
  Calculator,
  CheckCircle2,
  Clock,
  CreditCard,
  Download,
  FileSearch,
  FileText,
  Gavel,
  Globe,
  GraduationCap,
  Handshake,
  Landmark,
  Languages,
  Library,
  Lock,
  MessageSquare,
  Newspaper,
  RefreshCw,
  Send,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  X,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { UI_TEXT, type Lang } from '../lib/i18n';
import { downloadOfficialDocumentPdf } from '../lib/pdf';
import {
  ADDON_PRICES_LKR,
  BILLING_CYCLES,
  PRIMARY_DESK_PRICES_LKR,
  computePlanTotals,
  getSubscriptionStatus,
  type AddonCode,
  type BillingCycle,
  type PrimaryDeskCode,
} from '../lib/pricing-and-districts';
import { auth } from '../lib/firebase';
import { LawyerProWorkspace } from './LawyerProWorkspace';
import { ProPluginsAndLibrary, type ProPluginTab } from './ProPluginsAndLibrary';
import { CourtroomSimulationWorkspace } from './simulation/CourtroomSimulationWorkspace';
import { AdrGuidedWorkspace } from './workflow/AdrGuidedWorkspace';
import { GuidedCaseWorkspace } from './workflow/GuidedCaseWorkspace';
import { StructuredDocumentView } from './common/StructuredDocumentView';

interface CaseRow {
  id: number;
  citation: string;
  series: string;
  caseName: string;
  court: string;
  judges?: string;
  decisionDate?: string;
  legalArea: string;
  heldEn: string;
  heldSi: string;
  heldTa: string;
  ratioEn?: string;
  ratioSi?: string;
  ratioTa?: string;
  factsEn?: string;
  factsSi?: string;
  factsTa?: string;
  reasoningEn?: string;
  reasoningSi?: string;
  reasoningTa?: string;
  finalOrderEn?: string;
  finalOrderSi?: string;
  finalOrderTa?: string;
  statutoryRefs?: string[];
}

interface StatuteRow {
  id: number;
  category: string;
  actNumber: string;
  commencementDate?: string;
  titleEn: string;
  titleSi: string;
  titleTa: string;
  summaryEn: string;
  summarySi: string;
  summaryTa: string;
}

interface GazetteRow {
  id: number;
  gazetteNumber: string;
  type: string;
  publishedDate: string;
  titleEn: string;
  titleSi: string;
  titleTa: string;
  summaryEn: string;
  summarySi: string;
  summaryTa: string;
  monetaryThresholdLkr?: number | null;
}

interface NewsRow {
  id: number;
  slug: string;
  kind: 'news' | 'trending';
  publishedDate: string;
  titleEn: string;
  titleSi: string;
  titleTa: string;
  summaryEn: string;
  summarySi: string;
  summaryTa: string;
  impactEn?: string;
  impactSi?: string;
  impactTa?: string;
  linkedCitation: string;
}

interface DeskSessionRow {
  id: number;
  deskType: string;
  subSector: string;
  language: string;
  title: string;
  promptText: string;
  responseText: string;
  createdAt: string;
}

function tr(row: Record<string, unknown>, base: string, lang: Lang): string {
  const s = lang === 'si' ? 'Si' : lang === 'ta' ? 'Ta' : 'En';
  const v = row[`${base}${s}`];
  if (typeof v === 'string' && v.trim()) return v;
  const fallback = row[`${base}En`];
  return typeof fallback === 'string' ? fallback : '';
}

type DeskId = PrimaryDeskCode;
type StudyCat = 'books' | 'cases' | 'statutes' | 'assistant';
type WizardWindow = 1 | 2 | 3 | 4;

const ADDON_TO_PLUGIN_TAB: Record<AddonCode, ProPluginTab> = {
  doc_reader: 'rag-reader',
  doc_generator: 'doc-generator',
  phrase_translator: 'phrase-translator',
  doc_translator: 'doc-translator',
  legal_dictionary: 'dictionary',
};

const STUDY_BOOKS = [
  {
    id: 'weeramantry',
    region: 'Sri Lanka',
    level: 'LL.B / Law College / PhD',
    titleEn: 'C.G. Weeramantry - The Law of Contracts (Sri Lankan Roman-Dutch Law)',
    titleSi: 'සී.ජී. වීරමන්ත්‍රී - ගිවිසුම් නීතිය (රෝම-ලන්දේසි නීති මූලධර්ම)',
    titleTa: 'சி.ஜி. வீரமந்திரி - ஒப்பந்தச் சட்டம் (இலங்கை ரோம-டச்சு சட்டம்)',
    chapterSummary: `1. Foundation of Contract in Sri Lanka
Sri Lankan contract law rests primarily on Roman-Dutch common law as modified by statutory enactments such as the Sale of Goods Ordinance (Cap. 84), Prevention of Frauds Ordinance (Cap. 70), Prescription Ordinance (Cap. 68), and Electronic Transactions Act No. 19 of 2006.

2. Justa Causa vs. English Consideration
Unlike English law, Roman-Dutch law does not rigidly require "consideration" in the English common-law sense; a serious, deliberate agreement made with justa causa (reasonable lawful cause) is binding unless prohibited by statute or public policy.

3. Formalities Under Prevention of Frauds Ordinance (s.2)
Any agreement affecting immovable property (sale, transfer, mortgage, lease exceeding 1 month) must be in writing, signed by the maker, and notarially attested by a licensed Notary Public and two witnesses, failing which it is of no force or avail in law.

4. Remedies & Damages
Where breach occurs, the injured party may claim specific performance, rescission (restitutio in integrum), or patrimonial damages assessed under Roman-Dutch principles subject to the duty to mitigate and the statutory limitation periods in Cap. 68 (6 years written contract; 3 years unwritten debt).`,
  },
  {
    id: 'peiris',
    region: 'Sri Lanka',
    level: 'Diploma to LL.M',
    titleEn: 'G.L. Peiris - Law of Property, Delict & Criminal Procedure in Sri Lanka',
    titleSi: 'ජී.එල්. පීරිස් - දේපළ නීතිය, සිවිල් වරද සහ අපරාධ ක්‍රියාවලිය',
    titleTa: 'ஜி.எல். பீரிஸ் - சொத்து, சிவில் தீங்கு & குற்றவியல் நடைமுறைச் சட்டம்',
    chapterSummary: `1. Aquilian Liability & Delictual Remedies
Modern Sri Lankan delictual actions combine two foundational Roman-Dutch remedies:
- Actio Legis Aquiliae: For patrimonial (pecuniary) loss caused intentionally (dolus) or negligently (culpa).
- Actio Iniuriarum: For intentional infringement of dignity, reputation, bodily integrity, or privacy (contumelia).

2. Land Registration & Priority of Title (Registration of Documents Ordinance Cap. 117)
Under s.7, a subsequent instrument registered earlier takes priority over a prior unregistered instrument unless fraud or collusion is proved by the challenging party.

3. Criminal Procedure Code Act No. 15 of 1979
Establishes magisterial inquiry, bail jurisdiction under the Bail Act No. 30 of 1997 (where bail is the rule and refusal the statutory exception), framing of charges, and High Court indictments.`,
  },
  {
    id: 'hart_uncitral',
    region: 'Foreign / Comparative',
    level: 'LL.M / PhD Comparative',
    titleEn: 'H.L.A. Hart & UNCITRAL - Comparative Jurisprudence & International Trade Law',
    titleSi: 'H.L.A. Hart සහ UNCITRAL - තුලනාත්මක නීති විද්‍යාව සහ ජාත්‍යන්තර වෙළඳ නීතිය',
    titleTa: 'H.L.A. Hart & UNCITRAL - ஒப்பீட்டு நீதிமுறை & சர்வதேச வர்த்தக சட்டம்',
    chapterSummary: `1. Primary Rules vs. Secondary Rules (The Concept of Law)
H.L.A. Hart distinguishes between Primary Rules (rules imposing duties) and Secondary Rules (Rules of Recognition, Rules of Change, and Rules of Adjudication). Constitutional validity in Sri Lanka operates through the Rule of Recognition grounded in the 1978 Constitution and Supreme Court Article 125 & 126 jurisprudence.

2. UNCITRAL Model Law on International Commercial Arbitration
Sri Lanka's Arbitration Act No. 11 of 1995 draws extensively from the 1985 UNCITRAL Model Law: party autonomy, Kompetenz-Kompetenz (the tribunal ruling on its own jurisdiction), and narrow grounds for setting aside awards in the Commercial High Court (s.32).

3. Cross-Border Electronic Commerce & Singapore Convention
Combined with Sri Lanka's Electronic Transactions Act No. 19 of 2006 (UNCITRAL Model Law on Electronic Commerce alignment) and Commercial Mediation Act No. 13 of 2026, cross-border commercial instruments receive enforceable transnational recognition.`,
  },
  {
    id: 'cooray_constitutional',
    region: 'Sri Lanka',
    level: 'LL.B / LL.M / Constitutional Research',
    titleEn: 'L.J.M. Cooray - Constitutional & Administrative Law of Sri Lanka',
    titleSi: 'L.J.M. කුරේ - ශ්‍රී ලංකා ආණ්ඩුක්‍රම ව්‍යවස්ථා සහ පරිපාලන නීතිය',
    titleTa: 'L.J.M. கூரே - இலங்கை அரசியலமைப்பு & நிர்வாகச் சட்டம்',
    chapterSummary: `1. Fundamental Rights Jurisdiction (Article 126)
The Supreme Court exercises sole and exclusive jurisdiction over infringements of Fundamental Rights (Articles 10 to 14A) by executive or administrative action. The one-month limitation rule runs strictly from infringement or knowledge, subject to statutory tolling under s.13(1) of the Human Rights Commission of Sri Lanka Act No. 21 of 1996.

2. Judicial Review via Prerogative Writs (Articles 140 & 154P)
The Court of Appeal (Article 140) and Provincial High Courts (Article 154P(4)) issue Certiorari, Prohibition, Mandamus, Quo Warranto, and Habeas Corpus against ultra vires administrative decisions, procedural unfairness (audi alteram partem), or Wednesbury unreasonableness.`,
  },
];

function formatCountdown(targetIso: string | null | undefined, nowMs: number): {
  expired: boolean;
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
} {
  if (!targetIso) return { expired: true, days: 0, hours: 0, minutes: 0, seconds: 0 };
  const diff = new Date(targetIso).getTime() - nowMs;
  if (Number.isNaN(diff) || diff <= 0) {
    return { expired: true, days: 0, hours: 0, minutes: 0, seconds: 0 };
  }
  const totalSecs = Math.floor(diff / 1000);
  const days = Math.floor(totalSecs / 86400);
  const hours = Math.floor((totalSecs % 86400) / 3600);
  const minutes = Math.floor((totalSecs % 3600) / 60);
  const seconds = totalSecs % 60;
  return { expired: false, days, hours, minutes, seconds };
}

interface PremiumShowcaseWorkspaceProps {
  requestedSection?: string;
  onReturnToPublic?: () => void;
}

export const PremiumShowcaseWorkspace: React.FC<PremiumShowcaseWorkspaceProps> = ({
  requestedSection,
  onReturnToPublic,
}) => {
  const {
    lang,
    isFirstSignIn,
    profile,
    apiFetch,
    refreshProfile,
    refreshNotifications,
  } = useApp();
  const t = UI_TEXT[lang];

  const subStatus = getSubscriptionStatus(profile || {});
  const isAnyDeskEntitled = subStatus.isEntitled && subStatus.activeDesks.length > 0;
  const activeDeskSet = new Set(subStatus.isEntitled ? subStatus.activeDesks : []);
  const activeAddonSet = new Set(subStatus.isEntitled ? subStatus.activeAddons : []);

  // Wizard / Gate state: unsubscribed users start in the 4-Window Subscription Wizard
  const [wizardOpen, setWizardOpen] = useState<boolean>(() => !subStatus.isEntitled);
  const [wizardWindow, setWizardWindow] = useState<WizardWindow>(1);

  // Expiry Countdown Popup state
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [expiryPopupDismissed, setExpiryPopupDismissed] = useState<boolean>(false);
  const [ackBusy, setAckBusy] = useState<boolean>(false);

  const [cycle, setCycle] = useState<BillingCycle>('monthly');
  const [paymentMethod, setPaymentMethod] = useState<'card' | 'lankaqr' | 'wallet'>('card');
  const [selectedDesks, setSelectedDesks] = useState<PrimaryDeskCode[]>(['practice']);
  const [selectedAddons, setSelectedAddons] = useState<AddonCode[]>([]);
  const [checkoutBusy, setCheckoutBusy] = useState(false);
  const [checkoutStatusMsg, setCheckoutStatusMsg] = useState<string | null>(null);

  const [activeDesk, setActiveDesk] = useState<DeskId>('practice');
  const [practiceTab, setPracticeTab] = useState<'guided' | 'sim' | 'simulator' | 'chamber'>('guided');
  const [requestedPracticePhase, setRequestedPracticePhase] = useState<number | null>(null);
  const [requestedPracticeCaseId, setRequestedPracticeCaseId] = useState<number | null>(null);
  const [simCaseId, setSimCaseId] = useState<number | null>(null);

  const getProAuthHeaders = useCallback(async (): Promise<Record<string, string>> => {
    const headers: Record<string, string> = { 'X-Requested-With': 'NeethiClient' };
    try {
      const token = auth.currentUser ? await auth.currentUser.getIdToken() : null;
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }
    } catch {
      // Fall back to cookie-backed session if Firebase token retrieval fails
    }
    return headers;
  }, []);

  // Specialist desk form state (Practice Sim, Corporate, Banking, ADR)
  const [deskSubSector, setDeskSubSector] = useState('Examination-in-Chief & Cross-Examination');
  const [deskPartyA, setDeskPartyA] = useState('');
  const [deskPartyB, setDeskPartyB] = useState('');
  const [deskTitle, setDeskTitle] = useState('');
  const [deskFacts, setDeskFacts] = useState('');
  const [deskBusy, setDeskBusy] = useState(false);
  const [deskError, setDeskError] = useState<string | null>(null);
  const [deskSessions, setDeskSessions] = useState<DeskSessionRow[]>([]);
  const [activeSession, setActiveSession] = useState<DeskSessionRow | null>(null);

  // Study Desk & Free Library state
  const [studyCat, setStudyCat] = useState<StudyCat>('books');
  const [selectedBookId, setSelectedBookId] = useState<string>(STUDY_BOOKS[0].id);
  const [caseSeriesFilter, setCaseSeriesFilter] = useState<'ALL' | 'NLR' | 'SLR' | 'OTHER'>('ALL');
  const [selectedCaseItem, setSelectedCaseItem] = useState<CaseRow | null>(null);
  const [statuteFilter, setStatuteFilter] = useState<string>('all');
  const [selectedStatuteItem, setSelectedStatuteItem] = useState<{
    title: string;
    ref: string;
    body: string;
  } | null>(null);

  // Complimentary subscriber features switch ('feed' vs 'library')
  const [complimentaryTab, setComplimentaryTab] = useState<'feed' | 'library'>('feed');
  const [freeLibSubTab, setFreeLibSubTab] = useState<'cases' | 'statutes'>('cases');

  // Student AI Assistant state
  const [studentLevel, setStudentLevel] = useState('LL.B / Sri Lanka Law College');
  const [studentQuestion, setStudentQuestion] = useState('');
  const [studentBusy, setStudentBusy] = useState(false);
  const [studentError, setStudentError] = useState<string | null>(null);

  // Add-on plugins & Live News state
  const [activeAddonTab, setActiveAddonTab] = useState<AddonCode>('doc_reader');
  const [newsTab, setNewsTab] = useState<'news' | 'trending'>('news');
  const [newsRefreshBusy, setNewsRefreshBusy] = useState(false);
  const [newsRefreshMsg, setNewsRefreshMsg] = useState<string | null>(null);
  const [expandedNewsId, setExpandedNewsId] = useState<number | null>(null);

  // Public corpus caches
  const [cases, setCases] = useState<CaseRow[]>([]);
  const [statutes, setStatutes] = useState<StatuteRow[]>([]);
  const [gazettes, setGazettes] = useState<GazetteRow[]>([]);
  const [news, setNews] = useState<NewsRow[]>([]);

  const profileSyncSignature = `${profile?.uid || ''}|${profile?.premiumPlan || ''}|${subStatus.isEntitled ? '1' : '0'}|${JSON.stringify(profile?.activePrimaryDesksJson || [])}|${JSON.stringify(profile?.activeAddonsJson || [])}`;

  useEffect(() => {
    if (!profile) return;
    if (subStatus.hasAnyModule) {
      setCycle(subStatus.cycle);
      setSelectedDesks(subStatus.activeDesks);
      setSelectedAddons(subStatus.activeAddons);
    }
    if (!subStatus.isEntitled) {
      setWizardOpen(true);
    } else {
      if (subStatus.activeDesks[0]) {
        setActiveDesk((prev) => (subStatus.activeDesks.includes(prev) ? prev : subStatus.activeDesks[0]));
      }
      if (subStatus.activeAddons[0]) {
        setActiveAddonTab((prev) =>
          subStatus.activeAddons.includes(prev) ? prev : subStatus.activeAddons[0]
        );
      }
    }
  }, [profileSyncSignature]);

  // Live 1-second timer for Expiration Countdown Popup
  useEffect(() => {
    if (!subStatus.showRenewalBanner || expiryPopupDismissed) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [subStatus.showRenewalBanner, expiryPopupDismissed]);

  // Respond to AppMenuDrawer / Notification navigation
  useEffect(() => {
    if (!requestedSection) return;
    if (requestedSection === 'fee-builder') {
      setWizardOpen(true);
      setWizardWindow(1);
    } else if (
      requestedSection === 'practice' ||
      requestedSection === 'corporate' ||
      requestedSection === 'banking' ||
      requestedSection === 'adr' ||
      requestedSection === 'study'
    ) {
      setWizardOpen(!subStatus.isEntitled);
      setActiveDesk(requestedSection);
      const el = document.getElementById('premium-desks-section');
      el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else if (requestedSection === 'plugins') {
      setWizardOpen(!subStatus.isEntitled);
      const el = document.getElementById('premium-plugins-section');
      el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else if (requestedSection === 'news') {
      setWizardOpen(!subStatus.isEntitled);
      setComplimentaryTab('feed');
      const el = document.getElementById('premium-complimentary-section');
      el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [requestedSection, subStatus.isEntitled]);

  // Reset default sub-sector & clear error when switching desk
  useEffect(() => {
    setDeskError(null);
    if (activeDesk === 'practice') {
      setDeskSubSector('Examination-in-Chief & Cross-Examination');
    } else if (activeDesk === 'corporate') {
      setDeskSubSector('Enterprise Sector - Board Resolution & Governance');
    } else if (activeDesk === 'banking') {
      setDeskSubSector('State Sector Bank - Parate Execution (Act No. 4 of 1990)');
    } else if (activeDesk === 'adr') {
      setDeskSubSector('Commercial Mediation (Act No. 13 of 2026)');
    }
  }, [activeDesk]);

  const loadLibrary = useCallback(() => {
    fetch('/api/library/cases')
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d)) {
          setCases(d);
          if (d[0]) setSelectedCaseItem((prev) => prev || d[0]);
        }
      })
      .catch(() => {});
    fetch('/api/library/statutes')
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d?.statutes)) setStatutes(d.statutes);
        if (Array.isArray(d?.gazettes)) setGazettes(d.gazettes);
      })
      .catch(() => {});
    fetch('/api/news')
      .then((r) => r.json())
      .then((d) => Array.isArray(d) && setNews(d))
      .catch(() => {});
  }, []);

  const loadDeskSessions = useCallback(async () => {
    if (!isAnyDeskEntitled) {
      setDeskSessions([]);
      return;
    }
    try {
      const rows = await apiFetch<DeskSessionRow[]>('/api/pro/desk-sessions');
      if (Array.isArray(rows)) {
        setDeskSessions(rows);
      }
    } catch {
      // ignore transient error
    }
  }, [isAnyDeskEntitled, apiFetch]);

  useEffect(() => {
    loadLibrary();
  }, [loadLibrary]);

  useEffect(() => {
    loadDeskSessions();
  }, [loadDeskSessions]);

  const addons: Array<{
    id: AddonCode;
    icon: React.ReactNode;
    targetAudience: Record<Lang, string>;
    name: Record<Lang, string>;
    desc: Record<Lang, string>;
  }> = [
    {
      id: 'doc_reader',
      icon: <FileSearch className="h-4 w-4" />,
      targetAudience: {
        en: 'Advocates, Researchers & Compliance Teams',
        si: 'නීතිඥයින්, පර්යේෂකයින් සහ අනුකූලතා කණ්ඩායම්',
        ta: 'வழக்கறிஞர்கள், ஆய்வாளர்கள் & இணக்கக் குழுக்கள்',
      },
      name: {
        en: 'Legal Document Reader',
        si: 'නීති ලේඛන කියවනය',
        ta: 'சட்ட ஆவண வாசிப்பான்',
      },
      desc: {
        en: 'Upload any legal document in English, Sinhala, or Tamil for full RAG context summaries, risk identification, and citation Q&A.',
        si: 'ඕනෑම නීති ලේඛනයක් උඩුගත කර සාරාංශය, අවදානම් සහ ප්‍රශ්න පිළිතුරු ලබාගන්න.',
        ta: 'எந்தவொரு சட்ட ஆவணத்தையும் பதிவேற்றி முழு விளக்கம் மற்றும் கேள்வி-பதில் பெறுங்கள்.',
      },
    },
    {
      id: 'doc_generator',
      icon: <FileText className="h-4 w-4" />,
      targetAudience: {
        en: 'Counsel, Chambers & In-House Teams',
        si: 'නීතිඥ මණ්ඩල සහ ආයතනික නීති කණ්ඩායම්',
        ta: 'சட்ட ஆலோசகர்கள் & நிறுவன சட்டக் குழுக்கள்',
      },
      name: {
        en: 'Legal Document Generator',
        si: 'නීති ලේඛන උත්පාදකය',
        ta: 'சட்ட ஆவண உருவாக்கி',
      },
      desc: {
        en: 'Generates court plaints, petitions, contracts, and statutory notices in EN, SI, or TA ready for official PDF export.',
        si: 'භාෂා 3න්ම නඩු පෙත්සම්, ගිවිසුම් සහ නිල දැන්වීම් සකස් කර PDF ලෙස බාගත කරන්න.',
        ta: '3 மொழிகளிலும் வழக்கு மனுக்கள், ஒப்பந்தங்கள் மற்றும் அறிவிப்புகளை PDF வடிவில் உருவாக்கும்.',
      },
    },
    {
      id: 'phrase_translator',
      icon: <Languages className="h-4 w-4" />,
      targetAudience: {
        en: 'Multilingual Litigators & Students',
        si: 'ත්‍රෛභාෂා නීතිඥයින් සහ සිසුන්',
        ta: 'மும்மொழி வழக்கறிஞர்கள் & மாணவர்கள்',
      },
      name: {
        en: 'Legal Translator',
        si: 'නීති පරිවර්තකය',
        ta: 'சட்ட மொழிபெயர்ப்பாளர்',
      },
      desc: {
        en: 'Translates legal clauses, phrases, and Latin maxims dynamically between English, Sinhala, and Tamil with term locking.',
        si: 'නීතිමය වගන්ති සහ ලතින් පද ඉංග්‍රීසි, සිංහල සහ දෙමළ අතර ක්ෂණිකව පරිවර්තනය කරයි.',
        ta: 'சட்டப் பிரிவுகள் மற்றும் லத்தீன் சொற்களை ஆங்கிலம், சிங்களம், தமிழ் இடையே மொழிபெயர்க்கும்.',
      },
    },
    {
      id: 'doc_translator',
      icon: <Globe className="h-4 w-4" />,
      targetAudience: {
        en: 'Conveyancers, Banks & Bilingual Filings',
        si: 'ඔප්පු සකසන්නන්, බැංකු සහ ද්විභාෂා ගොනු',
        ta: 'ஆவணப் பதிவாளர்கள், வங்கிகள் & இருமொழி வழக்குகள்',
      },
      name: {
        en: 'Legal Document Translator (PDF)',
        si: 'සම්පූර්ණ ලේඛන පරිවර්තකය (PDF)',
        ta: 'முழு ஆவண மொழிபெயர்ப்பாளர் (PDF)',
      },
      desc: {
        en: 'Full-document legal translation across English, Sinhala, and Tamil with clean official PDF download.',
        si: 'සම්පූර්ණ නීති ලේඛනයක්ම පරිවර්තනය කර නිල PDF ලෙස බාගත කරන්න.',
        ta: 'முழு சட்ட ஆவணத்தையும் மொழிபெயர்த்து அதிகாரப்பூர்வ PDF ஆக பதிவிறக்கம் செய்யுங்கள்.',
      },
    },
    {
      id: 'legal_dictionary',
      icon: <BookOpen className="h-4 w-4" />,
      targetAudience: {
        en: 'Law College, LL.B & Practicing Bar',
        si: 'නීති විද්‍යාල, LL.B සහ නීතිඥ ප්‍රජාව',
        ta: 'சட்டக் கல்லூரி, LL.B & வழக்கறிஞர் சமூகம்',
      },
      name: {
        en: 'Legal Dictionary',
        si: 'නීති ශබ්දකෝෂය',
        ta: 'சட்ட அகராதி',
      },
      desc: {
        en: 'Trilingual Sri Lankan statutory and Roman-Dutch dictionary with live AI lookup for custom legal maxims.',
        si: 'ශ්‍රී ලංකා නීති පද සහ ලතින් මූලධර්ම සඳහා භාෂා 3න්ම AI ශබ්දකෝෂය.',
        ta: 'இலங்கை சட்டச் சொற்கள் மற்றும் லத்தீன் கோட்பாடுகளுக்கான 3 மொழி AI அகராதி.',
      },
    },
  ];

  const desks: Array<{
    id: DeskId;
    icon: React.ReactNode;
    title: Record<Lang, string>;
    audience: Record<Lang, string>;
    desc: Record<Lang, string>;
    subSectors: string[];
  }> = [
    {
      id: 'practice',
      icon: <Gavel className="h-4 w-4" />,
      title: { en: '1. Practice Your Case', si: '1. නඩු පුහුණු මැදිරිය', ta: '1. வழக்குப் பயிற்சி அறை' },
      audience: { en: 'Lawyers & Judges', si: 'නීතිඥවරුන් සහ විනිසුරුවරුන්', ta: 'வழக்கறிஞர்கள் & நீதிபதிகள்' },
      desc: {
        en: 'Full litigation chamber and advocacy rehearsal desk for counsel and judicial officers: run trial simulations, bench inquiries, Python limitation audits, and Phase 3 court pleadings.',
        si: 'නීතිඥවරුන් සහ විනිසුරුවරුන් සඳහා නඩු පුහුණු අනුකරණය, නීති උපදේශක සහ අධිකරණ ලේකම් සේවාව.',
        ta: 'வழக்கறிஞர்கள் மற்றும் நீதிபதிகளுக்கான குறுக்கு விசாரணை பயிற்சி, சட்ட ஆலோசனை மற்றும் நீதிமன்ற மனுத் தயாரிப்பு.',
      },
      subSectors: [
        'Examination-in-Chief & Cross-Examination',
        'Bench Reasoning & Judicial Inquiry Mock',
        'Pre-Trial Limitation & Compliance Drill',
      ],
    },
    {
      id: 'corporate',
      icon: <Building2 className="h-4 w-4" />,
      title: { en: '2. Corporate Desk', si: '2. ආයතනික නීති මැදිරිය', ta: '2. நிறுவன சட்டப் பிரிவு' },
      audience: { en: 'Enterprise & SME Sector', si: 'මහා පරිමාණ සහ SME ව්‍යාපාර', ta: 'பெருநிறுவன & SME துறை' },
      desc: {
        en: 'Dedicated corporate legal workstation for Enterprise and SME sectors: Companies Act No. 7 of 2007 board resolutions, commercial vendor contracts, BOI compliance, and IP protection.',
        si: 'Enterprise සහ SME ව්‍යාපාර සඳහා සමාගම් පනත අනුකූලතාව, අධ්‍යක්ෂ මණ්ඩල යෝජනා සහ වාණිජ ගිවිසුම්.',
        ta: 'பெருநிறுவனங்கள் & SME களுக்கான கம்பெனிச் சட்டம், இயக்குநர் தீர்மானங்கள் மற்றும் வணிக ஒப்பந்தங்கள்.',
      },
      subSectors: [
        'Enterprise Sector - Board Resolution & Governance',
        'SME Sector - Vendor & Commercial Contract',
        'BOI & Companies Act No. 7 of 2007 Audit',
        'IP Assignment & Confidentiality Agreement',
      ],
    },
    {
      id: 'banking',
      icon: <Landmark className="h-4 w-4" />,
      title: { en: '3. Banking Desk', si: '3. බැංකු නීති මැදිරිය', ta: '3. வங்கி சட்டப் பிரிவு' },
      audience: { en: 'State & Private Sector Banks', si: 'රාජ්‍ය සහ පෞද්ගලික බැංකු', ta: 'அரசு & தனியார் வங்கிகள்' },
      desc: {
        en: 'Specialized legal support for State and Private sector banks: Parate execution under Act No. 4 of 1990, CBSL directives, Letters of Credit, AML/FTRA compliance, and cheque recovery.',
        si: 'රාජ්‍ය සහ පෞද්ගලික බැංකු සඳහා පරාටේ නීතිය, මහ බැංකු නියෝග, AML අනුකූලතාව සහ ණය අයකිරීම.',
        ta: 'அரசு மற்றும் தனியார் வங்கிகளுக்கான பாராட்டே உரிமை, மத்திய வங்கி வழிகாட்டல் மற்றும் AML இணக்கம்.',
      },
      subSectors: [
        'State Sector Bank - Parate Execution (Act No. 4 of 1990)',
        'Private Bank - CBSL Directive & FinTech Compliance',
        'Letter of Credit & Trade Finance Discrepancy',
        'FTRA / AML Compliance & Debt Recovery Notice',
      ],
    },
    {
      id: 'adr',
      icon: <Handshake className="h-4 w-4" />,
      title: { en: '4. ADR Desk', si: '4. විකල්ප ආරවුල් විසඳුම් මැදිරිය', ta: '4. மாற்றுப் பிணக்குத் தீர்வுப் பிரிவு' },
      audience: { en: 'Mediation · Arbitration · Conciliation', si: 'සමථ · බේරුම්කරණ · සමාදාන', ta: 'சமரசம் · நடுவர் தீர்ப்பு · இணக்கம்' },
      desc: {
        en: 'Dedicated Alternative Dispute Resolution suite covering Commercial Mediation Act No. 13 of 2026, Arbitration Act No. 11 of 1995 statements, and enforceable Settlement Deeds.',
        si: 'වාණිජ සමථ, බේරුම්කරණ පනත සහ සමථ ගිවිසුම් සැකසීම සඳහා වෙනම ක්‍රියාත්මක ADR සේවාව.',
        ta: 'வர்த்தக சமரசம், நடுவர் தீர்ப்புச் சட்டம் மற்றும் தீர்வுப் பத்திரங்களுக்கான தனித்துவமான ADR பிரிவு.',
      },
      subSectors: [
        'Commercial Mediation (Act No. 13 of 2026)',
        'Arbitration Statement of Claim (Act No. 11 of 1995)',
        'Community Mediation & Debt Conciliation (Act No. 72 of 1988)',
        'Binding Settlement Deed Drafting',
      ],
    },
    {
      id: 'study',
      icon: <GraduationCap className="h-4 w-4" />,
      title: { en: '5. Legal Study Desk', si: '5. නීති අධ්‍යයන මැදිරිය', ta: '5. சட்டக் கல்விப் பிரிவு' },
      audience: { en: 'Diploma to PhD Students (Local & Foreign)', si: 'ඩිප්ලෝමා සිට PhD දක්වා සිසුන්', ta: 'டிப்ளோமா முதல் PhD மாணவர்கள்' },
      desc: {
        en: 'Interactive legal study environment for Sri Lankan and international students from Diploma to PhD: readable textbook chapters, NLR/SLR case reports, statutes/gazettes, and live Student AI Assistant.',
        si: 'ඩිප්ලෝමා සිට PhD දක්වා සිසුන් සඳහා නීති පොත්, NLR/SLR නඩු තීන්දු, පනත් ගැසට් සහ ශිෂ්‍ය AI සහායක.',
        ta: 'டிப்ளோமா முதல் PhD மாணவர்களுக்கான சட்ட நூல்கள், NLR/SLR வழக்குகள், சட்டங்கள் & மாணவர் AI உதவியாளர்.',
      },
      subSectors: ['Diploma', 'LL.B / Sri Lanka Law College', 'LL.M', 'PhD / Comparative Research'],
    },
  ];

  const toggleDesk = (id: PrimaryDeskCode) => {
    setSelectedDesks((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const toggleAddon = (id: AddonCode) => {
    setSelectedAddons((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const feeTotals = computePlanTotals(cycle, selectedDesks, selectedAddons);
  const canCheckout = feeTotals.primaryDesks.length > 0 || feeTotals.addons.length > 0;

  const openWizardAt = (win: WizardWindow, preselectDesk?: PrimaryDeskCode, preselectAddon?: AddonCode) => {
    if (preselectDesk) {
      setSelectedDesks((prev) => (prev.includes(preselectDesk) ? prev : [...prev, preselectDesk]));
    }
    if (preselectAddon) {
      setSelectedAddons((prev) => (prev.includes(preselectAddon) ? prev : [...prev, preselectAddon]));
    }
    setWizardWindow(win);
    setWizardOpen(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleAckExpiryNotice = async (openRenewalWizard?: boolean) => {
    setAckBusy(true);
    try {
      await apiFetch('/api/me/ack-expiry-notice', { method: 'POST' });
      await refreshProfile();
    } catch {
      // non-fatal
    } finally {
      setAckBusy(false);
      setExpiryPopupDismissed(true);
      if (openRenewalWizard) {
        setWizardWindow(1);
        setWizardOpen(true);
      }
    }
  };

  const handleActivatePlan = async () => {
    if (!canCheckout) {
      setCheckoutStatusMsg('Select at least one Primary Feature or Secondary Add-on to activate.');
      return;
    }
    setCheckoutBusy(true);
    setCheckoutStatusMsg(null);
    try {
      const res = await apiFetch<{
        transaction: { gatewayRef: string };
        totalLkr: number;
        plan: string;
        subscriptionExpiresAt: string;
      }>('/api/payments/checkout', {
        method: 'POST',
        body: JSON.stringify({
          purpose: 'premium_subscription',
          cycle,
          plan: cycle,
          primaryDesks: feeTotals.primaryDesks,
          addons: feeTotals.addons,
          paymentMethod,
        }),
      });
      await refreshProfile();
      await refreshNotifications();
      await loadDeskSessions();
      if (feeTotals.primaryDesks[0]) {
        setActiveDesk(feeTotals.primaryDesks[0]);
      }
      if (feeTotals.addons[0]) {
        setActiveAddonTab(feeTotals.addons[0]);
      }
      setExpiryPopupDismissed(true);
      setWizardOpen(false);
      setCheckoutStatusMsg(
        `Subscription active (${BILLING_CYCLES[cycle].labelEn} - ${feeTotals.primaryDesks.length} Desk(s), ${feeTotals.addons.length} Add-on(s), Total LKR ${res.totalLkr.toLocaleString()}.00 - Expires ${res.subscriptionExpiresAt.slice(0, 10)} - Ref: ${res.transaction.gatewayRef}).`
      );
    } catch (err: unknown) {
      setCheckoutStatusMsg(err instanceof Error ? err.message : 'Unable to activate subscription.');
    } finally {
      setCheckoutBusy(false);
    }
  };

  const handleRefreshLiveNews = async () => {
    setNewsRefreshBusy(true);
    setNewsRefreshMsg(null);
    try {
      const data = await apiFetch<{ refreshedCount: number; items: NewsRow[] }>('/api/news/refresh', {
        method: 'POST',
        body: JSON.stringify({ kind: newsTab }),
      });
      if (Array.isArray(data?.items)) {
        setNews((prev) => [
          ...prev.filter((row) => row.kind !== newsTab),
          ...data.items,
        ]);
        setNewsRefreshMsg(`Updated ${data.refreshedCount} Sri Lankan ${newsTab === 'news' ? 'Legal News' : 'Trending'} items.`);
      }
    } catch (err: unknown) {
      setNewsRefreshMsg(err instanceof Error ? err.message : 'Unable to refresh live updates right now.');
    } finally {
      setNewsRefreshBusy(false);
    }
  };

  const handleRunDeskAssist = async (e: React.FormEvent) => {
    e.preventDefault();
    setDeskError(null);
    if (!activeDeskSet.has(activeDesk)) {
      setDeskError(`"${currentDeskObj.title.en}" is locked. Open the Subscription Wizard to activate.`);
      return;
    }
    if (deskFacts.trim().length < 10) {
      setDeskError('Please describe the legal facts, clauses, or instructions (minimum 10 characters).');
      return;
    }
    setDeskBusy(true);
    try {
      const deskType =
        activeDesk === 'practice' ? 'practice_sim' : (activeDesk as 'corporate' | 'banking' | 'adr');
      const saved = await apiFetch<DeskSessionRow>('/api/pro/desk-assist', {
        method: 'POST',
        body: JSON.stringify({
          deskType,
          subSector: deskSubSector,
          language: lang,
          title: deskTitle.trim() || `${deskSubSector}`,
          partyA: deskPartyA.trim(),
          partyB: deskPartyB.trim(),
          facts: deskFacts.trim(),
        }),
      });
      setDeskSessions((prev) => [saved, ...prev]);
      setActiveSession(saved);
      setDeskFacts('');
    } catch (err: unknown) {
      setDeskError(err instanceof Error ? err.message : 'Specialist desk execution failed.');
    } finally {
      setDeskBusy(false);
    }
  };

  const handleAskStudentAi = async (e: React.FormEvent) => {
    e.preventDefault();
    setStudentError(null);
    if (!activeDeskSet.has('study')) {
      setStudentError('Activate the Legal Study Desk in the Subscription Wizard to chat with the Student AI Assistant.');
      return;
    }
    if (studentQuestion.trim().length < 4) {
      setStudentError('Please enter your legal study question.');
      return;
    }
    setStudentBusy(true);
    try {
      const saved = await apiFetch<DeskSessionRow>('/api/pro/student/ask', {
        method: 'POST',
        body: JSON.stringify({
          level: studentLevel,
          question: studentQuestion.trim(),
          language: lang,
        }),
      });
      setDeskSessions((prev) => [saved, ...prev]);
      setStudentQuestion('');
    } catch (err: unknown) {
      setStudentError(err instanceof Error ? err.message : 'Unable to reach Student AI Assistant.');
    } finally {
      setStudentBusy(false);
    }
  };

  const firstName =
    profile?.firstName?.trim() || profile?.displayName?.trim().split(/\s+/)[0] || 'Counsel';
  const greetingText = isFirstSignIn ? `Welcome ${firstName}!` : `Welcome Back ${firstName}!`;

  const currentDeskObj = desks.find((d) => d.id === activeDesk)!;
  const currentDeskKey = activeDesk === 'practice' ? 'practice_sim' : activeDesk;
  const filteredDeskSessions = deskSessions.filter((s) => s.deskType === currentDeskKey);
  const studentSessions = deskSessions.filter((s) => s.deskType === 'student_ai');
  const currentBook = STUDY_BOOKS.find((b) => b.id === selectedBookId) || STUDY_BOOKS[0];

  const filteredCases = cases.filter((c) => caseSeriesFilter === 'ALL' || c.series === caseSeriesFilter);
  const filteredStatutes = statutes.filter(
    (s) => statuteFilter === 'all' || s.category === statuteFilter
  );
  const filteredGazettes = gazettes.filter((g) => {
    if (statuteFilter === 'all') return true;
    if (statuteFilter === 'gazette') return g.type === 'ordinary';
    if (statuteFilter === 'extraordinary') return g.type === 'extraordinary';
    if (statuteFilter === 'hazard_circular') return g.type === 'rule';
    return false;
  });

  const currentAddonObj = addons.find((a) => a.id === activeAddonTab)!;
  const countdown = formatCountdown(subStatus.expiresAtIso, nowMs);
  const showExpiryModal = subStatus.showRenewalBanner && !expiryPopupDismissed;

  const billingLabel = (c: BillingCycle) =>
    lang === 'si' ? BILLING_CYCLES[c].labelSi : lang === 'ta' ? BILLING_CYCLES[c].labelTa : BILLING_CYCLES[c].labelEn;

  const freeAdditions = [
    {
      id: 'legal-news',
      icon: <Newspaper className="h-5 w-5" />,
      title: 'Legal News Channel (Sri Lanka)',
      tag: 'Parliament · Amendments · Superior Court Judgments',
      summary:
        'Live curated Sri Lankan legislative bills, newly passed Parliamentary Acts, Gazette notifications, and landmark Supreme Court & Court of Appeal rulings.',
    },
    {
      id: 'trending-topics',
      icon: <TrendingUp className="h-5 w-5" />,
      title: 'Trending Legal Topics (Sri Lanka)',
      tag: 'Law Implementation · Arrests · Bails · Investigations',
      summary:
        'Operational briefings on real Sri Lankan law implementation, Magistrate & High Court bail orders, CID/FCID statutory inquiries, and enforcement trends.',
    },
    {
      id: 'neethi-library',
      icon: <Library className="h-5 w-5" />,
      title: 'Neethi Library (Cases, Statutes & Gazettes)',
      tag: 'NLR · SLR · Other Reports · Official PDF Exports',
      summary:
        'Full access to NLR, SLR & superior court case digests, Sri Lankan Statutes, and Ordinary & Extraordinary Gazettes with English, Sinhala & Tamil PDF exports.',
    },
    {
      id: 'neethi-ai-pro',
      icon: <Bot className="h-5 w-5" />,
      title: 'Neethi AI Pro Assistant',
      tag: 'Scoped Trilingual Legal Copilot',
      summary:
        'Floating trilingual assistant covering your subscribed Primary & Secondary features, all 12 Public Tier legal areas, and Neethi workflows.',
    },
    {
      id: 'public-doc-waiver',
      icon: <ShieldCheck className="h-5 w-5" />,
      title: 'Public Documentation Waiver (LKR 0)',
      tag: 'Complimentary While Premium Active',
      summary:
        'Standard LKR 299 Public Tier documentation & filing pack charges are automatically waived to LKR 0.00 across your active Premium subscription.',
    },
  ];

  return (
    <main className="mx-auto w-full max-w-[1600px] overflow-x-hidden px-3 py-5 pb-24 sm:px-6 space-y-6">
      {/* EXPIRATION COUNTDOWN / REMINDER MODAL POPUP */}
      {showExpiryModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Subscription expiration reminder"
        >
          <div className="w-full max-w-lg rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 shrink-0">
                  <AlertTriangle className="h-5 w-5" />
                </span>
                <div>
                  <h2 className="text-base font-bold text-zinc-950 dark:text-white">
                    {subStatus.isExpired
                      ? 'Premium Subscription Expired'
                      : 'Subscription Renewal Countdown'}
                  </h2>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    {subStatus.isExpired
                      ? 'Your Premium modules have reverted to Public Tier until renewed.'
                      : 'Active Premium entitlements will revert to Public Tier at expiration.'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={ackBusy}
                onClick={() => handleAckExpiryNotice(false)}
                aria-label="Close reminder"
                className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {!subStatus.isExpired && !countdown.expired ? (
              <div className="grid grid-cols-4 gap-2 text-center">
                {[
                  ['Days', countdown.days],
                  ['Hours', countdown.hours],
                  ['Mins', countdown.minutes],
                  ['Secs', countdown.seconds],
                ].map(([lbl, val]) => (
                  <div
                    key={String(lbl)}
                    className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 py-3"
                  >
                    <div className="text-xl font-bold font-mono tabular-nums text-zinc-950 dark:text-white">
                      {String(val).padStart(2, '0')}
                    </div>
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                      {lbl}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="rounded-xl border border-red-300 dark:border-red-900/70 bg-red-50 dark:bg-red-950/30 p-3.5 text-xs text-red-700 dark:text-red-300">
                Expired on {subStatus.expiresAtIso?.slice(0, 10) || 'schedule'}. Renew any Primary Desk or Secondary Add-on to restore immediate access.
              </div>
            )}

            <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
              {onReturnToPublic && (
                <button
                  type="button"
                  onClick={() => {
                    setExpiryPopupDismissed(true);
                    onReturnToPublic();
                  }}
                  className="min-h-[44px] rounded-lg border border-zinc-300 dark:border-zinc-700 px-3.5 py-2 text-xs font-semibold hover:bg-zinc-100 dark:hover:bg-zinc-800"
                >
                  Return to Public Tier
                </button>
              )}
              <button
                type="button"
                disabled={ackBusy}
                onClick={() => handleAckExpiryNotice(false)}
                className="min-h-[44px] rounded-lg border border-zinc-300 dark:border-zinc-700 px-3.5 py-2 text-xs font-semibold hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                Dismiss
              </button>
              <button
                type="button"
                disabled={ackBusy}
                onClick={() => handleAckExpiryNotice(true)}
                className="min-h-[44px] rounded-lg bg-zinc-950 dark:bg-white px-4 py-2 text-xs font-semibold text-white dark:text-zinc-950 hover:opacity-90"
              >
                Renew / Upgrade Plan
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TOP WELCOME HERO (CLOCK REMOVED - ALREADY PINNED IN HEADER) */}
      <section className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-zinc-950 text-white p-5 sm:p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="space-y-1">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight">{greetingText}</h1>
            <p className="text-xs sm:text-sm text-zinc-300 max-w-3xl">{t.proSub}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-mono tabular-nums font-semibold ${
                subStatus.isExpired
                  ? 'bg-red-600 text-white'
                  : subStatus.isEntitled
                    ? 'bg-white text-zinc-950'
                    : 'border border-zinc-700 text-zinc-200'
              }`}
            >
              <Clock className="h-3.5 w-3.5 shrink-0" />
              <span>
                {subStatus.isExpired
                  ? `Expired (${subStatus.expiresAtIso?.slice(0, 10) || ''})`
                  : subStatus.isEntitled
                    ? `Active (${billingLabel(subStatus.cycle)}) · ${subStatus.activeDesks.length} Desk(s) · ${subStatus.activeAddons.length} Add-on(s) · Until ${subStatus.expiresAtIso?.slice(0, 10) || ''}`
                    : 'Subscription Required to Unlock Premium Desks'}
              </span>
            </span>

            {subStatus.isEntitled && (
              <button
                type="button"
                onClick={() => setWizardOpen((v) => !v)}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-zinc-800"
              >
                <Calculator className="h-3.5 w-3.5" />
                <span>{wizardOpen ? 'Back to Active Workspace' : 'Modify / Upgrade Plan'}</span>
              </button>
            )}

            {onReturnToPublic && (
              <button
                type="button"
                onClick={onReturnToPublic}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-zinc-700 px-3.5 py-2 text-xs font-semibold text-zinc-200 hover:bg-zinc-800"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Public Tier Home</span>
              </button>
            )}
          </div>
        </div>

        {checkoutStatusMsg && (
          <div className="rounded-xl border border-zinc-700 bg-zinc-900 px-4 py-2.5 text-xs text-zinc-100">
            {checkoutStatusMsg}
          </div>
        )}
      </section>

      {/* ========================================================================
          4-WINDOW SUBSCRIPTION WIZARD (GATE WHEN UNSUBSCRIBED OR MODIFYING PLAN)
         ======================================================================== */}
      {(wizardOpen || !subStatus.isEntitled) && (
        <section
          id="premium-fee-builder"
          className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4 sm:p-6 space-y-6"
        >
          {/* Wizard Stepper Header */}
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-zinc-200 dark:border-zinc-800 pb-4">
            <div>
              <h2 className="text-base sm:text-lg font-bold text-zinc-950 dark:text-white">
                Neethi Premium 4-Window Subscription Builder
              </h2>
              <p className="text-xs text-zinc-500 mt-0.5">
                Choose Primary Desks and/or standalone Secondary Add-ons. Selecting any billing cycle radio synchronizes your plan rate across all cards.
              </p>
            </div>
            <div className="font-mono tabular-nums text-xs text-right bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl px-4 py-2">
              <div className="text-[11px] text-zinc-500">
                {billingLabel(cycle)} · {feeTotals.primaryDesks.length} Desk(s) + {feeTotals.addons.length} Add-on(s)
              </div>
              <div className="text-sm font-bold text-zinc-950 dark:text-white">
                LKR {feeTotals.totalLkr.toLocaleString()}.00
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
            {(
              [
                [1, '1. Primary Features'],
                [2, '2. Secondary Features'],
                [3, '3. Free Additional Features'],
                [4, '4. Billing Summary & Pay'],
              ] as const
            ).map(([win, label]) => (
              <button
                key={win}
                type="button"
                onClick={() => setWizardWindow(win)}
                className={`min-h-[44px] rounded-xl border px-3 py-2 text-xs font-bold transition-colors text-left sm:text-center ${
                  wizardWindow === win
                    ? 'border-zinc-950 bg-zinc-950 text-white dark:border-white dark:bg-white dark:text-zinc-950'
                    : 'border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800/80'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* WINDOW 1: PRIMARY FEATURES (5 VERTICAL CURVED RECTANGLES + 3 SYNC RADIO BILLING RECTANGLES) */}
          {wizardWindow === 1 && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-zinc-950 dark:text-white">
                    Window 1 - Primary Functional Legal Desks
                  </h3>
                  <p className="text-xs text-zinc-500">
                    Select one or more sector desks below, or leave empty to subscribe to Secondary Add-ons standalone.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedDesks(desks.map((d) => d.id))}
                    className="min-h-[44px] rounded-xl border border-zinc-300 dark:border-zinc-700 px-3 py-1.5 text-xs font-semibold hover:bg-zinc-100 dark:hover:bg-zinc-800"
                  >
                    Select All 5 Desks
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedDesks([])}
                    className="min-h-[44px] rounded-xl border border-zinc-300 dark:border-zinc-700 px-3 py-1.5 text-xs font-semibold hover:bg-zinc-100 dark:hover:bg-zinc-800"
                  >
                    Clear Desks (Add-on Only)
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-4">
                {desks.map((d) => {
                  const isSelected = selectedDesks.includes(d.id);
                  const isOwned = activeDeskSet.has(d.id);
                  const rates = PRIMARY_DESK_PRICES_LKR[d.id];
                  return (
                    <div
                      key={d.id}
                      className={`rounded-2xl border p-5 flex flex-col justify-between gap-4 transition-colors hover:bg-zinc-100 dark:hover:bg-zinc-800/80 ${
                        isSelected
                          ? 'border-zinc-950 dark:border-white bg-zinc-50 dark:bg-zinc-950 shadow-sm'
                          : 'border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900'
                      }`}
                    >
                      <div className="space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-100 dark:bg-zinc-800 text-zinc-950 dark:text-white shrink-0">
                            {d.icon}
                          </span>
                          <button
                            type="button"
                            onClick={() => toggleDesk(d.id)}
                            className={`min-h-[40px] rounded-xl px-3 py-1.5 text-[11px] font-bold transition-colors ${
                              isSelected
                                ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950'
                                : 'border border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-200 dark:hover:bg-zinc-700'
                            }`}
                          >
                            {isSelected ? 'Selected' : 'Select'}
                          </button>
                        </div>

                        <div>
                          <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-500">
                            {d.audience[lang]}
                          </div>
                          <h4 className="text-sm font-bold text-zinc-950 dark:text-white mt-0.5">
                            {d.title[lang]}
                          </h4>
                          <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed mt-1.5">
                            {d.desc[lang]}
                          </p>
                        </div>

                        {isOwned && (
                          <div className="text-[10px] font-mono font-bold text-emerald-700 dark:text-emerald-400">
                            CURRENTLY ACTIVE
                          </div>
                        )}
                      </div>

                      {/* 3 Stacked Horizontal Billing Rectangles with Synchronized Radios */}
                      <div className="space-y-1.5 pt-2 border-t border-zinc-200 dark:border-zinc-800">
                        {(['monthly', 'half_year', 'annual'] as BillingCycle[]).map((c) => (
                          <label
                            key={c}
                            className={`flex min-h-[44px] cursor-pointer items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs transition-colors ${
                              cycle === c
                                ? 'border-zinc-950 dark:border-white bg-white dark:bg-zinc-900 font-bold text-zinc-950 dark:text-white'
                                : 'border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400 hover:bg-zinc-200/50 dark:hover:bg-zinc-800'
                            }`}
                          >
                            <span className="flex items-center gap-2">
                              <input
                                type="radio"
                                name={`w1-cycle-${d.id}`}
                                checked={cycle === c}
                                onChange={() => setCycle(c)}
                                className="h-4 w-4 accent-zinc-950 dark:accent-white"
                              />
                              <span>{billingLabel(c)}</span>
                            </span>
                            <span className="font-mono tabular-nums">
                              LKR {rates[c].toLocaleString()}
                            </span>
                          </label>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="button"
                  onClick={() => setWizardWindow(2)}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-zinc-950 dark:bg-white px-5 py-2.5 text-xs font-semibold text-white dark:text-zinc-950 hover:opacity-90"
                >
                  <span>Next: Secondary Features (Add-ons)</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}

          {/* WINDOW 2: SECONDARY FEATURES / ADD-ONS (5 VERTICAL CURVED RECTANGLES + SYNCED RADIOS) */}
          {wizardWindow === 2 && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-zinc-950 dark:text-white">
                    Window 2 - Secondary Features (Standalone or Bundled Add-ons)
                  </h3>
                  <p className="text-xs text-zinc-500">
                    Each Add-on is purchasable standalone (with 0 Primary Desks) or bundled alongside Primary Desks. Billing cycle radio selection stays synchronized with Window 1.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedAddons(addons.map((a) => a.id))}
                    className="min-h-[44px] rounded-xl border border-zinc-300 dark:border-zinc-700 px-3 py-1.5 text-xs font-semibold hover:bg-zinc-100 dark:hover:bg-zinc-800"
                  >
                    Select All 5 Add-ons
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedAddons([])}
                    className="min-h-[44px] rounded-xl border border-zinc-300 dark:border-zinc-700 px-3 py-1.5 text-xs font-semibold hover:bg-zinc-100 dark:hover:bg-zinc-800"
                  >
                    Clear Add-ons
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-4">
                {addons.map((a) => {
                  const isSelected = selectedAddons.includes(a.id);
                  const isOwned = activeAddonSet.has(a.id);
                  const rates = ADDON_PRICES_LKR[a.id];
                  return (
                    <div
                      key={a.id}
                      className={`rounded-2xl border p-5 flex flex-col justify-between gap-4 transition-colors hover:bg-zinc-100 dark:hover:bg-zinc-800/80 ${
                        isSelected
                          ? 'border-zinc-950 dark:border-white bg-zinc-50 dark:bg-zinc-950 shadow-sm'
                          : 'border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900'
                      }`}
                    >
                      <div className="space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-100 dark:bg-zinc-800 text-zinc-950 dark:text-white shrink-0">
                            {a.icon}
                          </span>
                          <button
                            type="button"
                            onClick={() => toggleAddon(a.id)}
                            className={`min-h-[40px] rounded-xl px-3 py-1.5 text-[11px] font-bold transition-colors ${
                              isSelected
                                ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950'
                                : 'border border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-200 dark:hover:bg-zinc-700'
                            }`}
                          >
                            {isSelected ? 'Selected' : 'Select'}
                          </button>
                        </div>

                        <div>
                          <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-500">
                            {a.targetAudience[lang]}
                          </div>
                          <h4 className="text-sm font-bold text-zinc-950 dark:text-white mt-0.5">
                            {a.name[lang]}
                          </h4>
                          <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed mt-1.5">
                            {a.desc[lang]}
                          </p>
                        </div>

                        {isOwned && (
                          <div className="text-[10px] font-mono font-bold text-emerald-700 dark:text-emerald-400">
                            CURRENTLY ACTIVE
                          </div>
                        )}
                      </div>

                      {/* 3 Stacked Horizontal Billing Rectangles Synchronized to Window 1 */}
                      <div className="space-y-1.5 pt-2 border-t border-zinc-200 dark:border-zinc-800">
                        {(['monthly', 'half_year', 'annual'] as BillingCycle[]).map((c) => (
                          <label
                            key={c}
                            className={`flex min-h-[44px] cursor-pointer items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs transition-colors ${
                              cycle === c
                                ? 'border-zinc-950 dark:border-white bg-white dark:bg-zinc-900 font-bold text-zinc-950 dark:text-white'
                                : 'border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400 hover:bg-zinc-200/50 dark:hover:bg-zinc-800'
                            }`}
                          >
                            <span className="flex items-center gap-2">
                              <input
                                type="radio"
                                name={`w2-cycle-${a.id}`}
                                checked={cycle === c}
                                onChange={() => setCycle(c)}
                                className="h-4 w-4 accent-zinc-950 dark:accent-white"
                              />
                              <span>{billingLabel(c)}</span>
                            </span>
                            <span className="font-mono tabular-nums">
                              LKR {rates[c].toLocaleString()}
                            </span>
                          </label>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setWizardWindow(1)}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-zinc-300 dark:border-zinc-700 px-4 py-2 text-xs font-semibold hover:bg-zinc-100 dark:hover:bg-zinc-800"
                >
                  <ArrowLeft className="h-4 w-4" />
                  <span>Back: Primary Features</span>
                </button>
                <button
                  type="button"
                  onClick={() => setWizardWindow(3)}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-zinc-950 dark:bg-white px-5 py-2.5 text-xs font-semibold text-white dark:text-zinc-950 hover:opacity-90"
                >
                  <span>Next: Free Additional Features</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}

          {/* WINDOW 3: COMPLIMENTARY FREE ADDITIONAL FEATURES */}
          {wizardWindow === 3 && (
            <div className="space-y-4">
              <div>
                <h3 className="text-sm font-bold text-zinc-950 dark:text-white">
                  Window 3 - Included Free Additional Features (LKR 0.00)
                </h3>
                <p className="text-xs text-zinc-500">
                  Every active Primary Desk or Secondary Add-on subscription unlocks these five Sri Lankan legal utilities at no additional fee.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-4">
                {freeAdditions.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 p-5 flex flex-col justify-between gap-3 transition-colors hover:bg-zinc-100 dark:hover:bg-zinc-800/80"
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-zinc-950 text-white dark:bg-white dark:text-zinc-950">
                          {item.icon}
                        </span>
                        <span className="font-mono text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
                          FREE (LKR 0)
                        </span>
                      </div>
                      <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-500">
                        {item.tag}
                      </div>
                      <h4 className="text-sm font-bold text-zinc-950 dark:text-white">{item.title}</h4>
                      <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
                        {item.summary}
                      </p>
                    </div>
                    <div className="pt-2 border-t border-zinc-200 dark:border-zinc-800 text-[11px] font-semibold text-zinc-700 dark:text-zinc-300 flex items-center gap-1.5">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      <span>Included Automatically</span>
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setWizardWindow(2)}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-zinc-300 dark:border-zinc-700 px-4 py-2 text-xs font-semibold hover:bg-zinc-100 dark:hover:bg-zinc-800"
                >
                  <ArrowLeft className="h-4 w-4" />
                  <span>Back: Secondary Features</span>
                </button>
                <button
                  type="button"
                  onClick={() => setWizardWindow(4)}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-zinc-950 dark:bg-white px-5 py-2.5 text-xs font-semibold text-white dark:text-zinc-950 hover:opacity-90"
                >
                  <span>Next: Billing Summary & Checkout</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}

          {/* WINDOW 4: TRANSPARENT BILLING SUMMARY & CHECKOUT */}
          {wizardWindow === 4 && (
            <div className="space-y-5">
              <div>
                <h3 className="text-sm font-bold text-zinc-950 dark:text-white">
                  Window 4 - Transparent Billing Summary & Payment Checkout
                </h3>
                <p className="text-xs text-zinc-500">
                  Review your selected Primary Desks, Secondary Add-ons, and Complimentary Free Features before confirming payment.
                </p>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <div className="lg:col-span-7 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-200 dark:border-zinc-800 pb-3">
                    <span className="text-xs font-bold uppercase tracking-wider text-zinc-500">
                      Itemized Statement ({billingLabel(cycle)})
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {(['monthly', 'half_year', 'annual'] as BillingCycle[]).map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => setCycle(c)}
                          className={`min-h-[36px] rounded-lg px-2.5 py-1 text-[11px] font-semibold ${
                            cycle === c
                              ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950'
                              : 'border border-zinc-300 dark:border-zinc-700'
                          }`}
                        >
                          {billingLabel(c)}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2 text-xs">
                    <div className="font-bold text-zinc-950 dark:text-white">
                      Primary Features ({feeTotals.primaryDesks.length})
                    </div>
                    {feeTotals.primaryDesks.length === 0 ? (
                      <div className="text-zinc-500 italic">None selected (Standalone Add-on mode)</div>
                    ) : (
                      feeTotals.primaryDesks.map((deskId) => {
                        const obj = desks.find((d) => d.id === deskId);
                        return (
                          <div key={deskId} className="flex items-center justify-between">
                            <span>{obj?.title[lang] || deskId}</span>
                            <span className="font-mono tabular-nums font-semibold">
                              LKR {PRIMARY_DESK_PRICES_LKR[deskId][cycle].toLocaleString()}.00
                            </span>
                          </div>
                        );
                      })
                    )}
                  </div>

                  <div className="space-y-2 text-xs border-t border-zinc-200 dark:border-zinc-800 pt-3">
                    <div className="font-bold text-zinc-950 dark:text-white">
                      Secondary Features / Add-ons ({feeTotals.addons.length})
                    </div>
                    {feeTotals.addons.length === 0 ? (
                      <div className="text-zinc-500 italic">None selected</div>
                    ) : (
                      feeTotals.addons.map((addonId) => {
                        const obj = addons.find((a) => a.id === addonId);
                        return (
                          <div key={addonId} className="flex items-center justify-between">
                            <span>{obj?.name[lang] || addonId}</span>
                            <span className="font-mono tabular-nums font-semibold">
                              LKR {ADDON_PRICES_LKR[addonId][cycle].toLocaleString()}.00
                            </span>
                          </div>
                        );
                      })
                    )}
                  </div>

                  <div className="space-y-1 text-xs border-t border-zinc-200 dark:border-zinc-800 pt-3">
                    <div className="font-bold text-zinc-950 dark:text-white">Complimentary Free Additions</div>
                    <div className="flex items-center justify-between text-emerald-700 dark:text-emerald-400">
                      <span>Legal News + Trending Topics + Neethi Library + Neethi AI Pro + LKR 0 Public Doc Waiver</span>
                      <span className="font-mono tabular-nums font-bold">LKR 0.00</span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between border-t border-zinc-300 dark:border-zinc-700 pt-3 text-sm font-bold text-zinc-950 dark:text-white">
                    <span>Total Payable ({billingLabel(cycle)})</span>
                    <span className="font-mono tabular-nums">
                      LKR {feeTotals.totalLkr.toLocaleString()}.00
                    </span>
                  </div>
                </div>

                <div className="lg:col-span-5 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 flex flex-col justify-between gap-4">
                  <div className="space-y-3">
                    <div className="text-xs font-bold uppercase tracking-wider text-zinc-500">
                      Payment Method
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      {(['card', 'lankaqr', 'wallet'] as const).map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => setPaymentMethod(m)}
                          className={`min-h-[44px] rounded-xl px-3 py-2 text-xs font-bold uppercase ${
                            paymentMethod === m
                              ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950'
                              : 'border border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                          }`}
                        >
                          {m}
                        </button>
                      ))}
                    </div>
                    <p className="text-xs text-zinc-500 leading-relaxed">
                      Immediate activation for {BILLING_CYCLES[cycle].days} days. Itemized receipt and category history are recorded under Subscription & Billings in the Application Menu.
                    </p>
                  </div>

                  <div className="space-y-2">
                    <button
                      type="button"
                      disabled={checkoutBusy || !canCheckout}
                      onClick={handleActivatePlan}
                      className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-zinc-950 dark:bg-white px-5 py-3 text-xs font-mono tabular-nums font-bold text-white dark:text-zinc-950 hover:opacity-90 disabled:opacity-50"
                    >
                      <CreditCard className="h-4 w-4" />
                      <span>
                        {checkoutBusy
                          ? 'Processing Activation...'
                          : !canCheckout
                            ? 'Select at least 1 Primary or Secondary Feature'
                            : `Confirm & Activate (LKR ${feeTotals.totalLkr.toLocaleString()}.00)`}
                      </span>
                    </button>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setWizardWindow(3)}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-zinc-300 dark:border-zinc-700 px-4 py-2 text-xs font-semibold hover:bg-zinc-100 dark:hover:bg-zinc-800"
                >
                  <ArrowLeft className="h-4 w-4" />
                  <span>Back: Free Additional Features</span>
                </button>
                {subStatus.isEntitled && (
                  <button
                    type="button"
                    onClick={() => setWizardOpen(false)}
                    className="min-h-[44px] rounded-xl border border-zinc-300 dark:border-zinc-700 px-4 py-2 text-xs font-semibold hover:bg-zinc-100 dark:hover:bg-zinc-800"
                  >
                    Return to Active Premium Home
                  </button>
                )}
              </div>
            </div>
          )}
        </section>
      )}

      {/* ========================================================================
          ACTIVE SUBSCRIBER HOME WORKSPACE (STRICTLY GATED BY ENTITLEMENTS)
         ======================================================================== */}
      {subStatus.isEntitled && !wizardOpen && (
        <>
          {/* 1. FIVE PRIMARY FUNCTIONAL PREMIUM DESKS */}
          <section
            id="premium-desks-section"
            className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4 sm:p-6 space-y-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-zinc-950 dark:text-white">
                  5 Primary Functional Legal Desks
                </h2>
                <p className="text-xs text-zinc-500 mt-0.5">
                  Subscribed Primary Desks run live legal workflows and trilingual PDF generation; unsubscribed desks stay locked until activated.
                </p>
              </div>
              <span className="font-mono tabular-nums text-[11px] text-zinc-500">
                {subStatus.activeDesks.length} of 5 Desks Unlocked
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
              {desks.map((d) => {
                const deskOwned = activeDeskSet.has(d.id);
                const deskPrice = PRIMARY_DESK_PRICES_LKR[d.id][cycle];
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => setActiveDesk(d.id)}
                    className={`min-h-[56px] rounded-xl border p-3 text-left transition-colors ${
                      activeDesk === d.id
                        ? 'border-zinc-950 bg-zinc-950 text-white dark:border-white dark:bg-white dark:text-zinc-950'
                        : 'border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-800/80'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1 text-xs font-bold">
                      <span className="flex items-center gap-1.5 truncate">
                        {deskOwned ? d.icon : <Lock className="h-3.5 w-3.5 opacity-60 shrink-0" />}
                        <span className="truncate">{d.title[lang]}</span>
                      </span>
                    </div>
                    <div className="mt-1 flex items-center justify-between text-[10px] font-mono tabular-nums opacity-85">
                      <span className="truncate mr-1">{d.audience[lang]}</span>
                      <span className="shrink-0 font-bold">
                        {deskOwned ? 'ACTIVE' : `LOCKED · LKR ${deskPrice.toLocaleString()}`}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 p-4 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="text-base font-bold text-zinc-950 dark:text-white">{currentDeskObj.title[lang]}</h3>
                  <p className="text-xs text-zinc-500">{currentDeskObj.audience[lang]}</p>
                </div>
                {activeDesk === 'practice' && activeDeskSet.has('practice') && (
                  <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-1">
                    <button
                      type="button"
                      onClick={() => setPracticeTab('guided')}
                      className={`min-h-[40px] rounded-lg px-3 py-1.5 text-xs font-semibold ${
                        practiceTab === 'guided'
                          ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950'
                          : 'text-zinc-600 dark:text-zinc-300'
                      }`}
                    >
                      Guided Case Workspace (Phases 1-8)
                    </button>
                    <button
                      type="button"
                      onClick={() => setPracticeTab('sim')}
                      className={`min-h-[40px] rounded-lg px-3 py-1.5 text-xs font-semibold ${
                        practiceTab === 'sim'
                          ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950'
                          : 'text-zinc-600 dark:text-zinc-300'
                      }`}
                    >
                      Courtroom Simulation
                    </button>
                    <button
                      type="button"
                      onClick={() => setPracticeTab('simulator')}
                      className={`min-h-[40px] rounded-lg px-3 py-1.5 text-xs font-semibold ${
                        practiceTab === 'simulator'
                          ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950'
                          : 'text-zinc-600 dark:text-zinc-300'
                      }`}
                    >
                      Trial & Bench Rehearsal
                    </button>
                    <button
                      type="button"
                      onClick={() => setPracticeTab('chamber')}
                      className={`min-h-[40px] rounded-lg px-3 py-1.5 text-xs font-semibold ${
                        practiceTab === 'chamber'
                          ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950'
                          : 'text-zinc-600 dark:text-zinc-300'
                      }`}
                    >
                      Full Chamber, Advisor & Secretary Suite
                    </button>
                  </div>
                )}
              </div>

              <p className="text-xs sm:text-sm text-zinc-700 dark:text-zinc-300 leading-relaxed">
                {currentDeskObj.desc[lang]}
              </p>

              {!activeDeskSet.has(activeDesk) ? (
                <div className="rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 p-5 flex flex-wrap items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-xs font-bold text-zinc-950 dark:text-white">
                      <Lock className="h-4 w-4 shrink-0" />
                      <span>Deactivated - "{currentDeskObj.title[lang]}" is not included in your active plan</span>
                    </div>
                    <p className="text-xs font-mono tabular-nums text-zinc-500">
                      Monthly: LKR {PRIMARY_DESK_PRICES_LKR[activeDesk].monthly.toLocaleString()}.00 | Half an Year: LKR {PRIMARY_DESK_PRICES_LKR[activeDesk].half_year.toLocaleString()}.00 | Annual: LKR {PRIMARY_DESK_PRICES_LKR[activeDesk].annual.toLocaleString()}.00
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => openWizardAt(1, activeDesk)}
                    className="min-h-[44px] rounded-xl bg-zinc-950 dark:bg-white px-4 py-2 text-xs font-semibold text-white dark:text-zinc-950 hover:opacity-90"
                  >
                    Unlock in Subscription Wizard
                  </button>
                </div>
              ) : (
                <>
                  {/* DESK 1G: GUIDED CASE WORKSPACE (PHASES 1-8) */}
                  {activeDesk === 'practice' && practiceTab === 'guided' && (
                    <GuidedCaseWorkspace
                      language={lang}
                      getAuthHeaders={getProAuthHeaders}
                      requestedPhase={requestedPracticePhase}
                      requestedCaseId={requestedPracticeCaseId}
                      onClearNavigationRequest={() => {
                        setRequestedPracticePhase(null);
                        setRequestedPracticeCaseId(null);
                      }}
                      onOpenSimulation={(caseId) => {
                        setSimCaseId(caseId);
                        setPracticeTab('sim');
                      }}
                      onOpenAdr={() => {
                        setActiveDesk('adr');
                      }}
                    />
                  )}

                  {/* DESK 1S: 5-COURT INTERACTIVE SVG COURTROOM SIMULATION */}
                  {activeDesk === 'practice' && practiceTab === 'sim' && (
                    <CourtroomSimulationWorkspace
                      language={lang}
                      preselectedCaseId={simCaseId}
                      getAuthHeaders={getProAuthHeaders}
                      onNavigateToCasePhase={(phase, caseId) => {
                        setRequestedPracticePhase(phase);
                        setRequestedPracticeCaseId(caseId);
                        setPracticeTab('guided');
                      }}
                    />
                  )}

                  {/* DESK 4: GUIDED ADR WORKSPACE (PHASE 9 MODULES 1-4) */}
                  {activeDesk === 'adr' && (
                    <AdrGuidedWorkspace
                      language={lang}
                      getAuthHeaders={getProAuthHeaders}
                      onNavigateToPracticePhase={(phase, caseId) => {
                        setRequestedPracticePhase(phase);
                        setRequestedPracticeCaseId(caseId ?? null);
                        setActiveDesk('practice');
                        setPracticeTab('guided');
                      }}
                    />
                  )}

                  {/* DESK 1A / 2 / 3: LIVE SPECIALIST LEGAL WORKSTATION */}
                  {((activeDesk === 'practice' && practiceTab === 'simulator') ||
                    activeDesk === 'corporate' ||
                    activeDesk === 'banking') && (
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 pt-2">
                      <form
                        onSubmit={handleRunDeskAssist}
                        className="lg:col-span-5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4 space-y-3"
                      >
                        <div>
                          <label className="block text-xs font-semibold mb-1">Sector / Practice Module</label>
                          <select
                            value={deskSubSector}
                            onChange={(e) => setDeskSubSector(e.target.value)}
                            className="w-full min-h-[44px] rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-xs"
                          >
                            {currentDeskObj.subSectors.map((opt) => (
                              <option key={opt} value={opt}>
                                {opt}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <input
                            type="text"
                            value={deskPartyA}
                            onChange={(e) => setDeskPartyA(e.target.value)}
                            placeholder={
                              activeDesk === 'banking'
                                ? 'Bank / Lender Name'
                                : activeDesk === 'corporate'
                                  ? 'Company / Enterprise Name'
                                  : 'Party A / Petitioner'
                            }
                            className="min-h-[44px] rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-xs"
                          />
                          <input
                            type="text"
                            value={deskPartyB}
                            onChange={(e) => setDeskPartyB(e.target.value)}
                            placeholder={
                              activeDesk === 'banking'
                                ? 'Borrower / Mortgagor'
                                : 'Counterparty / Respondent'
                            }
                            className="min-h-[44px] rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-xs"
                          />
                        </div>

                        <input
                          type="text"
                          value={deskTitle}
                          onChange={(e) => setDeskTitle(e.target.value)}
                          placeholder="Matter Heading / Reference (optional)"
                          className="w-full min-h-[44px] rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-xs"
                        />

                        <textarea
                          rows={5}
                          value={deskFacts}
                          onChange={(e) => setDeskFacts(e.target.value)}
                          placeholder="Enter key chronological facts, contract terms, loan facility details, dispute amounts, or examination questions..."
                          className="w-full rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 p-3 text-xs"
                        />

                        {deskError && (
                          <p className="text-xs text-red-600 dark:text-red-400">{deskError}</p>
                        )}

                        <button
                          type="submit"
                          disabled={deskBusy}
                          className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-lg bg-zinc-950 dark:bg-white px-4 py-2.5 text-xs font-semibold text-white dark:text-zinc-950 hover:opacity-90 disabled:opacity-60"
                        >
                          <Sparkles className="h-3.5 w-3.5" />
                          <span>{deskBusy ? 'Generating Legal Work...' : 'Generate Official Desk Output'}</span>
                        </button>
                      </form>

                      <div className="lg:col-span-7 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-200 dark:border-zinc-800 pb-2">
                          <span className="text-xs font-bold text-zinc-950 dark:text-white">
                            Desk Output & Saved Sessions ({filteredDeskSessions.length})
                          </span>
                          {(activeSession && activeSession.deskType === currentDeskKey
                            ? activeSession
                            : filteredDeskSessions[0]) && (
                            <button
                              type="button"
                              onClick={() => {
                                const target =
                                  activeSession && activeSession.deskType === currentDeskKey
                                    ? activeSession
                                    : filteredDeskSessions[0];
                                if (!target) return;
                                downloadOfficialDocumentPdf({
                                  fileName: `${currentDeskKey}-${target.id}.pdf`,
                                  heading: target.title,
                                  subHeading: target.subSector || currentDeskObj.title[lang],
                                  refCode: target.subSector,
                                  content: target.responseText,
                                });
                              }}
                              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-zinc-950 dark:bg-white px-3 py-1.5 text-[11px] font-semibold text-white dark:text-zinc-950"
                            >
                              <Download className="h-3.5 w-3.5" />
                              <span>Download Official PDF</span>
                            </button>
                          )}
                        </div>

                        {filteredDeskSessions.length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {filteredDeskSessions.slice(0, 6).map((s) => {
                              const selected =
                                (activeSession?.id || filteredDeskSessions[0]?.id) === s.id;
                              return (
                                <button
                                  key={s.id}
                                  type="button"
                                  onClick={() => setActiveSession(s)}
                                  className={`rounded-md px-2.5 py-1 text-[11px] font-semibold ${
                                    selected
                                      ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950'
                                      : 'border border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-300'
                                  }`}
                                >
                                  {s.title.slice(0, 32)}
                                </button>
                              );
                            })}
                          </div>
                        )}

                        <StructuredDocumentView
                          text={
                            (activeSession && activeSession.deskType === currentDeskKey
                              ? activeSession.responseText
                              : filteredDeskSessions[0]?.responseText) || ''
                          }
                          emptyPlaceholder="Submit facts on the left to run this specialist legal desk and download formatted official outputs."
                          className="min-h-[260px] max-h-[420px] overflow-y-auto"
                        />
                      </div>
                    </div>
                  )}

                  {/* DESK 1B: FULL LAWYER CHAMBER, ADVISOR & SECRETARY SUITE */}
                  {activeDesk === 'practice' && practiceTab === 'chamber' && (
                    <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 overflow-hidden">
                      <LawyerProWorkspace />
                    </div>
                  )}

                  {/* DESK 5: FUNCTIONAL LEGAL STUDY DESK (DIPLOMA TO PHD) */}
                  {activeDesk === 'study' && (
                    <div className="pt-4 border-t border-zinc-200 dark:border-zinc-800 space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="text-xs font-bold uppercase tracking-wider text-zinc-500">
                          Neethi Student Library (Diploma to PhD) & Student AI Assistant
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {(
                            [
                              ['books', 'Legal Books (SL & Foreign)'],
                              ['cases', 'Case Laws (NLR, SLR, Other)'],
                              ['statutes', 'Statutes, Gazettes & Circulars'],
                              ['assistant', 'Student AI Assistant'],
                            ] as const
                          ).map(([id, lbl]) => (
                            <button
                              key={id}
                              type="button"
                              onClick={() => setStudyCat(id)}
                              className={`min-h-[40px] rounded-md px-3 py-1.5 text-xs font-semibold ${
                                studyCat === id
                                  ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950'
                                  : 'border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900'
                              }`}
                            >
                              {lbl}
                            </button>
                          ))}
                        </div>
                      </div>

                      {studyCat === 'books' && (
                        <div className="space-y-4">
                          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
                            {STUDY_BOOKS.map((b) => {
                              const title =
                                lang === 'si' ? b.titleSi : lang === 'ta' ? b.titleTa : b.titleEn;
                              const active = selectedBookId === b.id;
                              return (
                                <button
                                  key={b.id}
                                  type="button"
                                  onClick={() => setSelectedBookId(b.id)}
                                  className={`rounded-lg border p-3.5 text-left space-y-2 transition-colors ${
                                    active
                                      ? 'border-zinc-950 dark:border-white bg-white dark:bg-zinc-900'
                                      : 'border-zinc-200 dark:border-zinc-800 bg-white/70 dark:bg-zinc-900/60 hover:border-zinc-400'
                                  }`}
                                >
                                  <div className="text-[10px] font-mono text-zinc-500">
                                    {b.region} · {b.level}
                                  </div>
                                  <div className="text-xs font-bold text-zinc-950 dark:text-white">{title}</div>
                                  <div className="text-[11px] font-semibold underline">
                                    {active ? 'Reading Volume' : 'Open Volume'}
                                  </div>
                                </button>
                              );
                            })}
                          </div>

                          <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 space-y-3">
                            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-200 dark:border-zinc-800 pb-3">
                              <div>
                                <div className="text-[11px] font-mono text-zinc-500">
                                  {currentBook.region} · {currentBook.level}
                                </div>
                                <h4 className="text-sm font-bold text-zinc-950 dark:text-white">
                                  {lang === 'si'
                                    ? currentBook.titleSi
                                    : lang === 'ta'
                                      ? currentBook.titleTa
                                      : currentBook.titleEn}
                                </h4>
                              </div>
                              <button
                                type="button"
                                onClick={() =>
                                  downloadOfficialDocumentPdf({
                                    fileName: `study-volume-${currentBook.id}.pdf`,
                                    heading: currentBook.titleEn,
                                    subHeading: `${currentBook.region} - ${currentBook.level}`,
                                    refCode: currentBook.level,
                                    content: currentBook.chapterSummary,
                                  })
                                }
                                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-zinc-300 dark:border-zinc-700 px-3 py-1.5 text-[11px] font-semibold hover:bg-zinc-100 dark:hover:bg-zinc-800"
                              >
                                <Download className="h-3.5 w-3.5" />
                                <span>Download Study Chapter</span>
                              </button>
                            </div>
                            <pre className="whitespace-pre-wrap font-sans text-xs leading-relaxed text-zinc-800 dark:text-zinc-200">
                              {currentBook.chapterSummary}
                            </pre>
                          </div>
                        </div>
                      )}

                      {studyCat === 'cases' && (
                        <div className="space-y-3">
                          <div className="flex flex-wrap gap-1.5">
                            {(['ALL', 'NLR', 'SLR', 'OTHER'] as const).map((s) => (
                              <button
                                key={s}
                                type="button"
                                onClick={() => setCaseSeriesFilter(s)}
                                className={`rounded px-2.5 py-1 text-[11px] font-mono font-semibold ${
                                  caseSeriesFilter === s
                                    ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950'
                                    : 'border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900'
                                }`}
                              >
                                {s}
                              </button>
                            ))}
                          </div>
                          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                            <div className="lg:col-span-5 space-y-2 max-h-[380px] overflow-y-auto">
                              {filteredCases.map((c) => (
                                <button
                                  key={c.id}
                                  type="button"
                                  onClick={() => setSelectedCaseItem(c)}
                                  className={`w-full rounded-lg border p-3.5 text-left space-y-1 ${
                                    selectedCaseItem?.id === c.id
                                      ? 'border-zinc-950 bg-zinc-950 text-white dark:border-white dark:bg-white dark:text-zinc-950'
                                      : 'border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900'
                                  }`}
                                >
                                  <div className="text-[11px] font-mono opacity-75">
                                    {c.series} · {c.citation} · {c.court}
                                  </div>
                                  <div className="text-xs font-bold">{c.caseName}</div>
                                  <p className="text-[11px] opacity-80 line-clamp-2">
                                    {tr(c as unknown as Record<string, unknown>, 'held', lang)}
                                  </p>
                                </button>
                              ))}
                            </div>

                            <div className="lg:col-span-7 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4 space-y-3 text-xs">
                              {selectedCaseItem ? (
                                <>
                                  <div className="flex flex-wrap items-start justify-between gap-2 border-b border-zinc-200 dark:border-zinc-800 pb-2">
                                    <div>
                                      <div className="font-mono text-zinc-500">
                                        {selectedCaseItem.citation} · {selectedCaseItem.court}
                                      </div>
                                      <h4 className="text-sm font-bold text-zinc-950 dark:text-white">
                                        {selectedCaseItem.caseName}
                                      </h4>
                                    </div>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        downloadOfficialDocumentPdf({
                                          fileName: `${selectedCaseItem.citation.replace(/\s+/g, '-')}-case-digest.pdf`,
                                          heading: `${selectedCaseItem.caseName} (${selectedCaseItem.citation})`,
                                          subHeading: selectedCaseItem.court,
                                          refCode: selectedCaseItem.citation,
                                          content: [
                                            `HELD\n${tr(selectedCaseItem as unknown as Record<string, unknown>, 'held', lang)}`,
                                            `RATIO DECIDENDI\n${tr(selectedCaseItem as unknown as Record<string, unknown>, 'ratio', lang)}`,
                                            `FACTS & REASONING\n${tr(selectedCaseItem as unknown as Record<string, unknown>, 'facts', lang)} ${tr(selectedCaseItem as unknown as Record<string, unknown>, 'reasoning', lang)}`,
                                            `FINAL ORDER\n${tr(selectedCaseItem as unknown as Record<string, unknown>, 'finalOrder', lang)}`,
                                          ].join('\n\n'),
                                        })
                                      }
                                      className="inline-flex min-h-[40px] items-center gap-1 rounded border border-zinc-300 dark:border-zinc-700 px-2.5 py-1 text-[11px] font-semibold"
                                    >
                                      <Download className="h-3 w-3" />
                                      <span>Official PDF</span>
                                    </button>
                                  </div>
                                  <div>
                                    <div className="font-semibold">Held</div>
                                    <p className="text-zinc-600 dark:text-zinc-300 mt-0.5">
                                      {tr(selectedCaseItem as unknown as Record<string, unknown>, 'held', lang)}
                                    </p>
                                  </div>
                                  <div>
                                    <div className="font-semibold">Ratio Decidendi</div>
                                    <p className="text-zinc-600 dark:text-zinc-300 mt-0.5">
                                      {tr(selectedCaseItem as unknown as Record<string, unknown>, 'ratio', lang)}
                                    </p>
                                  </div>
                                  <div>
                                    <div className="font-semibold">Facts & Reasoning</div>
                                    <p className="text-zinc-600 dark:text-zinc-400 mt-0.5">
                                      {tr(selectedCaseItem as unknown as Record<string, unknown>, 'facts', lang)}{' '}
                                      {tr(selectedCaseItem as unknown as Record<string, unknown>, 'reasoning', lang)}
                                    </p>
                                  </div>
                                </>
                              ) : (
                                <p className="text-zinc-500">Select a case digest on the left.</p>
                              )}
                            </div>
                          </div>
                        </div>
                      )}

                      {studyCat === 'statutes' && (
                        <div className="space-y-3">
                          <div className="flex flex-wrap gap-1.5">
                            {(
                              [
                                ['all', 'All Materials'],
                                ['ordinance', 'Ordinances'],
                                ['act', 'Acts & Constitution'],
                                ['amendment', 'Amendments'],
                                ['gazette', 'Ordinary Gazettes'],
                                ['extraordinary', 'Extraordinary Gazettes'],
                                ['hazard_circular', 'Hazards & Gov Circulars'],
                              ] as const
                            ).map(([cat, lbl]) => (
                              <button
                                key={cat}
                                type="button"
                                onClick={() => setStatuteFilter(cat)}
                                className={`rounded px-2.5 py-1 text-[11px] font-semibold ${
                                  statuteFilter === cat
                                    ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950'
                                    : 'border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900'
                                }`}
                              >
                                {lbl}
                              </button>
                            ))}
                          </div>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            {filteredStatutes.map((st) => {
                              const stTitle = tr(st as unknown as Record<string, unknown>, 'title', lang);
                              const stBody = tr(st as unknown as Record<string, unknown>, 'summary', lang);
                              return (
                                <button
                                  key={`st-${st.id}`}
                                  type="button"
                                  onClick={() =>
                                    setSelectedStatuteItem({
                                      title: stTitle,
                                      ref: `${st.category.toUpperCase()} - ${st.actNumber}`,
                                      body: stBody,
                                    })
                                  }
                                  className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-3.5 text-left space-y-1 hover:border-zinc-400"
                                >
                                  <div className="text-[10px] font-mono uppercase text-zinc-500">
                                    {st.category} · {st.actNumber}
                                  </div>
                                  <div className="text-xs font-bold">{stTitle}</div>
                                  <p className="text-xs text-zinc-600 dark:text-zinc-400 line-clamp-2">{stBody}</p>
                                </button>
                              );
                            })}
                            {filteredGazettes.map((g) => {
                              const gTitle = tr(g as unknown as Record<string, unknown>, 'title', lang);
                              const gBody = tr(g as unknown as Record<string, unknown>, 'summary', lang);
                              return (
                                <button
                                  key={`gz-${g.id}`}
                                  type="button"
                                  onClick={() =>
                                    setSelectedStatuteItem({
                                      title: gTitle,
                                      ref: `${g.type.toUpperCase()} - ${g.gazetteNumber} (${g.publishedDate})`,
                                      body: gBody,
                                    })
                                  }
                                  className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-3.5 text-left space-y-1 hover:border-zinc-400"
                                >
                                  <div className="text-[10px] font-mono uppercase text-zinc-500">
                                    {g.type} · {g.gazetteNumber}
                                  </div>
                                  <div className="text-xs font-bold">{gTitle}</div>
                                  <p className="text-xs text-zinc-600 dark:text-zinc-400 line-clamp-2">{gBody}</p>
                                </button>
                              );
                            })}
                          </div>

                          {selectedStatuteItem && (
                            <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4 space-y-2 text-xs">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div>
                                  <div className="font-mono text-zinc-500">{selectedStatuteItem.ref}</div>
                                  <h4 className="text-sm font-bold text-zinc-950 dark:text-white">
                                    {selectedStatuteItem.title}
                                  </h4>
                                </div>
                                <button
                                  type="button"
                                  onClick={() =>
                                    downloadOfficialDocumentPdf({
                                      fileName: 'statute-reference.pdf',
                                      heading: selectedStatuteItem.title,
                                      subHeading: selectedStatuteItem.ref,
                                      refCode: selectedStatuteItem.ref,
                                      content: selectedStatuteItem.body,
                                    })
                                  }
                                  className="inline-flex min-h-[40px] items-center gap-1 rounded border border-zinc-300 dark:border-zinc-700 px-2.5 py-1 text-[11px] font-semibold"
                                >
                                  <Download className="h-3 w-3" />
                                  <span>Official PDF</span>
                                </button>
                              </div>
                              <p className="leading-relaxed text-zinc-700 dark:text-zinc-300">{selectedStatuteItem.body}</p>
                            </div>
                          )}
                        </div>
                      )}

                      {studyCat === 'assistant' && (
                        <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4 space-y-4">
                          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-200 dark:border-zinc-800 pb-3">
                            <div className="text-xs font-bold flex items-center gap-1.5">
                              <MessageSquare className="h-4 w-4" />
                              <span>Student AI Assistant (Diploma to PhD Educational Collaboration)</span>
                            </div>
                            <select
                              value={studentLevel}
                              onChange={(e) => setStudentLevel(e.target.value)}
                              className="min-h-[40px] rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-1.5 text-xs font-semibold"
                            >
                              <option value="Diploma">Diploma in Law</option>
                              <option value="LL.B / Sri Lanka Law College">LL.B / Sri Lanka Law College</option>
                              <option value="LL.M">LL.M / Postgraduate</option>
                              <option value="PhD / Comparative Research">PhD / Comparative Legal Research</option>
                            </select>
                          </div>

                          <form onSubmit={handleAskStudentAi} className="flex flex-wrap gap-2">
                            <input
                              type="text"
                              value={studentQuestion}
                              onChange={(e) => setStudentQuestion(e.target.value)}
                              placeholder="Ask any Diploma to PhD legal question (citations, ratio decidendi, statutory interpretation)..."
                              className="flex-1 min-w-[240px] min-h-[44px] rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-xs"
                            />
                            <button
                              type="submit"
                              disabled={studentBusy}
                              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-zinc-950 dark:bg-white px-4 py-2 text-xs font-semibold text-white dark:text-zinc-950 disabled:opacity-60"
                            >
                              <Send className="h-3.5 w-3.5" />
                              <span>{studentBusy ? 'Researching...' : 'Ask AI'}</span>
                            </button>
                          </form>

                          {studentError && (
                            <p className="text-xs text-red-600 dark:text-red-400">{studentError}</p>
                          )}

                          {studentSessions.length > 0 ? (
                            <div className="space-y-3 max-h-[380px] overflow-y-auto">
                              {studentSessions.map((entry) => (
                                <div
                                  key={entry.id}
                                  className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 p-3.5 space-y-2 text-xs"
                                >
                                  <div className="flex flex-wrap items-center justify-between gap-2">
                                    <span className="font-mono text-[10px] text-zinc-500">
                                      {entry.subSector} · {entry.language.toUpperCase()}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        downloadOfficialDocumentPdf({
                                          fileName: `study-brief-${entry.id}.pdf`,
                                          heading: entry.title,
                                          subHeading: `Academic Level: ${entry.subSector}`,
                                          refCode: entry.subSector,
                                          content: `QUESTION\n${entry.promptText}\n\nANALYSIS\n${entry.responseText}`,
                                        })
                                      }
                                      className="inline-flex min-h-[36px] items-center gap-1 rounded border border-zinc-300 dark:border-zinc-700 px-2 py-0.5 text-[10px] font-semibold"
                                    >
                                      <Download className="h-3 w-3" />
                                      <span>Study Note</span>
                                    </button>
                                  </div>
                                  <div className="font-bold text-zinc-950 dark:text-white">{entry.promptText}</div>
                                  <pre className="whitespace-pre-wrap font-sans text-zinc-700 dark:text-zinc-300 leading-relaxed">
                                    {entry.responseText}
                                  </pre>
                                </div>
                              ))}
                            </div>
                          ) : (
                            <div className="rounded-lg border border-dashed border-zinc-300 dark:border-zinc-700 p-4 text-xs text-zinc-500">
                              Ask a doctrinal, statutory, or comparative law question above to generate structured citations and downloadable study notes.
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>
          </section>

          {/* 2. FIVE SECONDARY STANDALONE / BUNDLED ADD-ON TOOLS */}
          <section
            id="premium-plugins-section"
            className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4 sm:p-6 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-zinc-950 dark:text-white">
                  5 Secondary Functional Add-On Tools
                </h2>
                <p className="text-xs text-zinc-500 mt-0.5">
                  Only subscribed Add-on modules execute here; deactivated modules prompt you to unlock them in Window 2 of the Subscription Wizard.
                </p>
              </div>
              <span className="font-mono tabular-nums text-[11px] text-zinc-500">
                {subStatus.activeAddons.length} of 5 Add-ons Active
              </span>
            </div>

            <div className="flex flex-wrap gap-2">
              {addons.map((a) => {
                const owned = activeAddonSet.has(a.id);
                return (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => setActiveAddonTab(a.id)}
                    className={`min-h-[44px] inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold ${
                      activeAddonTab === a.id
                        ? 'border-zinc-950 bg-zinc-950 text-white dark:border-white dark:bg-white dark:text-zinc-950'
                        : 'border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-800/80'
                    }`}
                  >
                    {owned ? a.icon : <Lock className="h-3.5 w-3.5 opacity-60" />}
                    <span>{a.name[lang]}</span>
                    <span
                      className={`ml-1 rounded px-1.5 py-0.5 text-[9px] font-mono font-bold ${
                        owned
                          ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                          : 'bg-zinc-200 dark:bg-zinc-800 text-zinc-500'
                      }`}
                    >
                      {owned ? 'ON' : 'LOCKED'}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 p-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-200 dark:border-zinc-800 pb-3">
                <div>
                  <h3 className="text-sm font-bold">{currentAddonObj.name[lang]}</h3>
                  <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-0.5">{currentAddonObj.desc[lang]}</p>
                </div>
                {!activeAddonSet.has(currentAddonObj.id) && (
                  <button
                    type="button"
                    onClick={() => openWizardAt(2, undefined, currentAddonObj.id)}
                    className="min-h-[44px] rounded-xl bg-zinc-950 dark:bg-white px-4 py-2 text-xs font-semibold text-white dark:text-zinc-950 hover:opacity-90 shrink-0"
                  >
                    Unlock in Subscription Wizard
                  </button>
                )}
              </div>

              {activeAddonSet.has(currentAddonObj.id) ? (
                <ProPluginsAndLibrary activeTab={ADDON_TO_PLUGIN_TAB[activeAddonTab]} />
              ) : (
                <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 flex flex-wrap items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-xs font-bold text-zinc-950 dark:text-white">
                      <Lock className="h-4 w-4" />
                      <span>Deactivated - Activate "{currentAddonObj.name[lang]}" Standalone or Bundled</span>
                    </div>
                    <p className="text-xs font-mono tabular-nums text-zinc-500">
                      Monthly: LKR 299.00 | Half an Year: LKR 1,299.00 | Annual: LKR 2,499.00
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => openWizardAt(2, undefined, currentAddonObj.id)}
                    className="min-h-[44px] rounded-xl bg-zinc-950 dark:bg-white px-4 py-2 text-xs font-mono tabular-nums font-semibold text-white dark:text-zinc-950 hover:opacity-90"
                  >
                    Open Window 2 (Add-ons)
                  </button>
                </div>
              )}
            </div>
          </section>

          {/* 3. COMPLIMENTARY FREE FEATURES FOR SUBSCRIBERS: NEWS, TRENDING TOPICS & NEETHI LIBRARY */}
          <section
            id="premium-complimentary-section"
            className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4 sm:p-6 space-y-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 dark:border-zinc-800 pb-4">
              <div>
                <div className="text-[11px] font-mono text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5 font-semibold">
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>INCLUDED FREE FOR PREMIUM SUBSCRIBERS · SRI LANKA</span>
                </div>
                <h2 className="text-base font-bold text-zinc-950 dark:text-white mt-0.5">
                  Legal News, Trending Legal Topics & Neethi Corpus Library
                </h2>
              </div>

              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setComplimentaryTab('feed')}
                  className={`min-h-[44px] inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold ${
                    complimentaryTab === 'feed'
                      ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950'
                      : 'border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                  }`}
                >
                  <Newspaper className="h-3.5 w-3.5" />
                  <span>Legal News & Trending</span>
                </button>
                <button
                  type="button"
                  onClick={() => setComplimentaryTab('library')}
                  className={`min-h-[44px] inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold ${
                    complimentaryTab === 'library'
                      ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950'
                      : 'border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                  }`}
                >
                  <Library className="h-3.5 w-3.5" />
                  <span>Neethi Library (Cases · Statutes · Gazettes)</span>
                </button>
              </div>
            </div>

            {complimentaryTab === 'feed' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => setNewsTab('news')}
                      className={`min-h-[44px] inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold ${
                        newsTab === 'news'
                          ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950'
                          : 'border border-zinc-200 dark:border-zinc-800'
                      }`}
                    >
                      <Newspaper className="h-3.5 w-3.5" />
                      <span>Legal News Channel (Parliament & Judgments)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setNewsTab('trending')}
                      className={`min-h-[44px] inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold ${
                        newsTab === 'trending'
                          ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950'
                          : 'border border-zinc-200 dark:border-zinc-800'
                      }`}
                    >
                      <TrendingUp className="h-3.5 w-3.5" />
                      <span>Trending Legal Topics (Enforcement, Arrests & Bails)</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    disabled={newsRefreshBusy}
                    onClick={handleRefreshLiveNews}
                    className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3.5 py-2 text-xs font-semibold hover:bg-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-50"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${newsRefreshBusy ? 'animate-spin' : ''}`} />
                    <span>{newsRefreshBusy ? 'Refreshing Live SL Feed...' : 'Refresh Live SL Updates'}</span>
                  </button>
                </div>

                {newsRefreshMsg && (
                  <p className="text-xs text-zinc-600 dark:text-zinc-300">{newsRefreshMsg}</p>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {news
                    .filter((n) => n.kind === newsTab)
                    .map((item) => {
                      const title = tr(item as unknown as Record<string, unknown>, 'title', lang);
                      const summary = tr(item as unknown as Record<string, unknown>, 'summary', lang);
                      const impact = tr(item as unknown as Record<string, unknown>, 'impact', lang);
                      const isExpanded = expandedNewsId === item.id;
                      return (
                        <article
                          key={item.id}
                          onClick={() => setExpandedNewsId(isExpanded ? null : item.id)}
                          className="cursor-pointer rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 p-4 space-y-2 hover:bg-zinc-100 dark:hover:bg-zinc-800/80 transition-colors"
                        >
                          <div className="flex items-center justify-between text-[11px] font-mono text-zinc-500">
                            <span>{item.linkedCitation}</span>
                            <span>{item.publishedDate}</span>
                          </div>
                          <h3 className="text-sm font-bold text-zinc-950 dark:text-white">{title}</h3>
                          <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">{summary}</p>
                          {isExpanded && impact && (
                            <div className="pt-2 border-t border-zinc-200 dark:border-zinc-800 space-y-2">
                              <p className="text-xs text-zinc-800 dark:text-zinc-200">
                                <strong>Practice Impact:</strong> {impact}
                              </p>
                              <button
                                type="button"
                                onClick={(ev) => {
                                  ev.stopPropagation();
                                  downloadOfficialDocumentPdf({
                                    fileName: `legal-brief-${item.slug}.pdf`,
                                    heading: title,
                                    subHeading: `${item.linkedCitation} - ${item.publishedDate}`,
                                    refCode: item.linkedCitation,
                                    content: `${summary}\n\nPRACTICE IMPACT\n${impact}`,
                                  });
                                }}
                                className="inline-flex min-h-[40px] items-center gap-1 rounded border border-zinc-300 dark:border-zinc-700 px-2.5 py-1 text-[11px] font-semibold"
                              >
                                <Download className="h-3 w-3" />
                                <span>Official PDF</span>
                              </button>
                            </div>
                          )}
                        </article>
                      );
                    })}
                </div>
              </div>
            )}

            {complimentaryTab === 'library' && (
              <div className="space-y-4">
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setFreeLibSubTab('cases')}
                    className={`min-h-[44px] rounded-xl px-3.5 py-2 text-xs font-semibold ${
                      freeLibSubTab === 'cases'
                        ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950'
                        : 'border border-zinc-200 dark:border-zinc-800'
                    }`}
                  >
                    Case Reports (NLR, SLR, Other)
                  </button>
                  <button
                    type="button"
                    onClick={() => setFreeLibSubTab('statutes')}
                    className={`min-h-[44px] rounded-xl px-3.5 py-2 text-xs font-semibold ${
                      freeLibSubTab === 'statutes'
                        ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950'
                        : 'border border-zinc-200 dark:border-zinc-800'
                    }`}
                  >
                    Statutes, Ordinary & Extraordinary Gazettes
                  </button>
                </div>

                {freeLibSubTab === 'cases' ? (
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                    <div className="lg:col-span-5 space-y-2 max-h-[380px] overflow-y-auto">
                      {cases.map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => setSelectedCaseItem(c)}
                          className={`w-full rounded-xl border p-3.5 text-left space-y-1 ${
                            selectedCaseItem?.id === c.id
                              ? 'border-zinc-950 bg-zinc-950 text-white dark:border-white dark:bg-white dark:text-zinc-950'
                              : 'border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950'
                          }`}
                        >
                          <div className="text-[11px] font-mono opacity-75">
                            {c.series} · {c.citation} · {c.court}
                          </div>
                          <div className="text-xs font-bold">{c.caseName}</div>
                        </button>
                      ))}
                    </div>
                    <div className="lg:col-span-7 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 p-4 space-y-3 text-xs">
                      {selectedCaseItem ? (
                        <>
                          <div className="flex flex-wrap items-start justify-between gap-2 border-b border-zinc-200 dark:border-zinc-800 pb-2">
                            <div>
                              <div className="font-mono text-zinc-500">{selectedCaseItem.citation}</div>
                              <h4 className="text-sm font-bold text-zinc-950 dark:text-white">
                                {selectedCaseItem.caseName}
                              </h4>
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                downloadOfficialDocumentPdf({
                                  fileName: `${selectedCaseItem.citation.replace(/\s+/g, '-')}-case-digest.pdf`,
                                  heading: `${selectedCaseItem.caseName} (${selectedCaseItem.citation})`,
                                  subHeading: selectedCaseItem.court,
                                  refCode: selectedCaseItem.citation,
                                  content: [
                                    `HELD\n${tr(selectedCaseItem as unknown as Record<string, unknown>, 'held', lang)}`,
                                    `RATIO DECIDENDI\n${tr(selectedCaseItem as unknown as Record<string, unknown>, 'ratio', lang)}`,
                                    `FACTS & REASONING\n${tr(selectedCaseItem as unknown as Record<string, unknown>, 'facts', lang)} ${tr(selectedCaseItem as unknown as Record<string, unknown>, 'reasoning', lang)}`,
                                    `FINAL ORDER\n${tr(selectedCaseItem as unknown as Record<string, unknown>, 'finalOrder', lang)}`,
                                  ].join('\n\n'),
                                })
                              }
                              className="inline-flex min-h-[40px] items-center gap-1 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-1.5 text-[11px] font-semibold"
                            >
                              <Download className="h-3 w-3" />
                              <span>Official PDF ({lang.toUpperCase()})</span>
                            </button>
                          </div>
                          <p className="text-zinc-700 dark:text-zinc-300 leading-relaxed">
                            <strong>Held:</strong> {tr(selectedCaseItem as unknown as Record<string, unknown>, 'held', lang)}
                          </p>
                          <p className="text-zinc-600 dark:text-zinc-400 leading-relaxed">
                            <strong>Ratio:</strong> {tr(selectedCaseItem as unknown as Record<string, unknown>, 'ratio', lang)}
                          </p>
                        </>
                      ) : (
                        <p className="text-zinc-500">Select a Case Report on the left.</p>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {statutes.slice(0, 6).map((st) => {
                        const stTitle = tr(st as unknown as Record<string, unknown>, 'title', lang);
                        const stBody = tr(st as unknown as Record<string, unknown>, 'summary', lang);
                        return (
                          <div
                            key={`free-st-${st.id}`}
                            className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 p-4 space-y-2"
                          >
                            <div className="text-[10px] font-mono uppercase text-zinc-500">
                              {st.category} · {st.actNumber}
                            </div>
                            <div className="text-xs font-bold text-zinc-950 dark:text-white">{stTitle}</div>
                            <p className="text-xs text-zinc-600 dark:text-zinc-400 line-clamp-2">{stBody}</p>
                            <button
                              type="button"
                              onClick={() =>
                                downloadOfficialDocumentPdf({
                                  fileName: `statute-${st.id}.pdf`,
                                  heading: stTitle,
                                  subHeading: `${st.category.toUpperCase()} - ${st.actNumber}`,
                                  refCode: st.actNumber,
                                  content: stBody,
                                })
                              }
                              className="inline-flex min-h-[36px] items-center gap-1 rounded border border-zinc-300 dark:border-zinc-700 px-2.5 py-1 text-[11px] font-semibold"
                            >
                              <Download className="h-3 w-3" />
                              <span>Official PDF ({lang.toUpperCase()})</span>
                            </button>
                          </div>
                        );
                      })}
                      {gazettes.slice(0, 4).map((g) => {
                        const gTitle = tr(g as unknown as Record<string, unknown>, 'title', lang);
                        const gBody = tr(g as unknown as Record<string, unknown>, 'summary', lang);
                        return (
                          <div
                            key={`free-gz-${g.id}`}
                            className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 p-4 space-y-2"
                          >
                            <div className="text-[10px] font-mono uppercase text-zinc-500">
                              {g.type} Gazette · {g.gazetteNumber} ({g.publishedDate})
                            </div>
                            <div className="text-xs font-bold text-zinc-950 dark:text-white">{gTitle}</div>
                            <p className="text-xs text-zinc-600 dark:text-zinc-400 line-clamp-2">{gBody}</p>
                            <button
                              type="button"
                              onClick={() =>
                                downloadOfficialDocumentPdf({
                                  fileName: `gazette-${g.id}.pdf`,
                                  heading: gTitle,
                                  subHeading: `${g.type.toUpperCase()} - ${g.gazetteNumber}`,
                                  refCode: g.gazetteNumber,
                                  content: gBody,
                                })
                              }
                              className="inline-flex min-h-[36px] items-center gap-1 rounded border border-zinc-300 dark:border-zinc-700 px-2.5 py-1 text-[11px] font-semibold"
                            >
                              <Download className="h-3 w-3" />
                              <span>Official PDF ({lang.toUpperCase()})</span>
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}
          </section>
        </>
      )}
    </main>
  );
};

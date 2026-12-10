import React, { useCallback, useEffect, useState } from 'react';
import {
  BookOpen,
  Building2,
  Calculator,
  CheckCircle2,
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
  MessageSquare,
  Newspaper,
  Send,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { useLiveDateTime } from '../lib/datetime';
import { UI_TEXT, type Lang } from '../lib/i18n';
import { downloadOfficialDocumentPdf } from '../lib/pdf';
import { LawyerProWorkspace } from './LawyerProWorkspace';
import { ProPluginsAndLibrary, type ProPluginTab } from './ProPluginsAndLibrary';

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

const PLAN_PRICES = {
  monthly: { labelEn: 'Monthly', labelSi: 'මාසික', labelTa: 'மாதாந்திரம்', baseLkr: 1550 },
  half_year: { labelEn: 'Half-Year', labelSi: 'අර්ධ වාර්ෂික', labelTa: 'அரையாண்டு', baseLkr: 7550 },
  annual: { labelEn: 'Annual', labelSi: 'වාර්ෂික', labelTa: 'ஆண்டு', baseLkr: 14950 },
} as const;

type BillingCycle = keyof typeof PLAN_PRICES;
type DeskId = 'practice' | 'corporate' | 'banking' | 'adr' | 'study';
type StudyCat = 'books' | 'cases' | 'statutes' | 'assistant';
type AddonCode =
  | 'doc_reader'
  | 'doc_generator'
  | 'phrase_translator'
  | 'doc_translator'
  | 'legal_dictionary';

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

interface PremiumShowcaseWorkspaceProps {
  requestedSection?: string;
}

export const PremiumShowcaseWorkspace: React.FC<PremiumShowcaseWorkspaceProps> = ({
  requestedSection,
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
  const liveClock = useLiveDateTime(lang);

  const [cycle, setCycle] = useState<BillingCycle>('annual');
  const [paymentMethod, setPaymentMethod] = useState<'card' | 'lankaqr' | 'wallet'>('card');
  const [selectedAddons, setSelectedAddons] = useState<AddonCode[]>(['doc_reader']);
  const [checkoutBusy, setCheckoutBusy] = useState(false);
  const [checkoutStatusMsg, setCheckoutStatusMsg] = useState<string | null>(null);

  const [activeDesk, setActiveDesk] = useState<DeskId>('practice');
  const [practiceTab, setPracticeTab] = useState<'simulator' | 'chamber'>('simulator');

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

  // Study Desk state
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

  // Student AI Assistant state
  const [studentLevel, setStudentLevel] = useState('LL.B / Sri Lanka Law College');
  const [studentQuestion, setStudentQuestion] = useState('');
  const [studentBusy, setStudentBusy] = useState(false);
  const [studentError, setStudentError] = useState<string | null>(null);

  // Add-on plugins & News state
  const [activeAddonTab, setActiveAddonTab] = useState<AddonCode>('doc_reader');
  const [addonBusy, setAddonBusy] = useState(false);
  const [newsTab, setNewsTab] = useState<'news' | 'trending'>('news');
  const [expandedNewsId, setExpandedNewsId] = useState<number | null>(null);

  // Public corpus caches
  const [cases, setCases] = useState<CaseRow[]>([]);
  const [statutes, setStatutes] = useState<StatuteRow[]>([]);
  const [gazettes, setGazettes] = useState<GazetteRow[]>([]);
  const [news, setNews] = useState<NewsRow[]>([]);

  const isPremium = profile?.subscriptionTier === 'premium';
  const activeAddonSet = new Set(profile?.activeAddonsJson || []);

  // Respond to AppMenuDrawer section navigation
  useEffect(() => {
    if (!requestedSection) return;
    if (
      requestedSection === 'practice' ||
      requestedSection === 'corporate' ||
      requestedSection === 'banking' ||
      requestedSection === 'adr' ||
      requestedSection === 'study'
    ) {
      setActiveDesk(requestedSection);
      const el = document.getElementById('premium-desks-section');
      el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else if (requestedSection === 'plugins') {
      const el = document.getElementById('premium-plugins-section');
      el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [requestedSection]);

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
    if (!isPremium) return;
    try {
      const rows = await apiFetch<DeskSessionRow[]>('/api/pro/desk-sessions');
      if (Array.isArray(rows)) {
        setDeskSessions(rows);
      }
    } catch {
      // ignore transient error
    }
  }, [isPremium, apiFetch]);

  useEffect(() => {
    loadLibrary();
  }, [loadLibrary]);

  useEffect(() => {
    loadDeskSessions();
  }, [loadDeskSessions]);

  const addons: Array<{
    id: AddonCode;
    priceLkr: number;
    icon: React.ReactNode;
    name: Record<Lang, string>;
    desc: Record<Lang, string>;
  }> = [
    {
      id: 'doc_reader',
      priceLkr: 500,
      icon: <FileSearch className="h-4 w-4" />,
      name: {
        en: '1. Legal Document Reader',
        si: '1. නීති ලේඛන කියවනය',
        ta: '1. சட்ட ஆவண வாசிப்பான்',
      },
      desc: {
        en: 'Upload any legal document in English, Sinhala, or Tamil for full RAG context summaries, risk identification, and citation Q&A.',
        si: 'ඕනෑම නීති ලේඛනයක් උඩුගත කර සාරාංශය, අවදානම් සහ ප්‍රශ්න පිළිතුරු ලබාගන්න.',
        ta: 'எந்தவொரு சட்ட ஆவணத்தையும் பதிவேற்றி முழு விளக்கம் மற்றும் கேள்வி-பதில் பெறுங்கள்.',
      },
    },
    {
      id: 'doc_generator',
      priceLkr: 1000,
      icon: <FileText className="h-4 w-4" />,
      name: {
        en: '2. Legal Document Generator',
        si: '2. නීති ලේඛන උත්පාදකය',
        ta: '2. சட்ட ஆவண உருவாக்கி',
      },
      desc: {
        en: 'Generates court plaints, petitions, contracts, and statutory notices in EN, SI, or TA ready for official PDF export.',
        si: 'භාෂා 3න්ම නඩු පෙත්සම්, ගිවිසුම් සහ නිල දැන්වීම් සකස් කර PDF ලෙස බාගත කරන්න.',
        ta: '3 மொழிகளிலும் வழக்கு மனுக்கள், ஒப்பந்தங்கள் மற்றும் அறிவிப்புகளை PDF வடிவில் உருவாக்கும்.',
      },
    },
    {
      id: 'phrase_translator',
      priceLkr: 500,
      icon: <Languages className="h-4 w-4" />,
      name: {
        en: '3. Legal Translator',
        si: '3. නීති පරිවර්තකය',
        ta: '3. சட்ட மொழிபெயர்ப்பாளர்',
      },
      desc: {
        en: 'Translates legal clauses, phrases, and Latin maxims dynamically between English, Sinhala, and Tamil with term locking.',
        si: 'නීතිමය වගන්ති සහ ලතින් පද ඉංග්‍රීසි, සිංහල සහ දෙමළ අතර ක්ෂණිකව පරිවර්තනය කරයි.',
        ta: 'சட்டப் பிரிவுகள் மற்றும் லத்தீன் சொற்களை ஆங்கிலம், சிங்களம், தமிழ் இடையே மொழிபெயர்க்கும்.',
      },
    },
    {
      id: 'doc_translator',
      priceLkr: 2000,
      icon: <Globe className="h-4 w-4" />,
      name: {
        en: '4. Legal Document Translator (PDF)',
        si: '4. සම්පූර්ණ ලේඛන පරිවර්තකය (PDF)',
        ta: '4. முழு ஆவண மொழிபெயர்ப்பாளர் (PDF)',
      },
      desc: {
        en: 'Full-document legal translation across English, Sinhala, and Tamil with clean official PDF download.',
        si: 'සම්පූර්ණ නීති ලේඛනයක්ම පරිවර්තනය කර නිල PDF ලෙස බාගත කරන්න.',
        ta: 'முழு சட்ட ஆவணத்தையும் மொழிபெயர்த்து அதிகாரப்பூர்வ PDF ஆக பதிவிறக்கம் செய்யுங்கள்.',
      },
    },
    {
      id: 'legal_dictionary',
      priceLkr: 500,
      icon: <BookOpen className="h-4 w-4" />,
      name: {
        en: '5. Legal Dictionary',
        si: '5. නීති ශබ්දකෝෂය',
        ta: '5. சட்ட அகராதி',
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

  const toggleAddon = (id: AddonCode) => {
    setSelectedAddons((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const pricing = PLAN_PRICES[cycle];
  const addonsSum = selectedAddons.reduce(
    (sum, code) => sum + (addons.find((a) => a.id === code)?.priceLkr || 0),
    0
  );
  const totalLkr = pricing.baseLkr + addonsSum;

  const handleActivatePlan = async () => {
    setCheckoutBusy(true);
    setCheckoutStatusMsg(null);
    try {
      const res = await apiFetch<{
        transaction: { gatewayRef: string };
        totalLkr: number;
        plan: string;
      }>('/api/payments/checkout', {
        method: 'POST',
        body: JSON.stringify({
          purpose: 'premium_subscription',
          plan: cycle,
          addons: selectedAddons,
          paymentMethod,
        }),
      });
      await refreshProfile();
      await refreshNotifications();
      await loadDeskSessions();
      setCheckoutStatusMsg(
        `Premium Tier active (${res.plan.replace('_', '-')} plan, ${selectedAddons.length} add-on(s), total LKR ${res.totalLkr.toLocaleString()} - Ref: ${res.transaction.gatewayRef}).`
      );
    } catch (err: unknown) {
      setCheckoutStatusMsg(err instanceof Error ? err.message : 'Unable to activate Premium subscription.');
    } finally {
      setCheckoutBusy(false);
    }
  };

  const handleToggleSingleAddon = async (code: AddonCode) => {
    if (!isPremium) {
      setCheckoutStatusMsg('Activate a Premium plan above first, or include this add-on in your plan activation.');
      return;
    }
    setAddonBusy(true);
    try {
      const action = activeAddonSet.has(code) ? 'deactivate' : 'activate';
      await apiFetch('/api/pro/addons/activate', {
        method: 'POST',
        body: JSON.stringify({ addonCode: code, action }),
      });
      await refreshProfile();
    } catch (err: unknown) {
      setCheckoutStatusMsg(err instanceof Error ? err.message : 'Unable to update add-on status.');
    } finally {
      setAddonBusy(false);
    }
  };

  const handleRunDeskAssist = async (e: React.FormEvent) => {
    e.preventDefault();
    setDeskError(null);
    if (!isPremium) {
      setDeskError('Please click Activate / Update Premium Plan above to unlock live specialist desk generation.');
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
    if (!isPremium) {
      setStudentError('Activate a Premium plan above to chat with the Student AI Assistant.');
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
  const currentDeskKey =
    activeDesk === 'practice' ? 'practice_sim' : activeDesk;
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

  return (
    <main className="mx-auto max-w-[1360px] px-4 py-6 pb-24 md:px-6 space-y-6">
      {/* Top Home Greeting & Live Status Banner */}
      <section className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-950 text-white p-5 sm:p-6 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight">{greetingText}</h1>
            <p className="text-xs sm:text-sm text-zinc-300 mt-0.5 max-w-3xl">{t.proSub}</p>
          </div>
          <div className="flex flex-col items-end gap-1.5">
            <span className="rounded border border-zinc-700 px-3 py-1 text-[11px] font-mono text-zinc-200">
              {liveClock.fullStamp}
            </span>
            <span
              className={`rounded px-2.5 py-0.5 text-[11px] font-semibold ${
                isPremium ? 'bg-white text-zinc-950' : 'border border-zinc-700 text-zinc-300'
              }`}
            >
              {isPremium
                ? `Premium Active (${(profile?.premiumPlan || 'monthly').replace('_', '-')})`
                : 'Select Plan Below to Activate Premium'}
            </span>
          </div>
        </div>
      </section>

      {/* 1. SUBSCRIPTION PRICING & ADD-ON ACTIVATION */}
      <section className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 dark:border-zinc-800 pb-4">
          <div>
            <h2 className="text-base font-bold text-zinc-950 dark:text-white">
              Premium Subscription Plans & Paid Add-On Activation
            </h2>
            <p className="text-xs text-zinc-500 mt-0.5">
              Base Premium Plans: Monthly 1,550 LKR · Half-Year 7,550 LKR · Annual 14,950 LKR | Individual Paid Add-Ons:
              Reader 500 LKR · Generator 1,000 LKR · Legal Translator 500 LKR · Doc Translator 2,000 LKR · Dictionary 500 LKR
            </p>
          </div>
          <div className="flex items-center gap-1 rounded-lg bg-zinc-100 dark:bg-zinc-800 p-1">
            {(['monthly', 'half_year', 'annual'] as BillingCycle[]).map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCycle(c)}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap ${
                  cycle === c
                    ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950'
                    : 'text-zinc-600 dark:text-zinc-300'
                }`}
              >
                {lang === 'si'
                  ? PLAN_PRICES[c].labelSi
                  : lang === 'ta'
                    ? PLAN_PRICES[c].labelTa
                    : PLAN_PRICES[c].labelEn}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {(['monthly', 'half_year', 'annual'] as BillingCycle[]).map((c) => {
            const p = PLAN_PRICES[c];
            const isSelected = cycle === c;
            return (
              <button
                key={c}
                type="button"
                onClick={() => setCycle(c)}
                className={`rounded-xl border p-4 text-left transition-colors ${
                  isSelected
                    ? 'border-zinc-950 dark:border-white bg-zinc-50 dark:bg-zinc-950'
                    : 'border-zinc-200 dark:border-zinc-800 hover:border-zinc-400'
                }`}
              >
                <div className="text-xs font-semibold text-zinc-500">
                  {lang === 'si' ? p.labelSi : lang === 'ta' ? p.labelTa : p.labelEn} Plan
                </div>
                <div className="mt-1 text-2xl font-bold font-mono text-zinc-950 dark:text-white">
                  LKR {p.baseLkr.toLocaleString()}
                </div>
                <div className="mt-2 text-[11px] text-zinc-500">
                  Includes all 5 Primary Legal Desks & Free News/Library
                </div>
              </button>
            );
          })}
        </div>

        {/* Paid Add-Ons Selector + Payment Trigger */}
        <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-bold flex items-center gap-1.5">
              <Calculator className="h-4 w-4" />
              <span>Select Individually Charged Paid Add-Ons to Bundle</span>
            </div>
            <div className="font-mono text-sm font-bold text-zinc-950 dark:text-white">
              Total: LKR {totalLkr.toLocaleString()}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
            {addons.map((a) => {
              const checked = selectedAddons.includes(a.id);
              const owned = activeAddonSet.has(a.id);
              return (
                <label
                  key={a.id}
                  className={`flex flex-col justify-between gap-1 rounded-lg border p-2.5 text-xs cursor-pointer ${
                    checked
                      ? 'border-zinc-950 dark:border-white bg-white dark:bg-zinc-900'
                      : 'border-zinc-200 dark:border-zinc-800'
                  }`}
                >
                  <div className="flex items-start gap-2">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleAddon(a.id)}
                      className="mt-0.5 accent-zinc-950 dark:accent-white"
                    />
                    <span className="font-medium leading-tight">{a.name[lang]}</span>
                  </div>
                  <div className="flex items-center justify-between text-[10px] font-mono text-zinc-500 pt-1">
                    <span>LKR {a.priceLkr.toLocaleString()}</span>
                    {owned && <span className="text-emerald-600 dark:text-emerald-400 font-bold">ACTIVE</span>}
                  </div>
                </label>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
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

            <button
              type="button"
              disabled={checkoutBusy}
              onClick={handleActivatePlan}
              className="inline-flex items-center gap-2 rounded-lg bg-zinc-950 dark:bg-white px-4 py-2 text-xs font-semibold text-white dark:text-zinc-950 hover:opacity-90 disabled:opacity-60"
            >
              <CreditCard className="h-3.5 w-3.5" />
              <span>
                {checkoutBusy
                  ? 'Activating...'
                  : isPremium
                    ? 'Update Premium Plan & Add-Ons'
                    : `Activate Premium Plan (LKR ${totalLkr.toLocaleString()})`}
              </span>
            </button>
          </div>

          {checkoutStatusMsg && (
            <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3.5 py-2 text-xs text-zinc-800 dark:text-zinc-200">
              {checkoutStatusMsg}
            </div>
          )}
        </div>
      </section>

      {/* 2. FIVE PRIMARY FUNCTIONAL PREMIUM DESKS */}
      <section
        id="premium-desks-section"
        className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 sm:p-6 space-y-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-zinc-950 dark:text-white">5 Functional Primary Premium Desks</h2>
            <p className="text-xs text-zinc-500 mt-0.5">
              Switch between desks below. All workflows generate official documents in English, Sinhala, or Tamil.
            </p>
          </div>
          {!isPremium && (
            <button
              type="button"
              disabled={checkoutBusy}
              onClick={handleActivatePlan}
              className="rounded-lg bg-zinc-950 dark:bg-white px-3.5 py-1.5 text-xs font-semibold text-white dark:text-zinc-950"
            >
              Quick Activate Plan
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
          {desks.map((d) => (
            <button
              key={d.id}
              type="button"
              onClick={() => setActiveDesk(d.id)}
              className={`rounded-lg border p-3 text-left transition-colors ${
                activeDesk === d.id
                  ? 'border-zinc-950 bg-zinc-950 text-white dark:border-white dark:bg-white dark:text-zinc-950'
                  : 'border-zinc-200 dark:border-zinc-800 hover:border-zinc-400'
              }`}
            >
              <div className="flex items-center gap-1.5 text-xs font-bold">
                {d.icon}
                <span className="truncate">{d.title[lang]}</span>
              </div>
              <div className="mt-1 text-[10px] opacity-75 truncate">{d.audience[lang]}</div>
            </button>
          ))}
        </div>

        <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 p-5 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-zinc-950 dark:text-white">{currentDeskObj.title[lang]}</h3>
              <p className="text-xs text-zinc-500">{currentDeskObj.audience[lang]}</p>
            </div>
            {activeDesk === 'practice' && (
              <div className="flex items-center gap-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-1">
                <button
                  type="button"
                  onClick={() => setPracticeTab('simulator')}
                  className={`rounded-md px-3 py-1.5 text-xs font-semibold ${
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
                  className={`rounded-md px-3 py-1.5 text-xs font-semibold ${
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

          {/* DESK 1A / 2 / 3 / 4: LIVE SPECIALIST LEGAL WORKSTATION */}
          {((activeDesk === 'practice' && practiceTab === 'simulator') ||
            activeDesk === 'corporate' ||
            activeDesk === 'banking' ||
            activeDesk === 'adr') && (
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
                    className="w-full rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-xs"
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
                    className="rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-xs"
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
                    className="rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-xs"
                  />
                </div>

                <input
                  type="text"
                  value={deskTitle}
                  onChange={(e) => setDeskTitle(e.target.value)}
                  placeholder="Matter Heading / Reference (optional)"
                  className="w-full rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-xs"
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
                  className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-zinc-950 dark:bg-white px-4 py-2.5 text-xs font-semibold text-white dark:text-zinc-950 hover:opacity-90 disabled:opacity-60"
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
                      className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-950 dark:bg-white px-3 py-1.5 text-[11px] font-semibold text-white dark:text-zinc-950"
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

                <pre className="min-h-[260px] max-h-[420px] overflow-y-auto whitespace-pre-wrap rounded-lg bg-zinc-50 dark:bg-zinc-950 p-4 font-sans text-xs leading-relaxed text-zinc-800 dark:text-zinc-200">
                  {(activeSession && activeSession.deskType === currentDeskKey
                    ? activeSession.responseText
                    : filteredDeskSessions[0]?.responseText) ||
                    'Submit facts on the left to run this specialist legal desk and download formatted official outputs.'}
                </pre>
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
                      className={`rounded-md px-3 py-1.5 text-xs font-semibold ${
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
                        className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 dark:border-zinc-700 px-3 py-1.5 text-[11px] font-semibold hover:bg-zinc-100 dark:hover:bg-zinc-800"
                      >
                        <Download className="h-3.5 w-3.5" />
                        <span>Download Study Chapter (.pdf)</span>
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
                              className="inline-flex items-center gap-1 rounded border border-zinc-300 dark:border-zinc-700 px-2.5 py-1 text-[11px] font-semibold"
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
                          className="inline-flex items-center gap-1 rounded border border-zinc-300 dark:border-zinc-700 px-2.5 py-1 text-[11px] font-semibold"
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
                      className="rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-1.5 text-xs font-semibold"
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
                      className="flex-1 min-w-[240px] rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-xs"
                    />
                    <button
                      type="submit"
                      disabled={studentBusy}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-950 dark:bg-white px-4 py-2 text-xs font-semibold text-white dark:text-zinc-950 disabled:opacity-60"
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
                              className="inline-flex items-center gap-1 rounded border border-zinc-300 dark:border-zinc-700 px-2 py-0.5 text-[10px] font-semibold"
                            >
                              <Download className="h-3 w-3" />
                              <span>Study Note (.pdf)</span>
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
        </div>
      </section>

      {/* 3. FIVE FUNCTIONAL PAID ADD-ON PLUGINS */}
      <section
        id="premium-plugins-section"
        className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 sm:p-6 space-y-4"
      >
        <div>
          <h2 className="text-base font-bold text-zinc-950 dark:text-white">
            5 Functional Paid Add-On Plugins (Reader · Generator · Translators · Dictionary)
          </h2>
          <p className="text-xs text-zinc-500 mt-0.5">
            Select any add-on below to run it directly in English, Sinhala, or Tamil and export clean official PDFs.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {addons.map((a) => (
            <button
              key={a.id}
              type="button"
              onClick={() => setActiveAddonTab(a.id)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold ${
                activeAddonTab === a.id
                  ? 'border-zinc-950 bg-zinc-950 text-white dark:border-white dark:bg-white dark:text-zinc-950'
                  : 'border-zinc-200 dark:border-zinc-800 hover:border-zinc-400'
              }`}
            >
              {a.icon}
              <span>{a.name[lang]}</span>
            </button>
          ))}
        </div>

        <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-200 dark:border-zinc-800 pb-3">
            <div>
              <h3 className="text-sm font-bold">{currentAddonObj.name[lang]}</h3>
              <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-0.5">{currentAddonObj.desc[lang]}</p>
            </div>
            <button
              type="button"
              disabled={addonBusy}
              onClick={() => handleToggleSingleAddon(currentAddonObj.id)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold shrink-0 ${
                activeAddonSet.has(currentAddonObj.id)
                  ? 'border border-emerald-500 text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/30'
                  : 'bg-zinc-950 dark:bg-white text-white dark:text-zinc-950'
              }`}
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>
                {activeAddonSet.has(currentAddonObj.id)
                  ? 'Add-On Active'
                  : `Activate Add-On (LKR ${currentAddonObj.priceLkr.toLocaleString()})`}
              </span>
            </button>
          </div>

          <ProPluginsAndLibrary activeTab={ADDON_TO_PLUGIN_TAB[activeAddonTab]} />
        </div>
      </section>

      {/* 4. FREE-FOR-PREMIUM FEATURES: LEGAL NEWS CHANNEL & TRENDING LEGAL TOPICS */}
      <section className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 dark:border-zinc-800 pb-4">
          <div>
            <div className="text-[11px] font-mono text-zinc-500 flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5" />
              <span>INCLUDED FREE FOR PREMIUM SUBSCRIBERS · SRI LANKA & WORLDWIDE</span>
            </div>
            <h2 className="text-base font-bold text-zinc-950 dark:text-white mt-0.5">
              Legal News Channel & Trending Legal Topics
            </h2>
          </div>

          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => setNewsTab('news')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${
                newsTab === 'news'
                  ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950'
                  : 'border border-zinc-200 dark:border-zinc-800'
              }`}
            >
              <Newspaper className="h-3.5 w-3.5" />
              <span>Legal News Channel</span>
            </button>
            <button
              type="button"
              onClick={() => setNewsTab('trending')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${
                newsTab === 'trending'
                  ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950'
                  : 'border border-zinc-200 dark:border-zinc-800'
              }`}
            >
              <TrendingUp className="h-3.5 w-3.5" />
              <span>Trending Legal Topics</span>
            </button>
          </div>
        </div>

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
                  className="cursor-pointer rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 p-4 space-y-2 hover:border-zinc-400"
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
                        className="inline-flex items-center gap-1 rounded border border-zinc-300 dark:border-zinc-700 px-2.5 py-1 text-[11px] font-semibold"
                      >
                        <Download className="h-3 w-3" />
                        <span>Brief (.pdf)</span>
                      </button>
                    </div>
                  )}
                </article>
              );
            })}
        </div>
      </section>
    </main>
  );
};

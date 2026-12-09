import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  Briefcase,
  Building2,
  Calculator,
  FileSearch,
  FileText,
  Gavel,
  Globe,
  GraduationCap,
  Handshake,
  Landmark,
  Languages,
  Lock,
  MessageSquare,
  Newspaper,
  Search,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { UI_TEXT, type Lang } from '../lib/i18n';

interface CaseRow {
  id: number;
  citation: string;
  series: string;
  caseName: string;
  court: string;
  legalArea: string;
  heldEn: string;
  heldSi: string;
  heldTa: string;
}

interface StatuteRow {
  id: number;
  category: string;
  actNumber: string;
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
}

interface DictRow {
  id: number;
  termEn: string;
  termSi: string;
  termTa: string;
  category: string;
  definitionEn: string;
  definitionSi: string;
  definitionTa: string;
  statutoryRef: string;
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
  linkedCitation: string;
}

function tr(row: Record<string, unknown>, base: string, lang: Lang): string {
  const s = lang === 'si' ? 'Si' : lang === 'ta' ? 'Ta' : 'En';
  const v = row[`${base}${s}`];
  if (typeof v === 'string' && v.trim()) return v;
  const fallback = row[`${base}En`];
  return typeof fallback === 'string' ? fallback : '';
}

const PLAN_PRICES = {
  monthly: { labelEn: 'Monthly', labelSi: 'මාසික', labelTa: 'மாதாந்திரம்', baseLkr: 1550, addonLkr: 500 },
  half_year: { labelEn: 'Half-Year', labelSi: 'අර්ධ වාර්ෂික', labelTa: 'அரையாண்டு', baseLkr: 7550, addonLkr: 1000 },
  annual: { labelEn: 'Annual', labelSi: 'වාර්ෂික', labelTa: 'ஆண்டு', baseLkr: 14950, addonLkr: 2000 },
} as const;

type BillingCycle = keyof typeof PLAN_PRICES;
type DeskId = 'practice' | 'corporate' | 'banking' | 'adr' | 'study';
type StudyCat = 'books' | 'cases' | 'statutes' | 'assistant';
type AddonId = 'reader' | 'generator' | 'translator' | 'doc_translator' | 'dictionary';

export const PremiumShowcaseWorkspace: React.FC = () => {
  const { lang } = useApp();
  const t = UI_TEXT[lang];

  const [cycle, setCycle] = useState<BillingCycle>('annual');
  const [selectedAddons, setSelectedAddons] = useState<AddonId[]>(['reader']);
  const [activeDesk, setActiveDesk] = useState<DeskId>('practice');
  const [studyCat, setStudyCat] = useState<StudyCat>('books');
  const [caseSeriesFilter, setCaseSeriesFilter] = useState<'ALL' | 'NLR' | 'SLR' | 'OTHER'>('ALL');
  const [statuteFilter, setStatuteFilter] = useState<string>('all');
  const [activeAddonTab, setActiveAddonTab] = useState<AddonId>('reader');
  const [newsTab, setNewsTab] = useState<'news' | 'trending'>('news');
  const [dictQuery, setDictQuery] = useState('');

  // Corpus data (read-only public endpoints to populate showcase authentically)
  const [cases, setCases] = useState<CaseRow[]>([]);
  const [statutes, setStatutes] = useState<StatuteRow[]>([]);
  const [gazettes, setGazettes] = useState<GazetteRow[]>([]);
  const [dictionary, setDictionary] = useState<DictRow[]>([]);
  const [news, setNews] = useState<NewsRow[]>([]);

  useEffect(() => {
    fetch('/api/library/cases')
      .then((r) => r.json())
      .then((d) => Array.isArray(d) && setCases(d))
      .catch(() => {});
    fetch('/api/library/statutes')
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d?.statutes)) setStatutes(d.statutes);
        if (Array.isArray(d?.gazettes)) setGazettes(d.gazettes);
      })
      .catch(() => {});
    fetch('/api/dictionary')
      .then((r) => r.json())
      .then((d) => Array.isArray(d) && setDictionary(d))
      .catch(() => {});
    fetch('/api/news')
      .then((r) => r.json())
      .then((d) => Array.isArray(d) && setNews(d))
      .catch(() => {});
  }, []);

  const toggleAddon = (id: AddonId) => {
    setSelectedAddons((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const pricing = PLAN_PRICES[cycle];
  const totalLkr = pricing.baseLkr + selectedAddons.length * pricing.addonLkr;

  const desks: Array<{
    id: DeskId;
    icon: React.ReactNode;
    title: Record<Lang, string>;
    audience: Record<Lang, string>;
    desc: Record<Lang, string>;
    modules: Record<Lang, string[]>;
  }> = [
    {
      id: 'practice',
      icon: <Gavel className="h-4 w-4" />,
      title: { en: '1. Practice Your Case', si: '1. නඩු පුහුණු මැදිරිය', ta: '1. வழக்குப் பயிற்சி அறை' },
      audience: { en: 'Lawyers & Judges', si: 'නීතිඥවරුන් සහ විනිසුරුවරුන්', ta: 'வழக்கறிஞர்கள் & நீதிபதிகள்' },
      desc: {
        en: 'Full advocacy rehearsal room for Sri Lankan counsel & judicial officers: simulated trial examinations, bench questioning, statutory limitation checks, and court brief structuring.',
        si: 'නීතිඥවරුන් සහ විනිසුරුවරුන් සඳහා හරස් ප්‍රශ්න පුහුණුව, විනිසුරු ප්‍රශ්න සහ නඩු කෙටුම්පත් පරීක්ෂාව.',
        ta: 'வழக்கறிஞர்கள் மற்றும் நீதிபதிகளுக்கான குறுக்கு விசாரணை ஒத்திகை, நீதிபதி கேள்விகள் மற்றும் வழக்குச் சுருக்கப் பயிற்சி.',
      },
      modules: {
        en: ['Simulated Examination-in-Chief & Cross-Examination', 'Bench Benchbook & Judicial Reasoning Mock', 'Prescription & Pre-Trial Compliance Drill'],
        si: ['හරස් ප්‍රශ්න සහ සාක්ෂි විභාග අනුකරණය', 'විනිසුරු තීන්දු ප්‍රකාශ පුහුණුව', 'කාලාවරෝධ සහ පූර්ව නඩු පරීක්ෂාව'],
        ta: ['குறுக்கு விசாரணை & சாட்சி ஒத்திகை', 'நீதிபதி தீர்ப்பு எழுதும் பயிற்சி', 'காலவரையறை & முன்-விசாரணைச் சோதனை'],
      },
    },
    {
      id: 'corporate',
      icon: <Building2 className="h-4 w-4" />,
      title: { en: '2. Corporate Desk', si: '2. ආයතනික නීති මැදිරිය', ta: '2. நிறுவன சட்டப் பிரிவு' },
      audience: { en: 'Enterprise & SME Sector', si: 'මහා පරිමාණ සහ SME ව්‍යාපාර', ta: 'பெருநிறுவன & SME துறை' },
      desc: {
        en: 'Dedicated legal support for Enterprise and SME businesses: Companies Act No. 7 of 2007 governance, commercial vendor contracts, shareholder resolutions, and IP protection.',
        si: 'Enterprise සහ SME ව්‍යාපාර සඳහා සමාගම් පනත අනුකූලතාව, වාණිජ ගිවිසුම් සහ බුද්ධිමය දේපළ ආරක්ෂාව.',
        ta: 'பெருநிறுவனங்கள் & SME களுக்கான கம்பெனிச் சட்டம், வணிக ஒப்பந்தங்கள் மற்றும் அறிவுசார் சொத்து பாதுகாப்பு.',
      },
      modules: {
        en: ['Enterprise Governance & Board Resolutions', 'SME Contract Risk & Vendor Agreements', 'Commercial High Court & BOI Regulatory Checklists'],
        si: ['අධ්‍යක්ෂ මණ්ඩල යෝජනා සහ සමාගම් පාලනය', 'SME ව්‍යාපාර ගිවිසුම් පරීක්ෂාව', 'BOI සහ වාණිජ නියාමන පිරික්සුම්'],
        ta: ['நிறுவன ஆளுமை & இயக்குநர் தீர்மானங்கள்', 'SME ஒப்பந்த இடர் ஆய்வு', 'BOI & வர்த்தக ஒழுங்குமுறைச் சரிபார்ப்பு'],
      },
    },
    {
      id: 'banking',
      icon: <Landmark className="h-4 w-4" />,
      title: { en: '3. Banking Desk', si: '3. බැංකු නීති මැදිරිය', ta: '3. வங்கி சட்டப் பிரிவு' },
      audience: { en: 'State & Private Sector Banks', si: 'රාජ්‍ය සහ පෞද්ගලික බැංකු', ta: 'அரசு & தனியார் வங்கிகள்' },
      desc: {
        en: 'Specialized banking law workstation for State & Private banks: Recovery of Loans (Special Provisions), Parate rights, CBSL directions, Letters of Credit, and FinTech/AML compliance.',
        si: 'රාජ්‍ය සහ පෞද්ගලික බැංකු සඳහා ණය අයකර ගැනීම්, පරාටේ නීතිය, මහ බැංකු නියෝග සහ AML අනුකූලතාව.',
        ta: 'அரசு மற்றும் தனியார் வங்கிகளுக்கான கடன் மீட்பு, பாராட்டே உரிமை, மத்திய வங்கி வழிகாட்டல் மற்றும் AML இணக்கம்.',
      },
      modules: {
        en: ['State & Private Banking Credit Security Audits', 'CBSL Statutory Directives & FinTech Compliance', 'Debt Recovery & Negotiable Instruments Workflow'],
        si: ['ණය සුරැකුම් සහ උකස් බැඳුම්කර පරීක්ෂාව', 'CBSL නියෝග සහ AML අනුකූලතාව', 'අගරු චෙක්පත් සහ ණය අයකිරීමේ ක්‍රියාවලිය'],
        ta: ['கடன் பிணையம் & அடமானப் பத்திர ஆய்வு', 'CBSL வழிகாட்டல்கள் & AML இணக்கம்', 'மறுக்கப்பட்ட காசோலை & கடன் மீட்பு'],
      },
    },
    {
      id: 'adr',
      icon: <Handshake className="h-4 w-4" />,
      title: { en: '4. ADR Desk', si: '4. විකල්ප ආරවුල් විසඳුම් මැදිරිය', ta: '4. மாற்றுப் பிணக்குத் தீர்வுப் பிரிவு' },
      audience: { en: 'Mediation · Arbitration · Conciliation', si: 'සමථ · බේරුම්කරණ · සමාදාන', ta: 'சமரசம் · நடுவர் தீர்ப்பு · இணக்கம்' },
      desc: {
        en: 'Separate Alternative Dispute Resolution suite covering Commercial Mediation (Act No. 13 of 2026), Arbitration Act No. 11 of 1995 proceedings, Community Mediation, and Settlement Deeds.',
        si: 'වාණිජ සමථ, බේරුම්කරණ පනත සහ සමථ ගිවිසුම් සඳහා වෙනම ක්‍රියාත්මක වන ADR සේවාව.',
        ta: 'வர்த்தக சமரசம், நடுவர் தீர்ப்புச் சட்டம் மற்றும் தீர்வுப் பத்திரங்களுக்கான தனித்துவமான ADR சேவை.',
      },
      modules: {
        en: ['Arbitration Tribunal Pleadings & Award Enforcement', 'Mediation Settlement Deed Generator (Act No. 13 of 2026)', 'Cross-Border Conciliation Session Room'],
        si: ['බේරුම්කරණ විනිශ්චය සභා කෙටුම්පත්', 'වාණිජ සමථ ගිවිසුම් සැකසුම', 'ජාත්‍යන්තර සමාදාන සැසි පහසුකම'],
        ta: ['நடுவர் தீர்ப்பு மனுக்கள் & அமலாக்கம்', 'வர்த்தக சமரச தீர்வுப் பத்திரம்', 'சர்வதேச இணக்க அமர்வு அறை'],
      },
    },
    {
      id: 'study',
      icon: <GraduationCap className="h-4 w-4" />,
      title: { en: '5. Legal Study Desk', si: '5. නීති අධ්‍යයන මැදිරිය', ta: '5. சட்டக் கல்விப் பிரிவு' },
      audience: { en: 'Diploma to PhD Students (Local & Foreign)', si: 'ඩිප්ලෝමා සිට PhD දක්වා සිසුන්', ta: 'டிப்ளோமா முதல் PhD மாணவர்கள்' },
      desc: {
        en: 'Comprehensive research desk for Sri Lankan & foreign legal students from Diploma to PhD: Neethi Student Library + Neethi Student AI Assistant.',
        si: 'ඩිප්ලෝමා සිට PhD දක්වා දේශීය හා විදේශීය නීති සිසුන් සඳහා Neethi ශිෂ්‍ය පුස්තකාලය සහ ශිෂ්‍ය AI සහායක.',
        ta: 'டிப்ளோமா முதல் PhD வரையிலான உள்நாட்டு & வெளிநாட்டு சட்ட மாணவர்களுக்கான Neethi நூலகம் மற்றும் AI உதவியாளர்.',
      },
      modules: {
        en: ['Legal Books (Sri Lankan & Foreign)', 'Case Laws (NLR, SLR & Other)', 'Statutes (Ordinances, Acts, Gazettes, Hazards & Circulars)'],
        si: ['නීති පොත් (ශ්‍රී ලංකා සහ විදේශීය)', 'නඩු තීන්දු (NLR, SLR සහ වෙනත්)', 'පනත්, ගැසට්, අනතුරු නිවේදන සහ චක්‍රලේඛ'],
        ta: ['சட்ட நூல்கள் (இலங்கை & வெளிநாடு)', 'வழக்குத் தீர்ப்புகள் (NLR, SLR & பிற)', 'சட்டங்கள், வர்த்தமானிகள், அபாயங்கள் & சுற்றறிக்கைகள்'],
      },
    },
  ];

  const addons: Array<{
    id: AddonId;
    icon: React.ReactNode;
    name: Record<Lang, string>;
    desc: Record<Lang, string>;
    previewLabel: Record<Lang, string>;
  }> = [
    {
      id: 'reader',
      icon: <FileSearch className="h-4 w-4" />,
      name: { en: '1. Legal Document Reader', si: '1. නීති ලේඛන කියවනය', ta: '1. சட்ட ஆவண வாசிப்பான்' },
      desc: {
        en: 'Upload any legal document in English, Sinhala, or Tamil; explains full context in your preferred language with bullet key-point summary and interactive Q&A.',
        si: 'ඕනෑම නීති ලේඛනයක් උඩුගත කර කැමති භාෂාවෙන් පැහැදිලි කිරීම්, ප්‍රධාන කරුණු සාරාංශය සහ ප්‍රශ්නවලට පිළිතුරු ලබාගන්න.',
        ta: 'எந்தவொரு சட்ட ஆவணத்தையும் பதிவேற்றி விருப்பமான மொழியில் விளக்கம், முக்கிய அம்சங்கள் மற்றும் கேள்வி-பதில் பெறுங்கள்.',
      },
      previewLabel: { en: 'Upload & Summarize (Under Development)', si: 'උඩුගත කර විශ්ලේෂණය (සංවර්ධනය වෙමින්)', ta: 'பதிவேற்றி பகுப்பாய்வு (உருவாக்கத்தில்)' },
    },
    {
      id: 'generator',
      icon: <FileText className="h-4 w-4" />,
      name: { en: '2. Legal Document Generator', si: '2. නීති ලේඛන උත්පාදකය', ta: '2. சட்ட ஆவண உருவாக்கி' },
      desc: {
        en: 'Generates court plaints, petitions, affidavits, contracts, and deeds in EN/SI/TA under legally permitted Sri Lankan frameworks from your factual insights.',
        si: 'ඔබේ කරුණු අනුව නීත්‍යානුකූල ව්‍යුහයකින් භාෂා 3න්ම ඕනෑම නීති ලේඛනයක් සකස් කරයි.',
        ta: 'உங்கள் தகவல்களின் அடிப்படையில் 3 மொழிகளிலும் சட்ட ரீதியான ஆவணங்களை உருவாக்கும்.',
      },
      previewLabel: { en: 'Generate Structured Draft (Under Development)', si: 'ලේඛනය සකසන්න (සංවර්ධනය වෙමින්)', ta: 'ஆவணம் உருவாக்கு (உருவாக்கத்தில்)' },
    },
    {
      id: 'translator',
      icon: <Languages className="h-4 w-4" />,
      name: { en: '3. Legal Translator', si: '3. නීති පරිවර්තකය', ta: '3. சட்ட மொழிபெயர்ப்பாளர்' },
      desc: {
        en: 'Translates legal clauses, phrases, and statutory contexts dynamically between English, Sinhala, and Tamil with instant switching.',
        si: 'නීතිමය වගන්ති සහ පෙළ කොටස් ඉංග්‍රීසි, සිංහල සහ දෙමළ අතර ක්ෂණිකව පරිවර්තනය කරයි.',
        ta: 'சட்டப் பிரிவுகள் மற்றும் உரைகளை ஆங்கிலம், சிங்களம் மற்றும் தமிழ் இடையே உடனுக்குடன் மொழிபெயர்க்கும்.',
      },
      previewLabel: { en: 'Translate Legal Text (Under Development)', si: 'පරිවර්තනය කරන්න (සංවර්ධනය වෙමින්)', ta: 'மொழிபெயர்க்க (உருவாக்கத்தில்)' },
    },
    {
      id: 'doc_translator',
      icon: <Globe className="h-4 w-4" />,
      name: { en: '4. Legal Document Translator (PDF)', si: '4. සම්පූර්ණ ලේඛන පරිවර්තකය (PDF)', ta: '4. முழு ஆவண மொழிபெயர்ப்பாளர் (PDF)' },
      desc: {
        en: 'Performs full-document layout-preserving legal translation across English, Sinhala, and Tamil and exports the finished document as a downloadable PDF.',
        si: 'සම්පූර්ණ නීති ලේඛනයක්ම කැමති භාෂාවට පරිවර්තනය කර PDF ලෙස බාගත කිරීමට සලසයි.',
        ta: 'முழு சட்ட ஆவணத்தையும் விரும்பிய மொழியில் மொழிபெயர்த்து PDF வடிவில் பதிவிறக்க வழங்கும்.',
      },
      previewLabel: { en: 'Translate Full Doc & Export PDF (Under Development)', si: 'PDF පරිවර්තනය (සංවර්ධනය වෙමින්)', ta: 'PDF மொழிபெயர்ப்பு (உருவாக்கத்தில்)' },
    },
    {
      id: 'dictionary',
      icon: <BookOpen className="h-4 w-4" />,
      name: { en: '5. Legal Dictionary', si: '5. නීති ශබ්දකෝෂය', ta: '5. சட்ட அகராதி' },
      desc: {
        en: 'Trilingual Sri Lankan & Roman-Dutch legal dictionary translating and explaining legal maxims and statutory terms across English, Sinhala, and Tamil.',
        si: 'ඉංග්‍රීසි, සිංහල සහ දෙමළ භාෂා 3න් නීති පද සහ ලතින් මූලධර්ම පරිවර්තනය කරන ශබ්දකෝෂය.',
        ta: 'ஆங்கிலம், சிங்களம் மற்றும் தமிழ் ஆகிய 3 மொழிகளிலும் சட்டச் சொற்களை விளக்கும் அகராதி.',
      },
      previewLabel: { en: 'Request Custom Legal Term (Under Development)', si: 'නව පදයක් විමසන්න (සංවර්ධනය වෙමින්)', ta: 'புதிய சொல் கோரிக்கை (உருவாக்கத்தில்)' },
    },
  ];

  const studyBooks = [
    {
      region: 'Sri Lanka',
      level: 'LL.B / Law College / PhD',
      titleEn: 'C.G. Weeramantry — The Law of Contracts (Sri Lankan Roman-Dutch Law)',
      titleSi: 'සී.ජී. වීරමන්ත්‍රී — ගිවිසුම් නීතිය (රෝම-ලන්දේසි නීති මූලධර්ම)',
      titleTa: 'சி.ஜி. வீரமந்திரி — ஒப்பந்தச் சட்டம் (இலங்கை ரோம-டச்சு சட்டம்)',
    },
    {
      region: 'Sri Lanka',
      level: 'Diploma to LL.M',
      titleEn: 'G.L. Peiris — Law of Property, Delict & Criminal Procedure in Sri Lanka',
      titleSi: 'ජී.එල්. පීරිස් — දේපළ නීතිය, සිවිල් වරද සහ අපරාධ ක්‍රියාවලිය',
      titleTa: 'ஜி.எல். பீரிஸ் — சொத்து, சிவில் தீங்கு & குற்றவியல் நடைமுறைச் சட்டம்',
    },
    {
      region: 'Foreign / Comparative',
      level: 'LL.M / PhD Comparative',
      titleEn: 'H.L.A. Hart & UNCITRAL Cross-Border Commercial & Constitutional Theory',
      titleSi: 'H.L.A. Hart සහ UNCITRAL ජාත්‍යන්තර වාණිජ හා ව්‍යවස්ථාපිත නීති මූලාශ්‍ර',
      titleTa: 'H.L.A. Hart & UNCITRAL சர்வதேச வர்த்தக & அரசியலமைப்புச் சட்டக் கோட்பாடு',
    },
  ];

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
  const filteredDict = dictionary.filter((d) => {
    const q = dictQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      d.termEn.toLowerCase().includes(q) ||
      d.termSi.includes(q) ||
      d.termTa.includes(q) ||
      d.definitionEn.toLowerCase().includes(q)
    );
  });

  const currentDeskObj = desks.find((d) => d.id === activeDesk)!;
  const currentAddonObj = addons.find((a) => a.id === activeAddonTab)!;

  return (
    <main className="mx-auto max-w-[1360px] px-4 py-6 pb-24 md:px-6 space-y-6">
      {/* Showcase Banner */}
      <section className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-950 text-white p-5 sm:p-6 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-mono text-zinc-400">
            <Lock className="h-3.5 w-3.5" />
            <span>PREMIUM TIER · UNDER DEVELOPMENT · LAUNCHING SOON WORLDWIDE</span>
          </div>
          <span className="rounded border border-zinc-700 px-2.5 py-0.5 text-[11px] font-semibold text-zinc-300">
            Interactive Trilingual Preview ({lang.toUpperCase()})
          </span>
        </div>
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight">{t.proTitle}</h1>
        <p className="text-xs sm:text-sm text-zinc-300 max-w-3xl">{t.proSub}</p>
      </section>

      {/* 1. SUBSCRIPTION PRICING & ADD-ON CALCULATOR */}
      <section className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 dark:border-zinc-800 pb-4">
          <div>
            <h2 className="text-base font-bold text-zinc-950 dark:text-white">
              Premium Subscription Plans & Paid Add-On Calculator
            </h2>
            <p className="text-xs text-zinc-500 mt-0.5">
              Base Premium Plans: Monthly LKR 1,550 · Half-Year LKR 7,550 · Annual LKR 14,950 | Individual Add-Ons: Monthly LKR
              500 · Half-Year LKR 1,000 · Annual LKR 2,000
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
                  + LKR {p.addonLkr.toLocaleString()} per optional paid add-on
                </div>
              </button>
            );
          })}
        </div>

        {/* Selectable Paid Add-Ons Summary */}
        <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-bold flex items-center gap-1.5">
              <Calculator className="h-4 w-4" />
              <span>Toggle Individual Add-Ons to Preview Combined Plan Total (LKR {pricing.addonLkr.toLocaleString()} each)</span>
            </div>
            <div className="font-mono text-sm font-bold text-zinc-950 dark:text-white">
              Total: LKR {totalLkr.toLocaleString()}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
            {addons.map((a) => {
              const checked = selectedAddons.includes(a.id);
              return (
                <label
                  key={a.id}
                  className={`flex items-start gap-2 rounded-lg border p-2.5 text-xs cursor-pointer ${
                    checked
                      ? 'border-zinc-950 dark:border-white bg-white dark:bg-zinc-900'
                      : 'border-zinc-200 dark:border-zinc-800'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleAddon(a.id)}
                    className="mt-0.5 accent-zinc-950 dark:accent-white"
                  />
                  <span className="font-medium leading-tight">{a.name[lang]}</span>
                </label>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <span className="text-[11px] text-zinc-500">
              Includes free access to Legal News Channel & Trending Legal Topics (SL & Worldwide).
            </span>
            <button
              type="button"
              disabled
              className="inline-flex items-center gap-2 rounded-lg bg-zinc-300 dark:bg-zinc-800 px-4 py-2 text-xs font-semibold text-zinc-600 dark:text-zinc-400 cursor-not-allowed opacity-75"
            >
              <Lock className="h-3.5 w-3.5" />
              <span>Subscribe (Under Development — Disabled)</span>
            </button>
          </div>
        </div>
      </section>

      {/* 2. FIVE PRIMARY PREMIUM DESKS */}
      <section className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 sm:p-6 space-y-5">
        <div>
          <h2 className="text-base font-bold text-zinc-950 dark:text-white">5 Primary Premium Desks</h2>
          <p className="text-xs text-zinc-500 mt-0.5">
            Click any desk below to explore its trilingual scope. Execution controls are disabled while in development.
          </p>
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
            <button
              type="button"
              disabled
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 dark:border-zinc-700 px-3 py-1.5 text-xs font-semibold text-zinc-500 opacity-65 cursor-not-allowed"
            >
              <Lock className="h-3.5 w-3.5" />
              <span>Launch Workspace (Under Development)</span>
            </button>
          </div>

          <p className="text-xs sm:text-sm text-zinc-700 dark:text-zinc-300 leading-relaxed">
            {currentDeskObj.desc[lang]}
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {currentDeskObj.modules[lang].map((mod, idx) => (
              <div
                key={idx}
                className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-3 text-xs font-semibold flex items-center justify-between gap-2"
              >
                <span>{mod}</span>
                <Lock className="h-3.5 w-3.5 text-zinc-400 shrink-0" />
              </div>
            ))}
          </div>

          {/* LEGAL STUDY DESK SUB-SHOWCASE */}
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
                      ['assistant', 'Neethi Student AI Assistant'],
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
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {studyBooks.map((b, i) => (
                    <div
                      key={i}
                      className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-3.5 space-y-2"
                    >
                      <div className="text-[10px] font-mono text-zinc-500">
                        {b.region} · {b.level}
                      </div>
                      <div className="text-xs font-bold">
                        {lang === 'si' ? b.titleSi : lang === 'ta' ? b.titleTa : b.titleEn}
                      </div>
                      <button
                        type="button"
                        disabled
                        className="text-[11px] font-semibold text-zinc-400 cursor-not-allowed"
                      >
                        Open Volume (Under Development)
                      </button>
                    </div>
                  ))}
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
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {filteredCases.map((c) => (
                      <div
                        key={c.id}
                        className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-3.5 space-y-1"
                      >
                        <div className="text-[11px] font-mono text-zinc-500">
                          {c.series} · {c.citation} · {c.court}
                        </div>
                        <div className="text-xs font-bold">{c.caseName}</div>
                        <p className="text-xs text-zinc-600 dark:text-zinc-400">
                          {tr(c as unknown as Record<string, unknown>, 'held', lang)}
                        </p>
                      </div>
                    ))}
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
                    {filteredStatutes.map((st) => (
                      <div
                        key={`st-${st.id}`}
                        className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-3.5 space-y-1"
                      >
                        <div className="text-[10px] font-mono uppercase text-zinc-500">
                          {st.category} · {st.actNumber}
                        </div>
                        <div className="text-xs font-bold">
                          {tr(st as unknown as Record<string, unknown>, 'title', lang)}
                        </div>
                        <p className="text-xs text-zinc-600 dark:text-zinc-400 line-clamp-2">
                          {tr(st as unknown as Record<string, unknown>, 'summary', lang)}
                        </p>
                      </div>
                    ))}
                    {filteredGazettes.map((g) => (
                      <div
                        key={`gz-${g.id}`}
                        className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-3.5 space-y-1"
                      >
                        <div className="text-[10px] font-mono uppercase text-zinc-500">
                          {g.type} · {g.gazetteNumber}
                        </div>
                        <div className="text-xs font-bold">
                          {tr(g as unknown as Record<string, unknown>, 'title', lang)}
                        </div>
                        <p className="text-xs text-zinc-600 dark:text-zinc-400 line-clamp-2">
                          {tr(g as unknown as Record<string, unknown>, 'summary', lang)}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {studyCat === 'assistant' && (
                <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="text-xs font-bold flex items-center gap-1.5">
                      <MessageSquare className="h-4 w-4" />
                      <span>Neethi Student AI Assistant (Educational Chatbot — Preview)</span>
                    </div>
                    <span className="text-[11px] font-mono text-zinc-500">Diploma · LL.B · LL.M · PhD</span>
                  </div>
                  <div className="rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 p-3 text-xs text-zinc-600 dark:text-zinc-400">
                    24/7 educational legal collaboration assistant for citations, comparative Sri Lankan vs. Commonwealth case
                    analysis, and thesis/exam preparation. Currently disabled in Showcase mode.
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      disabled
                      placeholder="Ask any Diploma to PhD legal question (Disabled — Under Development)..."
                      className="flex-1 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-100 dark:bg-zinc-950 px-3 py-2 text-xs cursor-not-allowed opacity-70"
                    />
                    <button
                      type="button"
                      disabled
                      className="rounded-lg bg-zinc-300 dark:bg-zinc-800 px-4 py-2 text-xs font-semibold text-zinc-600 dark:text-zinc-400 cursor-not-allowed"
                    >
                      Ask AI
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      {/* 3. FIVE INDIVIDUALLY CHARGED PAID ADD-ON PLUGINS */}
      <section className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 sm:p-6 space-y-4">
        <div>
          <h2 className="text-base font-bold text-zinc-950 dark:text-white">
            5 Secondary Paid Add-On Plugins (Monthly LKR 500 · Half-Year LKR 1,000 · Annual LKR 2,000)
          </h2>
          <p className="text-xs text-zinc-500 mt-0.5">
            Select any add-on to inspect its trilingual capabilities. Execution triggers are disabled while in development.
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
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold">{currentAddonObj.name[lang]}</h3>
              <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-1">{currentAddonObj.desc[lang]}</p>
            </div>
            <button
              type="button"
              disabled
              className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-300 dark:bg-zinc-800 px-3.5 py-2 text-xs font-semibold text-zinc-600 dark:text-zinc-400 cursor-not-allowed shrink-0"
            >
              <Lock className="h-3.5 w-3.5" />
              <span>{currentAddonObj.previewLabel[lang]}</span>
            </button>
          </div>

          {activeAddonTab === 'dictionary' && (
            <div className="space-y-3 pt-2 border-t border-zinc-200 dark:border-zinc-800">
              <div className="relative max-w-sm">
                <Search className="h-3.5 w-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={dictQuery}
                  onChange={(e) => setDictQuery(e.target.value)}
                  placeholder="Browse sample trilingual legal dictionary..."
                  className="w-full rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 pl-8 pr-3 py-1.5 text-xs"
                />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {filteredDict.slice(0, 4).map((d) => (
                  <div
                    key={d.id}
                    className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-3 space-y-1"
                  >
                    <div className="text-[10px] font-mono text-zinc-500">
                      {d.category} · {d.statutoryRef}
                    </div>
                    <div className="text-xs font-bold">
                      {d.termEn} · {d.termSi} · {d.termTa}
                    </div>
                    <p className="text-xs text-zinc-600 dark:text-zinc-400">
                      {tr(d as unknown as Record<string, unknown>, 'definition', lang)}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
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
            .map((item) => (
              <article
                key={item.id}
                className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 p-4 space-y-2"
              >
                <div className="flex items-center justify-between text-[11px] font-mono text-zinc-500">
                  <span>{item.linkedCitation}</span>
                  <span>{item.publishedDate}</span>
                </div>
                <h3 className="text-sm font-bold text-zinc-950 dark:text-white">
                  {tr(item as unknown as Record<string, unknown>, 'title', lang)}
                </h3>
                <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
                  {tr(item as unknown as Record<string, unknown>, 'summary', lang)}
                </p>
              </article>
            ))}
        </div>
      </section>
    </main>
  );
};

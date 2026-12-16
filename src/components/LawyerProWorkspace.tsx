import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  Briefcase,
  Calculator,
  CalendarClock,
  CheckSquare,
  Download,
  FileSearch,
  FileText,
  Gavel,
  Languages,
  Lock,
  Newspaper,
  Plus,
  Scale,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { UI_TEXT } from '../lib/i18n';
import { downloadOfficialDocumentPdf } from '../lib/pdf';
import { PHASE_3_SECTIONS } from '../lib/phase3-checklists';
import { getSubscriptionStatus } from '../lib/pricing-and-districts';
import { ProPluginsAndLibrary, type ProPluginTab } from './ProPluginsAndLibrary';
import { StructuredDocumentView } from './common/StructuredDocumentView';

type ProSection = 'chamber' | 'advisor' | 'secretary' | ProPluginTab;

interface ChamberCase {
  id: number;
  caseCode: string;
  clientName: string;
  opponentName: string;
  caseTitle: string;
  legalCategory: string;
  currentPhase: number;
  currentStep: number;
  forumCode: string;
  proceduralTrack: string;
  claimValueLkr: number;
  accrualDate: string;
  prescriptionExpiryDate: string;
  adrStatus: string;
  sec461NoticeDate: string;
  sec461EarliestFilingDate: string;
  dataJson: Record<string, unknown>;
}

interface EvidenceRow {
  id: number;
  chamberCaseId: number;
  markCode: string;
  title: string;
  eventDate: string;
  custodyStatus: string;
  eEvidenceActReady: boolean;
  translationStatus: string;
}

interface WitnessRow {
  id: number;
  chamberCaseId: number;
  fullName: string;
  nic: string;
  address: string;
  phone: string;
  factToProve: string;
  cpc121Listed: boolean;
}

interface PleadingRow {
  id: number;
  chamberCaseId: number;
  sectionCode: string;
  forumName: string;
  language: string;
  title: string;
  content: string;
  stampDutyLkr: number;
}

export const LawyerProWorkspace: React.FC = () => {
  const { lang, isAuthenticated, profile, signInWithGoogle, apiFetch, refreshProfile } = useApp();
  const t = UI_TEXT[lang];

  const subStatus = getSubscriptionStatus(profile || {});
  const activePrimaryDesks = subStatus.activeDesks;
  const hasPracticeDesk =
    isAuthenticated &&
    !subStatus.isExpired &&
    (activePrimaryDesks.includes('practice') ||
      (profile?.subscriptionTier === 'premium' && activePrimaryDesks.length === 0));

  const [section, setSection] = useState<ProSection>('chamber');
  const [subscribing, setSubscribing] = useState(false);
  const [proError, setProError] = useState('');
  const [proSuccess, setProSuccess] = useState('');

  const [cases, setCases] = useState<ChamberCase[]>([]);
  const [evidence, setEvidence] = useState<EvidenceRow[]>([]);
  const [witnesses, setWitnesses] = useState<WitnessRow[]>([]);
  const [pleadings, setPleadings] = useState<PleadingRow[]>([]);
  const [activeCaseId, setActiveCaseId] = useState<number | null>(null);

  // Create New Case Brief
  const [newClient, setNewClient] = useState('');
  const [newOpponent, setNewOpponent] = useState('');
  const [newTitle, setNewTitle] = useState('');
  const [newCat, setNewCat] = useState('civil');
  const [newClaimLkr, setNewClaimLkr] = useState('2500000');
  const [newAccrual, setNewAccrual] = useState(new Date().toISOString().slice(0, 10));

  // Chamber Phase 1 Steps 1-4 State
  const [conflictCleared, setConflictCleared] = useState(false);
  const [prevCounselCleared, setPrevCounselCleared] = useState(false);
  const [kycNicOrBr, setKycNicOrBr] = useState('');
  const [kycPhoneEmail, setKycPhoneEmail] = useState('');
  const [retainerScope, setRetainerScope] = useState('full_trial_excl_appeal');
  const [chronologyNotes, setChronologyNotes] = useState('');
  const [evMark, setEvMark] = useState('P-1');
  const [evTitle, setEvTitle] = useState('');
  const [evCustody, setEvCustody] = useState('vault_original');
  const [evElectronic, setEvElectronic] = useState(false);
  const [wName, setWName] = useState('');
  const [wFact, setWFact] = useState('');

  // Advisor State (Python 3.11 Prescription + Jurisdiction + Memo)
  const [prescType, setPrescType] = useState('written_contract');
  const [advisorAccrualDate, setAdvisorAccrualDate] = useState(new Date().toISOString().slice(0, 10));
  const [hrcslDays, setHrcslDays] = useState('0');
  const [sec461NoticeDate, setSec461NoticeDate] = useState('');
  const [prescOut, setPrescOut] = useState<{
    statuteRef: string;
    periodLabel: string;
    expiryDate: string;
    daysRemaining: number;
    status: string;
    sec461EarliestFilingDate: string;
  } | null>(null);

  const [province, setProvince] = useState('Western');
  const [suingState, setSuingState] = useState(false);
  const [urgentInjunction, setUrgentInjunction] = useState(false);
  const [isLiquidClaim, setIsLiquidClaim] = useState(false);
  const [isMuslimMatrimonial, setIsMuslimMatrimonial] = useState(false);
  const [isIpOrCompany, setIsIpOrCompany] = useState(false);
  const [jurisOut, setJurisOut] = useState<{
    forumCode: string;
    forumName: string;
    proceduralTrack: string;
    adrGate: string;
    mandatoryChecks: string[];
    warnings: string[];
  } | null>(null);
  const [advisorMemo, setAdvisorMemo] = useState('');
  const [advisorBusy, setAdvisorBusy] = useState(false);

  // Secretary State (Phase 2 Step 7 Budget + Phase 3 A-H)
  const [budgetOut, setBudgetOut] = useState<{
    stampDutyLkr: number;
    fiscalBattaLkr: number;
    substitutedServiceLkr: number;
    securityForCostsEstimateLkr: number;
    totalEstimatedDisbursementLkr: number;
    tenDocumentCapRule: string;
  } | null>(null);
  const [defendantsCount, setDefendantsCount] = useState('1');
  const [nonResident, setNonResident] = useState(false);
  const [subService, setSubService] = useState(false);

  const [phase3Code, setPhase3Code] = useState<'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G' | 'H'>('A');
  const [customPleadingPrompt, setCustomPleadingPrompt] = useState('');
  const [secBusy, setSecBusy] = useState(false);
  const [checklistChecked, setChecklistChecked] = useState<Record<string, boolean>>({});

  const loadChamberData = async () => {
    if (!hasPracticeDesk) return;
    try {
      const data = await apiFetch<{
        cases: ChamberCase[];
        evidence: EvidenceRow[];
        witnesses: WitnessRow[];
        pleadings: PleadingRow[];
      }>('/api/pro/cases');
      setCases(data.cases);
      setEvidence(data.evidence);
      setWitnesses(data.witnesses);
      setPleadings(data.pleadings);
      if (data.cases[0] && !activeCaseId) {
        setActiveCaseId(data.cases[0].id);
      }
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    loadChamberData();
  }, [hasPracticeDesk]);

  const activeCase = cases.find((c) => Boolean(c && c.id === activeCaseId)) || null;
  const caseEv = evidence.filter((e) => e.chamberCaseId === activeCase?.id);
  const caseWit = witnesses.filter((w) => w.chamberCaseId === activeCase?.id);
  const casePleadings = pleadings.filter((p) => p.chamberCaseId === activeCase?.id);

  useEffect(() => {
    if (!activeCase) return;
    const dj = activeCase.dataJson || {};
    setConflictCleared(Boolean(dj.conflictCleared));
    setPrevCounselCleared(Boolean(dj.prevCounselCleared));
    setKycNicOrBr(String(dj.kycNicOrBr || ''));
    setKycPhoneEmail(String(dj.kycPhoneEmail || ''));
    setRetainerScope(String(dj.retainerScope || 'full_trial_excl_appeal'));
    setChronologyNotes(String(dj.chronologySummary || ''));
    setAdvisorAccrualDate(activeCase.accrualDate || new Date().toISOString().slice(0, 10));
    setSec461NoticeDate(activeCase.sec461NoticeDate || '');
    setPrescOut(null);
    setJurisOut(null);
    setAdvisorMemo('');
    setBudgetOut(null);
  }, [activeCaseId]);

  const handleActivatePro = async () => {
    setProError('');
    if (!isAuthenticated) {
      await signInWithGoogle();
      return;
    }
    setSubscribing(true);
    try {
      await apiFetch('/api/payments/checkout', {
        method: 'POST',
        body: JSON.stringify({
          purpose: 'premium_subscription',
          plan: 'monthly',
          primaryDesks: ['practice'],
          addons: [],
          paymentMethod: 'card',
        }),
      });
      await refreshProfile();
      await loadChamberData();
    } catch (err: unknown) {
      setProError(err instanceof Error ? err.message : 'Unable to activate Practice Your Case desk.');
    } finally {
      setSubscribing(false);
    }
  };

  if (!hasPracticeDesk) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-10 pb-24">
        <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-black p-8 text-white">
          <div className="flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
            <div className="space-y-3">
              <div className="inline-flex items-center gap-2 text-xs font-mono text-zinc-400">
                <Lock className="h-3.5 w-3.5" /> LAWYERS&apos; ASSISTANCE · PHASES 01-03
              </div>
              <h1 className="text-2xl font-bold tracking-tight md:text-3xl">{t.proTitle}</h1>
              <p className="max-w-xl text-sm text-zinc-300">{t.proSub}</p>
            </div>
            <img
              src="/assets/aistudio/Logo-square_c1450035.png"
              alt="NEETHI"
              referrerPolicy="no-referrer"
              className="h-24 w-24 rounded-lg object-cover"
            />
          </div>

          <div className="mt-8 grid gap-4 border-t border-zinc-800 pt-6 text-xs text-zinc-300 md:grid-cols-3">
            <div>
              <strong className="text-white">01. Phases 01-03 Litigation Suite</strong>
              <p className="mt-1">KYC/Conflict Chamber, Python 3.11 Cap. 68 & 3D Jurisdiction Advisor, Phase 3 A-H Pleading Builders.</p>
            </div>
            <div>
              <strong className="text-white">02. Five Trilingual AI Plugins</strong>
              <p className="mt-1">RAG Document Reader/Summarizer, Document Generator, Document & Clause Translators, Trilingual Legal Dictionary.</p>
            </div>
            <div>
              <strong className="text-white">03. Free Case, Statutes & News</strong>
              <p className="mt-1">NLR, SLR & Other Case Library, Acts, Ordinances, Extraordinary Gazettes & Legal News in EN / SI / TA.</p>
            </div>
          </div>

          {proError && (
            <p className="mt-4 text-xs text-red-400">{proError}</p>
          )}

          <div className="mt-6">
            <button
              type="button"
              disabled={subscribing}
              onClick={handleActivatePro}
              className="inline-flex min-h-[48px] items-center gap-2 rounded-lg bg-white px-6 py-2.5 text-sm font-bold text-black hover:bg-zinc-200 disabled:opacity-60"
            >
              <Gavel className="h-4 w-4" />
              {subscribing ? 'Activating Practice Desk...' : isAuthenticated ? 'Activate Practice Your Case (LKR 1,999 / mo)' : `${t.signIn} & Unlock Practice Desk`}
            </button>
          </div>
        </div>
      </div>
    );
  }

  const handleCreateCase = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newClient.trim() || !newTitle.trim()) return;
    setProError('');
    setProSuccess('');
    try {
      const created = await apiFetch<ChamberCase>('/api/pro/cases', {
        method: 'POST',
        body: JSON.stringify({
          clientName: newClient,
          opponentName: newOpponent || 'Respondent',
          caseTitle: newTitle,
          legalCategory: newCat,
          claimValueLkr: Number(newClaimLkr) || 0,
          accrualDate: newAccrual,
        }),
      });
      setCases((prev) => [created, ...prev]);
      setActiveCaseId(created.id);
      setNewClient('');
      setNewOpponent('');
      setNewTitle('');
      setProSuccess(`Opened Chamber Brief ${created.caseCode}.`);
    } catch (err: unknown) {
      setProError(err instanceof Error ? err.message : 'Failed to open chamber file.');
    }
  };

  const handleSaveChamberStep = async () => {
    if (!activeCase) return;
    setProError('');
    setProSuccess('');
    try {
      const updated = await apiFetch<ChamberCase>(`/api/pro/cases/${activeCase.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          dataJson: {
            ...activeCase.dataJson,
            conflictCleared,
            prevCounselCleared,
            kycNicOrBr,
            kycPhoneEmail,
            retainerScope,
            chronologySummary: chronologyNotes,
          },
        }),
      });
      setCases((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
      setProSuccess(`Saved Chamber Intake & Attendance Note for ${updated.caseCode}.`);
    } catch (err: unknown) {
      setProError(err instanceof Error ? err.message : 'Failed to save chamber step.');
    }
  };

  const handleAddEvidence = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCase || !evTitle.trim()) return;
    setProError('');
    try {
      const created = await apiFetch<EvidenceRow>(`/api/pro/cases/${activeCase.id}/evidence`, {
        method: 'POST',
        body: JSON.stringify({
          markCode: evMark,
          title: evTitle,
          custodyStatus: evCustody,
          eEvidenceActReady: evElectronic,
        }),
      });
      setEvidence((prev) => [...prev, created]);
      setEvTitle('');
    } catch (err: unknown) {
      setProError(err instanceof Error ? err.message : 'Failed to add evidence item.');
    }
  };

  const handleAddWitness = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCase || !wName.trim() || !wFact.trim()) return;
    setProError('');
    try {
      const created = await apiFetch<WitnessRow>(`/api/pro/cases/${activeCase.id}/witnesses`, {
        method: 'POST',
        body: JSON.stringify({ fullName: wName, factToProve: wFact, cpc121Listed: true }),
      });
      setWitnesses((prev) => [...prev, created]);
      setWName('');
      setWFact('');
    } catch (err: unknown) {
      setProError(err instanceof Error ? err.message : 'Failed to add witness.');
    }
  };

  const handleRunAdvisorEngines = async () => {
    if (!activeCase) return;
    setAdvisorBusy(true);
    setProError('');
    try {
      const [p, j] = await Promise.all([
        apiFetch<typeof prescOut>('/api/pro/advisor/prescription', {
          method: 'POST',
          body: JSON.stringify({
            chamberCaseId: activeCase.id,
            category: prescType,
            accrualDate: advisorAccrualDate || activeCase.accrualDate || newAccrual,
            hrcslPausedDays: Number(hrcslDays) || 0,
            sec461NoticeDate,
          }),
        }),
        apiFetch<typeof jurisOut>('/api/pro/advisor/jurisdiction', {
          method: 'POST',
          body: JSON.stringify({
            chamberCaseId: activeCase.id,
            legalCategory: activeCase.legalCategory,
            claimValueLkr: activeCase.claimValueLkr,
            province,
            suingState,
            urgentInjunction,
            isLiquidClaim,
            isMuslimMatrimonial,
            isIpOrCompany,
          }),
        }),
      ]);
      setPrescOut(p);
      setJurisOut(j);
      await loadChamberData();
    } catch (err: unknown) {
      setProError(err instanceof Error ? err.message : 'Advisor engine audit failed.');
    } finally {
      setAdvisorBusy(false);
    }
  };

  const handleGenerateMemo = async () => {
    if (!activeCase) return;
    setAdvisorBusy(true);
    setProError('');
    try {
      const res = await apiFetch<{ memo: string }>('/api/pro/advisor/memo', {
        method: 'POST',
        body: JSON.stringify({
          language: lang,
          caseTitle: activeCase.caseTitle,
          legalCategory: activeCase.legalCategory,
          facts: chronologyNotes || activeCase.caseTitle,
          prescriptionSummary: prescOut
            ? `${prescOut.statuteRef} · Expiry ${prescOut.expiryDate} (${prescOut.daysRemaining} days remaining)`
            : 'Run Limitation Calculator',
          jurisdictionSummary: jurisOut
            ? `${jurisOut.forumName} · ${jurisOut.proceduralTrack} · ADR: ${jurisOut.adrGate}`
            : 'Pending Jurisdiction Audit',
        }),
      });
      setAdvisorMemo(res.memo);
    } catch (err: unknown) {
      setProError(err instanceof Error ? err.message : 'Unable to generate legal evaluation memo.');
    } finally {
      setAdvisorBusy(false);
    }
  };

  const handleRunBudget = async () => {
    if (!activeCase) return;
    setProError('');
    try {
      const res = await apiFetch<typeof budgetOut>('/api/pro/secretary/budget', {
        method: 'POST',
        body: JSON.stringify({
          claimValueLkr: activeCase.claimValueLkr,
          forumCode: activeCase.forumCode,
          defendantsCount: Number(defendantsCount) || 1,
          nonResidentPlaintiff: nonResident,
          substitutedServiceNeeded: subService,
        }),
      });
      setBudgetOut(res);
    } catch (err: unknown) {
      setProError(err instanceof Error ? err.message : 'Budget computation failed.');
    }
  };

  const activePhase3Spec = PHASE_3_SECTIONS.find((s) => s.code === phase3Code)!;

  const handleGeneratePleading = async () => {
    if (!activeCase) return;
    setSecBusy(true);
    setProError('');
    try {
      const saved = await apiFetch<PleadingRow>('/api/pro/secretary/pleading', {
        method: 'POST',
        body: JSON.stringify({
          chamberCaseId: activeCase.id,
          sectionCode: phase3Code,
          forumName: activePhase3Spec.forum,
          language: lang,
          title: `${activeCase.caseCode} - Section ${phase3Code} (${activePhase3Spec.forum})`,
          customInstructions: customPleadingPrompt || activePhase3Spec.defaultInstructions,
          checklistState: checklistChecked,
          stampDutyLkr: budgetOut?.stampDutyLkr || 0,
        }),
      });
      setPleadings((prev) => [saved, ...prev]);
    } catch (err: unknown) {
      setProError(err instanceof Error ? err.message : 'Failed to generate court pleading.');
    } finally {
      setSecBusy(false);
    }
  };

  const sidebarGroups: Array<{
    heading: string;
    items: Array<{ id: ProSection; label: string; icon: React.ReactNode }>;
  }> = [
    {
      heading: '01. Judicial Assistance (Ph. 1-3)',
      items: [
        { id: 'chamber', label: "01. Lawyer's Chamber", icon: <Briefcase className="h-4 w-4" /> },
        { id: 'advisor', label: "02. Legal Advisor", icon: <Scale className="h-4 w-4" /> },
        { id: 'secretary', label: '03. Digital Secretary', icon: <Gavel className="h-4 w-4" /> },
      ],
    },
    {
      heading: '02. AI Legal Plugins (EN/SI/TA)',
      items: [
        { id: 'rag-reader', label: 'RAG Doc Summarizer', icon: <FileSearch className="h-4 w-4" /> },
        { id: 'doc-generator', label: 'Document Generator', icon: <FileText className="h-4 w-4" /> },
        { id: 'doc-translator', label: 'Doc Translator', icon: <Languages className="h-4 w-4" /> },
        { id: 'phrase-translator', label: 'Legal Translator', icon: <Languages className="h-4 w-4" /> },
        { id: 'dictionary', label: 'Legal Dictionary', icon: <BookOpen className="h-4 w-4" /> },
      ],
    },
    {
      heading: '03. Free Library & Pulse',
      items: [
        { id: 'case-library', label: 'Cases (NLR/SLR/Other)', icon: <BookOpen className="h-4 w-4" /> },
        { id: 'statute-library', label: 'Statutes & Gazettes', icon: <ShieldCheck className="h-4 w-4" /> },
        { id: 'legal-news', label: 'News & Trending', icon: <Newspaper className="h-4 w-4" /> },
      ],
    },
  ];

  return (
    <div className="mx-auto flex max-w-[1440px] flex-col lg:flex-row">
      {/* Desktop 260px Chamber Sidebar (per 3_saas_dashboard.md) */}
      <aside className="w-full shrink-0 border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 p-4 lg:min-h-[calc(100vh-110px)] lg:w-[260px] lg:border-b-0 lg:border-r">
        <div className="mb-4">
          <div className="text-xs font-bold text-zinc-950 dark:text-white">{t.proTitle}</div>
          <div className="mt-0.5 font-mono text-[11px] text-zinc-500">
            Active Tier: LAWYER PRO
          </div>
        </div>

        <nav className="flex flex-wrap gap-1.5 lg:flex-col lg:space-y-4">
          {sidebarGroups.map((grp) => (
            <div key={grp.heading} className="w-full space-y-1">
              <div className="hidden px-2 text-[11px] font-semibold text-zinc-500 lg:block">
                {grp.heading}
              </div>
              <div className="flex flex-wrap gap-1 lg:flex-col">
                {grp.items.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSection(item.id)}
                    className={`flex min-h-[40px] items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium transition-colors whitespace-nowrap ${
                      section === item.id
                        ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950'
                        : 'text-zinc-700 hover:bg-zinc-200/70 dark:text-zinc-300 dark:hover:bg-zinc-900'
                    }`}
                  >
                    {item.icon}
                    <span>{item.label}</span>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </nav>
      </aside>

      {/* Main Workspace */}
      <main className="flex-1 space-y-6 p-4 pb-24 md:p-8">
        {proError && (
          <div className="rounded-lg border border-red-300 dark:border-red-900 bg-red-50 dark:bg-red-950/40 px-4 py-2.5 text-xs text-red-700 dark:text-red-300">
            {proError}
          </div>
        )}
        {proSuccess && (
          <div className="rounded-lg border border-emerald-300 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 px-4 py-2.5 text-xs text-emerald-700 dark:text-emerald-300">
            {proSuccess}
          </div>
        )}
        {/* Shared Active Chamber Case Bar for Phases 01-03 */}
        {(section === 'chamber' || section === 'advisor' || section === 'secretary') && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 p-4">
            <div className="text-xs">
              <span className="font-semibold text-zinc-950 dark:text-white">
                {activeCase ? `${activeCase.caseCode} - ${activeCase.caseTitle}` : 'No Active Matter Selected'}
              </span>
              {activeCase && (
                <div className="mt-0.5 font-mono text-[11px] text-zinc-500">
                  Forum: {activeCase.forumCode} · Claim: LKR {activeCase.claimValueLkr.toLocaleString()} · Expiry: {activeCase.prescriptionExpiryDate || 'Pending Audit'}
                </div>
              )}
            </div>
            {cases.length > 0 && (
              <select
                value={activeCaseId || ''}
                onChange={(e) => setActiveCaseId(Number(e.target.value))}
                className="rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-xs"
              >
                {cases.map((c) => (
                  <option key={c.id} value={c.id} className="text-zinc-900">
                    {c.caseCode}: {c.caseTitle}
                  </option>
                ))}
              </select>
            )}
          </div>
        )}

        {/* 01. DIGITAL LAWYER'S CHAMBER (PHASE 01 STEPS 1–4) */}
        {section === 'chamber' && (
          <div className="space-y-6">
            <form
              onSubmit={handleCreateCase}
              className="grid gap-3 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 md:grid-cols-7"
            >
              <div className="md:col-span-7 text-sm font-bold text-zinc-950 dark:text-white">
                Open New Chamber Brief (Phase 01 Onboarding)
              </div>
              <input
                type="text"
                value={newClient}
                onChange={(e) => setNewClient(e.target.value)}
                placeholder="Client Full Legal Name"
                className="rounded-lg border border-zinc-300 dark:border-zinc-700 bg-transparent px-3 py-2 text-xs"
              />
              <input
                type="text"
                value={newOpponent}
                onChange={(e) => setNewOpponent(e.target.value)}
                placeholder="Opponent / Respondent"
                className="rounded-lg border border-zinc-300 dark:border-zinc-700 bg-transparent px-3 py-2 text-xs"
              />
              <input
                type="text"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="Matter Title"
                className="rounded-lg border border-zinc-300 dark:border-zinc-700 bg-transparent px-3 py-2 text-xs"
              />
              <select
                value={newCat}
                onChange={(e) => setNewCat(e.target.value)}
                className="rounded-lg border border-zinc-300 dark:border-zinc-700 bg-transparent px-3 py-2 text-xs"
              >
                <option value="civil" className="text-zinc-900">Civil / Contract / Land</option>
                <option value="commercial_ip" className="text-zinc-900">Commercial / Company / IP</option>
                <option value="labour" className="text-zinc-900">Labour Tribunal / IDA</option>
                <option value="criminal" className="text-zinc-900">Criminal / Bail (MC/HC)</option>
                <option value="family" className="text-zinc-900">Family / Matrimonial</option>
                <option value="appellate" className="text-zinc-900">Appeal / Revision</option>
                <option value="writ" className="text-zinc-900">Writ (CA Art. 140 / PHC)</option>
                <option value="fr" className="text-zinc-900">Fundamental Rights (SC Art. 126)</option>
              </select>
              <input
                type="number"
                value={newClaimLkr}
                onChange={(e) => setNewClaimLkr(e.target.value)}
                placeholder="Claim LKR"
                className="rounded-lg border border-zinc-300 dark:border-zinc-700 bg-transparent px-3 py-2 font-mono text-xs"
              />
              <input
                type="date"
                value={newAccrual}
                onChange={(e) => setNewAccrual(e.target.value)}
                title="Cause of Action / Incident Date"
                className="rounded-lg border border-zinc-300 dark:border-zinc-700 bg-transparent px-3 py-2 font-mono text-xs"
              />
              <button
                type="submit"
                className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg bg-zinc-950 dark:bg-white px-4 py-2 text-xs font-semibold text-white dark:text-zinc-950"
              >
                <Plus className="h-4 w-4" /> Open File
              </button>
            </form>

            {activeCase && (
              <div className="grid gap-6 lg:grid-cols-2">
                {/* Steps 1-3: KYC, Ethical Clearance, Retainer & Attendance Note */}
                <div className="space-y-4 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 text-xs">
                  <h3 className="text-sm font-bold text-zinc-950 dark:text-white">
                    Steps 1-3: FTRA 2006 KYC, Conflict Audit, Attendance Note & Retainer
                  </h3>
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={conflictCleared}
                      onChange={(e) => setConflictCleared(e.target.checked)}
                    />
                    <span>Conflict of Interest Audit passed (SC Etiquette Rules 1988)</span>
                  </label>
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={prevCounselCleared}
                      onChange={(e) => setPrevCounselCleared(e.target.checked)}
                    />
                    <span>Previous Counsel No-Objection / Proxy Revocation & Fee Clearance verified</span>
                  </label>
                  <input
                    type="text"
                    value={kycNicOrBr}
                    onChange={(e) => setKycNicOrBr(e.target.value)}
                    placeholder="Verified NIC / Passport / eROC BR Number & Source of Funds"
                    className="w-full rounded-lg border border-zinc-300 dark:border-zinc-700 bg-transparent px-3 py-2"
                  />
                  <input
                    type="text"
                    value={kycPhoneEmail}
                    onChange={(e) => setKycPhoneEmail(e.target.value)}
                    placeholder="CPC s.27 Electronic Service Mobile & Email"
                    className="w-full rounded-lg border border-zinc-300 dark:border-zinc-700 bg-transparent px-3 py-2"
                  />
                  <select
                    value={retainerScope}
                    onChange={(e) => setRetainerScope(e.target.value)}
                    className="w-full rounded-lg border border-zinc-300 dark:border-zinc-700 bg-transparent px-3 py-2"
                  >
                    <option value="pre_action_only" className="text-zinc-900">Scope: Pre-Action Demand / Mediation Only (Anti-Champerty Fee)</option>
                    <option value="full_trial_excl_appeal" className="text-zinc-900">Scope: Full Trial Representation (Excluding Appellate Proceedings)</option>
                  </select>
                  <textarea
                    rows={4}
                    value={chronologyNotes}
                    onChange={(e) => setChronologyNotes(e.target.value)}
                    placeholder="Step 2 Attendance Note: Chronological date-by-date facts, common ground vs. triable issues, corporate resolution & adverse facts..."
                    className="w-full rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 p-3"
                  />
                  <button
                    type="button"
                    onClick={handleSaveChamberStep}
                    className="inline-flex min-h-[40px] items-center justify-center rounded-lg bg-zinc-950 dark:bg-white px-4 py-2 font-semibold text-white dark:text-zinc-950"
                  >
                    Save Chamber Intake & Attendance Note
                  </button>
                </div>

                {/* Step 4: Master Case Brief (Evidence Vault & CPC s.121 Witness Matrix) */}
                <div className="space-y-4 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 text-xs">
                  <h3 className="text-sm font-bold text-zinc-950 dark:text-white">
                    Step 4: Master Case Brief (P-1/D-1 Vault & CPC s.121 Witnesses)
                  </h3>
                  <form onSubmit={handleAddEvidence} className="grid grid-cols-12 gap-2">
                    <input
                      type="text"
                      value={evMark}
                      onChange={(e) => setEvMark(e.target.value)}
                      className="col-span-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-transparent px-2 py-1.5 font-mono"
                    />
                    <input
                      type="text"
                      value={evTitle}
                      onChange={(e) => setEvTitle(e.target.value)}
                      placeholder="Deed / Contract / Paththiru / IB Extract"
                      className="col-span-5 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-transparent px-2 py-1.5"
                    />
                    <select
                      value={evCustody}
                      onChange={(e) => setEvCustody(e.target.value)}
                      className="col-span-3 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-transparent px-2 py-1.5"
                    >
                      <option value="vault_original" className="text-zinc-900">Vault Original</option>
                      <option value="photocopy" className="text-zinc-900">Photocopy</option>
                      <option value="certified_copy_pending" className="text-zinc-900">Need Cert Copy</option>
                    </select>
                    <button
                      type="submit"
                      className="col-span-2 rounded-lg bg-zinc-950 dark:bg-white font-semibold text-white dark:text-zinc-950"
                    >
                      Add
                    </button>
                    <label className="col-span-12 flex items-center gap-2 text-[11px] text-zinc-500">
                      <input
                        type="checkbox"
                        checked={evElectronic}
                        onChange={(e) => setEvElectronic(e.target.checked)}
                      />
                      <span>Evidence (Special Provisions) Act No. 14 of 1995 Device Affidavit required</span>
                    </label>
                  </form>

                  <div className="max-h-36 space-y-1.5 overflow-y-auto">
                    {caseEv.map((ev) => (
                      <div
                        key={ev.id}
                        className="flex items-center justify-between rounded-lg bg-zinc-50 dark:bg-zinc-950 px-3 py-2"
                      >
                        <div>
                          <span className="font-mono font-bold">{ev.markCode}</span> · {ev.title} ·{' '}
                          <span className="text-zinc-500">{ev.custodyStatus}</span>
                        </div>
                        <button
                          type="button"
                          onClick={async () => {
                            await apiFetch(`/api/pro/cases/${activeCase.id}/evidence/${ev.id}`, {
                              method: 'DELETE',
                            });
                            setEvidence((prev) => prev.filter((x) => x.id !== ev.id));
                          }}
                          className="text-zinc-400 hover:text-red-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>

                  <form onSubmit={handleAddWitness} className="grid grid-cols-12 gap-2 border-t border-zinc-200 dark:border-zinc-800 pt-3">
                    <input
                      type="text"
                      value={wName}
                      onChange={(e) => setWName(e.target.value)}
                      placeholder="Witness Full Name (CPC s.121)"
                      className="col-span-5 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-transparent px-2 py-1.5"
                    />
                    <input
                      type="text"
                      value={wFact}
                      onChange={(e) => setWFact(e.target.value)}
                      placeholder="Exact Material Fact to Prove"
                      className="col-span-5 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-transparent px-2 py-1.5"
                    />
                    <button
                      type="submit"
                      className="col-span-2 rounded-lg bg-zinc-950 dark:bg-white font-semibold text-white dark:text-zinc-950"
                    >
                      +Wit
                    </button>
                  </form>
                  <div className="max-h-28 space-y-1 overflow-y-auto">
                    {caseWit.map((w) => (
                      <div
                        key={w.id}
                        className="flex items-center justify-between rounded-lg bg-zinc-50 dark:bg-zinc-950 px-3 py-1.5"
                      >
                        <span>
                          <strong>{w.fullName}</strong> - {w.factToProve}
                        </span>
                        <button
                          type="button"
                          onClick={async () => {
                            await apiFetch(`/api/pro/cases/${activeCase.id}/witnesses/${w.id}`, {
                              method: 'DELETE',
                            });
                            setWitnesses((prev) => prev.filter((x) => x.id !== w.id));
                          }}
                          className="text-zinc-400 hover:text-red-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* 02. DIGITAL LAWYER'S ADVISOR (PHASE 1 STEP 5-6 & PHASE 2 STEPS 1-6) */}
        {section === 'advisor' && !activeCase && (
          <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-8 text-center text-xs text-zinc-500">
            Open or select a Chamber Brief in <strong>01. Lawyer&apos;s Chamber</strong> first to run Python Cap. 68 Prescription, 3D Jurisdiction &amp; Legal Opinion Memo engines.
          </div>
        )}
        {section === 'advisor' && activeCase && (
          <div className="space-y-6">
            <div className="grid gap-6 lg:grid-cols-2">
              <div className="space-y-3 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 text-xs">
                <h3 className="flex items-center gap-2 text-sm font-bold text-zinc-950 dark:text-white">
                  <CalendarClock className="h-4 w-4" /> Python 3.11 Prescription Cap. 68, Art. 126 &amp; 3D Jurisdiction Audit
                </h3>
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={prescType}
                    onChange={(e) => setPrescType(e.target.value)}
                    className="rounded-lg border border-zinc-300 dark:border-zinc-700 bg-transparent px-3 py-2"
                  >
                    <option value="land_mortgage" className="text-zinc-900">Land / Mortgage (10 yrs Cap.68)</option>
                    <option value="written_contract" className="text-zinc-900">Written Contract (6 yrs s.6)</option>
                    <option value="unwritten_debt" className="text-zinc-900">Unwritten Debt (3 yrs s.7)</option>
                    <option value="delict_tort" className="text-zinc-900">Delict / Tort (2 yrs s.9)</option>
                    <option value="fundamental_rights" className="text-zinc-900">SC Fundamental Rights (1 Month)</option>
                    <option value="labour_tribunal" className="text-zinc-900">Labour Tribunal (6 Months)</option>
                    <option value="civil_appeal_notice" className="text-zinc-900">Civil Notice of Appeal (14 Days)</option>
                  </select>
                  <input
                    type="text"
                    value={province}
                    onChange={(e) => setProvince(e.target.value)}
                    placeholder="Province (Example: Western)"
                    className="rounded-lg border border-zinc-300 dark:border-zinc-700 bg-transparent px-3 py-2"
                  />
                  <label className="space-y-1">
                    <span className="block text-[11px] text-zinc-500">Accrual / Incident Date</span>
                    <input
                      type="date"
                      value={advisorAccrualDate}
                      onChange={(e) => setAdvisorAccrualDate(e.target.value)}
                      className="w-full rounded-lg border border-zinc-300 dark:border-zinc-700 bg-transparent px-3 py-2"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="block text-[11px] text-zinc-500">HRCSL s.13(1) Paused Days</span>
                    <input
                      type="number"
                      min={0}
                      value={hrcslDays}
                      onChange={(e) => setHrcslDays(e.target.value)}
                      placeholder="0"
                      className="w-full rounded-lg border border-zinc-300 dark:border-zinc-700 bg-transparent px-3 py-2"
                    />
                  </label>
                  <label className="col-span-2 space-y-1">
                    <span className="block text-[11px] text-zinc-500">CPC s.461 Written State Notice Delivery Date (Optional)</span>
                    <input
                      type="date"
                      value={sec461NoticeDate}
                      onChange={(e) => setSec461NoticeDate(e.target.value)}
                      className="w-full rounded-lg border border-zinc-300 dark:border-zinc-700 bg-transparent px-3 py-2"
                    />
                  </label>
                </div>
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <label className="flex items-center gap-2">
                    <input type="checkbox" checked={suingState} onChange={(e) => setSuingState(e.target.checked)} />
                    <span>Suing State / AG (CPC s.461)</span>
                  </label>
                  <label className="flex items-center gap-2">
                    <input type="checkbox" checked={urgentInjunction} onChange={(e) => setUrgentInjunction(e.target.checked)} />
                    <span>Ex-Parte Enjoining Order</span>
                  </label>
                  <label className="flex items-center gap-2">
                    <input type="checkbox" checked={isLiquidClaim} onChange={(e) => setIsLiquidClaim(e.target.checked)} />
                    <span>Ch. LIII Liquid Claim</span>
                  </label>
                  <label className="flex items-center gap-2">
                    <input type="checkbox" checked={isIpOrCompany} onChange={(e) => setIsIpOrCompany(e.target.checked)} />
                    <span>Company Law / IP Act</span>
                  </label>
                  <label className="flex items-center gap-2 col-span-2">
                    <input type="checkbox" checked={isMuslimMatrimonial} onChange={(e) => setIsMuslimMatrimonial(e.target.checked)} />
                    <span>Muslim Matrimonial Cause (MMDA Quazi Screen)</span>
                  </label>
                </div>

                <div className="flex flex-wrap gap-2 pt-2">
                  <button
                    type="button"
                    disabled={advisorBusy}
                    onClick={handleRunAdvisorEngines}
                    className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-zinc-950 dark:bg-white px-4 py-2 font-semibold text-white dark:text-zinc-950"
                  >
                    <Calculator className="h-4 w-4" /> Run Deterministic Engines
                  </button>
                  <button
                    type="button"
                    disabled={advisorBusy}
                    onClick={handleGenerateMemo}
                    className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-zinc-300 dark:border-zinc-700 px-4 py-2 font-semibold"
                  >
                    <FileText className="h-4 w-4" /> Draft 6-Part Legal Opinion
                  </button>
                </div>
              </div>

              <div className="space-y-4 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 text-xs">
                <h3 className="text-sm font-bold text-zinc-950 dark:text-white">
                  Diagnostic Output (Limitation, ADR Gate & Forum Routing)
                </h3>
                {prescOut && (
                  <div className="rounded-xl bg-zinc-50 dark:bg-zinc-950 p-3 space-y-1">
                    <div className="font-mono font-bold">
                      {prescOut.statuteRef} · Expiry: {prescOut.expiryDate} ({prescOut.daysRemaining}d remaining · {prescOut.status.toUpperCase()})
                    </div>
                    {prescOut.sec461EarliestFilingDate && (
                      <div className="font-mono text-amber-700 dark:text-amber-400">
                        CPC s.461 Earliest Lawful Filing Date (Full Calendar Month): {prescOut.sec461EarliestFilingDate}
                      </div>
                    )}
                  </div>
                )}
                {jurisOut && (
                  <div className="space-y-2 rounded-xl bg-zinc-50 dark:bg-zinc-950 p-3">
                    <div className="font-bold text-zinc-950 dark:text-white">
                      {jurisOut.forumName} ({jurisOut.forumCode})
                    </div>
                    <div>Track: {jurisOut.proceduralTrack}</div>
                    <div>ADR Screening: {jurisOut.adrGate}</div>
                    <ul className="list-disc pl-4 space-y-1 text-zinc-600 dark:text-zinc-300">
                      {jurisOut.mandatoryChecks.map((m, i) => (
                        <li key={i}>{m}</li>
                      ))}
                      {jurisOut.warnings.map((w, i) => (
                        <li key={`w-${i}`} className="text-amber-700 dark:text-amber-400">
                          {w}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {advisorMemo && (
                  <div className="space-y-2">
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() =>
                          downloadOfficialDocumentPdf({
                            fileName: `${activeCase.caseCode}-legal-opinion.pdf`,
                            heading: `Legal Evaluation & Opinion - ${activeCase.caseTitle}`,
                            subHeading: `Ref: ${activeCase.caseCode} - ${activeCase.forumCode}`,
                            refCode: activeCase.caseCode,
                            content: advisorMemo,
                          })
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 dark:border-zinc-700 px-3 py-1.5 text-[11px] font-semibold hover:bg-zinc-100 dark:hover:bg-zinc-800"
                      >
                        <Download className="h-3.5 w-3.5" />
                        <span>Download Official Opinion</span>
                      </button>
                    </div>
                    <StructuredDocumentView
                      text={advisorMemo}
                      className="max-h-64 overflow-y-auto"
                    />
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* 03. DIGITAL SECRETARY (PHASE 2 STEP 7 BUDGET + PHASE 3 SECTIONS A-H) */}
        {section === 'secretary' && !activeCase && (
          <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-8 text-center text-xs text-zinc-500">
            Open or select a Chamber Brief in <strong>01. Lawyer&apos;s Chamber</strong> first to compute Stamp Duty budgets and draft Phase 03 Sections A-H court pleadings.
          </div>
        )}
        {section === 'secretary' && activeCase && (
          <div className="space-y-6">
            <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 text-xs space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="text-sm font-bold text-zinc-950 dark:text-white">
                  Phase 2 Step 7: Stamp Duty (Act 43 of 1982), Fiscal Batta & Security Budget
                </h3>
                <button
                  type="button"
                  onClick={handleRunBudget}
                  className="rounded-lg bg-zinc-950 dark:bg-white px-4 py-2 font-semibold text-white dark:text-zinc-950"
                >
                  Compute Litigation Budget
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-4">
                <label className="flex items-center gap-2">
                  <span>Defendants:</span>
                  <input
                    type="number"
                    min={1}
                    value={defendantsCount}
                    onChange={(e) => setDefendantsCount(e.target.value)}
                    className="w-16 rounded border border-zinc-300 dark:border-zinc-700 bg-transparent px-2 py-1 font-mono"
                  />
                </label>
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={nonResident} onChange={(e) => setNonResident(e.target.checked)} />
                  <span>Non-Resident Plaintiff (CPC s.416 Security)</span>
                </label>
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={subService} onChange={(e) => setSubService(e.target.checked)} />
                  <span>CPC s.60 Substituted Service (SI/TA/EN Ads)</span>
                </label>
              </div>
              {budgetOut && (
                <div className="rounded-xl bg-zinc-50 dark:bg-zinc-950 p-3 font-mono tabular-nums space-y-1">
                  <div>
                    Stamp Duty: LKR {budgetOut.stampDutyLkr.toLocaleString()} · Fiscal Batta: LKR {budgetOut.fiscalBattaLkr.toLocaleString()} · Total Estimated: LKR {budgetOut.totalEstimatedDisbursementLkr.toLocaleString()}
                  </div>
                  <div className="font-sans text-[11px] text-zinc-500">{budgetOut.tenDocumentCapRule}</div>
                </div>
              )}
            </div>

            <div className="grid gap-6 lg:grid-cols-12">
              <div className="space-y-4 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 lg:col-span-5">
                <h3 className="text-sm font-bold text-zinc-950 dark:text-white">
                  Phase 03 Initial Pleading & Checklist Track (Sections A-H)
                </h3>
                <div className="grid grid-cols-4 gap-1.5">
                  {PHASE_3_SECTIONS.map((s) => (
                    <button
                      key={s.code}
                      type="button"
                      onClick={() => setPhase3Code(s.code)}
                      className={`rounded-lg py-2 font-mono text-xs font-bold ${
                        phase3Code === s.code
                          ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950'
                          : 'border border-zinc-300 dark:border-zinc-700'
                      }`}
                    >
                      Sec. {s.code}
                    </button>
                  ))}
                </div>
                <div className="text-xs">
                  <div className="font-bold text-zinc-950 dark:text-white">
                    {lang === 'si'
                      ? activePhase3Spec.titleSi
                      : lang === 'ta'
                      ? activePhase3Spec.titleTa
                      : activePhase3Spec.titleEn}
                  </div>
                  <div className="mt-1 font-mono text-[11px] text-zinc-500">
                    {activePhase3Spec.governingStatutes}
                  </div>
                </div>

                <div className="space-y-2 border-t border-zinc-200 dark:border-zinc-800 pt-3 text-xs">
                  {activePhase3Spec.checklist.map((item, i) => {
                    const key = `${phase3Code}-${i}`;
                    return (
                      <label key={key} className="flex items-start gap-2">
                        <input
                          type="checkbox"
                          checked={Boolean(checklistChecked[key])}
                          onChange={(e) =>
                            setChecklistChecked((prev) => ({ ...prev, [key]: e.target.checked }))
                          }
                          className="mt-1"
                        />
                        <span>{item}</span>
                      </label>
                    );
                  })}
                </div>

                <textarea
                  rows={3}
                  value={customPleadingPrompt}
                  onChange={(e) => setCustomPleadingPrompt(e.target.value)}
                  placeholder={activePhase3Spec.defaultInstructions}
                  className="w-full rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 p-3 text-xs"
                />
                <button
                  type="button"
                  disabled={secBusy}
                  onClick={handleGeneratePleading}
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-zinc-950 dark:bg-white px-4 py-2 text-xs font-semibold text-white dark:text-zinc-950"
                >
                  <CheckSquare className="h-4 w-4" />
                  {secBusy ? 'Drafting Initial Court Bundle...' : `Draft Section ${phase3Code} Court Pleading`}
                </button>
              </div>

              <div className="space-y-4 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 lg:col-span-7">
                <h3 className="text-sm font-bold text-zinc-950 dark:text-white">
                  Saved Court Pleadings & Registry Drafts ({casePleadings.length})
                </h3>
                {casePleadings.length === 0 ? (
                  <p className="py-12 text-center text-xs text-zinc-500">
                    Select any Phase 03 Section (A-H), check off registry items, and generate your court-ready pleading in English, Sinhala, or Tamil.
                  </p>
                ) : (
                  casePleadings.map((p) => (
                    <div
                      key={p.id}
                      className="space-y-2 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 p-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
                        <span>{p.title}</span>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-zinc-500">{p.language.toUpperCase()}</span>
                          <button
                            type="button"
                            onClick={() =>
                              downloadOfficialDocumentPdf({
                                fileName: `${activeCase.caseCode}-section-${p.sectionCode}.pdf`,
                                heading: p.title,
                                subHeading: `${p.forumName} - Ref: ${activeCase.caseCode}`,
                                refCode: activeCase.caseCode,
                                content: p.content,
                              })
                            }
                            className="inline-flex items-center gap-1 rounded border border-zinc-300 dark:border-zinc-700 px-2.5 py-1 text-[11px] font-semibold hover:bg-zinc-100 dark:hover:bg-zinc-800"
                          >
                            <Download className="h-3 w-3" />
                            <span>Official PDF</span>
                          </button>
                        </div>
                      </div>
                      <StructuredDocumentView
                        text={p.content}
                        className="max-h-72 overflow-y-auto bg-white dark:bg-zinc-900"
                      />
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {/* AI PLUGINS, FREE LIBRARY & LEGAL NEWS */}
        {section !== 'chamber' && section !== 'advisor' && section !== 'secretary' && (
          <ProPluginsAndLibrary activeTab={section} />
        )}
      </main>
    </div>
  );
};

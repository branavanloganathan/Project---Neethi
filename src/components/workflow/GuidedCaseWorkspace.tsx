import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileText,
  FolderOpen,
  Gavel,
  Lock,
  Plus,
  ShieldCheck,
} from 'lucide-react';
import { downloadOfficialDocumentPdf } from '../../lib/pdf';
import { SRI_LANKA_DISTRICTS } from '../../lib/pricing-and-districts';
import { WORKFLOW_UI_LABELS } from '../../lib/workflow/i18n-workflow';
import { PHASE_1_DEF } from '../../lib/workflow/steps/phase1';
import { PHASE_2_DEF } from '../../lib/workflow/steps/phase2';
import { PHASE_3_DEF } from '../../lib/workflow/steps/phase3';
import { PHASE_4_DEF } from '../../lib/workflow/steps/phase4';
import { PHASE_5_DEF } from '../../lib/workflow/steps/phase5';
import { PHASE_6_DEF } from '../../lib/workflow/steps/phase6';
import { PHASE_7_DEF } from '../../lib/workflow/steps/phase7';
import { PHASE_8_DEF } from '../../lib/workflow/steps/phase8';
import { PhaseDefinition, StepStatus, WorkflowLang, tText } from '../../lib/workflow/types';
import { StepRunner, StepSavePayload } from './StepRunner';

const ALL_PHASES: PhaseDefinition[] = [
  PHASE_1_DEF,
  PHASE_2_DEF,
  PHASE_3_DEF,
  PHASE_4_DEF,
  PHASE_5_DEF,
  PHASE_6_DEF,
  PHASE_7_DEF,
  PHASE_8_DEF,
];

interface WorkflowCaseRow {
  id: number;
  caseCode: string;
  caseTitle: string;
  clientName: string;
  opponentName: string;
  legalCategory: string;
  claimValueLkr: number;
  currentPhase: number;
  currentStep: number;
  forumCode?: string | null;
  dataJson?: { district?: string } | null;
}

interface WorkflowStepRow {
  id: number;
  chamberCaseId: number;
  phaseNumber: number;
  stepNumber: number;
  stepKey: string;
  status: StepStatus;
  formDataJson: Record<string, unknown>;
  validationFlagsJson: Record<string, boolean>;
  otpVerifiedJson: Record<string, boolean>;
}

interface WorkflowDocRow {
  id: number;
  chamberCaseId: number;
  phaseNumber: number;
  stepNumber: number;
  docType: string;
  language: string;
  title: string;
  contentText: string;
  reviewStatus: string;
  createdAt: string;
}

interface GuidedCaseWorkspaceProps {
  language: WorkflowLang;
  getAuthHeaders: () => Promise<Record<string, string>>;
  requestedPhase?: number | null;
  requestedCaseId?: number | null;
  onClearNavigationRequest?: () => void;
  onOpenSimulation?: (caseId: number | null) => void;
  onOpenAdr?: () => void;
}

export const GuidedCaseWorkspace: React.FC<GuidedCaseWorkspaceProps> = ({
  language,
  getAuthHeaders,
  requestedPhase = null,
  requestedCaseId = null,
  onClearNavigationRequest,
  onOpenSimulation,
  onOpenAdr,
}) => {
  const ui = WORKFLOW_UI_LABELS[language];

  const [cases, setCases] = useState<WorkflowCaseRow[]>([]);
  const [stepRows, setStepRows] = useState<WorkflowStepRow[]>([]);
  const [documents, setDocuments] = useState<WorkflowDocRow[]>([]);
  const [selectedCaseId, setSelectedCaseId] = useState<number | null>(null);
  const [activePhaseNumber, setActivePhaseNumber] = useState<number>(1);
  const [activeStepNumber, setActiveStepNumber] = useState<number>(1);
  const [headersCache, setHeadersCache] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState<boolean>(true);
  const [bannerError, setBannerError] = useState<string>('');
  const [navNotice, setNavNotice] = useState<string>('');

  // New Case Modal / Drawer
  const [showNewCaseForm, setShowNewCaseForm] = useState<boolean>(false);
  const [newTitle, setNewTitle] = useState<string>('');
  const [newClient, setNewClient] = useState<string>('');
  const [newOpponent, setNewOpponent] = useState<string>('');
  const [newCategory, setNewCategory] = useState<string>('civil');
  const [newClaimLkr, setNewClaimLkr] = useState<string>('0');
  const [newDistrict, setNewDistrict] = useState<string>('Colombo');
  const [creatingCase, setCreatingCase] = useState<boolean>(false);

  const loadWorkflowData = useCallback(async () => {
    setLoading(true);
    setBannerError('');
    try {
      const h = await getAuthHeaders();
      setHeadersCache(h);
      const res = await fetch('/api/pro/workflow/cases', { headers: h, credentials: 'include' });
      const data = (await res.json()) as {
        cases?: WorkflowCaseRow[];
        stepData?: WorkflowStepRow[];
        documents?: WorkflowDocRow[];
        error?: string;
      };
      if (!res.ok) throw new Error(data.error || 'Could not load guided litigation files.');
      const list = data.cases || [];
      setCases(list);
      setStepRows(data.stepData || []);
      setDocuments(data.documents || []);
      if (list.length > 0) {
        setSelectedCaseId((prev) => {
          if (requestedCaseId && list.some((c) => c.id === requestedCaseId)) {
            return requestedCaseId;
          }
          if (prev && list.some((c) => c.id === prev)) return prev;
          return list[0].id;
        });
      }
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : 'Failed to load Guided Case Workspace.');
    } finally {
      setLoading(false);
    }
  }, [getAuthHeaders, requestedCaseId]);

  useEffect(() => {
    void loadWorkflowData();
  }, [loadWorkflowData]);

  const selectedCase = useMemo(
    () => cases.find((c) => c.id === selectedCaseId) || null,
    [cases, selectedCaseId]
  );

  const caseStepStates = useMemo(() => {
    const map: Record<string, StepSavePayload> = {};
    if (!selectedCaseId) return map;
    for (const row of stepRows) {
      if (row.chamberCaseId === selectedCaseId) {
        map[`${row.phaseNumber}.${row.stepNumber}`] = {
          phaseNumber: row.phaseNumber,
          stepNumber: row.stepNumber,
          stepKey: row.stepKey,
          status: row.status,
          formDataJson: row.formDataJson || {},
          validationFlagsJson: row.validationFlagsJson || {},
          otpVerifiedJson: row.otpVerifiedJson || {},
        };
      }
    }
    return map;
  }, [stepRows, selectedCaseId]);

  const allStepData = useMemo(() => {
    const map: Record<string, Record<string, unknown>> = {};
    for (const [k, v] of Object.entries(caseStepStates)) {
      map[k] = v.formDataJson || {};
    }
    return map;
  }, [caseStepStates]);

  const caseDocuments = useMemo(
    () => documents.filter((d) => d.chamberCaseId === selectedCaseId),
    [documents, selectedCaseId]
  );

  const isPhaseComplete = useCallback(
    (phaseNumber: number) => {
      const def = ALL_PHASES.find((p) => p.phaseNumber === phaseNumber);
      if (!def) return false;
      return def.steps.every(
        (s) => caseStepStates[`${phaseNumber}.${s.stepNumber}`]?.status === 'verified'
      );
    },
    [caseStepStates]
  );

  const isPhaseUnlocked = useCallback(
    (phaseNumber: number) => {
      if (phaseNumber <= 1) return true;
      for (let p = 1; p < phaseNumber; p += 1) {
        if (!isPhaseComplete(p)) return false;
      }
      return true;
    },
    [isPhaseComplete]
  );

  // Handle cross-desk navigation requests (from ADR Desk or Courtroom Simulation)
  useEffect(() => {
    if (loading) return;
    if (!requestedPhase && !requestedCaseId) return;
    if (requestedCaseId && cases.some((c) => c.id === requestedCaseId)) {
      setSelectedCaseId(requestedCaseId);
    }
    if (requestedPhase && requestedPhase >= 1 && requestedPhase <= 8) {
      if (isPhaseUnlocked(requestedPhase)) {
        setActivePhaseNumber(requestedPhase);
        setActiveStepNumber(1);
        setNavNotice('');
      } else {
        setNavNotice(
          `Phase ${requestedPhase} is currently locked until every preceding phase step is verified for this case file.`
        );
      }
    }
    if (onClearNavigationRequest) {
      onClearNavigationRequest();
    }
  }, [loading, requestedPhase, requestedCaseId, cases, isPhaseUnlocked, onClearNavigationRequest]);

  const activePhase = useMemo(
    () => ALL_PHASES.find((p) => p.phaseNumber === activePhaseNumber) || ALL_PHASES[0],
    [activePhaseNumber]
  );

  const handleCreateCase = async (e: React.FormEvent) => {
    e.preventDefault();
    setBannerError('');
    setCreatingCase(true);
    try {
      const h = await getAuthHeaders();
      setHeadersCache(h);
      const res = await fetch('/api/pro/workflow/cases', {
        method: 'POST',
        headers: { ...h, 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          caseTitle: newTitle.trim(),
          clientName: newClient.trim(),
          opponentName: newOpponent.trim() || 'Respondent / Defendant',
          legalCategory: newCategory,
          claimValueLkr: Number(newClaimLkr) || 0,
          district: newDistrict,
        }),
      });
      const created = (await res.json()) as WorkflowCaseRow & { error?: string };
      if (!res.ok) throw new Error(created.error || 'Could not open case file.');
      setCases((prev) => [created, ...prev]);
      setSelectedCaseId(created.id);
      setActivePhaseNumber(1);
      setActiveStepNumber(1);
      setShowNewCaseForm(false);
      setNewTitle('');
      setNewClient('');
      setNewOpponent('');
      setNewClaimLkr('0');
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : 'Failed to open case file.');
    } finally {
      setCreatingCase(false);
    }
  };

  const handleSaveStep = async (payload: StepSavePayload) => {
    if (!selectedCase) return;
    const h = await getAuthHeaders();
    setHeadersCache(h);
    const res = await fetch(
      `/api/pro/workflow/cases/${selectedCase.id}/steps/${payload.phaseNumber}/${payload.stepNumber}`,
      {
        method: 'PUT',
        headers: { ...h, 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(payload),
      }
    );
    const saved = (await res.json()) as WorkflowStepRow & { error?: string };
    if (!res.ok) throw new Error(saved.error || 'Failed to save step.');
    setStepRows((prev) => {
      const idx = prev.findIndex(
        (r) =>
          r.chamberCaseId === selectedCase.id &&
          r.phaseNumber === payload.phaseNumber &&
          r.stepNumber === payload.stepNumber
      );
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = saved;
        return copy;
      }
      return [...prev, saved];
    });
  };

  const handleSaveDocument = async (doc: {
    phaseNumber: number;
    stepNumber: number;
    docType: string;
    language: WorkflowLang;
    title: string;
    contentText: string;
  }) => {
    if (!selectedCase) return;
    const h = await getAuthHeaders();
    setHeadersCache(h);
    const res = await fetch(`/api/pro/workflow/cases/${selectedCase.id}/documents`, {
      method: 'POST',
      headers: { ...h, 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify(doc),
    });
    const createdDoc = (await res.json()) as WorkflowDocRow & { error?: string };
    if (!res.ok) throw new Error(createdDoc.error || 'Failed to save document.');
    setDocuments((prev) => [createdDoc, ...prev]);
  };

  const handlePhaseSelect = (pNum: number) => {
    if (!isPhaseUnlocked(pNum)) {
      setNavNotice(
        `Phase ${pNum} is locked until all steps in Phase ${pNum - 1} are marked Verified.`
      );
      return;
    }
    setNavNotice('');
    setActivePhaseNumber(pNum);
    setActiveStepNumber(1);
  };

  const handleStepVerifiedAdvance = (nextStepNumber: number | null) => {
    if (nextStepNumber !== null) {
      setActiveStepNumber(nextStepNumber);
      return;
    }
    // Completed last step of the phase - advance to next phase if within 1-8
    if (activePhaseNumber < 8) {
      const nextPhase = activePhaseNumber + 1;
      setActivePhaseNumber(nextPhase);
      setActiveStepNumber(1);
    }
  };

  const handleTriggerExternalAction = (actionId: string) => {
    if (actionId === 'open_adr') {
      onOpenAdr?.();
    } else if (actionId === 'enter_sim') {
      onOpenSimulation?.(selectedCase?.id || null);
    }
  };

  return (
    <div className="space-y-4">
      {/* CASE FILE TOOLBAR */}
      <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 text-xs font-bold text-zinc-950 dark:text-white">
            <FolderOpen className="h-4 w-4" />
            <span>Guided Litigation Case File</span>
          </div>

          {cases.length > 0 && (
            <select
              value={selectedCaseId || ''}
              onChange={(e) => {
                setSelectedCaseId(Number(e.target.value));
                setActivePhaseNumber(1);
                setActiveStepNumber(1);
                setNavNotice('');
              }}
              className="min-h-[40px] rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-1.5 text-xs font-medium"
            >
              {cases.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.caseCode} - {c.caseTitle} ({c.clientName} vs {c.opponentName})
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {selectedCase && (
            <button
              type="button"
              onClick={() => onOpenSimulation?.(selectedCase.id)}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-zinc-300 dark:border-zinc-700 px-3 py-1.5 text-xs font-semibold hover:bg-zinc-100 dark:hover:bg-zinc-800"
            >
              <Gavel className="h-3.5 w-3.5" />
              <span>Courtroom Simulation</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowNewCaseForm((prev) => !prev)}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-zinc-950 dark:bg-white px-3.5 py-1.5 text-xs font-semibold text-white dark:text-zinc-950 hover:opacity-90"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>{showNewCaseForm ? 'Cancel' : 'Open New Case File'}</span>
          </button>
        </div>
      </div>

      {/* NEW CASE INTAKE DRAWER */}
      {showNewCaseForm && (
        <form
          onSubmit={handleCreateCase}
          className="rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 p-4 space-y-3"
        >
          <div className="text-xs font-bold uppercase tracking-wider text-zinc-500">
            New Sri Lankan Litigation Matter (PDPA Act No. 9 of 2022)
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <input
              type="text"
              required
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Matter Title (Example: Breach of Commercial Supply Contract)"
              className="min-h-[42px] rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-xs"
            />
            <input
              type="text"
              required
              value={newClient}
              onChange={(e) => setNewClient(e.target.value)}
              placeholder="Client / Instructing Party Full Name"
              className="min-h-[42px] rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-xs"
            />
            <input
              type="text"
              value={newOpponent}
              onChange={(e) => setNewOpponent(e.target.value)}
              placeholder="Opposing Party / Respondent"
              className="min-h-[42px] rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-xs"
            />
            <select
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value)}
              className="min-h-[42px] rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-xs"
            >
              <option value="civil">Civil / Contract / Property</option>
              <option value="commercial">Commercial / High Court</option>
              <option value="criminal">Criminal / Bail / Magistrate / HC</option>
              <option value="family">Family / Maintenance / Divorce</option>
              <option value="labour">Labour Tribunal / Industrial</option>
              <option value="constitutional">Fundamental Rights / Writ</option>
            </select>
            <input
              type="number"
              min="0"
              value={newClaimLkr}
              onChange={(e) => setNewClaimLkr(e.target.value)}
              placeholder="Claim Value (LKR)"
              className="min-h-[42px] rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-xs"
            />
            <select
              value={newDistrict}
              onChange={(e) => setNewDistrict(e.target.value)}
              className="min-h-[42px] rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-xs"
            >
              {SRI_LANKA_DISTRICTS.map((d) => (
                <option key={d.nameEn} value={d.nameEn}>
                  {d.nameEn}
                </option>
              ))}
            </select>
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={creatingCase}
              className="min-h-[42px] rounded-lg bg-zinc-950 dark:bg-white px-5 py-2 text-xs font-semibold text-white dark:text-zinc-950 disabled:opacity-60"
            >
              {creatingCase ? 'Opening File...' : 'Create Case File & Begin Phase 1'}
            </button>
          </div>
        </form>
      )}

      {bannerError && (
        <div className="rounded-xl border border-red-300 dark:border-red-900/70 bg-red-50 dark:bg-red-950/30 p-3 text-xs text-red-700 dark:text-red-300 flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{bannerError}</span>
        </div>
      )}

      {navNotice && (
        <div className="rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 p-3 text-xs text-amber-800 dark:text-amber-200 flex items-center gap-2">
          <Lock className="h-4 w-4 shrink-0" />
          <span>{navNotice}</span>
        </div>
      )}

      {loading ? (
        <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-8 text-center text-xs text-zinc-500">
          Loading Guided Case Workspace (Phases 1-8)...
        </div>
      ) : !selectedCase ? (
        <div className="rounded-xl border border-dashed border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 p-8 text-center space-y-3">
          <p className="text-sm font-bold text-zinc-950 dark:text-white">
            No guided case files opened yet
          </p>
          <p className="text-xs text-zinc-500 max-w-lg mx-auto">
            Open your first Sri Lankan litigation file to walk step by step through Client Intake, Prescription Audit, Court & Forum Selection, Pleadings, Trial, Judgment, Appeals, and Enforcement.
          </p>
          <button
            type="button"
            onClick={() => setShowNewCaseForm(true)}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-zinc-950 dark:bg-white px-5 py-2.5 text-xs font-semibold text-white dark:text-zinc-950"
          >
            <Plus className="h-4 w-4" />
            <span>Open New Case File</span>
          </button>
        </div>
      ) : (
        <>
          {/* PHASE 1-8 HORIZONTAL LOCKED TAB BAR */}
          <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-2.5 overflow-x-auto">
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-1.5 min-w-[680px]">
              {ALL_PHASES.map((phase) => {
                const unlocked = isPhaseUnlocked(phase.phaseNumber);
                const complete = isPhaseComplete(phase.phaseNumber);
                const verifiedCount = phase.steps.filter(
                  (s) => caseStepStates[`${phase.phaseNumber}.${s.stepNumber}`]?.status === 'verified'
                ).length;
                const active = activePhaseNumber === phase.phaseNumber;

                return (
                  <button
                    key={phase.phaseNumber}
                    type="button"
                    onClick={() => handlePhaseSelect(phase.phaseNumber)}
                    className={`rounded-lg border p-2 text-left transition-colors ${
                      active
                        ? 'border-zinc-950 bg-zinc-950 text-white dark:border-white dark:bg-white dark:text-zinc-950'
                        : unlocked
                        ? 'border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                        : 'border-zinc-200/70 dark:border-zinc-800/70 bg-zinc-100/70 dark:bg-zinc-950/60 text-zinc-400 cursor-not-allowed'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[10px] font-mono">
                      <span>PHASE {phase.phaseNumber}</span>
                      {complete ? (
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                      ) : !unlocked ? (
                        <Lock className="h-3.5 w-3.5 opacity-70" />
                      ) : (
                        <span>
                          {verifiedCount}/{phase.steps.length}
                        </span>
                      )}
                    </div>
                    <div className="mt-1 text-[11px] font-bold line-clamp-2 leading-tight">
                      {tText(phase.title, language).replace(/^Phase \d+\s*-\s*/i, '')}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* ACTIVE PHASE HEADER */}
          <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-4 py-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 className="text-sm font-bold text-zinc-950 dark:text-white">
                {tText(activePhase.title, language)}
              </h4>
              <p className="text-xs text-zinc-500 mt-0.5">
                {tText(activePhase.description, language)}
              </p>
            </div>
            <div className="flex items-center gap-2 text-[11px] font-mono text-zinc-500">
              <ShieldCheck className="h-4 w-4 text-emerald-600" />
              <span>
                {selectedCase.caseCode} - {selectedCase.dataJson?.district || 'Colombo'}
              </span>
            </div>
          </div>

          {/* GUIDED STEP RUNNER */}
          <StepRunner
            language={language}
            caseId={selectedCase.id}
            caseCode={selectedCase.caseCode}
            caseTitle={selectedCase.caseTitle}
            legalCategory={selectedCase.legalCategory}
            district={selectedCase.dataJson?.district || 'Colombo'}
            steps={activePhase.steps}
            activeStepNumber={activeStepNumber}
            onSelectStep={setActiveStepNumber}
            stepStates={caseStepStates}
            allStepData={allStepData}
            onSaveStep={handleSaveStep}
            onSaveDocument={handleSaveDocument}
            onStepVerifiedAdvance={handleStepVerifiedAdvance}
            onTriggerExternalAction={handleTriggerExternalAction}
            tokenHeader={() => headersCache}
          />

          {/* CASE DOCUMENT VAULT */}
          <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-200 dark:border-zinc-800 pb-2">
              <div className="flex items-center gap-2 text-xs font-bold text-zinc-950 dark:text-white">
                <FileText className="h-4 w-4" />
                <span>Saved Case Documents Vault ({caseDocuments.length})</span>
              </div>
              <span className="text-[11px] text-amber-700 dark:text-amber-400 font-medium">
                {ui.reviewByLawyerBadge}
              </span>
            </div>

            {caseDocuments.length === 0 ? (
              <p className="text-xs text-zinc-500">
                Verified step drafts, statutory notices, pleadings, Notes of Evidence, and closing reports saved inside Phases 1-8 appear here for official PDF download.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {caseDocuments.map((doc) => (
                  <div
                    key={doc.id}
                    className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 p-3 flex flex-col justify-between gap-2"
                  >
                    <div>
                      <div className="text-[10px] font-mono text-zinc-500">
                        PHASE {doc.phaseNumber}.{doc.stepNumber} - {doc.language.toUpperCase()}
                      </div>
                      <div className="text-xs font-bold text-zinc-950 dark:text-white mt-0.5 line-clamp-2">
                        {doc.title}
                      </div>
                      <p className="text-[11px] text-zinc-600 dark:text-zinc-400 mt-1 line-clamp-2">
                        {doc.contentText}
                      </p>
                    </div>
                    <div className="flex items-center justify-between gap-2 pt-1">
                      <span className="text-[10px] font-mono text-amber-700 dark:text-amber-400">
                        Draft for AAL Review
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          downloadOfficialDocumentPdf({
                            fileName: `${selectedCase.caseCode}-P${doc.phaseNumber}S${doc.stepNumber}-${doc.id}.pdf`,
                            heading: doc.title,
                            subHeading: `${selectedCase.caseCode} - Phase ${doc.phaseNumber}.${doc.stepNumber}`,
                            refCode: selectedCase.caseCode,
                            content: doc.contentText,
                            footerNote: 'Draft for review by an Attorney-at-Law',
                            preserveAppOrRef: true,
                          })
                        }
                        className="inline-flex min-h-[34px] items-center gap-1 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2.5 py-1 text-[11px] font-semibold hover:bg-zinc-100 dark:hover:bg-zinc-800"
                      >
                        <Download className="h-3 w-3" />
                        <span>Official PDF</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
};

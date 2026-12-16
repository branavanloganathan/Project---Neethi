import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Download,
  FolderOpen,
  Link2,
  Plus,
  Scale,
} from 'lucide-react';
import { downloadOfficialDocumentPdf } from '../../lib/pdf';
import { SRI_LANKA_DISTRICTS } from '../../lib/pricing-and-districts';
import { ADR_MODULES } from '../../lib/workflow/steps/adrModules';
import { WORKFLOW_UI_LABELS } from '../../lib/workflow/i18n-workflow';
import { WorkflowLang, tText } from '../../lib/workflow/types';
import { StructuredDocumentView } from '../common/StructuredDocumentView';
import { StepRunner, StepSavePayload } from './StepRunner';

interface AdrMatterRow {
  id: number;
  matterCode: string;
  moduleType: string;
  linkedCaseId: number | null;
  title: string;
  claimValueLkr: number;
  district: string;
  status: string;
  currentStep: number;
}

interface AdrStepRow {
  adrMatterId: number;
  moduleNumber: number;
  stepNumber: number;
  status: 'not_started' | 'in_progress' | 'verified';
  formDataJson: Record<string, unknown>;
  outputText?: string;
}

interface LinkableCaseItem {
  id: number;
  caseCode: string;
  caseTitle: string;
  clientName: string;
  opponentName: string;
  claimValueLkr: number;
}

interface AdrGuidedWorkspaceProps {
  language: WorkflowLang;
  getAuthHeaders: () => Promise<Record<string, string>>;
  onNavigateToPracticePhase?: (phase: number, caseId?: number | null) => void;
}

export const AdrGuidedWorkspace: React.FC<AdrGuidedWorkspaceProps> = ({
  language,
  getAuthHeaders,
  onNavigateToPracticePhase,
}) => {
  const ui = WORKFLOW_UI_LABELS[language];
  const [activeModuleNumber, setActiveModuleNumber] = useState<number>(1);
  const [activeStepNumber, setActiveStepNumber] = useState<number>(1);
  const [matters, setMatters] = useState<AdrMatterRow[]>([]);
  const [stepRows, setStepRows] = useState<AdrStepRow[]>([]);
  const [linkableCases, setLinkableCases] = useState<LinkableCaseItem[]>([]);
  const [selectedMatterId, setSelectedMatterId] = useState<number | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string>('');
  const [headersCache, setHeadersCache] = useState<Record<string, string>>({});

  // New matter creator
  const [showNewForm, setShowNewForm] = useState<boolean>(false);
  const [newTitle, setNewTitle] = useState<string>('');
  const [newDistrict, setNewDistrict] = useState<string>('Colombo');
  const [newClaimLkr, setNewClaimLkr] = useState<string>('750000');
  const [newLinkedCaseId, setNewLinkedCaseId] = useState<string>('');

  const activeModule = useMemo(
    () => ADR_MODULES.find((m) => m.moduleNumber === activeModuleNumber) || ADR_MODULES[0],
    [activeModuleNumber]
  );

  const loadAll = async () => {
    setLoading(true);
    setError('');
    try {
      const h = await getAuthHeaders();
      setHeadersCache(h);
      const res = await fetch('/api/pro/adr/matters', { headers: h });
      const data = (await res.json()) as {
        matters?: AdrMatterRow[];
        stepData?: AdrStepRow[];
        linkableCases?: LinkableCaseItem[];
        error?: string;
      };
      if (!res.ok) throw new Error(data.error || 'Could not load ADR Desk matters.');
      const mList = data.matters || [];
      setMatters(mList);
      setStepRows(data.stepData || []);
      setLinkableCases(data.linkableCases || []);
      if (mList.length > 0 && !selectedMatterId) {
        setSelectedMatterId(mList[0].id);
        const modMatch = ADR_MODULES.find((m) => m.moduleType === mList[0].moduleType);
        if (modMatch) setActiveModuleNumber(modMatch.moduleNumber);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load ADR Desk.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAll();
  }, []);

  const selectedMatter = useMemo(
    () => matters.find((m) => m.id === selectedMatterId) || null,
    [matters, selectedMatterId]
  );

  const handleCreateMatter = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      const h = await getAuthHeaders();
      const res = await fetch('/api/pro/adr/matters', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...h },
        body: JSON.stringify({
          title: newTitle.trim(),
          moduleType: activeModule.moduleType,
          claimValueLkr: Number(newClaimLkr) || 0,
          district: newDistrict,
          linkedCaseId: newLinkedCaseId ? Number(newLinkedCaseId) : null,
        }),
      });
      const created = (await res.json()) as AdrMatterRow & { error?: string };
      if (!res.ok) throw new Error(created.error || 'Could not open ADR matter.');
      setMatters((prev) => [created, ...prev]);
      setSelectedMatterId(created.id);
      setActiveStepNumber(1);
      setShowNewForm(false);
      setNewTitle('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Create failed.');
    }
  };

  // Map step rows into StepRunner format keyed by `${moduleNumber}.${stepNumber}`
  const matterStepsMap = useMemo(() => {
    const map: Record<string, StepSavePayload> = {};
    const dataMap: Record<string, Record<string, unknown>> = {};
    if (!selectedMatter) return { map, dataMap };
    for (const r of stepRows) {
      if (r.adrMatterId !== selectedMatter.id) continue;
      const key = `${r.moduleNumber}.${r.stepNumber}`;
      map[key] = {
        phaseNumber: r.moduleNumber,
        stepNumber: r.stepNumber,
        stepKey: `adr_${r.moduleNumber}_${r.stepNumber}`,
        status: r.status,
        formDataJson: r.formDataJson || {},
        validationFlagsJson: {},
        otpVerifiedJson: {},
      };
      dataMap[key] = r.formDataJson || {};
    }
    return { map, dataMap };
  }, [stepRows, selectedMatter]);

  const handleSaveAdrStep = async (payload: StepSavePayload) => {
    if (!selectedMatter) return;
    const h = await getAuthHeaders();
    const res = await fetch(
      `/api/pro/adr/matters/${selectedMatter.id}/steps/${payload.phaseNumber}/${payload.stepNumber}`,
      {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', ...h },
        body: JSON.stringify({
          status: payload.status,
          formDataJson: payload.formDataJson,
          outputText: JSON.stringify(payload.formDataJson),
        }),
      }
    );
    const saved = (await res.json()) as AdrStepRow & { error?: string };
    if (!res.ok) throw new Error(saved.error || 'Save failed.');
    setStepRows((prev) => {
      const idx = prev.findIndex(
        (x) =>
          x.adrMatterId === selectedMatter.id &&
          x.moduleNumber === payload.phaseNumber &&
          x.stepNumber === payload.stepNumber
      );
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = saved;
        return next;
      }
      return [...prev, saved];
    });
  };

  // Compile output preview for right-hand Desk Output & Saved Sessions panel
  const compiledMatterSummary = useMemo(() => {
    if (!selectedMatter) return '';
    const related = stepRows
      .filter((r) => r.adrMatterId === selectedMatter.id)
      .sort((a, b) => a.moduleNumber - b.moduleNumber || a.stepNumber - b.stepNumber);
    return [
      `ADR MATTER FILE: ${selectedMatter.title} (${selectedMatter.matterCode})`,
      `Module Track: ${activeModule.statuteBadge}`,
      `District: ${selectedMatter.district} | Claim Value: LKR ${Number(selectedMatter.claimValueLkr || 0).toLocaleString()}`,
      related.length
        ? related
            .map(
              (r) =>
                `Module ${r.moduleNumber} Step ${r.stepNumber} [${r.status.toUpperCase()}]:\n${JSON.stringify(
                  r.formDataJson,
                  null,
                  2
                )}`
            )
            .join('\n\n')
        : 'No steps saved yet in this ADR Matter file.',
    ].join('\n\n');
  }, [selectedMatter, stepRows, activeModule.statuteBadge]);

  return (
    <div className="space-y-5">
      {/* Module Switcher (Modules 1-4) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
        {ADR_MODULES.map((mod) => {
          const isActive = mod.moduleNumber === activeModuleNumber;
          return (
            <button
              key={mod.moduleType}
              type="button"
              onClick={() => {
                setActiveModuleNumber(mod.moduleNumber);
                setActiveStepNumber(1);
              }}
              className={`min-h-[56px] text-left p-3 rounded-xl border transition ${
                isActive
                  ? 'border-amber-700 bg-amber-50 dark:bg-amber-950/30 text-zinc-900 dark:text-zinc-100'
                  : 'border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-900'
              }`}
            >
              <div className="text-[11px] font-mono text-amber-700 dark:text-amber-400">
                {mod.statuteBadge}
              </div>
              <div className="text-xs font-bold mt-0.5">{tText(mod.shortTitle, language)}</div>
            </button>
          );
        })}
      </div>

      {/* Preserve classic 2-panel ADR Desk architecture */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* LEFT: Work Area */}
        <div className="xl:col-span-8 space-y-4">
          <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 dark:border-zinc-800 pb-3">
              <div>
                <h3 className="text-base font-bold text-zinc-900 dark:text-zinc-100">
                  {tText(activeModule.title, language)}
                </h3>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                  {tText(activeModule.description, language)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowNewForm((v) => !v)}
                className="min-h-[42px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-zinc-900 dark:bg-amber-600 text-white text-xs font-semibold"
              >
                <Plus className="w-4 h-4" /> New ADR Matter
              </button>
            </div>

            {showNewForm && (
              <form
                onSubmit={handleCreateMatter}
                className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900/50 p-4 space-y-3"
              >
                <div className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                  Open Persistent ADR Matter ({activeModule.statuteBadge})
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    required
                    placeholder="Matter Title (e.g. Perera Loan Mediation)"
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    className="min-h-[44px] rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-2 text-sm"
                  />
                  <input
                    type="number"
                    placeholder="Claim Value (LKR)"
                    value={newClaimLkr}
                    onChange={(e) => setNewClaimLkr(e.target.value)}
                    className="min-h-[44px] rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-2 text-sm font-mono"
                  />
                  <select
                    value={newDistrict}
                    onChange={(e) => setNewDistrict(e.target.value)}
                    className="min-h-[44px] rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-2 text-sm"
                  >
                    {SRI_LANKA_DISTRICTS.map((d) => (
                      <option key={d.nameEn} value={d.nameEn}>
                        {d.nameEn}
                      </option>
                    ))}
                  </select>
                  <select
                    value={newLinkedCaseId}
                    onChange={(e) => setNewLinkedCaseId(e.target.value)}
                    className="min-h-[44px] rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-2 text-sm"
                  >
                    <option value="">Optional: Link Practice Your Case file</option>
                    {linkableCases.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.caseCode} - {c.caseTitle}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowNewForm(false)}
                    className="min-h-[40px] px-3 py-1.5 rounded border border-zinc-300 dark:border-zinc-700 text-xs"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="min-h-[40px] px-4 py-1.5 rounded bg-emerald-700 text-white text-xs font-semibold"
                  >
                    Create ADR Matter
                  </button>
                </div>
              </form>
            )}

            {error && (
              <div className="rounded-md border border-red-300 bg-red-50 dark:bg-red-950/30 p-3 text-xs text-red-700 dark:text-red-300">
                {error}
              </div>
            )}

            {loading ? (
              <div className="py-8 text-center text-xs text-zinc-500">Loading ADR Workspace...</div>
            ) : !selectedMatter ? (
              <div className="rounded-lg border border-dashed border-zinc-300 dark:border-zinc-700 p-8 text-center space-y-3">
                <Scale className="w-8 h-8 mx-auto text-amber-600" />
                <div className="text-sm font-semibold text-zinc-800 dark:text-zinc-200">
                  No ADR Matter selected yet
                </div>
                <p className="text-xs text-zinc-500 max-w-md mx-auto">
                  Create a persistent ADR Matter file above or select one from Saved Sessions to begin
                  Community Mediation, Commercial Mediation, Arbitration, or Award Enforcement.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                <StepRunner
                  language={language}
                  caseId={selectedMatter.id}
                  caseCode={selectedMatter.matterCode}
                  caseTitle={selectedMatter.title}
                  legalCategory={activeModule.moduleType}
                  district={selectedMatter.district}
                  steps={activeModule.steps}
                  activeStepNumber={activeStepNumber}
                  onSelectStep={setActiveStepNumber}
                  stepStates={matterStepsMap.map}
                  allStepData={matterStepsMap.dataMap}
                  onSaveStep={handleSaveAdrStep}
                  tokenHeader={() => headersCache}
                />

                {/* Cross-desk continuity CTAs */}
                {onNavigateToPracticePhase && (
                  <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-zinc-200 dark:border-zinc-800">
                    {activeModuleNumber === 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          onNavigateToPracticePhase(2, selectedMatter.linkedCaseId)
                        }
                        className="min-h-[42px] inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 text-xs font-semibold hover:bg-zinc-50 dark:hover:bg-zinc-800"
                      >
                        {ui.openPracticePhase2Btn} <ArrowRight className="w-4 h-4" />
                      </button>
                    )}
                    {activeModuleNumber === 4 && (
                      <button
                        type="button"
                        onClick={() =>
                          onNavigateToPracticePhase(6, selectedMatter.linkedCaseId)
                        }
                        className="min-h-[42px] inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 text-xs font-semibold hover:bg-zinc-50 dark:hover:bg-zinc-800"
                      >
                        {ui.openPracticePhase6Btn} <ArrowRight className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* RIGHT: Desk Output & Saved Sessions + Download Official PDF */}
        <aside className="xl:col-span-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-4 space-y-4">
          <div className="flex items-center justify-between border-b border-zinc-200 dark:border-zinc-800 pb-3">
            <div className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
              {ui.adrOutputPanel}
            </div>
            {selectedMatter && (
              <button
                type="button"
                onClick={() =>
                  downloadOfficialDocumentPdf({
                    fileName: `${selectedMatter.matterCode}-adr-dossier.pdf`,
                    heading: `${selectedMatter.title} - ADR Record`,
                    subHeading: `${activeModule.statuteBadge} | ${selectedMatter.district}`,
                    content: compiledMatterSummary,
                    footerNote: ui.draftFooterNote,
                    preserveAppOrRef: true,
                  })
                }
                className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-zinc-900 dark:bg-amber-600 text-white text-xs font-semibold"
              >
                <Download className="w-3.5 h-3.5" /> {ui.downloadPdfBtn}
              </button>
            )}
          </div>

          <div className="space-y-2 max-h-60 overflow-y-auto">
            {matters.map((m) => {
              const active = m.id === selectedMatterId;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    setSelectedMatterId(m.id);
                    const mod = ADR_MODULES.find((x) => x.moduleType === m.moduleType);
                    if (mod) setActiveModuleNumber(mod.moduleNumber);
                    setActiveStepNumber(m.currentStep || 1);
                  }}
                  className={`w-full min-h-[44px] text-left p-2.5 rounded-lg border text-xs transition ${
                    active
                      ? 'border-zinc-900 dark:border-amber-600 bg-zinc-100 dark:bg-zinc-900 font-semibold'
                      : 'border-zinc-200 dark:border-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-900'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] text-zinc-500">{m.matterCode}</span>
                    {m.linkedCaseId && (
                      <span className="inline-flex items-center gap-1 text-[10px] text-emerald-700 dark:text-emerald-400">
                        <Link2 className="w-3 h-3" /> Linked
                      </span>
                    )}
                  </div>
                  <div className="text-zinc-900 dark:text-zinc-100 truncate mt-0.5">{m.title}</div>
                  <div className="text-[11px] text-zinc-500 mt-0.5">
                    {m.district} - LKR {Number(m.claimValueLkr || 0).toLocaleString()}
                  </div>
                </button>
              );
            })}
            {matters.length === 0 && (
              <div className="text-xs text-zinc-500 py-2 flex items-center gap-2">
                <FolderOpen className="w-4 h-4" /> No saved ADR matters yet.
              </div>
            )}
          </div>

          {selectedMatter && (
            <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900/50 p-3 space-y-2">
              <div className="flex items-center justify-between text-[11px] font-semibold text-zinc-600 dark:text-zinc-400">
                <span>Live Matter Output</span>
                <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Auto-Saved
                </span>
              </div>
              <StructuredDocumentView
                text={compiledMatterSummary}
                className="max-h-64 overflow-y-auto bg-white dark:bg-zinc-950 p-3 text-[11px]"
              />
            </div>
          )}
        </aside>
      </div>
    </div>
  );
};

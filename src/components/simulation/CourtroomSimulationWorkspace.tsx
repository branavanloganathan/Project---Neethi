import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Award,
  BookOpen,
  CheckCircle2,
  Clock,
  Download,
  FastForward,
  FileText,
  Gavel,
  Hand,
  HelpCircle,
  Languages,
  Play,
  Send,
  ShieldAlert,
} from 'lucide-react';
import {
  COURT_ADDRESS_FORMS,
  GLOSSARY_REVIEW_NOTICE,
} from '../../lib/court-glossary';
import {
  COURT_STRUCTURE_RULES,
  CourtCode,
  TRIAL_OBJECTION_RULES,
  validateMeaningfulInput,
} from '../../lib/legal-rules';
import { downloadOfficialDocumentPdf } from '../../lib/pdf';
import { WORKFLOW_UI_LABELS } from '../../lib/workflow/i18n-workflow';
import { WorkflowLang } from '../../lib/workflow/types';
import { CourtroomSvgScene, SimSpeakerRole } from './CourtroomSvgScene';

interface CaseReadinessRow {
  id: number;
  caseCode: string;
  caseTitle: string;
  clientName: string;
  opponentName: string;
  readyForSimulation: boolean;
  missingPhases: number[];
}

interface CourtLanguageRuleRow {
  district: string;
  province: string;
  courtLanguage: 'si' | 'ta';
  englishPermittedUnderArt24_4: boolean;
  gazetteNoteEn: string;
  legalNote: string;
}

interface SimTurnRow {
  id: number;
  turnNumber: number;
  stepIndex: number;
  speakerRole: SimSpeakerRole;
  speakerName: string;
  language: string;
  messageText: string;
  xpDelta: number;
}

interface SimSessionRow {
  id: number;
  chamberCaseId: number | null;
  courtType: CourtCode;
  district: string;
  courtLanguage: string;
  userSide: string;
  difficulty: 'learner' | 'standard' | 'hard';
  showHints: boolean;
  timerEnabled: boolean;
  currentStepIndex: number;
  totalXp: number;
  status: 'active' | 'completed';
  exhibitsJson: Array<{ mark: string; title: string; status: string; notes: string }>;
}

interface SimScoreRow {
  pleadingAlignmentScore: number;
  evidenceRulesScore: number;
  examinationTechniqueScore: number;
  courtEtiquetteScore: number;
  objectionHandlingScore: number;
  totalXp: number;
  missedRulesJson: string[];
  debriefSummary: string;
  savedToPhase5DocId: number | null;
}

interface CourtroomSimulationWorkspaceProps {
  language: WorkflowLang;
  preselectedCaseId?: number | null;
  getAuthHeaders: () => Promise<Record<string, string>>;
  onNavigateToCasePhase?: (phase: number, caseId: number) => void;
}

export const CourtroomSimulationWorkspace: React.FC<CourtroomSimulationWorkspaceProps> = ({
  language,
  preselectedCaseId = null,
  getAuthHeaders,
  onNavigateToCasePhase,
}) => {
  const ui = WORKFLOW_UI_LABELS[language];

  // Setup state
  const [cases, setCases] = useState<CaseReadinessRow[]>([]);
  const [pastSessions, setPastSessions] = useState<SimSessionRow[]>([]);
  const [langRules, setLangRules] = useState<CourtLanguageRuleRow[]>([]);
  const [selectedCaseId, setSelectedCaseId] = useState<string>(
    preselectedCaseId ? String(preselectedCaseId) : 'dev_sample'
  );
  const [courtType, setCourtType] = useState<CourtCode>('dc');
  const [district, setDistrict] = useState<string>('Colombo');
  const [userSide, setUserSide] = useState<string>('plaintiff_prosecution');
  const [difficulty, setDifficulty] = useState<'learner' | 'standard' | 'hard'>('standard');
  const [showHints, setShowHints] = useState<boolean>(true);
  const [timerEnabled, setTimerEnabled] = useState<boolean>(true);
  const [juryMode, setJuryMode] = useState<boolean>(false);

  // Active Hearing State
  const [activeSession, setActiveSession] = useState<SimSessionRow | null>(null);
  const [turns, setTurns] = useState<SimTurnRow[]>([]);
  const [finalScore, setFinalScore] = useState<SimScoreRow | null>(null);
  const [userInput, setUserInput] = useState<string>('');
  const [liveHint, setLiveHint] = useState<string>('');
  const [gavelPulse, setGavelPulse] = useState<boolean>(false);
  const [speedMultiplier, setSpeedMultiplier] = useState<1 | 2>(1);
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);
  const [rightTab, setRightTab] = useState<'transcript' | 'exhibits' | 'rules'>('transcript');
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string>('');

  const transcriptEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const loadInit = async () => {
      try {
        const h = await getAuthHeaders();
        const [r1, r2] = await Promise.all([
          fetch('/api/pro/sim/cases-readiness', { headers: h }),
          fetch('/api/pro/court-language-rules', { headers: h }),
        ]);
        if (r1.ok) {
          const d1 = (await r1.json()) as {
            cases?: CaseReadinessRow[];
            sessions?: SimSessionRow[];
          };
          setCases(d1.cases || []);
          setPastSessions(d1.sessions || []);
        }
        if (r2.ok) {
          const d2 = (await r2.json()) as CourtLanguageRuleRow[];
          setLangRules(d2 || []);
        }
      } catch (err) {
        console.warn('Sim init load error:', err);
      }
    };
    void loadInit();
  }, []);

  useEffect(() => {
    if (!activeSession || activeSession.status !== 'active' || !activeSession.timerEnabled) return;
    const t = setInterval(() => {
      setElapsedSeconds((s) => s + speedMultiplier);
    }, 1000);
    return () => clearInterval(t);
  }, [activeSession, speedMultiplier]);

  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [turns.length]);

  const currentLangRule = useMemo(
    () => langRules.find((r) => r.district === district) || null,
    [langRules, district]
  );

  const selectedCaseMeta = useMemo(
    () => cases.find((c) => String(c.id) === selectedCaseId) || null,
    [cases, selectedCaseId]
  );

  const handleStartSession = async () => {
    setLoading(true);
    setError('');
    try {
      const h = await getAuthHeaders();
      const useDevSample = selectedCaseId === 'dev_sample';
      const res = await fetch('/api/pro/sim/sessions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...h },
        body: JSON.stringify({
          chamberCaseId: useDevSample ? null : Number(selectedCaseId),
          useDevSample,
          courtType,
          district,
          userSide,
          difficulty,
          showHints,
          timerEnabled,
          juryMode: courtType === 'hc' ? juryMode : false,
        }),
      });
      const data = (await res.json()) as {
        session?: SimSessionRow;
        turns?: SimTurnRow[];
        error?: string;
      };
      if (!res.ok || !data.session) throw new Error(data.error || 'Could not start simulation.');
      setActiveSession(data.session);
      setTurns(data.turns || []);
      setFinalScore(null);
      setElapsedSeconds(0);
      setLiveHint('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Start simulation failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleResumeSession = async (sessionId: number) => {
    setLoading(true);
    setError('');
    try {
      const h = await getAuthHeaders();
      const res = await fetch(`/api/pro/sim/sessions/${sessionId}`, { headers: h });
      const data = (await res.json()) as {
        session?: SimSessionRow;
        turns?: SimTurnRow[];
        score?: SimScoreRow | null;
        error?: string;
      };
      if (!res.ok || !data.session) throw new Error(data.error || 'Resume failed.');
      setActiveSession(data.session);
      setTurns(data.turns || []);
      setFinalScore(data.score || null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Resume failed.');
    } finally {
      setLoading(false);
    }
  };

  const submitTurn = async (opts?: { advanceStep?: boolean; courtAction?: string; overrideText?: string }) => {
    if (!activeSession) return;
    const textToSend = (opts?.overrideText ?? userInput).trim();
    if (!opts?.courtAction) {
      const chk = validateMeaningfulInput(textToSend, {
        minLength: 8,
        minWords: 2,
        fieldLabel: 'Counsel submission',
      });
      if (!chk.valid) {
        setError(chk.reason || 'Enter a valid legal question or submission.');
        return;
      }
    }

    setLoading(true);
    setError('');
    try {
      const h = await getAuthHeaders();
      const res = await fetch(`/api/pro/sim/sessions/${activeSession.id}/turn`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...h },
        body: JSON.stringify({
          userMessage: textToSend,
          advanceStep: Boolean(opts?.advanceStep),
          courtAction: opts?.courtAction,
        }),
      });
      const data = (await res.json()) as {
        session?: SimSessionRow;
        newTurns?: SimTurnRow[];
        ruleOutcome?: { triggeredRuleCodes?: string[]; ruleExplanation?: string };
        hint?: string | null;
        error?: string;
      };
      if (!res.ok || !data.session) throw new Error(data.error || 'Submission failed.');
      setActiveSession(data.session);
      setTurns((prev) => [...prev, ...(data.newTurns || [])]);
      if (!opts?.overrideText && !opts?.courtAction) setUserInput('');
      if (data.hint) setLiveHint(data.hint);
      if ((data.ruleOutcome?.triggeredRuleCodes || []).length > 0) {
        setGavelPulse(true);
        setTimeout(() => setGavelPulse(false), 1800);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Submission error.');
    } finally {
      setLoading(false);
    }
  };

  const handleCompleteDebrief = async () => {
    if (!activeSession) return;
    setLoading(true);
    setError('');
    try {
      const h = await getAuthHeaders();
      const res = await fetch(`/api/pro/sim/sessions/${activeSession.id}/complete`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...h },
      });
      const data = (await res.json()) as {
        session?: SimSessionRow;
        score?: SimScoreRow;
        error?: string;
      };
      if (!res.ok || !data.score) throw new Error(data.error || 'Failed to compute debrief.');
      if (data.session) setActiveSession(data.session);
      setFinalScore(data.score);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Debrief generation failed.');
    } finally {
      setLoading(false);
    }
  };

  const formatClock = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  // ---------------- START SCREEN ----------------
  if (!activeSession) {
    return (
      <div className="space-y-5">
        <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-5 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-zinc-200 dark:border-zinc-800 pb-4">
            <div>
              <h3 className="text-lg font-bold text-zinc-900 dark:text-zinc-100">
                Sri Lankan 5-Court Interactive Simulation
              </h3>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                Rules-backed advocacy rehearsal across District Court, Magistrate&apos;s Court, High
                Court, Court of Appeal, and Supreme Court. Notice: {ui.simFooterNote}.
              </p>
            </div>
            <span className="text-[11px] font-mono text-amber-700 dark:text-amber-400">
              {GLOSSARY_REVIEW_NOTICE}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Case Selector */}
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold uppercase text-zinc-700 dark:text-zinc-300">
                1. Case File / Readiness Check
              </label>
              <select
                value={selectedCaseId}
                onChange={(e) => setSelectedCaseId(e.target.value)}
                className="w-full min-h-[44px] rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-2 text-sm"
              >
                <option value="dev_sample">
                  Practice Sample Fixture - Silva v. Perera Holdings (LKR 3.5M Contract/Cheque)
                </option>
                {cases.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.caseCode} - {c.caseTitle}{' '}
                    {c.readyForSimulation
                      ? '(Ready: Phases 1-4 Verified)'
                      : `(Missing Phases: ${c.missingPhases.join(', ')})`}
                  </option>
                ))}
              </select>
              {selectedCaseMeta && !selectedCaseMeta.readyForSimulation && (
                <div className="rounded border border-amber-300 bg-amber-50 dark:bg-amber-950/30 p-2.5 text-xs text-amber-800 dark:text-amber-300 flex flex-wrap items-center justify-between gap-2">
                  <span>
                    Incomplete preparation: Phases {selectedCaseMeta.missingPhases.join(', ')} need
                    verification.
                  </span>
                  {onNavigateToCasePhase && (
                    <button
                      type="button"
                      onClick={() =>
                        onNavigateToCasePhase(
                          selectedCaseMeta.missingPhases[0] || 1,
                          selectedCaseMeta.id
                        )
                      }
                      className="underline font-semibold"
                    >
                      Open Phase {selectedCaseMeta.missingPhases[0] || 1}
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Court Type */}
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold uppercase text-zinc-700 dark:text-zinc-300">
                2. Select Forum (All 5 Sri Lankan Courts)
              </label>
              <select
                value={courtType}
                onChange={(e) => setCourtType(e.target.value as CourtCode)}
                className="w-full min-h-[44px] rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-2 text-sm"
              >
                {Object.values(COURT_STRUCTURE_RULES).map((ct) => (
                  <option key={ct.courtType} value={ct.courtType}>
                    {ct.nameEn}
                  </option>
                ))}
              </select>
            </div>

            {/* District & Art. 24 Court Language */}
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold uppercase text-zinc-700 dark:text-zinc-300">
                3. Court District (Loads Constitution Art. 24 Language)
              </label>
              <select
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
                className="w-full min-h-[44px] rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-2 text-sm"
              >
                {(langRules.length > 0
                  ? langRules
                  : [
                      {
                        district: 'Colombo',
                        province: 'Western',
                        courtLanguage: 'si' as const,
                        englishPermittedUnderArt24_4: true,
                        gazetteNoteEn: 'Constitution Art. 24(4) permits English in Colombo CHC/appellate',
                        legalNote: 'Constitution Art. 24 - verify by lawyer',
                      },
                    ]
                ).map((r) => (
                  <option key={r.district} value={r.district}>
                    {r.district} ({r.province}) - Record Language:{' '}
                    {r.courtLanguage === 'ta' ? 'Tamil' : 'Sinhala'}
                  </option>
                ))}
              </select>
              {currentLangRule && (
                <div className="text-[11px] text-zinc-600 dark:text-zinc-400 flex items-start gap-1.5">
                  <Languages className="w-3.5 h-3.5 mt-0.5 shrink-0 text-amber-600" />
                  <span>
                    Record Language:{' '}
                    <strong>{currentLangRule.courtLanguage === 'ta' ? 'Tamil' : 'Sinhala'}</strong>
                    {currentLangRule.englishPermittedUnderArt24_4
                      ? ' (English permitted under Art. 24(4) / Gazetted rules).'
                      : '.'}{' '}
                    {currentLangRule.legalNote}
                  </span>
                </div>
              )}
            </div>

            {/* Role / Side */}
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold uppercase text-zinc-700 dark:text-zinc-300">
                4. Counsel Role / Side
              </label>
              <select
                value={userSide}
                onChange={(e) => setUserSide(e.target.value)}
                className="w-full min-h-[44px] rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-2 text-sm"
              >
                <option value="plaintiff_prosecution">Plaintiff / Petitioner / State Counsel</option>
                <option value="defendant_accused">Defendant / Respondent / Accused Counsel</option>
                <option value="appellant">Appellant Counsel</option>
              </select>
            </div>
          </div>

          {/* Difficulty & Toggles */}
          <div className="flex flex-wrap items-center gap-4 pt-2 border-t border-zinc-200 dark:border-zinc-800 text-xs">
            <div className="flex items-center gap-2">
              <span className="font-semibold">Difficulty:</span>
              {(['learner', 'standard', 'hard'] as const).map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setDifficulty(lvl)}
                  className={`min-h-[36px] px-3 py-1 rounded-md border capitalize ${
                    difficulty === lvl
                      ? 'border-amber-700 bg-amber-50 dark:bg-amber-950/40 font-semibold text-zinc-900 dark:text-zinc-100'
                      : 'border-zinc-300 dark:border-zinc-700'
                  }`}
                >
                  {lvl}
                </button>
              ))}
            </div>
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={showHints}
                onChange={(e) => setShowHints(e.target.checked)}
                className="accent-amber-700"
              />
              <span>Show Advocacy Hints</span>
            </label>
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={timerEnabled}
                onChange={(e) => setTimerEnabled(e.target.checked)}
                className="accent-amber-700"
              />
              <span>Hearing Clock</span>
            </label>
            {courtType === 'hc' && (
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={juryMode}
                  onChange={(e) => setJuryMode(e.target.checked)}
                  className="accent-amber-700"
                />
                <span>7-Member Jury Trial</span>
              </label>
            )}
          </div>

          {error && (
            <div className="rounded-md border border-red-300 bg-red-50 dark:bg-red-950/30 p-3 text-xs text-red-700 dark:text-red-300">
              {error}
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="button"
              disabled={loading}
              onClick={handleStartSession}
              className="min-h-[46px] inline-flex items-center gap-2 px-6 py-2.5 rounded-lg bg-zinc-900 dark:bg-amber-600 text-white text-sm font-semibold"
            >
              <Play className="w-4 h-4" />
              {loading ? 'Convening Court...' : 'Enter Courtroom Session'}
            </button>
          </div>
        </div>

        {/* Saved Sessions Resume Table */}
        {pastSessions.length > 0 && (
          <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-4 space-y-2.5">
            <div className="text-xs font-bold uppercase text-zinc-700 dark:text-zinc-300">
              Recent Courtroom Sessions
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              {pastSessions.slice(0, 4).map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => handleResumeSession(s.id)}
                  className="min-h-[44px] flex items-center justify-between p-3 rounded-lg border border-zinc-200 dark:border-zinc-800 text-left text-xs hover:bg-zinc-50 dark:hover:bg-zinc-900"
                >
                  <span>
                    <strong>{s.courtType.toUpperCase()}</strong> ({s.district}) - Step{' '}
                    {s.currentStepIndex + 1}/9 - {s.status.toUpperCase()}
                  </span>
                  <span className="font-mono text-amber-700 dark:text-amber-400">
                    {s.totalXp} XP
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  // ---------------- DEBRIEF SCREEN ----------------
  if (finalScore) {
    return (
      <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 dark:border-zinc-800 pb-4">
          <div>
            <div className="text-xs font-mono text-amber-700 dark:text-amber-400">
              {ui.simFooterNote}
            </div>
            <h3 className="text-xl font-bold text-zinc-900 dark:text-zinc-100 mt-0.5">
              Courtroom Practice Debrief & Advocacy Rubric
            </h3>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() =>
                downloadOfficialDocumentPdf({
                  fileName: `courtroom-debrief-${activeSession.id}.pdf`,
                  heading: `Courtroom Practice Debrief (${activeSession.courtType.toUpperCase()})`,
                  subHeading: `${activeSession.district} District | Score: ${finalScore.totalXp} XP`,
                  content: [
                    finalScore.debriefSummary,
                    'TRANSCRIPT SUMMARY:',
                    ...turns.map((t) => `[Turn ${t.turnNumber} - ${t.speakerName}]: ${t.messageText}`),
                  ].join('\n\n'),
                  footerNote: ui.simFooterNote,
                  preserveAppOrRef: true,
                })
              }
              className="min-h-[42px] inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-zinc-900 dark:bg-amber-600 text-white text-xs font-semibold"
            >
              <Download className="w-4 h-4" /> Download Debrief PDF
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveSession(null);
                setFinalScore(null);
              }}
              className="min-h-[42px] px-4 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 text-xs font-semibold"
            >
              New Simulation
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {[
            { label: 'Pleading Alignment', val: finalScore.pleadingAlignmentScore },
            { label: 'Evidence Rules', val: finalScore.evidenceRulesScore },
            { label: 'Exam Technique', val: finalScore.examinationTechniqueScore },
            { label: 'Court Etiquette', val: finalScore.courtEtiquetteScore },
            { label: 'Objection Handling', val: finalScore.objectionHandlingScore },
            { label: 'Total Practice XP', val: finalScore.totalXp, suffix: ' XP' },
          ].map((item) => (
            <div
              key={item.label}
              className="rounded-lg border border-zinc-200 dark:border-zinc-800 p-3 text-center"
            >
              <div className="text-[11px] text-zinc-500">{item.label}</div>
              <div className="text-lg font-bold font-mono tabular-nums text-zinc-900 dark:text-zinc-100 mt-1">
                {item.val}
                {item.suffix || '/20'}
              </div>
            </div>
          ))}
        </div>

        {finalScore.missedRulesJson.length > 0 ? (
          <div className="rounded-lg border border-amber-300 bg-amber-50 dark:bg-amber-950/30 p-4 space-y-1.5">
            <div className="text-xs font-bold text-amber-900 dark:text-amber-300 flex items-center gap-1.5">
              <ShieldAlert className="w-4 h-4" /> Evidence & Procedure Alerts Triggered
            </div>
            <ul className="list-disc pl-5 text-xs text-amber-800 dark:text-amber-200 space-y-1">
              {finalScore.missedRulesJson.map((m, i) => (
                <li key={i}>{m}</li>
              ))}
            </ul>
          </div>
        ) : (
          <div className="rounded-lg border border-emerald-300 bg-emerald-50 dark:bg-emerald-950/30 p-3 text-xs text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4" /> Clean hearing: zero Evidence Ordinance objections
            sustained against Counsel.
          </div>
        )}

        {finalScore.savedToPhase5DocId && (
          <p className="text-xs text-emerald-700 dark:text-emerald-400">
            Transcript & Notes of Evidence automatically archived to Phase 5 Case Documents (Doc ID #
            {finalScore.savedToPhase5DocId}).
          </p>
        )}
      </div>
    );
  }

  // ---------------- ACTIVE 3-ZONE HEARING STAGE ----------------
  const courtMeta = COURT_STRUCTURE_RULES[activeSession.courtType] || COURT_STRUCTURE_RULES.dc;
  const currentStep = courtMeta.steps9[activeSession.currentStepIndex] || courtMeta.steps9[0];
  const latestTurn = turns[turns.length - 1];
  const addressForms = COURT_ADDRESS_FORMS[activeSession.courtType] || COURT_ADDRESS_FORMS.dc;

  return (
    <div className="space-y-4">
      {/* Top Status Bar */}
      <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <span className="font-bold text-zinc-900 dark:text-zinc-100">{courtMeta.nameEn}</span>
          <span className="font-mono text-zinc-500">
            Step {activeSession.currentStepIndex + 1}/9: {currentStep.titleEn}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-xs font-mono tabular-nums">
          {activeSession.timerEnabled && (
            <span className="inline-flex items-center gap-1 text-zinc-600 dark:text-zinc-300">
              <Clock className="w-3.5 h-3.5" /> {formatClock(elapsedSeconds)}
            </span>
          )}
          <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-400 font-bold">
            <Award className="w-3.5 h-3.5" /> {activeSession.totalXp} XP
          </span>
          <button
            type="button"
            onClick={() => setSpeedMultiplier((s) => (s === 1 ? 2 : 1))}
            className="px-2.5 py-1 rounded border border-zinc-300 dark:border-zinc-700 text-[11px]"
          >
            {speedMultiplier}x Speed
          </button>
          <button
            type="button"
            onClick={handleCompleteDebrief}
            className="min-h-[34px] px-3 py-1 rounded bg-emerald-700 text-white font-sans font-semibold text-xs"
          >
            Finish & Debrief
          </button>
        </div>
      </div>

      {/* 3-Zone Hearing Workspace */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        {/* LEFT ZONE: 9-Step Practice Flow + Quick Address Formulas */}
        <aside className="xl:col-span-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-3 space-y-3">
          <div className="text-xs font-bold uppercase text-zinc-700 dark:text-zinc-300 border-b border-zinc-200 dark:border-zinc-800 pb-2">
            Hearing Procedure (9 Steps)
          </div>
          <div className="space-y-1">
            {courtMeta.steps9.map((st, idx) => {
              const isCur = idx === activeSession.currentStepIndex;
              const isPast = idx < activeSession.currentStepIndex;
              return (
                <div
                  key={st.stepNumber}
                  className={`px-2.5 py-2 rounded-md text-xs flex items-center gap-2 ${
                    isCur
                      ? 'bg-zinc-900 dark:bg-amber-600 text-white font-semibold'
                      : isPast
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-zinc-500'
                  }`}
                >
                  <span className="font-mono w-4">{st.stepNumber}.</span>
                  <span className="truncate">{st.titleEn}</span>
                </div>
              );
            })}
          </div>
          <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900/50 p-2.5 space-y-1.5 text-[11px]">
            <div className="font-semibold text-zinc-800 dark:text-zinc-200">
              Bench Form of Address ({language.toUpperCase()})
            </div>
            <div className="text-zinc-600 dark:text-zinc-400">
              {addressForms.openingPhrase[language] || addressForms.openingPhrase.en}
            </div>
          </div>
        </aside>

        {/* CENTER ZONE: Interactive Animated SVG Courtroom + Hint */}
        <div className="xl:col-span-5 space-y-3">
          <CourtroomSvgScene
            courtType={activeSession.courtType}
            juryMode={juryMode}
            showInterpreter={true}
            activeSpeaker={(latestTurn?.speakerRole as SimSpeakerRole) || 'registrar'}
            activeSpeakerName={latestTurn?.speakerName || 'Court Registrar'}
            speechText={latestTurn?.messageText || currentStep.rolePrompt}
            gavelActive={gavelPulse}
            courtLanguageLabel={`Art. 24 Record: ${
              activeSession.courtLanguage === 'ta' ? 'Tamil' : 'Sinhala'
            } | ${activeSession.district}`}
          />

          {activeSession.showHints && (
            <div className="rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 p-3 flex items-start gap-2 text-xs text-amber-900 dark:text-amber-200">
              <HelpCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
              <div>
                <strong>Advocacy Prompt:</strong> {liveHint || currentStep.rolePrompt}
              </div>
            </div>
          )}

          {/* Contextual Action Input */}
          <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-3.5 space-y-2.5">
            <textarea
              rows={3}
              value={userInput}
              onChange={(e) => {
                setUserInput(e.target.value);
                setError('');
              }}
              placeholder={`Speak or ask witness (${currentStep.titleEn})...`}
              className="w-full rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 p-2.5 text-sm"
            />
            {error && (
              <div className="text-xs text-red-600 flex items-center gap-1">
                <AlertCircle className="w-3.5 h-3.5" /> {error}
              </div>
            )}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  disabled={loading}
                  onClick={() =>
                    submitTurn({
                      courtAction: 'Raise Formal Objection',
                      overrideText:
                        addressForms.objectionPhrase[language] || addressForms.objectionPhrase.en,
                    })
                  }
                  className="min-h-[38px] inline-flex items-center gap-1 px-3 py-1.5 rounded border border-red-300 text-red-700 dark:text-red-400 text-xs font-semibold"
                >
                  <Hand className="w-3.5 h-3.5" /> Raise Objection
                </button>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() =>
                    submitTurn({
                      advanceStep: true,
                      courtAction: 'Advance Stage',
                      overrideText: `May it please Court, Counsel moves to ${
                        courtMeta.steps9[Math.min(8, activeSession.currentStepIndex + 1)]?.titleEn ||
                        'Next Stage'
                      }.`,
                    })
                  }
                  className="min-h-[38px] inline-flex items-center gap-1 px-3 py-1.5 rounded border border-zinc-300 dark:border-zinc-700 text-xs font-semibold"
                >
                  <FastForward className="w-3.5 h-3.5" /> Next Stage
                </button>
              </div>
              <button
                type="button"
                disabled={loading}
                onClick={() => submitTurn()}
                className="min-h-[42px] inline-flex items-center gap-1.5 px-5 py-2 rounded-lg bg-zinc-900 dark:bg-amber-600 text-white text-xs font-semibold"
              >
                <Send className="w-3.5 h-3.5" /> {loading ? 'Recording...' : 'Submit to Court'}
              </button>
            </div>
          </div>
        </div>

        {/* RIGHT ZONE: Live Transcript, Exhibits P1/D1, & Fixed Trial Objections Reference */}
        <aside className="xl:col-span-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 overflow-hidden">
          <div className="grid grid-cols-3 border-b border-zinc-200 dark:border-zinc-800 text-xs font-semibold">
            {(
              [
                { id: 'transcript', label: 'Transcript', icon: BookOpen },
                { id: 'exhibits', label: 'Exhibits', icon: FileText },
                { id: 'rules', label: 'Rules', icon: Gavel },
              ] as const
            ).map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setRightTab(t.id)}
                  className={`min-h-[42px] inline-flex items-center justify-center gap-1.5 px-2 py-2 border-b-2 ${
                    rightTab === t.id
                      ? 'border-amber-600 text-zinc-900 dark:text-zinc-100 bg-zinc-50 dark:bg-zinc-900'
                      : 'border-transparent text-zinc-500'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" /> {t.label}
                </button>
              );
            })}
          </div>

          <div className="p-3 max-h-[460px] overflow-y-auto space-y-2.5">
            {rightTab === 'transcript' && (
              <>
                {turns.map((turn) => (
                  <div
                    key={turn.id}
                    className="rounded-lg border border-zinc-200 dark:border-zinc-800 p-2.5 text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-zinc-900 dark:text-zinc-100">
                        {turn.speakerName}
                      </span>
                      {turn.xpDelta !== 0 && (
                        <span
                          className={`font-mono text-[11px] ${
                            turn.xpDelta > 0 ? 'text-emerald-600' : 'text-red-600'
                          }`}
                        >
                          {turn.xpDelta > 0 ? `+${turn.xpDelta}` : turn.xpDelta} XP
                        </span>
                      )}
                    </div>
                    <p className="text-zinc-700 dark:text-zinc-300 leading-relaxed">
                      {turn.messageText}
                    </p>
                  </div>
                ))}
                <div ref={transcriptEndRef} />
              </>
            )}

            {rightTab === 'exhibits' &&
              (activeSession.exhibitsJson || []).map((ex) => (
                <div
                  key={ex.mark}
                  className="rounded-lg border border-zinc-200 dark:border-zinc-800 p-3 text-xs space-y-1.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-bold text-amber-700 dark:text-amber-400">
                      {ex.mark}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        submitTurn({
                          courtAction: `Tender ${ex.mark}`,
                          overrideText: `${
                            addressForms.exhibitTenderPhrase[language] ||
                            addressForms.exhibitTenderPhrase.en
                          } [${ex.mark}: ${ex.title}]`,
                        })
                      }
                      className="px-2.5 py-1 rounded bg-zinc-900 dark:bg-amber-600 text-white text-[11px] font-semibold"
                    >
                      Tender & Mark
                    </button>
                  </div>
                  <div className="font-semibold text-zinc-900 dark:text-zinc-100">{ex.title}</div>
                  <div className="text-[11px] text-zinc-500">{ex.notes}</div>
                </div>
              ))}

            {rightTab === 'rules' &&
              Object.values(TRIAL_OBJECTION_RULES).map((r) => (
                <div
                  key={r.code}
                  className="rounded-lg border border-zinc-200 dark:border-zinc-800 p-2.5 text-xs space-y-1"
                >
                  <div className="font-bold text-zinc-900 dark:text-zinc-100">{r.titleEn}</div>
                  <div className="font-mono text-[10px] text-amber-700 dark:text-amber-400">
                    {r.statuteRef}
                  </div>
                  <p className="text-[11px] text-zinc-600 dark:text-zinc-400">
                    {r.sustainedMessageEn}
                  </p>
                </div>
              ))}
          </div>
        </aside>
      </div>
    </div>
  );
};

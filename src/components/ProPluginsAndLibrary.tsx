import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  Download,
  FileSearch,
  FileText,
  Languages,
  Newspaper,
  Search,
  Sparkles,
  Upload,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import type { Lang } from '../lib/i18n';
import { downloadOfficialDocumentPdf } from '../lib/pdf';

export type ProPluginTab =
  | 'rag-reader'
  | 'doc-generator'
  | 'doc-translator'
  | 'phrase-translator'
  | 'dictionary'
  | 'case-library'
  | 'statute-library'
  | 'legal-news';

interface UploadRow {
  id: number;
  fileName: string;
  language: string;
  chunkCount: number;
  summaryJson: {
    executiveSummary?: string;
    partiesAndCapacity?: string[];
    chronology?: string[];
    legalIssues?: string[];
    statutesMentioned?: string[];
    proceduralGapsOrRisks?: string[];
  } | null;
  createdAt: string;
}

interface DictRow {
  id: number;
  termEn: string;
  termSi: string;
  termTa: string;
  latinRoot: string;
  category: string;
  definitionEn: string;
  definitionSi: string;
  definitionTa: string;
  exampleEn: string;
  exampleSi: string;
  exampleTa: string;
  statutoryRef: string;
}

interface CaseReportRow {
  id: number;
  citation: string;
  series: string;
  caseName: string;
  court: string;
  judges: string;
  decisionDate: string;
  legalArea: string;
  heldEn: string;
  heldSi: string;
  heldTa: string;
  ratioEn: string;
  ratioSi: string;
  ratioTa: string;
  factsEn: string;
  factsSi: string;
  factsTa: string;
  reasoningEn: string;
  reasoningSi: string;
  reasoningTa: string;
  finalOrderEn: string;
  finalOrderSi: string;
  finalOrderTa: string;
  statutoryRefs: string[];
  dateChecked: string;
}

interface StatuteRow {
  id: number;
  code: string;
  category: string;
  titleEn: string;
  titleSi: string;
  titleTa: string;
  actNumber: string;
  commencementDate: string;
  summaryEn: string;
  summarySi: string;
  summaryTa: string;
  dateChecked: string;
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
  monetaryThresholdLkr: number | null;
}

interface NewsRow {
  id: number;
  slug: string;
  kind: string;
  publishedDate: string;
  titleEn: string;
  titleSi: string;
  titleTa: string;
  summaryEn: string;
  summarySi: string;
  summaryTa: string;
  impactEn: string;
  impactSi: string;
  impactTa: string;
  linkedCitation: string;
}

function l<T extends Record<string, unknown>>(row: T, prefix: string, lang: Lang): string {
  const s = lang === 'si' ? 'Si' : lang === 'ta' ? 'Ta' : 'En';
  return String(row[`${prefix}${s}`] || row[`${prefix}En`] || '');
}

export const ProPluginsAndLibrary: React.FC<{ activeTab: ProPluginTab }> = ({ activeTab }) => {
  const { lang, apiFetch } = useApp();

  // RAG Reader
  const [uploads, setUploads] = useState<UploadRow[]>([]);
  const [selectedUploadId, setSelectedUploadId] = useState<number | null>(null);
  const [docTitle, setDocTitle] = useState('');
  const [docBody, setDocBody] = useState('');
  const [ragBusy, setRagBusy] = useState(false);
  const [ragError, setRagError] = useState('');
  const [ragQuestion, setRagQuestion] = useState('');
  const [ragAnswer, setRagAnswer] = useState<{ answer: string; citedChunks: number[] } | null>(null);

  // Translators
  const [srcLang, setSrcLang] = useState<Lang>('en');
  const [dstLang, setDstLang] = useState<Lang>('si');
  const [transInput, setTransInput] = useState('');
  const [transOutput, setTransOutput] = useState<{
    formalTranslation: string;
    plainExplanation: string;
    lockedTerms?: Array<{ source: string; target: string; statute: string }>;
  } | null>(null);
  const [transBusy, setTransBusy] = useState(false);
  const [transError, setTransError] = useState('');

  // Standalone Doc Generator
  const [genForum, setGenForum] = useState('District Court Plaint (CPC s.40)');
  const [genClient, setGenClient] = useState('');
  const [genOpponent, setGenOpponent] = useState('');
  const [genClaimLkr, setGenClaimLkr] = useState('');
  const [genFacts, setGenFacts] = useState('');
  const [genOutput, setGenOutput] = useState('');
  const [genBusy, setGenBusy] = useState(false);
  const [genError, setGenError] = useState('');

  // Dictionary
  const [dictQuery, setDictQuery] = useState('');
  const [dictRows, setDictRows] = useState<DictRow[]>([]);
  const [customTermInput, setCustomTermInput] = useState('');
  const [customTermBusy, setCustomTermBusy] = useState(false);
  const [customTermError, setCustomTermError] = useState('');

  // Case Library
  const [caseSeries, setCaseSeries] = useState<'ALL' | 'NLR' | 'SLR' | 'OTHER'>('ALL');
  const [caseQuery, setCaseQuery] = useState('');
  const [cases, setCases] = useState<CaseReportRow[]>([]);
  const [selectedCase, setSelectedCase] = useState<CaseReportRow | null>(null);

  // Statutes Library
  const [statuteCat, setStatuteCat] = useState<'ALL' | 'constitution' | 'act' | 'ordinance' | 'amendment'>('ALL');
  const [statuteQuery, setStatuteQuery] = useState('');
  const [statutes, setStatutes] = useState<StatuteRow[]>([]);
  const [gazettes, setGazettes] = useState<GazetteRow[]>([]);

  // News
  const [newsKind, setNewsKind] = useState<'all' | 'news' | 'trending'>('all');
  const [newsRows, setNewsRows] = useState<NewsRow[]>([]);

  useEffect(() => {
    if (activeTab === 'rag-reader') {
      apiFetch<UploadRow[]>('/api/pro/plugins/uploads')
        .then((rows) => {
          const clean = Array.isArray(rows)
            ? rows.filter((r): r is UploadRow => Boolean(r && r.id))
            : [];
          setUploads(clean);
          if (clean[0] && !selectedUploadId) setSelectedUploadId(clean[0].id);
        })
        .catch(() => {});
    } else if (activeTab === 'dictionary') {
      fetch(`/api/dictionary?q=${encodeURIComponent(dictQuery)}`)
        .then((r) => r.json())
        .then((d) => Array.isArray(d) && setDictRows(d.filter(Boolean)))
        .catch(() => {});
    } else if (activeTab === 'case-library') {
      const sp = new URLSearchParams();
      if (caseSeries !== 'ALL') sp.set('series', caseSeries);
      if (caseQuery) sp.set('q', caseQuery);
      fetch(`/api/library/cases?${sp.toString()}`)
        .then((r) => r.json())
        .then((d) => {
          if (Array.isArray(d)) {
            const clean = d.filter((item): item is CaseReportRow => Boolean(item && item.id));
            setCases(clean);
            setSelectedCase((prev) =>
              prev && clean.some((item) => item.id === prev.id) ? prev : clean[0] || null
            );
          }
        })
        .catch(() => {});
    } else if (activeTab === 'statute-library') {
      const sp = new URLSearchParams();
      if (statuteCat !== 'ALL') sp.set('category', statuteCat);
      if (statuteQuery) sp.set('q', statuteQuery);
      fetch(`/api/library/statutes?${sp.toString()}`)
        .then((r) => r.json())
        .then((d) => {
          if (d.statutes) setStatutes(d.statutes);
          if (d.gazettes) setGazettes(d.gazettes);
        })
        .catch(() => {});
    } else if (activeTab === 'legal-news') {
      const sp = newsKind === 'all' ? '' : `?kind=${newsKind}`;
      fetch(`/api/news${sp}`)
        .then((r) => r.json())
        .then((d) => Array.isArray(d) && setNewsRows(d))
        .catch(() => {});
    }
  }, [activeTab, dictQuery, caseSeries, caseQuery, statuteCat, statuteQuery, newsKind]);

  const handleUploadFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setDocTitle(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      setDocBody(String(reader.result || ''));
    };
    reader.readAsText(file);
  };

  const handleIngestRag = async (e: React.FormEvent) => {
    e.preventDefault();
    setRagBusy(true);
    setRagError('');
    try {
      const res = await apiFetch<{ upload?: UploadRow }>('/api/pro/plugins/rag-upload', {
        method: 'POST',
        body: JSON.stringify({ fileName: docTitle || 'Case Brief.txt', text: docBody, language: lang }),
      });
      if (res?.upload && res.upload.id) {
        const uploaded = res.upload;
        setUploads((prev) => [uploaded, ...prev.filter((u): u is UploadRow => Boolean(u && u.id))]);
        setSelectedUploadId(uploaded.id);
      }
      setDocTitle('');
      setDocBody('');
    } catch (err: unknown) {
      setRagError(err instanceof Error ? err.message : 'Failed to summarize document.');
    } finally {
      setRagBusy(false);
    }
  };

  const handleAskRag = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUploadId || !ragQuestion.trim()) return;
    setRagBusy(true);
    setRagError('');
    try {
      const res = await apiFetch<{ answer: string; citedChunks: number[] }>('/api/pro/plugins/rag-query', {
        method: 'POST',
        body: JSON.stringify({ uploadId: selectedUploadId, question: ragQuestion, language: lang }),
      });
      setRagAnswer(res);
    } catch (err: unknown) {
      setRagError(err instanceof Error ? err.message : 'RAG query failed.');
    } finally {
      setRagBusy(false);
    }
  };

  const handleTranslate = async (mode: 'document' | 'phrase') => {
    if (!transInput.trim()) return;
    setTransBusy(true);
    setTransError('');
    try {
      const res = await apiFetch<{
        formalTranslation: string;
        plainExplanation: string;
        lockedTerms: Array<{ source: string; target: string; statute: string }>;
      }>('/api/pro/plugins/translate', {
        method: 'POST',
        body: JSON.stringify({ text: transInput, sourceLang: srcLang, targetLang: dstLang, mode }),
      });
      setTransOutput(res);
    } catch (err: unknown) {
      setTransError(err instanceof Error ? err.message : 'Translation failed.');
    } finally {
      setTransBusy(false);
    }
  };

  const handleStandaloneGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setGenBusy(true);
    setGenError('');
    try {
      const res = await apiFetch<{ documentText: string }>('/api/pro/plugins/generate-document', {
        method: 'POST',
        body: JSON.stringify({
          language: lang,
          documentType: genForum,
          clientName: genClient,
          opponentName: genOpponent,
          claimValueLkr: Number(genClaimLkr) || 0,
          facts: genFacts,
        }),
      });
      setGenOutput(res.documentText);
    } catch (err: unknown) {
      setGenError(err instanceof Error ? err.message : 'Failed to generate legal document.');
    } finally {
      setGenBusy(false);
    }
  };

  const handleLookupCustomTerm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customTermInput.trim()) return;
    setCustomTermBusy(true);
    setCustomTermError('');
    try {
      const entry = await apiFetch<Omit<DictRow, 'id'>>('/api/pro/plugins/dictionary-lookup', {
        method: 'POST',
        body: JSON.stringify({ term: customTermInput.trim(), language: lang }),
      });
      setDictRows((prev) => [{ id: Date.now(), ...entry }, ...prev]);
      setCustomTermInput('');
    } catch (err: unknown) {
      setCustomTermError(err instanceof Error ? err.message : 'Unable to resolve legal term.');
    } finally {
      setCustomTermBusy(false);
    }
  };

  const safeUploads = uploads.filter((u): u is UploadRow => Boolean(u && u.id));
  const selectedUpload = safeUploads.find((u) => u.id === selectedUploadId) || null;

  if (activeTab === 'rag-reader') {
    return (
      <div className="space-y-6">
        <div className="border-b border-zinc-200 dark:border-zinc-800 pb-4">
          <h2 className="text-xl font-bold text-zinc-950 dark:text-white">
            Legal Document Reader & Summarizer (RAG Application - EN / සිංහල / தமிழ்)
          </h2>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            PDPA-isolated vault · Python 3.11 clause chunking · Citation-pinned [Chunk N] Q&A and 6-part practitioner summaries in your active language.
          </p>
        </div>

        <div className="grid gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleIngestRag}
            className="space-y-3 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 lg:col-span-5"
          >
            <h3 className="text-sm font-bold text-zinc-950 dark:text-white">Ingest Legal Document</h3>
            <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-zinc-300 dark:border-zinc-700 p-3 text-xs font-medium hover:bg-zinc-50 dark:hover:bg-zinc-950">
              <Upload className="h-4 w-4" />
              <span>Load .txt / .md Brief or Plaint</span>
              <input type="file" accept=".txt,.md,.csv" onChange={handleUploadFile} className="hidden" />
            </label>
            <input
              type="text"
              value={docTitle}
              onChange={(e) => setDocTitle(e.target.value)}
              placeholder="Document title (e.g., B-Report / Lease Agreement)"
              className="w-full rounded-lg border border-zinc-300 dark:border-zinc-700 bg-transparent px-3 py-2 text-xs"
            />
            <textarea
              rows={7}
              value={docBody}
              onChange={(e) => setDocBody(e.target.value)}
              placeholder="Paste legal document text in English, Sinhala, or Tamil..."
              className="w-full rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 p-3 text-xs"
            />
            {ragError && <p className="text-xs text-red-600">{ragError}</p>}
            <button
              type="submit"
              disabled={ragBusy || docBody.trim().length < 20}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-zinc-950 dark:bg-white px-4 py-2 text-xs font-semibold text-white dark:text-zinc-950 disabled:opacity-50"
            >
              <FileSearch className="h-4 w-4" />
              {ragBusy ? 'Chunking & Summarizing...' : 'Chunk & Generate RAG Summary'}
            </button>
          </form>

          <div className="space-y-4 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-zinc-950 dark:text-white">
                Indexed Vault Documents ({safeUploads.length})
              </h3>
              {safeUploads.length > 0 && (
                <select
                  value={selectedUploadId || ''}
                  onChange={(e) => {
                    setSelectedUploadId(Number(e.target.value));
                    setRagAnswer(null);
                    setRagError('');
                  }}
                  className="rounded-lg border border-zinc-300 dark:border-zinc-700 bg-transparent px-3 py-1.5 text-xs"
                >
                  {safeUploads.map((u) => (
                    <option key={u.id} value={u.id} className="text-zinc-900">
                      {u.fileName} ({u.chunkCount} chunks)
                    </option>
                  ))}
                </select>
              )}
            </div>

            {selectedUpload?.summaryJson ? (
              <div className="space-y-3 text-xs">
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() =>
                      downloadOfficialDocumentPdf({
                        fileName: `document-summary-${selectedUpload.id}.pdf`,
                        heading: `Document Analysis - ${selectedUpload.fileName}`,
                        subHeading: 'Formal Legal Document Summary & Risk Audit',
                        refCode: selectedUpload.fileName,
                        content: [
                          `EXECUTIVE SUMMARY\n${selectedUpload.summaryJson?.executiveSummary || ''}`,
                          selectedUpload.summaryJson?.partiesAndCapacity?.length
                            ? `PARTIES & CAPACITY\n- ${selectedUpload.summaryJson.partiesAndCapacity.join('\n- ')}`
                            : '',
                          selectedUpload.summaryJson?.chronology?.length
                            ? `CHRONOLOGY\n- ${selectedUpload.summaryJson.chronology.join('\n- ')}`
                            : '',
                          selectedUpload.summaryJson?.legalIssues?.length
                            ? `LEGAL ISSUES\n- ${selectedUpload.summaryJson.legalIssues.join('\n- ')}`
                            : '',
                          selectedUpload.summaryJson?.proceduralGapsOrRisks?.length
                            ? `PROCEDURAL GAPS & RISKS\n- ${selectedUpload.summaryJson.proceduralGapsOrRisks.join('\n- ')}`
                            : '',
                        ]
                          .filter(Boolean)
                          .join('\n\n'),
                      })
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 dark:border-zinc-700 px-3 py-1.5 text-[11px] font-semibold hover:bg-zinc-100 dark:hover:bg-zinc-800"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Download Summary (.pdf)</span>
                  </button>
                </div>
                <p className="rounded-lg bg-zinc-50 dark:bg-zinc-950 p-3 text-zinc-800 dark:text-zinc-200">
                  {selectedUpload.summaryJson.executiveSummary}
                </p>
                <div className="grid gap-3 md:grid-cols-2">
                  <div>
                    <h4 className="font-semibold text-zinc-950 dark:text-white">Parties & Capacity</h4>
                    <ul className="mt-1 list-disc pl-4 text-zinc-600 dark:text-zinc-300">
                      {selectedUpload.summaryJson.partiesAndCapacity?.map((x, i) => (
                        <li key={i}>{x}</li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <h4 className="font-semibold text-zinc-950 dark:text-white">Procedural Gaps & Risks</h4>
                    <ul className="mt-1 list-disc pl-4 text-zinc-600 dark:text-zinc-300">
                      {selectedUpload.summaryJson.proceduralGapsOrRisks?.map((x, i) => (
                        <li key={i}>{x}</li>
                      ))}
                    </ul>
                  </div>
                </div>
                <form onSubmit={handleAskRag} className="flex gap-2 border-t border-zinc-200 dark:border-zinc-800 pt-3">
                  <input
                    type="text"
                    value={ragQuestion}
                    onChange={(e) => setRagQuestion(e.target.value)}
                    placeholder="Ask a question grounded strictly in this uploaded document..."
                    className="flex-1 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-transparent px-3 py-2 text-xs"
                  />
                  <button
                    type="submit"
                    disabled={ragBusy}
                    className="rounded-lg bg-zinc-950 dark:bg-white px-4 py-2 text-xs font-semibold text-white dark:text-zinc-950"
                  >
                    Ask RAG
                  </button>
                </form>
                {ragAnswer && (
                  <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 p-3">
                    <p className="whitespace-pre-wrap text-zinc-800 dark:text-zinc-200">{ragAnswer.answer}</p>
                    <p className="mt-2 font-mono text-[11px] text-zinc-500">
                      Cited Chunks: {(ragAnswer.citedChunks || []).map((c) => `[Chunk ${c}]`).join(' · ')}
                    </p>
                  </div>
                )}
              </div>
            ) : (
              <p className="py-12 text-center text-xs text-zinc-500">
                Upload or paste a legal document on the left to generate a trilingual RAG summary and query citations.
              </p>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (activeTab === 'doc-generator') {
    return (
      <div className="space-y-5">
        <div className="border-b border-zinc-200 dark:border-zinc-800 pb-4">
          <h2 className="text-xl font-bold text-zinc-950 dark:text-white">
            Trilingual Legal Document Generator (EN / සිංහල / தமிழ்)
          </h2>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            Generates pleadings, contracts, statutory notices & evaluations · Enforces Electronic Transactions Act s.23 exclusions for wills, POAs & notarial deeds.
          </p>
        </div>
        <div className="grid gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleStandaloneGenerate}
            className="space-y-3 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 lg:col-span-5"
          >
            <select
              value={genForum}
              onChange={(e) => setGenForum(e.target.value)}
              className="w-full rounded-lg border border-zinc-300 dark:border-zinc-700 bg-transparent px-3 py-2 text-xs"
            >
              <option value="District Court Plaint (CPC s.40)" className="text-zinc-900">District Court Plaint (CPC s.40)</option>
              <option value="CPC s.461 One-Month Notice to Attorney General" className="text-zinc-900">CPC s.461 State Notice</option>
              <option value="Commercial High Court Writ / Injunction Petition" className="text-zinc-900">Commercial High Court Petition</option>
              <option value="Labour Tribunal Statement of Claim (IDA s.31B)" className="text-zinc-900">Labour Tribunal Statement of Claim</option>
              <option value="Commercial Supply / Employment Contract (ETA Notice)" className="text-zinc-900">Commercial / Employment Contract</option>
            </select>
            <input
              type="text"
              value={genClient}
              onChange={(e) => setGenClient(e.target.value)}
              placeholder="Client / Petitioner Full Name"
              className="w-full rounded-lg border border-zinc-300 dark:border-zinc-700 bg-transparent px-3 py-2 text-xs"
            />
            <input
              type="text"
              value={genOpponent}
              onChange={(e) => setGenOpponent(e.target.value)}
              placeholder="Opponent / Respondent Name"
              className="w-full rounded-lg border border-zinc-300 dark:border-zinc-700 bg-transparent px-3 py-2 text-xs"
            />
            <input
              type="number"
              min={0}
              value={genClaimLkr}
              onChange={(e) => setGenClaimLkr(e.target.value)}
              placeholder="Claim Value LKR (Optional)"
              className="w-full rounded-lg border border-zinc-300 dark:border-zinc-700 bg-transparent px-3 py-2 font-mono text-xs"
            />
            <textarea
              rows={6}
              value={genFacts}
              onChange={(e) => setGenFacts(e.target.value)}
              placeholder="Enter material chronological facts, sums claimed (LKR), and reliefs sought..."
              className="w-full rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 p-3 text-xs"
            />
            {genError && <p className="text-xs text-red-600 dark:text-red-400">{genError}</p>}
            <button
              type="submit"
              disabled={genBusy || !genFacts.trim()}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-zinc-950 dark:bg-white px-4 py-2 text-xs font-semibold text-white dark:text-zinc-950 disabled:opacity-50"
            >
              <Sparkles className="h-4 w-4" />
              {genBusy ? 'Drafting in Active Language...' : 'Generate Legal Document'}
            </button>
          </form>

          <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 lg:col-span-7 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-zinc-950 dark:text-white">Generated Draft</h3>
              {genOutput && (
                <button
                  type="button"
                  onClick={() =>
                    downloadOfficialDocumentPdf({
                      fileName: `legal-draft-${lang}.pdf`,
                      heading: genForum,
                      subHeading: `${genClient || 'Party A'} v. ${genOpponent || 'Party B'}`,
                      refCode: genForum,
                      content: genOutput,
                    })
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-950 dark:bg-white px-3 py-1.5 text-[11px] font-semibold text-white dark:text-zinc-950"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Download Official Document (.pdf)</span>
                </button>
              )}
            </div>
            <pre className="max-h-[460px] overflow-y-auto whitespace-pre-wrap rounded-xl bg-zinc-50 dark:bg-zinc-950 p-4 font-sans text-xs leading-relaxed text-zinc-800 dark:text-zinc-200">
              {genOutput || 'Complete the form and click Generate Legal Document to produce a structured draft in English, Sinhala, or Tamil.'}
            </pre>
          </div>
        </div>
      </div>
    );
  }

  if (activeTab === 'doc-translator' || activeTab === 'phrase-translator') {
    const isDoc = activeTab === 'doc-translator';
    return (
      <div className="space-y-5">
        <div className="border-b border-zinc-200 dark:border-zinc-800 pb-4">
          <h2 className="text-xl font-bold text-zinc-950 dark:text-white">
            {isDoc
              ? 'Legal Document Translator (Structure & Dictionary Term-Locked)'
              : 'Legal Clause, Latin Maxim & Phrase Translator'}
          </h2>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            Instant EN ↔ සිංහල ↔ தமிழ் legal translation locking canonical Sri Lankan statutory terms with both Formal Court Register and Plain Client Explanation.
          </p>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <div className="space-y-3 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5">
            <div className="flex items-center gap-2 text-xs">
              <select
                value={srcLang}
                onChange={(e) => setSrcLang(e.target.value as Lang)}
                className="flex-1 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-transparent px-3 py-2"
              >
                <option value="en" className="text-zinc-900">From: English</option>
                <option value="si" className="text-zinc-900">From: සිංහල (Sinhala)</option>
                <option value="ta" className="text-zinc-900">From: தமிழ் (Tamil)</option>
              </select>
              <span className="text-zinc-400">→</span>
              <select
                value={dstLang}
                onChange={(e) => setDstLang(e.target.value as Lang)}
                className="flex-1 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-transparent px-3 py-2"
              >
                <option value="si" className="text-zinc-900">To: සිංහල (Sinhala)</option>
                <option value="ta" className="text-zinc-900">To: தமிழ் (Tamil)</option>
                <option value="en" className="text-zinc-900">To: English</option>
              </select>
            </div>

            <textarea
              rows={isDoc ? 10 : 5}
              value={transInput}
              onChange={(e) => setTransInput(e.target.value)}
              placeholder={
                isDoc
                  ? 'Paste full legal deed, IB extract, plaint, or contract clauses preserving numbering...'
                  : 'Enter a legal clause, Latin maxim (e.g., Uberrima Fides, Lis Pendens), or statutory phrase...'
              }
              className="w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 p-3 text-xs"
            />
            {transError && <p className="text-xs text-red-600 dark:text-red-400">{transError}</p>}
            <button
              type="button"
              disabled={transBusy || !transInput.trim()}
              onClick={() => handleTranslate(isDoc ? 'document' : 'phrase')}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-zinc-950 dark:bg-white px-4 py-2 text-xs font-semibold text-white dark:text-zinc-950 disabled:opacity-50"
            >
              <Languages className="h-4 w-4" />
              {transBusy ? 'Translating with Legal Glossary...' : 'Translate with Statutory Term-Lock'}
            </button>
          </div>

          <div className="space-y-4 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-semibold text-zinc-950 dark:text-white">
                Formal Sri Lankan Court Register
              </h3>
              {transOutput?.formalTranslation && (
                <button
                  type="button"
                  onClick={() =>
                    downloadOfficialDocumentPdf({
                      fileName: `translated-legal-document-${srcLang}-to-${dstLang}.pdf`,
                      heading: 'Certified Official Legal Translation',
                      subHeading: `Source: ${srcLang.toUpperCase()} - Target: ${dstLang.toUpperCase()}`,
                      refCode: `${srcLang.toUpperCase()}-${dstLang.toUpperCase()}`,
                      content: `${transOutput.formalTranslation}\n\n${
                        transOutput.plainExplanation
                          ? `EXPLANATORY NOTE\n${transOutput.plainExplanation}`
                          : ''
                      }`,
                    })
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-950 dark:bg-white px-3 py-1.5 text-[11px] font-semibold text-white dark:text-zinc-950"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Download Official PDF</span>
                </button>
              )}
            </div>
            <div>
              <pre className="mt-1 min-h-[140px] whitespace-pre-wrap rounded-xl bg-zinc-50 dark:bg-zinc-950 p-3 font-sans text-xs text-zinc-800 dark:text-zinc-200">
                {transOutput?.formalTranslation || 'Formal court-style translation will appear here.'}
              </pre>
            </div>
            <div>
              <h3 className="text-xs font-semibold text-zinc-950 dark:text-white">
                Plain Client-Facing Explanation
              </h3>
              <p className="mt-2 rounded-xl bg-zinc-50 dark:bg-zinc-950 p-3 text-xs text-zinc-600 dark:text-zinc-300">
                {transOutput?.plainExplanation || 'Client-friendly summary will appear here.'}
              </p>
            </div>
            {transOutput?.lockedTerms && transOutput.lockedTerms.length > 0 && (
              <div className="border-t border-zinc-200 dark:border-zinc-800 pt-3 text-xs text-zinc-500">
                Dictionary Locked Terms:{' '}
                {(transOutput.lockedTerms || []).map((t) => `${t.source} → ${t.target}`).join(' · ')}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (activeTab === 'dictionary') {
    return (
      <div className="space-y-5">
        <div className="flex flex-col gap-3 border-b border-zinc-200 dark:border-zinc-800 pb-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 className="text-xl font-bold text-zinc-950 dark:text-white">
              Trilingual Sri Lankan Legal Dictionary (EN / සිංහල / தமிழ்)
            </h2>
            <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
              Statutory definitions, Roman-Dutch/Latin maxims, Kandyan & Thesawalamai concepts.
            </p>
          </div>
          <div className="relative w-full md:w-72">
            <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-zinc-400" />
            <input
              type="text"
              value={dictQuery}
              onChange={(e) => setDictQuery(e.target.value)}
              placeholder="Search legal terms in EN/SI/TA..."
              className="w-full rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 py-2 pl-9 pr-3 text-xs"
            />
          </div>
        </div>

        <form
          onSubmit={handleLookupCustomTerm}
          className="flex flex-wrap items-center gap-2 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 p-3"
        >
          <input
            type="text"
            value={customTermInput}
            onChange={(e) => setCustomTermInput(e.target.value)}
            placeholder="Lookup any custom legal term or Latin maxim via AI (e.g., Res Judicata, Nemo Dat, Ultra Vires)..."
            className="flex-1 min-w-[220px] rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-2 text-xs"
          />
          <button
            type="submit"
            disabled={customTermBusy || customTermInput.trim().length < 2}
            className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-950 dark:bg-white px-4 py-2 text-xs font-semibold text-white dark:text-zinc-950 disabled:opacity-50"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>{customTermBusy ? 'Looking Up...' : 'AI Trilingual Lookup'}</span>
          </button>
          {customTermError && <p className="w-full text-xs text-red-600">{customTermError}</p>}
        </form>

        <div className="grid gap-4 md:grid-cols-2">
          {dictRows.length === 0 ? (
            <div className="col-span-full rounded-xl border border-zinc-200 dark:border-zinc-800 p-8 text-center text-xs text-zinc-500">
              No matching legal dictionary entries found.
            </div>
          ) : (
            dictRows.map((d) => (
              <div
                key={d.id}
                className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5"
              >
                <div className="text-xs text-zinc-500 dark:text-zinc-400">
                  {d.category} · {d.latinRoot} · <span className="font-mono">{d.statutoryRef}</span>
                </div>
                <h3 className="mt-1 text-base font-bold text-zinc-950 dark:text-white">
                  {d.termEn}
                </h3>
                <p className="mt-1 text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  SI: {d.termSi} · TA: {d.termTa}
                </p>
                <p className="mt-2 text-xs leading-relaxed text-zinc-600 dark:text-zinc-300">
                  {l(d as unknown as Record<string, unknown>, 'definition', lang)}
                </p>
                <p className="mt-2 text-[11px] italic text-zinc-500">
                  Usage: {l(d as unknown as Record<string, unknown>, 'example', lang)}
                </p>
              </div>
            ))
          )}
        </div>
      </div>
    );
  }

  if (activeTab === 'case-library') {
    return (
      <div className="space-y-5">
        <div className="flex flex-col gap-3 border-b border-zinc-200 dark:border-zinc-800 pb-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 className="text-xl font-bold text-zinc-950 dark:text-white">
              Free Case Library (NLR, SLR & Other Reports - Included Free)
            </h2>
            <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
              Primary Sri Lankan appellate digests with ratio decidendi & structured facts/reasoning in EN, SI, TA.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {(['ALL', 'NLR', 'SLR', 'OTHER'] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setCaseSeries(s)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                  caseSeries === s
                    ? 'bg-zinc-950 dark:bg-white text-white dark:text-zinc-950'
                    : 'border border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300'
                }`}
              >
                {s}
              </button>
            ))}
            <input
              type="text"
              value={caseQuery}
              onChange={(e) => setCaseQuery(e.target.value)}
              placeholder="Filter citation or case..."
              className="rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-1.5 text-xs"
            />
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-5">
            {cases.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setSelectedCase(c)}
                className={`w-full rounded-xl border p-4 text-left transition-colors ${
                  selectedCase?.id === c.id
                    ? 'border-zinc-950 bg-zinc-950 text-white dark:border-white dark:bg-white dark:text-zinc-950'
                    : 'border-zinc-200 bg-white hover:border-zinc-400 dark:border-zinc-800 dark:bg-zinc-900'
                }`}
              >
                <div className="font-mono text-xs opacity-75">
                  {c.series} · {c.citation} · {c.decisionDate}
                </div>
                <div className="mt-1 text-sm font-bold">{c.caseName}</div>
                <div className="mt-1 text-xs opacity-80">{c.legalArea}</div>
              </button>
            ))}
          </div>

          <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6 lg:col-span-7">
            {selectedCase ? (
              <div className="space-y-4 text-xs">
                <div className="flex flex-wrap items-start justify-between gap-2 border-b border-zinc-200 dark:border-zinc-800 pb-3">
                  <div>
                    <div className="font-mono text-zinc-500">
                      {selectedCase.citation} · {selectedCase.court} · {selectedCase.judges}
                    </div>
                    <h3 className="mt-1 text-lg font-bold text-zinc-950 dark:text-white">
                      {selectedCase.caseName}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      downloadOfficialDocumentPdf({
                        fileName: `${selectedCase.citation.replace(/\s+/g, '-')}-digest.pdf`,
                        heading: `${selectedCase.caseName} (${selectedCase.citation})`,
                        subHeading: `${selectedCase.court} - Judges: ${selectedCase.judges}`,
                        refCode: selectedCase.citation,
                        content: [
                          `HELD\n${l(selectedCase as unknown as Record<string, unknown>, 'held', lang)}`,
                          `RATIO DECIDENDI\n${l(selectedCase as unknown as Record<string, unknown>, 'ratio', lang)}`,
                          `FACTS\n${l(selectedCase as unknown as Record<string, unknown>, 'facts', lang)}`,
                          `REASONING\n${l(selectedCase as unknown as Record<string, unknown>, 'reasoning', lang)}`,
                          `FINAL ORDER\n${l(selectedCase as unknown as Record<string, unknown>, 'finalOrder', lang)}`,
                          `STATUTES REFERENCED\n${selectedCase.statutoryRefs.join(', ')}`,
                        ].join('\n\n'),
                      })
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-zinc-300 dark:border-zinc-700 px-3 py-1.5 text-[11px] font-semibold hover:bg-zinc-100 dark:hover:bg-zinc-800"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Official PDF</span>
                  </button>
                </div>
                <div>
                  <h4 className="font-semibold text-zinc-950 dark:text-white">Held</h4>
                  <p className="mt-1 text-zinc-700 dark:text-zinc-300">
                    {l(selectedCase as unknown as Record<string, unknown>, 'held', lang)}
                  </p>
                </div>
                <div>
                  <h4 className="font-semibold text-zinc-950 dark:text-white">Ratio Decidendi</h4>
                  <p className="mt-1 text-zinc-700 dark:text-zinc-300">
                    {l(selectedCase as unknown as Record<string, unknown>, 'ratio', lang)}
                  </p>
                </div>
                <div>
                  <h4 className="font-semibold text-zinc-950 dark:text-white">Facts & Reasoning</h4>
                  <p className="mt-1 text-zinc-600 dark:text-zinc-400">
                    {l(selectedCase as unknown as Record<string, unknown>, 'facts', lang)}{' '}
                    {l(selectedCase as unknown as Record<string, unknown>, 'reasoning', lang)}
                  </p>
                </div>
                <div>
                  <h4 className="font-semibold text-zinc-950 dark:text-white">Final Order</h4>
                  <p className="mt-1 text-zinc-700 dark:text-zinc-300">
                    {l(selectedCase as unknown as Record<string, unknown>, 'finalOrder', lang)}
                  </p>
                </div>
                <div className="border-t border-zinc-200 dark:border-zinc-800 pt-3 font-mono text-[11px] text-zinc-500">
                  Statutes Referenced: {selectedCase.statutoryRefs.join(' · ')} · Checked {selectedCase.dateChecked}
                </div>
              </div>
            ) : (
              <p className="text-xs text-zinc-500">Select a report from the list.</p>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (activeTab === 'statute-library') {
    return (
      <div className="space-y-6">
        <div className="flex flex-col gap-3 border-b border-zinc-200 dark:border-zinc-800 pb-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 className="text-xl font-bold text-zinc-950 dark:text-white">
              Free Statutes, Gazettes & Extraordinary Gazettes Library
            </h2>
            <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
              Acts, Ordinances, Amendments, Constitution & Extraordinary Gazettes in EN / සිංහල / தமிழ் (IP Act s.8(b) official primary law).
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {(['ALL', 'constitution', 'act', 'ordinance', 'amendment'] as const).map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setStatuteCat(c)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize ${
                  statuteCat === c
                    ? 'bg-zinc-950 dark:bg-white text-white dark:text-zinc-950'
                    : 'border border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300'
                }`}
              >
                {c}
              </button>
            ))}
            <input
              type="text"
              value={statuteQuery}
              onChange={(e) => setStatuteQuery(e.target.value)}
              placeholder="Search Act / Cap..."
              className="rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-1.5 text-xs"
            />
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          {statutes.map((s) => (
            <div
              key={s.id}
              className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5"
            >
              <div className="font-mono text-xs text-zinc-500">
                {s.category.toUpperCase()} · {s.actNumber} · Commenced {s.commencementDate}
              </div>
              <h3 className="mt-1 text-sm font-bold text-zinc-950 dark:text-white">
                {l(s as unknown as Record<string, unknown>, 'title', lang)}
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-zinc-600 dark:text-zinc-300">
                {l(s as unknown as Record<string, unknown>, 'summary', lang)}
              </p>
            </div>
          ))}
        </div>

        <div className="space-y-3">
          <h3 className="text-base font-bold text-zinc-950 dark:text-white">
            Ordinary & Extraordinary Gazettes (Dynamic Threshold Registry)
          </h3>
          <div className="grid gap-4 md:grid-cols-3">
            {gazettes.map((g) => (
              <div
                key={g.id}
                className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 p-4"
              >
                <div className="font-mono text-xs text-zinc-500">
                  {g.type.toUpperCase()} · {g.gazetteNumber} · {g.publishedDate}
                </div>
                <h4 className="mt-1 text-sm font-semibold text-zinc-950 dark:text-white">
                  {l(g as unknown as Record<string, unknown>, 'title', lang)}
                </h4>
                <p className="mt-1.5 text-xs text-zinc-600 dark:text-zinc-300">
                  {l(g as unknown as Record<string, unknown>, 'summary', lang)}
                </p>
                {g.monetaryThresholdLkr && (
                  <p className="mt-2 font-mono text-xs font-semibold text-zinc-950 dark:text-white tabular-nums">
                    Threshold: LKR {g.monetaryThresholdLkr.toLocaleString()}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // legal-news
  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 border-b border-zinc-200 dark:border-zinc-800 pb-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h2 className="text-xl font-bold text-zinc-950 dark:text-white">
            Sri Lankan Legal News & Trending Legal Topics
          </h2>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            Gazette updates, statutory threshold alerts, and appellate jurisprudence digests (Contempt & Sub Judice compliant).
          </p>
        </div>
        <div className="flex gap-2">
          {(['all', 'news', 'trending'] as const).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => setNewsKind(k)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize ${
                newsKind === k
                  ? 'bg-zinc-950 dark:bg-white text-white dark:text-zinc-950'
                  : 'border border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300'
              }`}
            >
              {k === 'all' ? 'All Updates' : k === 'news' ? 'Legal News' : 'Trending Topics'}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {newsRows.map((n) => (
          <div
            key={n.id}
            className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5"
          >
            <div className="flex items-center gap-2 font-mono text-xs text-zinc-500">
              <Newspaper className="h-3.5 w-3.5" />
              <span>{n.kind.toUpperCase()}</span>
              <span>·</span>
              <span>{n.publishedDate}</span>
              <span>·</span>
              <span>{n.linkedCitation}</span>
            </div>
            <h3 className="mt-2 text-base font-bold text-zinc-950 dark:text-white">
              {l(n as unknown as Record<string, unknown>, 'title', lang)}
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-zinc-600 dark:text-zinc-300">
              {l(n as unknown as Record<string, unknown>, 'summary', lang)}
            </p>
            <div className="mt-3 rounded-lg bg-zinc-50 dark:bg-zinc-950 p-3 text-xs text-zinc-800 dark:text-zinc-200">
              <strong>Practice Impact:</strong> {l(n as unknown as Record<string, unknown>, 'impact', lang)}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

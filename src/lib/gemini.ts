import 'dotenv/config';
import { GenerateContentParameters, GenerateContentResponse, GoogleGenAI, Type } from '@google/genai';

export const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

const MODEL_NAME = 'gemini-4-hydrogen';
const FALLBACK_MODEL_NAME = 'gemini-3.1-flash-lite';

function languageLabel(lang: string): string {
  if (lang === 'si') return 'Sinhala (සිංහල)';
  if (lang === 'ta') return 'Tamil (தமிழ்)';
  return 'English';
}

function formatGeminiError(err: unknown): Error {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('API_KEY_INVALID') || raw.includes('API key not valid')) {
    return new Error('Gemini API key is invalid or missing. Check Settings > Secrets.');
  }
  if (raw.includes('429') || raw.includes('RESOURCE_EXHAUSTED')) {
    return new Error(
      'AI request quota temporarily exceeded. Please wait a moment and retry, or select a billing-enabled API key in Settings > Secrets.'
    );
  }
  if (raw.includes('503') || raw.includes('UNAVAILABLE')) {
    return new Error('The AI legal model is temporarily busy. Please retry in a few seconds.');
  }
  try {
    const parsed = JSON.parse(raw) as { error?: { message?: string } };
    if (parsed?.error?.message) return new Error(parsed.error.message);
  } catch {
    // not JSON
  }
  return err instanceof Error ? err : new Error(raw || 'AI service request failed.');
}

function isRetryableGeminiError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return (
    msg.includes('503') ||
    msg.includes('UNAVAILABLE') ||
    msg.includes('429') ||
    msg.includes('RESOURCE_EXHAUSTED')
  );
}

async function callGeminiWithRetry(
  params: GenerateContentParameters
): Promise<GenerateContentResponse> {
  if (!process.env.GEMINI_API_KEY) {
    throw new Error('Gemini API key is not configured on the server.');
  }
  const delays = [800, 1800];
  let lastError: unknown;
  for (let attempt = 0; attempt <= delays.length; attempt++) {
    try {
      return await ai.models.generateContent(params);
    } catch (err) {
      lastError = err;
      if (isRetryableGeminiError(err) && attempt < delays.length) {
        await new Promise((r) => setTimeout(r, delays[attempt]));
        continue;
      }
      break;
    }
  }
  if (isRetryableGeminiError(lastError) && params.model !== FALLBACK_MODEL_NAME) {
    try {
      return await ai.models.generateContent({
        ...params,
        model: FALLBACK_MODEL_NAME,
      });
    } catch (fallbackErr) {
      throw formatGeminiError(fallbackErr);
    }
  }
  throw formatGeminiError(lastError);
}

function safeParseJsonObject<T>(rawText: string | undefined): T {
  const cleaned = (rawText || '{}')
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  return JSON.parse(cleaned || '{}') as T;
}

export async function askSecondBrain(params: {
  query: string;
  areaTitle: string;
  language: string;
  retrievedLaws: Array<{ title: string; actNumber: string; summary: string; dateChecked: string }>;
  retrievedCases: Array<{ citation: string; caseName: string; held: string; dateChecked: string }>;
  rightsMapContext: {
    summary: string;
    authorityName: string;
    authorityContact: string;
    deadlineRule: string;
    statutes: string[];
  };
  imageBase64?: string;
  imageMimeType?: string;
}) {
  const targetLang = languageLabel(params.language);

  const systemInstruction = `You are Neethi's Sri Lankan Legal Second Brain Assistant.
STRICT COMPLIANCE RULES:
1. Respond ENTIRELY in ${targetLang}.
2. Follow "Source or Silence": ONLY cite Sri Lankan statutes, provisions, authorities, deadlines, and case citations present in the VERIFIED CORPUS provided below. If the verified corpus does not cover the user's factual scenario, set sourceVerified=false and direct the user to the Legal Aid Commission of Sri Lanka or an enrolled Attorney-at-Law.
3. Keep the tone plain, clear, calm, and structured.
4. Always state clearly that this is "Legal information, not legal advice".
5. Never comment on live sub judice trials or real sitting judges.
6. If land deeds, wills, or powers of attorney are involved, remind the user of Electronic Transactions Act No. 19 of 2006 s.23 exclusions requiring paper/notarial attestation.`;

  const corpusText = `
VERIFIED RIGHTS MAP (${params.areaTitle}):
Summary: ${params.rightsMapContext.summary}
Primary Authority: ${params.rightsMapContext.authorityName} (${params.rightsMapContext.authorityContact})
Deadline Rule: ${params.rightsMapContext.deadlineRule}
Primary Statutes: ${params.rightsMapContext.statutes.join('; ')}

VERIFIED STATUTES FROM DATABASE:
${params.retrievedLaws.map((l) => `- ${l.actNumber}: ${l.title} — ${l.summary} [Checked: ${l.dateChecked}]`).join('\n')}

VERIFIED CASE REPORTS FROM DATABASE:
${params.retrievedCases.map((c) => `- ${c.caseName} (${c.citation}) — Held: ${c.held} [Checked: ${c.dateChecked}]`).join('\n')}
`;

  const contents: Array<{ text?: string; inlineData?: { mimeType: string; data: string } }> = [
    { text: `${corpusText}\n\nUSER ENQUIRY: ${params.query}` },
  ];

  if (params.imageBase64 && params.imageMimeType) {
    contents.unshift({
      inlineData: { mimeType: params.imageMimeType, data: params.imageBase64 },
    });
  }

  const response = await callGeminiWithRetry({
    model: MODEL_NAME,
    contents: contents.length === 1 ? contents[0].text! : { parts: contents },
    config: {
      systemInstruction,
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          whatHappened: { type: Type.STRING },
          yourRights: { type: Type.STRING },
          remedies: { type: Type.ARRAY, items: { type: Type.STRING } },
          deadlines: { type: Type.STRING },
          recommendedRoute: { type: Type.STRING },
          recommendedAuthority: { type: Type.STRING },
          citations: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                reference: { type: Type.STRING },
                relevance: { type: Type.STRING },
                checkedDate: { type: Type.STRING },
              },
            },
          },
          sourceVerified: { type: Type.BOOLEAN },
          disclaimer: { type: Type.STRING },
        },
        required: [
          'title',
          'whatHappened',
          'yourRights',
          'remedies',
          'deadlines',
          'recommendedRoute',
          'recommendedAuthority',
          'citations',
          'sourceVerified',
          'disclaimer',
        ],
      },
    },
  });

  const parsed = safeParseJsonObject<{
    title?: string;
    whatHappened?: string;
    yourRights?: string;
    remedies?: string[];
    deadlines?: string;
    recommendedRoute?: string;
    recommendedAuthority?: string;
    citations?: Array<{ reference?: string; relevance?: string; checkedDate?: string }>;
    sourceVerified?: boolean;
    disclaimer?: string;
  }>(response.text);

  return {
    title: parsed.title || params.areaTitle,
    whatHappened: parsed.whatHappened || '',
    yourRights: parsed.yourRights || '',
    remedies: Array.isArray(parsed.remedies) ? parsed.remedies.filter(Boolean) : [],
    deadlines: parsed.deadlines || params.rightsMapContext.deadlineRule,
    recommendedRoute: parsed.recommendedRoute || 'authority',
    recommendedAuthority: parsed.recommendedAuthority || params.rightsMapContext.authorityName,
    citations: Array.isArray(parsed.citations)
      ? parsed.citations.map((c) => ({
          reference: c.reference || '',
          relevance: c.relevance || '',
          checkedDate: c.checkedDate || '',
        }))
      : [],
    sourceVerified: Boolean(parsed.sourceVerified),
    disclaimer: parsed.disclaimer || 'Legal information, not legal advice.',
  };
}

export async function generatePublicDocument(params: {
  language: string;
  areaName: string;
  templateTitle: string;
  authorityName: string;
  userFacts: {
    complainantName: string;
    complainantAddress: string;
    respondentName: string;
    respondentAddress: string;
    incidentDate: string;
    claimAmountLkr?: string;
    summaryOfFacts: string;
    reliefRequested: string;
  };
  verifiedStatutes: string[];
}) {
  const targetLang = languageLabel(params.language);
  const response = await callGeminiWithRetry({
    model: MODEL_NAME,
    contents: `Draft a formal Sri Lankan pre-action/authority complaint document in ${targetLang}.
Template: ${params.templateTitle}
Legal Area: ${params.areaName}
Recipient Authority / Respondent: ${params.authorityName}
Applicable Verified Statutes: ${params.verifiedStatutes.join(', ')}

Facts Provided:
- Complainant: ${params.userFacts.complainantName}, ${params.userFacts.complainantAddress}
- Respondent: ${params.userFacts.respondentName}, ${params.userFacts.respondentAddress}
- Incident Date: ${params.userFacts.incidentDate}
- Claim / Value (if applicable): ${params.userFacts.claimAmountLkr || 'N/A'}
- Factual Summary: ${params.userFacts.summaryOfFacts}
- Relief Sought: ${params.userFacts.reliefRequested}

Include formal Sri Lankan headings, reference date placeholder, itemized facts, statutory grounds strictly from the Applicable Verified Statutes above, clear cure window / demand, and signature block.`,
    config: {
      systemInstruction: `Draft in ${targetLang} only. Cite only the verified statutes provided. Note clearly at the bottom: "Drafting aid — verify facts and statutory dates before signature."`,
    },
  });
  return response.text || '';
}

export async function generatePublicDocumentPack(params: {
  language: string;
  areaName: string;
  authorityName: string;
  templates: Array<{ id: string; title: string; templateType: string }>;
  userFacts: {
    complainantName: string;
    complainantAddress: string;
    respondentName: string;
    respondentAddress: string;
    incidentDate: string;
    claimAmountLkr?: string;
    summaryOfFacts: string;
    reliefRequested: string;
  };
  verifiedStatutes: string[];
}): Promise<Array<{ id: string; title: string; templateType: string; content: string; generatedAt: string }>> {
  const targetLang = languageLabel(params.language);
  const templates = params.templates.length
    ? params.templates
    : [{ id: 'primary-complaint', title: 'Formal Demand & Authority Complaint', templateType: 'authority_complaint' }];

  const response = await callGeminiWithRetry({
    model: MODEL_NAME,
    contents: `Draft EVERY document template listed below for this single Sri Lankan legal complaint in ${targetLang}.
Legal Area: ${params.areaName}
Recipient Authority / Respondent: ${params.authorityName}
Applicable Verified Statutes: ${params.verifiedStatutes.join(', ')}

Templates to draft (${templates.length}):
${templates.map((t, i) => `${i + 1}. [id=${t.id}] ${t.title} (${t.templateType})`).join('\n')}

Facts Provided:
- Complainant: ${params.userFacts.complainantName}, ${params.userFacts.complainantAddress}
- Respondent: ${params.userFacts.respondentName}, ${params.userFacts.respondentAddress}
- Incident Date: ${params.userFacts.incidentDate}
- Claim / Value (if applicable): ${params.userFacts.claimAmountLkr || 'N/A'}
- Factual Summary: ${params.userFacts.summaryOfFacts}
- Relief Sought: ${params.userFacts.reliefRequested}

For each template, produce a complete formal Sri Lankan legal document with formal headings, reference date placeholder, numbered factual paragraphs, statutory grounds strictly from the Applicable Verified Statutes above, cure demand or prayer, Schedule of Documents, and signature block.`,
    config: {
      systemInstruction: `Draft strictly in ${targetLang}. Cite only the verified statutes provided. Return JSON array matching all requested template IDs. Note clearly at the end of each draft: "Drafting aid — verify facts and statutory dates before signature."`,
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          documents: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                id: { type: Type.STRING },
                title: { type: Type.STRING },
                content: { type: Type.STRING },
              },
              required: ['id', 'title', 'content'],
            },
          },
        },
        required: ['documents'],
      },
    },
  });

  const parsed = safeParseJsonObject<{
    documents?: Array<{ id?: string; title?: string; content?: string }>;
  }>(response.text);
  const byId = new globalThis.Map<string, { title?: string; content?: string }>();
  for (const d of parsed.documents || []) {
    if (d.id) byId.set(d.id, d);
  }
  const nowIso = new Date().toISOString();
  return templates.map((tpl, idx) => {
    const matched = byId.get(tpl.id) || parsed.documents?.[idx];
    const content = (matched?.content || '').trim();
    return {
      id: tpl.id,
      title: tpl.title,
      templateType: tpl.templateType,
      content:
        content ||
        `${tpl.title}\n\nTo: ${params.authorityName}\nFrom: ${params.userFacts.complainantName} (${params.userFacts.complainantAddress})\nAgainst: ${params.userFacts.respondentName} (${params.userFacts.respondentAddress})\nDate of Incident: ${params.userFacts.incidentDate}\n\nFacts:\n${params.userFacts.summaryOfFacts}\n\nRelief Requested:\n${params.userFacts.reliefRequested}\n\nApplicable Statutes:\n${params.verifiedStatutes.join(', ')}\n\nDrafting aid — verify facts and statutory dates before signature.`,
      generatedAt: nowIso,
    };
  });
}

export async function summarizeUploadedDocument(params: {
  fileName: string;
  language: string;
  chunks: Array<{ chunkIndex: number; content: string }>;
}) {
  const targetLang = languageLabel(params.language);
  const joined = params.chunks
    .slice(0, 14)
    .map((c) => `[Chunk ${c.chunkIndex}] ${c.content}`)
    .join('\n\n');

  const response = await callGeminiWithRetry({
    model: MODEL_NAME,
    contents: `Analyze this uploaded Sri Lankan legal document ("${params.fileName}") and output a structured practitioner RAG summary in ${targetLang}.\n\nDOCUMENT CHUNKS:\n${joined}`,
    config: {
      systemInstruction: `Respond strictly in ${targetLang}. Every factual assertion must cite [Chunk N] from the text provided. Do not invent facts or case citations not present in the document.`,
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          executiveSummary: { type: Type.STRING },
          partiesAndCapacity: { type: Type.ARRAY, items: { type: Type.STRING } },
          chronology: { type: Type.ARRAY, items: { type: Type.STRING } },
          legalIssues: { type: Type.ARRAY, items: { type: Type.STRING } },
          statutesMentioned: { type: Type.ARRAY, items: { type: Type.STRING } },
          proceduralGapsOrRisks: { type: Type.ARRAY, items: { type: Type.STRING } },
        },
        required: [
          'executiveSummary',
          'partiesAndCapacity',
          'chronology',
          'legalIssues',
          'statutesMentioned',
          'proceduralGapsOrRisks',
        ],
      },
    },
  });

  const parsed = safeParseJsonObject<Record<string, unknown>>(response.text);
  return {
    executiveSummary: typeof parsed.executiveSummary === 'string' ? parsed.executiveSummary : '',
    partiesAndCapacity: Array.isArray(parsed.partiesAndCapacity) ? parsed.partiesAndCapacity : [],
    chronology: Array.isArray(parsed.chronology) ? parsed.chronology : [],
    legalIssues: Array.isArray(parsed.legalIssues) ? parsed.legalIssues : [],
    statutesMentioned: Array.isArray(parsed.statutesMentioned) ? parsed.statutesMentioned : [],
    proceduralGapsOrRisks: Array.isArray(parsed.proceduralGapsOrRisks)
      ? parsed.proceduralGapsOrRisks
      : [],
  };
}

export async function queryUploadedDocumentRAG(params: {
  fileName: string;
  question: string;
  language: string;
  relevantChunks: Array<{ chunkIndex: number; content: string }>;
}) {
  const targetLang = languageLabel(params.language);
  const context = params.relevantChunks
    .map((c) => `[Chunk ${c.chunkIndex}]\n${c.content}`)
    .join('\n\n');

  const response = await callGeminiWithRetry({
    model: MODEL_NAME,
    contents: `Document: ${params.fileName}\n\nRETRIEVED PASSAGES:\n${context}\n\nQUESTION: ${params.question}`,
    config: {
      systemInstruction: `Answer in ${targetLang} strictly from the RETRIEVED PASSAGES. Pin citations as [Chunk N]. If the answer is not in the passages, say clearly that the uploaded document does not contain that information.`,
    },
  });

  return response.text || '';
}

export async function generateLegalPleading(params: {
  sectionCode: string;
  forumName: string;
  language: string;
  caseTitle: string;
  clientName: string;
  opponentName: string;
  claimValueLkr: number;
  factsSummary: string;
  statutes: string[];
  evidenceMarks: string[];
  customInstructions: string;
}) {
  const targetLang = languageLabel(params.language);
  const response = await callGeminiWithRetry({
    model: MODEL_NAME,
    contents: `Draft a practitioner-ready Sri Lankan court/pre-litigation document in ${targetLang}.
Section / Track: Phase 03 Section ${params.sectionCode}
Court / Forum: ${params.forumName}
Case Title: ${params.caseTitle}
Client / Petitioner / Plaintiff: ${params.clientName}
Opponent / Respondent / Defendant: ${params.opponentName}
Claim Value (LKR): ${params.claimValueLkr}
Applicable Statutes: ${params.statutes.join('; ')}
Document Schedule Marks: ${params.evidenceMarks.join(', ') || 'P-1, P-2 (to be annexed)'}
Material Facts & Prayers: ${params.factsSummary}
Specific Practitioner Instructions: ${params.customInstructions}

Follow exact Sri Lankan court formatting conventions (formal caption, jurisdiction paragraph, numbered chronological paragraphs of material facts—not evidence, statutory cause of action, numbered Prayers, Schedule of Documents, and Verification/Signature block).`,
    config: {
      systemInstruction: `Respond strictly in ${targetLang} with authentic Sri Lankan judicial pleading structure.`,
    },
  });

  return response.text || '';
}

export async function translateLegalText(params: {
  text: string;
  sourceLang: string;
  targetLang: string;
  mode: 'document' | 'phrase';
  glossaryLocks: Array<{ source: string; target: string; statute: string }>;
}) {
  const src = languageLabel(params.sourceLang);
  const dst = languageLabel(params.targetLang);
  const glossaryPrompt = params.glossaryLocks.length
    ? `\nCANONICAL SRI LANKAN LEGAL GLOSSARY TERMS (use these exact translations):\n${params.glossaryLocks
        .map((g) => `- "${g.source}" -> "${g.target}" (${g.statute})`)
        .join('\n')}`
    : '';

  const response = await callGeminiWithRetry({
    model: MODEL_NAME,
    contents: `Translate this Sri Lankan legal ${params.mode} from ${src} to ${dst}.${glossaryPrompt}\n\nSOURCE TEXT:\n${params.text}`,
    config: {
      systemInstruction: `Provide both a Formal Sri Lankan Court Register translation preserving numbering/headings AND a concise Plain Explanation for client understanding in ${dst}.`,
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          formalTranslation: { type: Type.STRING },
          plainExplanation: { type: Type.STRING },
        },
        required: ['formalTranslation', 'plainExplanation'],
      },
    },
  });

  const parsed = safeParseJsonObject<{
    formalTranslation?: string;
    plainExplanation?: string;
  }>(response.text);
  return {
    formalTranslation: parsed.formalTranslation || '',
    plainExplanation: parsed.plainExplanation || '',
  };
}

export async function generateAdvisorMemo(params: {
  language: string;
  caseTitle: string;
  legalCategory: string;
  facts: string;
  prescriptionSummary: string;
  jurisdictionSummary: string;
  statutes: string[];
  cases: string[];
}) {
  const targetLang = languageLabel(params.language);
  const response = await callGeminiWithRetry({
    model: MODEL_NAME,
    contents: `Prepare a Phase 1 Step 5 Sri Lankan Legal Opinion / Case Evaluation Memo in ${targetLang}.
Matter: ${params.caseTitle} (${params.legalCategory})
Deterministic Limitation Audit: ${params.prescriptionSummary}
Deterministic Jurisdiction & Track Audit: ${params.jurisdictionSummary}
Verified Statutes: ${params.statutes.join('; ')}
Verified Precedents: ${params.cases.join('; ')}
Material Facts: ${params.facts}`,
    config: {
      systemInstruction: `Respond in ${targetLang}. Structure into 6 Sri Lankan practitioner sections: (1) Applicable Statutes, (2) Verified Precedents, (3) Proof vs. Elements Matrix, (4) Prescription & Pre-Action Risk, (5) Quantum & Costs Assessment, (6) Recommended Forum & Strategy.`,
    },
  });

  return response.text || '';
}

export async function generateStandaloneDocument(params: {
  language: string;
  documentType: string;
  clientName: string;
  opponentName: string;
  claimValueLkr: number;
  facts: string;
  statutes: string[];
}) {
  const targetLang = languageLabel(params.language);
  const response = await callGeminiWithRetry({
    model: MODEL_NAME,
    contents: `Draft a complete, practitioner-ready Sri Lankan legal document in ${targetLang}.
Document Type / Forum: ${params.documentType}
First Party / Petitioner / Plaintiff: ${params.clientName}
Second Party / Respondent / Defendant: ${params.opponentName}
Monetary Value (LKR): ${params.claimValueLkr > 0 ? params.claimValueLkr.toLocaleString() : 'Not specified / Non-monetary relief'}
Verified Sri Lankan Statutes Reference: ${params.statutes.join('; ')}
Material Facts, Obligations & Prayers: ${params.facts}

Include formal Sri Lankan headings/caption, jurisdiction & prescription compliance clauses, numbered factual paragraphs, statutory grounds, prayers/remedies, Schedule of Documents, and signature/jurat block. Remind clearly if Electronic Transactions Act No. 19 of 2006 s.23 paper/notarial attestation applies.`,
    config: {
      systemInstruction: `Draft strictly in ${targetLang} following authentic Sri Lankan judicial and conveyancing drafting standards.`,
    },
  });

  return response.text || '';
}

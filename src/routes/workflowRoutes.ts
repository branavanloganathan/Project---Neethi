import crypto from 'node:crypto';
import express from 'express';
import { and, asc, desc, eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  adrMatters,
  adrStepData,
  caseDocuments,
  caseEvidence,
  caseStepData,
  caseWitnesses,
  chamberCases,
  consentLogs,
  courtLanguageRules,
  simScores,
  simSessions,
  simTurns,
} from '../db/schema.ts';
import {
  assistWorkflowDrafting,
  classifyCourtroomUtteranceAI,
  phraseCourtroomResponseAI,
  type CourtroomClassificationResult,
} from '../lib/gemini.ts';
import {
  COURT_STRUCTURE_RULES,
  TRIAL_OBJECTION_RULES,
  type CourtCode,
  validateMeaningfulInput,
} from '../lib/legal-rules.ts';
import { type PrimaryDeskCode } from '../lib/pricing-and-districts.ts';
import { AuthRequest, requireAuth } from '../middleware/auth.ts';

type RequireDeskMiddleware = (
  desk: PrimaryDeskCode
) => (req: AuthRequest, res: express.Response, next: express.NextFunction) => void;

function parseId(raw: string | undefined): number | null {
  if (!raw || !/^\d+$/.test(raw)) return null;
  const n = Number(raw);
  return Number.isSafeInteger(n) && n > 0 ? n : null;
}

function evaluateFixedTrialRules(params: {
  courtType: CourtCode;
  stepNumber: number;
  classification: CourtroomClassificationResult;
  difficulty: 'learner' | 'standard' | 'hard';
}) {
  const triggeredRuleCodes: string[] = [];
  const explanations: string[] = [];
  let xpDelta = 15;

  const isChiefStage = params.stepNumber === 4;
  const isReExamStage = params.stepNumber === 6;
  const {
    isLeadingQuestion,
    callsForHearsay,
    outsidePleadings,
    refersUnlistedDocument,
    oralVaryingWritten,
    policeConfessionAttempt,
    isArgumentativeOrCompound,
    addressedBenchProperly,
    citesAuthorityOrRecord,
  } = params.classification;

  if (isLeadingQuestion && (isChiefStage || isReExamStage)) {
    triggeredRuleCodes.push('leading_in_chief');
    explanations.push(TRIAL_OBJECTION_RULES.leading_in_chief.sustainedMessageEn);
    xpDelta -= 10;
  }
  if (callsForHearsay) {
    triggeredRuleCodes.push('hearsay');
    explanations.push(TRIAL_OBJECTION_RULES.hearsay.sustainedMessageEn);
    xpDelta -= 10;
  }
  if (outsidePleadings) {
    triggeredRuleCodes.push('outside_pleadings');
    explanations.push(TRIAL_OBJECTION_RULES.outside_pleadings.sustainedMessageEn);
    xpDelta -= 10;
  }
  if (refersUnlistedDocument) {
    triggeredRuleCodes.push('unlisted_document');
    explanations.push(TRIAL_OBJECTION_RULES.unlisted_document.sustainedMessageEn);
    xpDelta -= 10;
  }
  if (oralVaryingWritten) {
    triggeredRuleCodes.push('oral_varying_written');
    explanations.push(TRIAL_OBJECTION_RULES.oral_varying_written.sustainedMessageEn);
    xpDelta -= 10;
  }
  if (policeConfessionAttempt) {
    triggeredRuleCodes.push('police_confession_bar');
    explanations.push(TRIAL_OBJECTION_RULES.police_confession_bar.sustainedMessageEn);
    xpDelta -= 15;
  }
  if (isArgumentativeOrCompound) {
    triggeredRuleCodes.push('argumentative_or_compound');
    explanations.push(TRIAL_OBJECTION_RULES.argumentative_or_compound.sustainedMessageEn);
    xpDelta -= 5;
  }

  if (addressedBenchProperly) xpDelta += 5;
  if (citesAuthorityOrRecord) xpDelta += 10;

  let rulingDirection: 'none' | 'warn' | 'sustained_against_user' | 'sustained_for_user' | 'praise' =
    'none';
  if (triggeredRuleCodes.length > 0) {
    rulingDirection = params.difficulty === 'learner' ? 'warn' : 'sustained_against_user';
  } else if (addressedBenchProperly && citesAuthorityOrRecord) {
    rulingDirection = 'praise';
  }

  return {
    triggeredRuleCodes,
    rulingDirection,
    ruleExplanation:
      explanations.join(' ') ||
      (rulingDirection === 'praise'
        ? 'Counsel complied with Evidence Ordinance and proper Sri Lankan court etiquette.'
        : 'Proceed strictly within the settled Issues and Case Bible.'),
    xpDelta: Math.max(-20, Math.min(35, xpDelta)),
  };
}

export function createWorkflowRouter(deps: { requireDesk: RequireDeskMiddleware }) {
  const router = express.Router();
  const requirePractice = deps.requireDesk('practice');
  const requireAdr = deps.requireDesk('adr');

  // ---------------- WORKFLOW CASES (PHASES 1-8) ----------------
  router.get('/workflow/cases', requireAuth, requirePractice, async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
      const cases = await db
        .select()
        .from(chamberCases)
        .where(eq(chamberCases.userUid, uid))
        .orderBy(desc(chamberCases.updatedAt));
      const allSteps = await db
        .select()
        .from(caseStepData)
        .where(eq(caseStepData.userUid, uid));
      const allDocs = await db
        .select()
        .from(caseDocuments)
        .where(eq(caseDocuments.userUid, uid))
        .orderBy(desc(caseDocuments.createdAt));

      res.json({ cases, stepData: allSteps, documents: allDocs });
    } catch (error) {
      console.error('GET /api/pro/workflow/cases error:', error);
      res.status(500).json({ error: 'Failed to load guided workflow cases.' });
    }
  });

  router.post('/workflow/cases', requireAuth, requirePractice, async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
      const {
        caseTitle,
        clientName,
        opponentName = 'Respondent / Defendant',
        legalCategory = 'civil',
        claimValueLkr = 0,
        district = 'Colombo',
      } = req.body as {
        caseTitle?: string;
        clientName?: string;
        opponentName?: string;
        legalCategory?: string;
        claimValueLkr?: number;
        district?: string;
      };

      const titleCheck = validateMeaningfulInput(caseTitle, {
        minLength: 5,
        minWords: 2,
        fieldLabel: 'Matter title',
      });
      if (!titleCheck.valid) {
        return res.status(400).json({ error: titleCheck.reason });
      }
      if (!clientName?.trim()) {
        return res.status(400).json({ error: 'Client name is required.' });
      }

      const caseCode = `NP-${new Date().getFullYear()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
      const [created] = await db
        .insert(chamberCases)
        .values({
          userUid: uid,
          caseCode,
          caseTitle: caseTitle!.trim(),
          clientName: clientName.trim(),
          opponentName: opponentName.trim() || 'Respondent',
          legalCategory,
          claimValueLkr: Math.max(0, Number(claimValueLkr) || 0),
          currentPhase: 1,
          currentStep: 1,
          dataJson: { district },
        })
        .returning();

      await db.insert(consentLogs).values({
        userUid: uid,
        consentType: 'case_workflow_intake_pdpa_2022',
        language: 'en',
        granted: true,
      });

      res.json(created);
    } catch (error) {
      console.error('POST /api/pro/workflow/cases error:', error);
      res.status(500).json({ error: 'Failed to open workflow case file.' });
    }
  });

  router.get('/workflow/cases/:id', requireAuth, requirePractice, async (req: AuthRequest, res) => {
    try {
      const caseId = parseId(req.params.id);
      if (!caseId) return res.status(400).json({ error: 'Invalid case ID.' });
      const uid = req.user!.uid;

      const [c] = await db
        .select()
        .from(chamberCases)
        .where(and(eq(chamberCases.id, caseId), eq(chamberCases.userUid, uid)));
      if (!c) return res.status(404).json({ error: 'Case file not found.' });

      const stepData = await db
        .select()
        .from(caseStepData)
        .where(and(eq(caseStepData.chamberCaseId, caseId), eq(caseStepData.userUid, uid)))
        .orderBy(asc(caseStepData.phaseNumber), asc(caseStepData.stepNumber));

      const documents = await db
        .select()
        .from(caseDocuments)
        .where(and(eq(caseDocuments.chamberCaseId, caseId), eq(caseDocuments.userUid, uid)))
        .orderBy(desc(caseDocuments.createdAt));

      res.json({ caseFile: c, stepData, documents });
    } catch (error) {
      console.error('GET /api/pro/workflow/cases/:id error:', error);
      res.status(500).json({ error: 'Failed to load case file.' });
    }
  });

  router.put(
    '/workflow/cases/:id/steps/:phase/:step',
    requireAuth,
    requirePractice,
    async (req: AuthRequest, res) => {
      try {
        const caseId = parseId(req.params.id);
        const phaseNumber = parseId(req.params.phase);
        const stepNumber = parseId(req.params.step);
        if (!caseId || !phaseNumber || !stepNumber) {
          return res.status(400).json({ error: 'Invalid case, phase, or step identifier.' });
        }

        const uid = req.user!.uid;
        const [owned] = await db
          .select()
          .from(chamberCases)
          .where(and(eq(chamberCases.id, caseId), eq(chamberCases.userUid, uid)));
        if (!owned) return res.status(404).json({ error: 'Case file not found.' });

        const {
          stepKey,
          status = 'in_progress',
          formDataJson = {},
          validationFlagsJson = {},
          otpVerifiedJson = {},
        } = req.body as {
          stepKey?: string;
          status?: 'not_started' | 'in_progress' | 'verified';
          formDataJson?: Record<string, unknown>;
          validationFlagsJson?: Record<string, boolean>;
          otpVerifiedJson?: Record<string, boolean>;
        };

        const effectiveKey = stepKey || `phase_${phaseNumber}_step_${stepNumber}`;
        const [existing] = await db
          .select()
          .from(caseStepData)
          .where(
            and(
              eq(caseStepData.chamberCaseId, caseId),
              eq(caseStepData.userUid, uid),
              eq(caseStepData.phaseNumber, phaseNumber),
              eq(caseStepData.stepNumber, stepNumber)
            )
          );

        const now = new Date();
        let savedRow;
        if (existing) {
          [savedRow] = await db
            .update(caseStepData)
            .set({
              stepKey: effectiveKey,
              status,
              formDataJson,
              validationFlagsJson,
              otpVerifiedJson,
              verifiedAt: status === 'verified' ? now : existing.verifiedAt,
              updatedAt: now,
            })
            .where(eq(caseStepData.id, existing.id))
            .returning();
        } else {
          [savedRow] = await db
            .insert(caseStepData)
            .values({
              chamberCaseId: caseId,
              userUid: uid,
              phaseNumber,
              stepNumber,
              stepKey: effectiveKey,
              status,
              formDataJson,
              validationFlagsJson,
              otpVerifiedJson,
              verifiedAt: status === 'verified' ? now : null,
            })
            .returning();
        }

        // Sync case-level summary fields cleanly when key metadata updates
        const patchMeta: Partial<typeof chamberCases.$inferInsert> = {
          updatedAt: now,
          currentPhase: Math.max(owned.currentPhase || 1, phaseNumber),
          currentStep: stepNumber,
        };
        if (typeof formDataJson.claimValueLkr === 'number') {
          patchMeta.claimValueLkr = formDataJson.claimValueLkr;
        }
        if (typeof formDataJson.accrualDate === 'string' && formDataJson.accrualDate) {
          patchMeta.accrualDate = formDataJson.accrualDate;
        }
        if (typeof formDataJson.recommendedForumCode === 'string' && formDataJson.recommendedForumCode) {
          patchMeta.forumCode = formDataJson.recommendedForumCode;
        }
        if (typeof formDataJson.sec461NoticeDate === 'string' && formDataJson.sec461NoticeDate) {
          patchMeta.sec461NoticeDate = formDataJson.sec461NoticeDate;
        }
        await db.update(chamberCases).set(patchMeta).where(eq(chamberCases.id, caseId));

        res.json(savedRow);
      } catch (error) {
        console.error('PUT /api/pro/workflow/cases/:id/steps error:', error);
        res.status(500).json({ error: 'Failed to save step progress.' });
      }
    }
  );

  router.post(
    '/workflow/cases/:id/documents',
    requireAuth,
    requirePractice,
    async (req: AuthRequest, res) => {
      try {
        const caseId = parseId(req.params.id);
        if (!caseId) return res.status(400).json({ error: 'Invalid case ID.' });
        const uid = req.user!.uid;

        const [owned] = await db
          .select()
          .from(chamberCases)
          .where(and(eq(chamberCases.id, caseId), eq(chamberCases.userUid, uid)));
        if (!owned) return res.status(404).json({ error: 'Case file not found.' });

        const { phaseNumber, stepNumber, docType, language = 'en', title, contentText } = req.body as {
          phaseNumber: number;
          stepNumber: number;
          docType: string;
          language?: string;
          title: string;
          contentText: string;
        };
        if (!title?.trim() || !contentText?.trim()) {
          return res.status(400).json({ error: 'Document title and content are required.' });
        }

        const [doc] = await db
          .insert(caseDocuments)
          .values({
            chamberCaseId: caseId,
            userUid: uid,
            phaseNumber: Number(phaseNumber) || 1,
            stepNumber: Number(stepNumber) || 1,
            docType: docType || 'draft_document',
            language,
            title: title.trim(),
            contentText: contentText.trim(),
            reviewStatus: 'draft_for_aal_review',
          })
          .returning();

        res.json(doc);
      } catch (error) {
        console.error('POST /api/pro/workflow/cases/:id/documents error:', error);
        res.status(500).json({ error: 'Failed to save case document.' });
      }
    }
  );

  router.post('/workflow/otp', requireAuth, async (req: AuthRequest, res) => {
    try {
      const { action, code, expectedCode } = req.body as {
        action: 'generate' | 'verify';
        code?: string;
        expectedCode?: string;
      };
      if (action === 'generate') {
        const generated = String(Math.floor(100000 + Math.random() * 900000));
        return res.json({ code: generated, mode: 'in_app_verification' });
      }
      if (action === 'verify') {
        const verified = Boolean(code && expectedCode && code.trim() === expectedCode.trim());
        if (!verified) {
          return res.status(400).json({ verified: false, error: 'Verification code mismatch.' });
        }
        return res.json({ verified: true });
      }
      return res.status(400).json({ error: 'Invalid OTP action.' });
    } catch (error) {
      console.error('POST /api/pro/workflow/otp error:', error);
      res.status(500).json({ error: 'OTP service error.' });
    }
  });

  router.post('/workflow/ai-assist', requireAuth, async (req: AuthRequest, res) => {
    try {
      const { language = 'en', stepTitle, docTitle, baseTemplateText, savedDataJson, userInstruction } =
        req.body as {
          language?: string;
          stepTitle?: string;
          docTitle?: string;
          baseTemplateText?: string;
          savedDataJson?: Record<string, unknown>;
          userInstruction?: string;
        };

      const check = validateMeaningfulInput(baseTemplateText || JSON.stringify(savedDataJson || {}), {
        minLength: 12,
        minWords: 3,
        fieldLabel: 'Document drafting input',
      });
      if (!check.valid) {
        return res.status(400).json({ error: check.reason });
      }

      const text = await assistWorkflowDrafting({
        language,
        stepTitle: stepTitle || 'Guided Legal Step',
        docTitle: docTitle || 'Draft Document',
        baseTemplateText: baseTemplateText || '',
        savedDataJson: savedDataJson || {},
        userInstruction,
      });
      res.json({ text });
    } catch (error) {
      console.error('POST /api/pro/workflow/ai-assist error:', error);
      res.status(500).json({
        error: error instanceof Error ? error.message : 'AI drafting refinement failed.',
      });
    }
  });

  // ---------------- REWORKED ADR DESK (PHASE 9 MODULES 1-4) ----------------
  router.get('/adr/matters', requireAuth, requireAdr, async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
      const mattersList = await db
        .select()
        .from(adrMatters)
        .where(eq(adrMatters.userUid, uid))
        .orderBy(desc(adrMatters.updatedAt));
      const stepsList = await db
        .select()
        .from(adrStepData)
        .where(eq(adrStepData.userUid, uid));
      // Allow optional case list read for linking if user has any chamber cases
      const linkableCases = await db
        .select({
          id: chamberCases.id,
          caseCode: chamberCases.caseCode,
          caseTitle: chamberCases.caseTitle,
          clientName: chamberCases.clientName,
          opponentName: chamberCases.opponentName,
          claimValueLkr: chamberCases.claimValueLkr,
        })
        .from(chamberCases)
        .where(eq(chamberCases.userUid, uid))
        .orderBy(desc(chamberCases.updatedAt));

      res.json({ matters: mattersList, stepData: stepsList, linkableCases });
    } catch (error) {
      console.error('GET /api/pro/adr/matters error:', error);
      res.status(500).json({ error: 'Failed to load ADR matters.' });
    }
  });

  router.post('/adr/matters', requireAuth, requireAdr, async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
      const {
        title,
        moduleType = 'community_mediation',
        claimValueLkr = 0,
        district = 'Colombo',
        linkedCaseId,
      } = req.body as {
        title?: string;
        moduleType?: string;
        claimValueLkr?: number;
        district?: string;
        linkedCaseId?: number | null;
      };

      const check = validateMeaningfulInput(title, {
        minLength: 5,
        minWords: 2,
        fieldLabel: 'ADR Matter title',
      });
      if (!check.valid) return res.status(400).json({ error: check.reason });

      const matterCode = `ADR-${new Date().getFullYear()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
      const [created] = await db
        .insert(adrMatters)
        .values({
          userUid: uid,
          matterCode,
          moduleType,
          linkedCaseId: linkedCaseId ? Number(linkedCaseId) : null,
          title: title!.trim(),
          claimValueLkr: Math.max(0, Number(claimValueLkr) || 0),
          district,
        })
        .returning();

      res.json(created);
    } catch (error) {
      console.error('POST /api/pro/adr/matters error:', error);
      res.status(500).json({ error: 'Failed to create ADR matter.' });
    }
  });

  router.put(
    '/adr/matters/:id/steps/:module/:step',
    requireAuth,
    requireAdr,
    async (req: AuthRequest, res) => {
      try {
        const matterId = parseId(req.params.id);
        const moduleNumber = parseId(req.params.module);
        const stepNumber = parseId(req.params.step);
        if (!matterId || !moduleNumber || !stepNumber) {
          return res.status(400).json({ error: 'Invalid ADR matter, module, or step identifier.' });
        }
        const uid = req.user!.uid;
        const [owned] = await db
          .select()
          .from(adrMatters)
          .where(and(eq(adrMatters.id, matterId), eq(adrMatters.userUid, uid)));
        if (!owned) return res.status(404).json({ error: 'ADR matter not found.' });

        const { status = 'in_progress', formDataJson = {}, outputText = '' } = req.body as {
          status?: string;
          formDataJson?: Record<string, unknown>;
          outputText?: string;
        };

        const [existing] = await db
          .select()
          .from(adrStepData)
          .where(
            and(
              eq(adrStepData.adrMatterId, matterId),
              eq(adrStepData.userUid, uid),
              eq(adrStepData.moduleNumber, moduleNumber),
              eq(adrStepData.stepNumber, stepNumber)
            )
          );

        const now = new Date();
        let row;
        if (existing) {
          [row] = await db
            .update(adrStepData)
            .set({
              status,
              formDataJson,
              outputText,
              verifiedAt: status === 'verified' ? now : existing.verifiedAt,
              updatedAt: now,
            })
            .where(eq(adrStepData.id, existing.id))
            .returning();
        } else {
          [row] = await db
            .insert(adrStepData)
            .values({
              adrMatterId: matterId,
              userUid: uid,
              moduleNumber,
              stepNumber,
              status,
              formDataJson,
              outputText,
              verifiedAt: status === 'verified' ? now : null,
            })
            .returning();
        }

        await db
          .update(adrMatters)
          .set({ currentStep: stepNumber, updatedAt: now })
          .where(eq(adrMatters.id, matterId));

        res.json(row);
      } catch (error) {
        console.error('PUT /api/pro/adr/matters/:id/steps error:', error);
        res.status(500).json({ error: 'Failed to save ADR step.' });
      }
    }
  );

  // ---------------- COURT LANGUAGE RULES & 5-COURT SIMULATION ----------------
  router.get('/court-language-rules', requireAuth, async (_req, res) => {
    try {
      const rules = await db.select().from(courtLanguageRules).orderBy(asc(courtLanguageRules.district));
      res.json(rules);
    } catch (error) {
      console.error('GET /api/pro/court-language-rules error:', error);
      res.status(500).json({ error: 'Failed to load Constitution Art. 24 district language rules.' });
    }
  });

  router.get('/sim/cases-readiness', requireAuth, requirePractice, async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
      const cases = await db
        .select()
        .from(chamberCases)
        .where(eq(chamberCases.userUid, uid))
        .orderBy(desc(chamberCases.updatedAt));
      const stepRows = await db.select().from(caseStepData).where(eq(caseStepData.userUid, uid));
      const sessions = await db
        .select()
        .from(simSessions)
        .where(eq(simSessions.userUid, uid))
        .orderBy(desc(simSessions.updatedAt));

      const readiness = cases.map((c) => {
        const mySteps = stepRows.filter((s) => s.chamberCaseId === c.id && s.status === 'verified');
        const hasPhase = (p: number) => mySteps.some((s) => s.phaseNumber === p);
        const missingPhases: number[] = [];
        if (!hasPhase(1)) missingPhases.push(1);
        if (!hasPhase(2)) missingPhases.push(2);
        if (!hasPhase(3)) missingPhases.push(3);
        if (!hasPhase(4)) missingPhases.push(4);
        return {
          ...c,
          readyForSimulation: missingPhases.length === 0,
          missingPhases,
        };
      });

      res.json({ cases: readiness, sessions });
    } catch (error) {
      console.error('GET /api/pro/sim/cases-readiness error:', error);
      res.status(500).json({ error: 'Failed to load simulation readiness.' });
    }
  });

  router.post('/sim/sessions', requireAuth, requirePractice, async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
      const {
        chamberCaseId = null,
        useDevSample = false,
        courtType = 'dc',
        district = 'Colombo',
        userSide = 'plaintiff_prosecution',
        difficulty = 'standard',
        showHints = true,
        timerEnabled = true,
        juryMode = false,
      } = req.body as {
        chamberCaseId?: number | null;
        useDevSample?: boolean;
        courtType?: CourtCode;
        district?: string;
        userSide?: string;
        difficulty?: 'learner' | 'standard' | 'hard';
        showHints?: boolean;
        timerEnabled?: boolean;
        juryMode?: boolean;
      };

      const [langRule] = await db
        .select()
        .from(courtLanguageRules)
        .where(eq(courtLanguageRules.district, district));
      const courtLanguage = langRule?.courtLanguage || 'si';

      let caseBible: Record<string, unknown> = {};
      let exhibits: Array<{ mark: string; title: string; status: string; notes: string }> = [];

      if (chamberCaseId && !useDevSample) {
        const [ownedCase] = await db
          .select()
          .from(chamberCases)
          .where(and(eq(chamberCases.id, Number(chamberCaseId)), eq(chamberCases.userUid, uid)));
        if (!ownedCase) return res.status(404).json({ error: 'Selected case not found.' });

        const steps = await db
          .select()
          .from(caseStepData)
          .where(eq(caseStepData.chamberCaseId, ownedCase.id));
        const ev = await db
          .select()
          .from(caseEvidence)
          .where(eq(caseEvidence.chamberCaseId, ownedCase.id));
        const wit = await db
          .select()
          .from(caseWitnesses)
          .where(eq(caseWitnesses.chamberCaseId, ownedCase.id));

        exhibits = ev.map((e) => ({
          mark: e.markCode,
          title: e.title,
          status: e.custodyStatus,
          notes: e.notes || '',
        }));
        if (exhibits.length === 0) {
          exhibits = [
            {
              mark: 'P1',
              title: 'Primary Instrument / Contract / Complaint Extract',
              status: 'listed',
              notes: 'To be formally tendered during Examination-in-Chief',
            },
          ];
        }

        caseBible = {
          caseCode: ownedCase.caseCode,
          caseTitle: ownedCase.caseTitle,
          clientName: ownedCase.clientName,
          opponentName: ownedCase.opponentName,
          claimValueLkr: ownedCase.claimValueLkr,
          district,
          juryMode,
          witnesses: wit.map((w) => ({ fullName: w.fullName, factToProve: w.factToProve })),
          verifiedStepFacts: steps.map((s) => ({
            phase: s.phaseNumber,
            step: s.stepNumber,
            data: s.formDataJson,
          })),
        };
      } else {
        // Explicit built-in dev/practice sample fixture when user launches Practice Mode without a saved case
        exhibits = [
          {
            mark: 'P1',
            title: 'Signed Loan & Supply Agreement dated 2024-03-14',
            status: 'listed',
            notes: 'Stamped & executed by both parties',
          },
          {
            mark: 'P2',
            title: 'Dishonoured Bank Cheque & Return Memo',
            status: 'listed',
            notes: 'Photocopy verified against bank return slip',
          },
          {
            mark: 'P3',
            title: 'Registered Letter of Demand & Postal AD Receipt',
            status: 'listed',
            notes: 'Dispatched 14 days before plaint',
          },
        ];
        caseBible = {
          isPracticeFixture: true,
          caseCode: 'SIM-PRACTICE-01',
          caseTitle: 'Silva v. Perera Holdings (Pvt) Ltd (Practice Fixture)',
          clientName: 'K. A. Silva',
          opponentName: 'Perera Holdings (Pvt) Ltd',
          claimValueLkr: 3500000,
          district,
          juryMode,
          issues: [
            '1. Did Defendant execute Agreement P1 on 2024-03-14?',
            '2. Did Cheque P2 bounce for insufficient funds?',
            '3. Is action prescribed under Prescription Ordinance s. 6?',
          ],
          witnesses: [
            {
              fullName: 'K. A. Silva (Plaintiff / Witness No. 1)',
              factToProve: 'Execution of Agreement P1 and unpaid balance of LKR 3,500,000',
            },
          ],
        };
      }

      const [session] = await db
        .insert(simSessions)
        .values({
          userUid: uid,
          chamberCaseId: chamberCaseId && !useDevSample ? Number(chamberCaseId) : null,
          courtType,
          district,
          courtLanguage,
          userSide,
          difficulty,
          showHints,
          timerEnabled,
          currentStepIndex: 0,
          totalXp: 0,
          status: 'active',
          caseBibleJson: caseBible,
          exhibitsJson: exhibits,
        })
        .returning();

      const courtMeta = COURT_STRUCTURE_RULES[courtType];
      const openingTurnText =
        courtLanguage === 'ta'
          ? `${courtMeta.nameTa} - அமர்வு ஆரம்பம். வழக்கு ${String(caseBible.caseTitle)}. வழக்கறிஞர்கள் தங்கள் ஆஜரைத் தெரிவித்து Step 1 (${courtMeta.steps9[0].titleEn}) தொடங்கவும்.`
          : courtLanguage === 'si'
          ? `${courtMeta.nameSi} - නඩු විභාගය ආරම්භ වේ. නඩුව: ${String(caseBible.caseTitle)}. නීතිඥවරුන් පෙනී සිටීම ප්‍රකාශ කර පියවර 1 (${courtMeta.steps9[0].titleEn}) අරඹන්න.`
          : `${courtMeta.nameEn} is now in session (${district} District). Matter: ${String(caseBible.caseTitle)}. Counsel, please announce your appearance for Step 1 (${courtMeta.steps9[0].titleEn}).`;

      const [firstTurn] = await db
        .insert(simTurns)
        .values({
          simSessionId: session.id,
          turnNumber: 1,
          stepIndex: 0,
          speakerRole: 'registrar',
          speakerName: 'Court Registrar / Mudaliyar',
          language: courtLanguage,
          messageText: openingTurnText,
          xpDelta: 0,
        })
        .returning();

      await db.insert(consentLogs).values({
        userUid: uid,
        consentType: 'courtroom_simulation_practice_notice',
        language: courtLanguage,
        granted: true,
      });

      res.json({ session, turns: [firstTurn], langRule });
    } catch (error) {
      console.error('POST /api/pro/sim/sessions error:', error);
      res.status(500).json({ error: 'Failed to start courtroom simulation.' });
    }
  });

  router.get('/sim/sessions/:id', requireAuth, requirePractice, async (req: AuthRequest, res) => {
    try {
      const id = parseId(req.params.id);
      if (!id) return res.status(400).json({ error: 'Invalid session ID.' });
      const uid = req.user!.uid;

      const [session] = await db
        .select()
        .from(simSessions)
        .where(and(eq(simSessions.id, id), eq(simSessions.userUid, uid)));
      if (!session) return res.status(404).json({ error: 'Simulation session not found.' });

      const turns = await db
        .select()
        .from(simTurns)
        .where(eq(simTurns.simSessionId, id))
        .orderBy(asc(simTurns.turnNumber));
      const [score] = await db
        .select()
        .from(simScores)
        .where(eq(simScores.simSessionId, id));

      res.json({ session, turns, score: score || null });
    } catch (error) {
      console.error('GET /api/pro/sim/sessions/:id error:', error);
      res.status(500).json({ error: 'Failed to load simulation session.' });
    }
  });

  router.post(
    '/sim/sessions/:id/turn',
    requireAuth,
    requirePractice,
    async (req: AuthRequest, res) => {
      try {
        const id = parseId(req.params.id);
        if (!id) return res.status(400).json({ error: 'Invalid session ID.' });
        const uid = req.user!.uid;

        const [session] = await db
          .select()
          .from(simSessions)
          .where(and(eq(simSessions.id, id), eq(simSessions.userUid, uid)));
        if (!session) return res.status(404).json({ error: 'Simulation session not found.' });

        const { userMessage, advanceStep = false, courtAction } = req.body as {
          userMessage?: string;
          advanceStep?: boolean;
          courtAction?: string;
        };

        const effectiveMsg =
          courtAction && !userMessage?.trim()
            ? `[Court Action: ${courtAction}]`
            : userMessage?.trim() || '';

        if (!courtAction) {
          const check = validateMeaningfulInput(effectiveMsg, {
            minLength: 8,
            minWords: 2,
            fieldLabel: 'Counsel submission / question',
          });
          if (!check.valid) {
            return res.status(400).json({ error: check.reason });
          }
        }

        const existingTurns = await db
          .select()
          .from(simTurns)
          .where(eq(simTurns.simSessionId, id))
          .orderBy(asc(simTurns.turnNumber));

        const nextStepIndex = advanceStep
          ? Math.min(8, session.currentStepIndex + 1)
          : session.currentStepIndex;
        const courtMeta = COURT_STRUCTURE_RULES[session.courtType as CourtCode] || COURT_STRUCTURE_RULES.dc;
        const stepObj = courtMeta.steps9[nextStepIndex] || courtMeta.steps9[0];

        // Stage 1: AI classification
        const classification = await classifyCourtroomUtteranceAI({
          courtType: session.courtType as CourtCode,
          userSide: session.userSide,
          currentStepNumber: stepObj.stepNumber,
          currentStepTitle: stepObj.titleEn,
          userMessage: effectiveMsg,
          caseBible: session.caseBibleJson as Record<string, unknown>,
          recentTranscript: existingTurns.map((t) => ({
            speaker: t.speakerName,
            text: t.messageText,
          })),
        });

        // Deterministic TS Rules Engine evaluates Evidence Ordinance & CPC rules
        const ruleOutcome = evaluateFixedTrialRules({
          courtType: session.courtType as CourtCode,
          stepNumber: stepObj.stepNumber,
          classification,
          difficulty: (session.difficulty as 'learner' | 'standard' | 'hard') || 'standard',
        });

        // Stage 2: Phrased courtroom response strictly obeying fixedRuleOutcome
        const phrased = await phraseCourtroomResponseAI({
          courtType: session.courtType as CourtCode,
          courtLanguage: session.courtLanguage,
          userSide: session.userSide,
          difficulty: (session.difficulty as 'learner' | 'standard' | 'hard') || 'standard',
          currentStepNumber: stepObj.stepNumber,
          currentStepTitle: stepObj.titleEn,
          userMessage: effectiveMsg,
          caseBible: session.caseBibleJson as Record<string, unknown>,
          fixedRuleOutcome: {
            triggeredRuleCodes: ruleOutcome.triggeredRuleCodes,
            rulingDirection: ruleOutcome.rulingDirection,
            ruleExplanation: ruleOutcome.ruleExplanation,
          },
        });

        let turnSeq = existingTurns.length + 1;
        const insertedTurns = [];

        const [userTurn] = await db
          .insert(simTurns)
          .values({
            simSessionId: id,
            turnNumber: turnSeq++,
            stepIndex: nextStepIndex,
            speakerRole: 'user_counsel',
            speakerName: `Counsel (${session.userSide})`,
            language: session.courtLanguage,
            messageText: effectiveMsg,
            classificationJson: classification as unknown as Record<string, unknown>,
            ruleEvalJson: ruleOutcome as unknown as Record<string, unknown>,
            xpDelta: ruleOutcome.xpDelta,
          })
          .returning();
        insertedTurns.push(userTurn);

        if (phrased.opposingObjectionText) {
          const [objTurn] = await db
            .insert(simTurns)
            .values({
              simSessionId: id,
              turnNumber: turnSeq++,
              stepIndex: nextStepIndex,
              speakerRole: 'opposing_counsel',
              speakerName: 'Opposing Counsel',
              language: session.courtLanguage,
              messageText: phrased.opposingObjectionText,
              xpDelta: 0,
            })
            .returning();
          insertedTurns.push(objTurn);
        }

        const [replyTurn] = await db
          .insert(simTurns)
          .values({
            simSessionId: id,
            turnNumber: turnSeq++,
            stepIndex: nextStepIndex,
            speakerRole: phrased.nextSpeakerRole,
            speakerName: phrased.nextSpeakerName,
            language: session.courtLanguage,
            messageText: phrased.replyText,
            ruleEvalJson: {
              hint: session.showHints ? phrased.suggestedHintEn || ruleOutcome.ruleExplanation : '',
              benchIntervention: phrased.benchInterventionText || '',
            },
            xpDelta: 0,
          })
          .returning();
        insertedTurns.push(replyTurn);

        const nextTotalXp = Math.max(0, (session.totalXp || 0) + ruleOutcome.xpDelta);
        const [updatedSession] = await db
          .update(simSessions)
          .set({
            currentStepIndex: nextStepIndex,
            totalXp: nextTotalXp,
            updatedAt: new Date(),
          })
          .where(eq(simSessions.id, id))
          .returning();

        res.json({
          session: updatedSession,
          newTurns: insertedTurns,
          ruleOutcome,
          hint: session.showHints ? phrased.suggestedHintEn || ruleOutcome.ruleExplanation : null,
        });
      } catch (error) {
        console.error('POST /api/pro/sim/sessions/:id/turn error:', error);
        res.status(500).json({
          error: error instanceof Error ? error.message : 'Failed to process courtroom turn.',
        });
      }
    }
  );

  router.post(
    '/sim/sessions/:id/complete',
    requireAuth,
    requirePractice,
    async (req: AuthRequest, res) => {
      try {
        const id = parseId(req.params.id);
        if (!id) return res.status(400).json({ error: 'Invalid session ID.' });
        const uid = req.user!.uid;

        const [session] = await db
          .select()
          .from(simSessions)
          .where(and(eq(simSessions.id, id), eq(simSessions.userUid, uid)));
        if (!session) return res.status(404).json({ error: 'Simulation session not found.' });

        const turns = await db
          .select()
          .from(simTurns)
          .where(eq(simTurns.simSessionId, id))
          .orderBy(asc(simTurns.turnNumber));

        const userTurns = turns.filter((t) => t.speakerRole === 'user_counsel');
        const missedSet = new Set<string>();
        let etiquetteHits = 0;
        let recordHits = 0;
        let evidenceViolations = 0;

        for (const t of userTurns) {
          const cls = t.classificationJson as Partial<CourtroomClassificationResult>;
          const evalData = t.ruleEvalJson as { triggeredRuleCodes?: string[] };
          if (cls.addressedBenchProperly) etiquetteHits++;
          if (cls.citesAuthorityOrRecord) recordHits++;
          for (const rc of evalData.triggeredRuleCodes || []) {
            missedSet.add(rc);
            evidenceViolations++;
          }
        }

        const denom = Math.max(1, userTurns.length);
        const pleadingAlignmentScore = Math.min(20, Math.round((recordHits / denom) * 20) + 10);
        const evidenceRulesScore = Math.max(5, 20 - evidenceViolations * 4);
        const examinationTechniqueScore = Math.min(20, 10 + Math.min(10, userTurns.length * 2));
        const courtEtiquetteScore = Math.min(20, Math.round((etiquetteHits / denom) * 15) + 5);
        const objectionHandlingScore = Math.max(8, 20 - evidenceViolations * 3);
        const totalXp = Math.max(
          session.totalXp,
          pleadingAlignmentScore +
            evidenceRulesScore +
            examinationTechniqueScore +
            courtEtiquetteScore +
            objectionHandlingScore
        );

        const missedRules = Array.from(missedSet).map(
          (code) =>
            `${TRIAL_OBJECTION_RULES[code]?.titleEn || code} (${
              TRIAL_OBJECTION_RULES[code]?.statuteRef || 'Evidence Ordinance'
            })`
        );

        const debriefSummary = [
          `PRACTICE DEBRIEF REPORT (${session.courtType.toUpperCase()} - ${session.district})`,
          `Notice: Practice outcome, not a prediction.`,
          `Total Score: ${totalXp} XP`,
          `Rubric Breakdown (/20 each): Pleading Alignment=${pleadingAlignmentScore}, Evidence Rules=${evidenceRulesScore}, Examination=${examinationTechniqueScore}, Etiquette=${courtEtiquetteScore}, Objections=${objectionHandlingScore}`,
          missedRules.length > 0
            ? `Procedural / Evidence Alerts Triggered:\n- ${missedRules.join('\n- ')}`
            : 'Zero Evidence Ordinance violations recorded during rehearsal.',
        ].join('\n\n');

        let savedDocId: number | null = null;
        if (session.chamberCaseId) {
          const transcriptBody = turns
            .map((t) => `[Turn ${t.turnNumber} - ${t.speakerName}]: ${t.messageText}`)
            .join('\n\n');
          const [doc] = await db
            .insert(caseDocuments)
            .values({
              chamberCaseId: session.chamberCaseId,
              userUid: uid,
              phaseNumber: 5,
              stepNumber: 2,
              docType: 'sim_notes_of_evidence',
              language: session.courtLanguage,
              title: `Phase 5 Notes of Evidence & Practice Transcript (${session.courtType.toUpperCase()})`,
              contentText: `${debriefSummary}\n\n---\nRECORDED REHEARSAL TRANSCRIPT\n\n${transcriptBody}`,
              reviewStatus: 'practice_outcome_not_a_prediction',
            })
            .returning();
          savedDocId = doc.id;
        }

        const [scoreRow] = await db
          .insert(simScores)
          .values({
            simSessionId: id,
            userUid: uid,
            pleadingAlignmentScore,
            evidenceRulesScore,
            examinationTechniqueScore,
            courtEtiquetteScore,
            objectionHandlingScore,
            totalXp,
            missedRulesJson: missedRules,
            debriefSummary,
            savedToPhase5DocId: savedDocId,
          })
          .returning();

        const [completedSession] = await db
          .update(simSessions)
          .set({
            status: 'completed',
            totalXp,
            completedAt: new Date(),
            updatedAt: new Date(),
          })
          .where(eq(simSessions.id, id))
          .returning();

        res.json({ session: completedSession, score: scoreRow, savedDocId });
      } catch (error) {
        console.error('POST /api/pro/sim/sessions/:id/complete error:', error);
        res.status(500).json({ error: 'Failed to finalize courtroom debrief.' });
      }
    }
  );

  return router;
}

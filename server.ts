import 'dotenv/config';
import crypto from 'node:crypto';
import path from 'node:path';
import express from 'express';
import { and, desc, eq, ilike, or, sql } from 'drizzle-orm';
import { createServer as createViteServer } from 'vite';
import { db } from './src/db/index.ts';
import {
  caseEvidence,
  caseReports,
  caseWitnesses,
  chamberCases,
  consentLogs,
  gazetteNotifications,
  legalDictionary,
  legalNews,
  legislationProvisions,
  matters,
  notifications,
  paymentTransactions,
  pleadingDrafts,
  primaryLegislation,
  proDeskSessions,
  ragDocumentChunks,
  rightsMaps,
  statutoryClocks,
  translationJobs,
  userUploads,
  users,
  verifiedLegalDirectory,
  wrongAnswerFlags,
} from './src/db/schema.ts';
import { ensureSeeded } from './src/db/seed.ts';
import {
  authenticateNeethiUser,
  recordUserLoginVisit,
  registerNeethiUser,
  toSafeUserDto,
} from './src/db/users.ts';
import {
  askSecondBrain,
  askStudentAssistant,
  explainLegalDictionaryTerm,
  generateAdvisorMemo,
  generateLegalPleading,
  generatePublicDocument,
  generatePublicDocumentPack,
  generateStandaloneDocument,
  heuristicAreaClassify,
  queryUploadedDocumentRAG,
  regenerateSinglePublicDoc,
  runPremiumDeskAssist,
  summarizeUploadedDocument,
  translateLegalText,
} from './src/lib/gemini.ts';
import { runPythonEngine } from './src/lib/python-bridge.ts';
import {
  AuthRequest,
  clearNeethiSessionCookie,
  optionalAuth,
  requireAuth,
  setNeethiSessionCookie,
  signNeethiToken,
} from './src/middleware/auth.ts';

const app = express();
const PORT = 3000;

app.use(express.json({ limit: '12mb' }));

function parsePositiveIntId(raw: string | undefined): number | null {
  const n = Number(raw);
  return Number.isInteger(n) && n > 0 ? n : null;
}

function geminiErrorStatus(err: unknown): number {
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes('quota')) return 429;
  if (msg.includes('busy')) return 503;
  return 502;
}

let seedPromise: Promise<void> | null = null;
function initCorpusOnce() {
  if (!seedPromise) {
    seedPromise = ensureSeeded().catch((err) => {
      seedPromise = null;
      throw err;
    });
  }
  return seedPromise;
}

function getFieldByLang<T extends Record<string, unknown>>(
  row: T,
  base: string,
  lang: string
): string {
  const suffix = lang === 'si' ? 'Si' : lang === 'ta' ? 'Ta' : 'En';
  const val = row[`${base}${suffix}`];
  if (typeof val === 'string' && val.length > 0) return val;
  const fallback = row[`${base}En`];
  return typeof fallback === 'string' ? fallback : '';
}

const PREMIUM_PLAN_PRICES_LKR: Record<string, number> = {
  monthly: 1550,
  half_year: 7550,
  annual: 14950,
};

const PREMIUM_ADDON_PRICES_LKR: Record<string, number> = {
  doc_reader: 500,
  doc_generator: 1000,
  doc_translator: 2000,
  phrase_translator: 500,
  legal_dictionary: 500,
};

function cleanDash(value: string): string {
  return value.replace(/\u2014|\u2013/g, '-');
}

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return Number((R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))).toFixed(1));
}

const requirePremium = (req: AuthRequest, res: express.Response, next: express.NextFunction) => {
  if (!req.dbUser || req.dbUser.subscriptionTier !== 'premium') {
    return res.status(403).json({
      error: 'Activate a Neethi Premium Plan to unlock this professional workspace.',
      code: 'PREMIUM_PLAN_REQUIRED',
    });
  }
  next();
};

// ---------------- AUTHENTICATION (NEETHI NATIVE + GOOGLE SESSION) ----------------

app.post('/api/auth/register', async (req, res) => {
  try {
    await initCorpusOnce();
    const {
      firstName,
      lastName,
      email,
      contactPhone,
      contactAddress,
      password,
      confirmPassword,
      preferredLang = 'en',
      consentGranted,
    } = req.body as {
      firstName?: string;
      lastName?: string;
      email?: string;
      contactPhone?: string;
      contactAddress?: string;
      password?: string;
      confirmPassword?: string;
      preferredLang?: string;
      consentGranted?: boolean;
    };

    if (!firstName?.trim() || firstName.trim().length < 2) {
      return res.status(400).json({ error: 'Please enter a valid first name (at least 2 characters).' });
    }
    if (!lastName?.trim() || lastName.trim().length < 2) {
      return res.status(400).json({ error: 'Please enter a valid last name (at least 2 characters).' });
    }
    const cleanEmail = (email || '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return res.status(400).json({ error: 'Please provide a valid contact email address.' });
    }
    const digitsOnly = (contactPhone || '').replace(/[^\d]/g, '');
    if (digitsOnly.length < 9 || digitsOnly.length > 15) {
      return res.status(400).json({ error: 'Please provide a valid contact phone number (9 to 15 digits).' });
    }
    if (!contactAddress?.trim() || contactAddress.trim().length < 5) {
      return res.status(400).json({ error: 'Please provide a valid postal/contact address.' });
    }
    if (!password || password.length < 8) {
      return res.status(400).json({ error: 'Password must be at least 8 characters long.' });
    }
    if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
      return res.status(400).json({ error: 'Password must include both letters and at least one number.' });
    }
    if (password !== confirmPassword) {
      return res.status(400).json({ error: 'Password and confirm password do not match.' });
    }
    if (!consentGranted) {
      return res.status(400).json({ error: 'PDPA Act No. 9 of 2022 consent is required to register.' });
    }

    const lang = ['en', 'si', 'ta'].includes(preferredLang) ? (preferredLang as 'en' | 'si' | 'ta') : 'en';
    const created = await registerNeethiUser({
      firstName,
      lastName,
      email: cleanEmail,
      contactPhone: contactPhone || '',
      contactAddress: contactAddress || '',
      password,
      preferredLang: lang,
    });

    await db.insert(notifications).values({
      userUid: created.uid,
      title: `Welcome ${created.firstName}!`,
      body: 'Your Neethi account is verified and ready. Public Tier inquiries are unlimited and free.',
      kind: 'welcome',
    });

    const token = signNeethiToken(created.uid, created.email);
    setNeethiSessionCookie(res, token);

    return res.status(201).json({
      token,
      user: toSafeUserDto(created),
      isFirstSignIn: true,
    });
  } catch (error: unknown) {
    if (error instanceof Error && error.message === 'ACCOUNT_EXISTS') {
      return res.status(409).json({ error: 'An account with this email already exists. Please log in instead.' });
    }
    console.error('POST /api/auth/register error:', error);
    return res.status(500).json({ error: 'Failed to create Neethi account.' });
  }
});

app.post('/api/auth/login', async (req, res) => {
  try {
    await initCorpusOnce();
    const { email, password } = req.body as { email?: string; password?: string };
    const cleanEmail = (email || '').trim().toLowerCase();
    if (!cleanEmail || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    const user = await authenticateNeethiUser(cleanEmail, password);
    if (!user) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const token = signNeethiToken(user.uid, user.email);
    setNeethiSessionCookie(res, token);

    return res.json({
      token,
      user: toSafeUserDto(user),
      isFirstSignIn: false,
    });
  } catch (error) {
    console.error('POST /api/auth/login error:', error);
    return res.status(500).json({ error: 'Unable to log in right now.' });
  }
});

app.post('/api/auth/logout', (_req, res) => {
  clearNeethiSessionCookie(res);
  res.json({ ok: true });
});

app.get('/api/auth/session', optionalAuth, async (req: AuthRequest, res) => {
  try {
    await initCorpusOnce();
    if (!req.dbUser) {
      return res.json({ authenticated: false, user: null });
    }
    return res.json({
      authenticated: true,
      user: toSafeUserDto(req.dbUser),
    });
  } catch (error) {
    console.error('GET /api/auth/session error:', error);
    return res.status(500).json({ error: 'Unable to inspect session.' });
  }
});

app.post('/api/auth/record-visit', requireAuth, async (req: AuthRequest, res) => {
  try {
    const updated = await recordUserLoginVisit(req.dbUser!.uid);
    res.json({ user: toSafeUserDto(updated || req.dbUser!) });
  } catch (error) {
    console.error('POST /api/auth/record-visit error:', error);
    res.status(500).json({ error: 'Failed to record session visit.' });
  }
});

// ---------------- HEALTH & PROFILE ----------------

app.get('/api/health', async (_req, res) => {
  try {
    await db.execute(sql`SELECT 1`);
    res.json({ ok: true, database: 'connected' });
  } catch (error) {
    console.error('/api/health error:', error);
    res.status(503).json({ ok: false, error: 'Database connection unavailable.' });
  }
});

app.get('/api/me', requireAuth, async (req: AuthRequest, res) => {
  try {
    await initCorpusOnce();
    const user = req.dbUser!;
    const payments = await db
      .select()
      .from(paymentTransactions)
      .where(eq(paymentTransactions.userUid, user.uid))
      .orderBy(desc(paymentTransactions.createdAt))
      .limit(15);

    res.json({
      ...toSafeUserDto(user),
      unlimitedQueries: true,
      dailyTokenLimit: null,
      recentPayments: payments,
    });
  } catch (error) {
    console.error('/api/me error:', error);
    res.status(500).json({ error: 'Unable to load user profile.' });
  }
});

app.patch('/api/me', requireAuth, async (req: AuthRequest, res) => {
  try {
    const uid = req.user!.uid;
    const {
      preferredLang,
      displayName,
      firstName,
      lastName,
      contactPhone,
      contactAddress,
      consentGranted,
      consentType,
    } = req.body as {
      preferredLang?: string;
      displayName?: string;
      firstName?: string;
      lastName?: string;
      contactPhone?: string;
      contactAddress?: string;
      consentGranted?: boolean;
      consentType?: string;
    };

    const updates: Partial<typeof users.$inferInsert> = {};
    if (preferredLang && ['en', 'si', 'ta'].includes(preferredLang)) {
      updates.preferredLang = preferredLang;
    }
    if (typeof firstName === 'string' && firstName.trim()) {
      updates.firstName = firstName.trim().slice(0, 60);
    }
    if (typeof lastName === 'string') {
      updates.lastName = lastName.trim().slice(0, 60);
    }
    if (typeof contactPhone === 'string') {
      updates.contactPhone = contactPhone.trim().slice(0, 40);
    }
    if (typeof contactAddress === 'string') {
      updates.contactAddress = contactAddress.trim().slice(0, 240);
    }
    if (typeof displayName === 'string' && displayName.trim()) {
      updates.displayName = displayName.trim().slice(0, 120);
    } else if (typeof firstName === 'string' || typeof lastName === 'string') {
      const fn = updates.firstName ?? req.dbUser?.firstName ?? '';
      const ln = updates.lastName ?? req.dbUser?.lastName ?? '';
      const combined = `${fn} ${ln}`.trim();
      if (combined) updates.displayName = combined.slice(0, 120);
    }
    if (consentGranted) {
      updates.pdpaConsentAt = new Date();
      await db.insert(consentLogs).values({
        userUid: uid,
        consentType: consentType || 'pdpa_public_and_uploads',
        language: preferredLang || req.dbUser?.preferredLang || 'en',
        granted: true,
      });
    }

    if (Object.keys(updates).length > 0) {
      await db.update(users).set(updates).where(eq(users.uid, uid));
    }

    const updated = await db.select().from(users).where(eq(users.uid, uid));
    res.json(updated[0] ? toSafeUserDto(updated[0]) : null);
  } catch (error) {
    console.error('PATCH /api/me error:', error);
    res.status(500).json({ error: 'Unable to update preferences.' });
  }
});

// ---------------- PDPA CONTROLS ----------------

app.get('/api/pdpa/export', requireAuth, async (req: AuthRequest, res) => {
  try {
    const uid = req.user!.uid;
    const [profile] = await db.select().from(users).where(eq(users.uid, uid));
    const userMatters = await db.select().from(matters).where(eq(matters.userUid, uid));
    const uploads = await db
      .select({
        id: userUploads.id,
        fileName: userUploads.fileName,
        language: userUploads.language,
        createdAt: userUploads.createdAt,
      })
      .from(userUploads)
      .where(eq(userUploads.userUid, uid));
    const consents = await db.select().from(consentLogs).where(eq(consentLogs.userUid, uid));

    res.json({
      exportedAt: new Date().toISOString(),
      statute: 'Personal Data Protection Act No. 9 of 2022 (Sri Lanka)',
      profile: profile ? toSafeUserDto(profile) : null,
      matters: userMatters,
      uploads,
      consents,
    });
  } catch (error) {
    console.error('PDPA export error:', error);
    res.status(500).json({ error: 'Failed to export PDPA data package.' });
  }
});

app.delete('/api/pdpa/account', requireAuth, async (req: AuthRequest, res) => {
  try {
    const uid = req.user!.uid;
    await db.delete(users).where(eq(users.uid, uid));
    clearNeethiSessionCookie(res);
    res.json({ deleted: true, message: 'All personal records, matters, and isolated uploads erased.' });
  } catch (error) {
    console.error('PDPA delete error:', error);
    res.status(500).json({ error: 'Failed to erase personal data.' });
  }
});

// ---------------- PUBLIC TIER: 12 RIGHTS MAPS & SECOND BRAIN ----------------

app.get('/api/rights-maps', async (_req, res) => {
  try {
    await initCorpusOnce();
    const rows = await db.select().from(rightsMaps).orderBy(rightsMaps.sortOrder);
    res.json(rows);
  } catch (error) {
    console.error('/api/rights-maps error:', error);
    res.status(500).json({ error: 'Failed to load Sri Lankan Rights Maps.' });
  }
});

app.get('/api/public/district-authority', async (req, res) => {
  try {
    await initCorpusOnce();
    const areaSlug = typeof req.query.areaSlug === 'string' ? req.query.areaSlug.trim() : '';
    const lat = Number(req.query.lat) || 6.9271;
    const lng = Number(req.query.lng) || 79.8612;
    const lang = typeof req.query.lang === 'string' && ['en', 'si', 'ta'].includes(req.query.lang) ? req.query.lang : 'en';

    const [areaRow] = areaSlug
      ? await db.select().from(rightsMaps).where(eq(rightsMaps.areaSlug, areaSlug))
      : await db.select().from(rightsMaps).limit(1);

    if (!areaRow) {
      return res.status(404).json({ error: 'Legal area registry not found.' });
    }

    const rankedOffices = (areaRow.districtOfficesJson || [])
      .map((o) => ({
        ...o,
        officeName: getFieldByLang(o as unknown as Record<string, unknown>, 'officeName', lang),
        address: getFieldByLang(o as unknown as Record<string, unknown>, 'address', lang),
        hours: getFieldByLang(o as unknown as Record<string, unknown>, 'hours', lang),
        distanceKm: haversineKm(lat, lng, o.lat, o.lng),
      }))
      .sort((a, b) => a.distanceKm - b.distanceKm);

    const nearestOffice = rankedOffices[0] || null;
    const headOffice = rankedOffices.find((o) => o.isHeadOffice) || rankedOffices[0] || null;

    const precedents = (areaRow.precedentsJson || []).map((p) => ({
      ...p,
      title: getFieldByLang(p as unknown as Record<string, unknown>, 'title', lang),
      claimPeriod: getFieldByLang(p as unknown as Record<string, unknown>, 'claimPeriod', lang),
      awardedOutcome: getFieldByLang(p as unknown as Record<string, unknown>, 'awardedOutcome', lang),
      wrongdoerConsequences: getFieldByLang(p as unknown as Record<string, unknown>, 'wrongdoerConsequences', lang),
    }));

    res.json({
      areaSlug: areaRow.areaSlug,
      nearestOffice,
      headOffice,
      allOffices: rankedOffices,
      precedents,
      withinDistrictRadius: nearestOffice ? nearestOffice.distanceKm <= 35 : false,
    });
  } catch (error) {
    console.error('/api/public/district-authority error:', error);
    res.status(500).json({ error: 'Failed to resolve nearest district authority.' });
  }
});

app.post('/api/public/ask', optionalAuth, async (req: AuthRequest, res) => {
  try {
    await initCorpusOnce();
    const {
      areaSlug,
      query,
      language = 'en',
      imageBase64,
      imageMimeType,
    } = req.body as {
      areaSlug?: string;
      query: string;
      language?: string;
      imageBase64?: string;
      imageMimeType?: string;
    };

    if (!query || query.trim().length < 4) {
      return res.status(400).json({ error: 'Please describe your legal question clearly.' });
    }

    const allAreas = await db.select().from(rightsMaps).orderBy(rightsMaps.sortOrder);
    if (!allAreas.length) {
      return res.status(503).json({ error: 'Sri Lankan statutory corpus is still initializing.' });
    }

    const lang = ['en', 'si', 'ta'].includes(language) ? language : 'en';
    const predictedSlug = areaSlug && allAreas.some((a) => a.areaSlug === areaSlug)
      ? areaSlug
      : heuristicAreaClassify(query.trim());
    const defaultArea = allAreas.find((a) => a.areaSlug === predictedSlug) || allAreas[0];

    const lawRows = await db.select().from(primaryLegislation).limit(8);
    const caseRows = await db.select().from(caseReports).limit(6);

    const result = await askSecondBrain({
      query: query.trim(),
      areaTitle: getFieldByLang(defaultArea as unknown as Record<string, unknown>, 'name', lang),
      language: lang,
      availableAreas: allAreas.map((a) => ({
        areaSlug: a.areaSlug,
        name: a.nameEn,
        summary: a.summaryEn,
        courtOnly: a.courtOnly,
        supportsMonetaryClaim: a.supportsMonetaryClaim,
      })),
      retrievedLaws: lawRows.map((l) => ({
        title: getFieldByLang(l as unknown as Record<string, unknown>, 'title', lang),
        actNumber: l.actNumber,
        summary: getFieldByLang(l as unknown as Record<string, unknown>, 'summary', lang),
        dateChecked: l.dateChecked,
      })),
      retrievedCases: caseRows.map((c) => ({
        citation: c.citation,
        caseName: c.caseName,
        held: getFieldByLang(c as unknown as Record<string, unknown>, 'held', lang),
        dateChecked: c.dateChecked,
      })),
      rightsMapContext: {
        summary: getFieldByLang(defaultArea as unknown as Record<string, unknown>, 'summary', lang),
        authorityName: getFieldByLang(defaultArea as unknown as Record<string, unknown>, 'authorityName', lang),
        authorityContact: defaultArea.authorityContact,
        deadlineRule: getFieldByLang(defaultArea as unknown as Record<string, unknown>, 'deadlineRule', lang),
        statutes: defaultArea.primaryStatutes,
      },
      imageBase64,
      imageMimeType,
    });

    const resolvedArea =
      allAreas.find((a) => a.areaSlug === result.detectedAreaSlug) || defaultArea;
    const isCourtOnly = Boolean(resolvedArea.courtOnly || result.requiresCourtDirectly);
    const supportsMonetary = Boolean(resolvedArea.supportsMonetaryClaim || result.involvesMonetaryClaim);

    if (req.dbUser) {
      await db
        .update(users)
        .set({ dailyTokensUsed: req.dbUser.dailyTokensUsed + 1 })
        .where(eq(users.uid, req.dbUser.uid));
    }

    res.json({
      ...result,
      areaSlug: resolvedArea.areaSlug,
      areaName: getFieldByLang(resolvedArea as unknown as Record<string, unknown>, 'name', lang),
      courtOnly: isCourtOnly,
      supportsMonetaryClaim: supportsMonetary,
      onlineChannel: resolvedArea.onlineChannel,
      authorityContact: resolvedArea.authorityContact,
      authorityEmail: resolvedArea.authorityEmail,
      authorityPortalUrl: resolvedArea.authorityPortalUrl,
      authorityWhatsapp: resolvedArea.authorityWhatsapp,
      docTemplates: resolvedArea.docTemplates,
      tokensRemaining: null,
      unlimited: true,
    });
  } catch (error: unknown) {
    console.error('/api/public/ask error:', error);
    const msg = error instanceof Error ? error.message : 'Unable to query legal Second Brain.';
    res.status(geminiErrorStatus(error)).json({ error: msg });
  }
});

app.post('/api/public/wrong-answer', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const { areaSlug, queryText, aiResponseExcerpt, reason } = req.body as {
      areaSlug: string;
      queryText: string;
      aiResponseExcerpt: string;
      reason: string;
    };
    const [row] = await db
      .insert(wrongAnswerFlags)
      .values({
        userUid: req.user?.uid || null,
        areaSlug: areaSlug || 'general',
        queryText: queryText || '',
        aiResponseExcerpt: (aiResponseExcerpt || '').slice(0, 1200),
        reason: reason || 'Inaccurate or incomplete statutory reference',
      })
      .returning();
    res.json({ flagged: true, id: row.id });
  } catch (error) {
    console.error('wrong-answer error:', error);
    res.status(500).json({ error: 'Unable to submit accuracy report.' });
  }
});

// ---------------- PUBLIC MATTERS & LKR 500 PAY-PER-ATTEMPT GATE ----------------

app.get('/api/matters', requireAuth, async (req: AuthRequest, res) => {
  try {
    const rows = await db
      .select()
      .from(matters)
      .where(eq(matters.userUid, req.user!.uid))
      .orderBy(desc(matters.updatedAt));
    res.json(rows);
  } catch (error) {
    console.error('GET /api/matters error:', error);
    res.status(500).json({ error: 'Failed to load your matters.' });
  }
});

app.post('/api/matters', requireAuth, async (req: AuthRequest, res) => {
  try {
    const {
      areaSlug,
      language = 'en',
      title,
      enquiryText,
      aiResponseJson,
      activeWindow = 2,
      selectedRoute = 'authority',
      selectedAuthority = '',
      courtOnly = false,
      deadlineDate = '',
      userFactsJson = {},
      chronologyJson = [],
      pathwayMode = 'online',
      authorityAccountJson = {},
    } = req.body as {
      areaSlug: string;
      language?: string;
      title: string;
      enquiryText: string;
      aiResponseJson?: Record<string, unknown>;
      activeWindow?: number;
      selectedRoute?: string;
      selectedAuthority?: string;
      courtOnly?: boolean;
      deadlineDate?: string;
      userFactsJson?: Record<string, string>;
      chronologyJson?: Array<{ date: string; event: string }>;
      pathwayMode?: string;
      authorityAccountJson?: Record<string, unknown>;
    };

    if (!areaSlug || !title?.trim() || !enquiryText?.trim()) {
      return res.status(400).json({ error: 'Area, title, and enquiry description are required.' });
    }

    const trackingRef = `REF-${new Date().getFullYear()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const initialMilestone = [
      {
        id: `ms-${Date.now()}`,
        stage: 'created',
        label: 'Inquiry Logged',
        note: `Classified under ${areaSlug}`,
        timestamp: new Date().toISOString(),
        source: 'system',
      },
    ];

    const [created] = await db
      .insert(matters)
      .values({
        userUid: req.user!.uid,
        trackingRef,
        areaSlug,
        language,
        title: cleanDash(title.trim().slice(0, 160)),
        enquiryText: cleanDash(enquiryText.trim()),
        aiResponseJson: aiResponseJson || null,
        activeWindow: Number(activeWindow) || 2,
        selectedRoute: cleanDash(selectedRoute),
        selectedAuthority: cleanDash(selectedAuthority),
        courtOnly: Boolean(courtOnly),
        deadlineDate: cleanDash(deadlineDate),
        userFactsJson,
        chronologyJson: Array.isArray(chronologyJson) ? chronologyJson : [],
        pathwayMode: courtOnly ? 'offline' : pathwayMode === 'offline' ? 'offline' : 'online',
        authorityAccountJson: courtOnly
          ? { ...authorityAccountJson, offlineMethod: 'route_to_court' }
          : authorityAccountJson,
        milestonesJson: initialMilestone,
        status: 'draft',
      })
      .returning();

    res.json(created);
  } catch (error) {
    console.error('POST /api/matters error:', error);
    res.status(500).json({ error: 'Failed to save matter.' });
  }
});

app.patch('/api/matters/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const matterId = parsePositiveIntId(req.params.id);
    if (!matterId) return res.status(400).json({ error: 'Invalid matter ID.' });
    const uid = req.user!.uid;

    const [existing] = await db
      .select()
      .from(matters)
      .where(and(eq(matters.id, matterId), eq(matters.userUid, uid)));
    if (!existing) return res.status(404).json({ error: 'Matter not found.' });

    const {
      sentConfirmed,
      sentChannel,
      status,
      outcomeNotes,
      selectedRoute,
      selectedAuthority,
      courtOnly,
      deadlineDate,
      activeWindow,
      userFactsJson,
      chronologyJson,
      docPackJson,
      documentDraftText,
      pathwayMode,
      authorityAccountJson,
      milestonesJson,
    } = req.body as {
      sentConfirmed?: boolean;
      sentChannel?: string;
      status?: string;
      outcomeNotes?: string;
      selectedRoute?: string;
      selectedAuthority?: string;
      courtOnly?: boolean;
      deadlineDate?: string;
      activeWindow?: number;
      userFactsJson?: Record<string, string>;
      chronologyJson?: Array<{ date: string; event: string }>;
      docPackJson?: Array<{
        id: string;
        title: string;
        templateType: string;
        content: string;
        generatedAt: string;
        verified?: boolean;
      }>;
      documentDraftText?: string;
      pathwayMode?: 'online' | 'offline';
      authorityAccountJson?: {
        portalUrl?: string;
        portalUsername?: string;
        portalRef?: string;
        authorityEmail?: string;
        authorityWhatsapp?: string;
        courierMethod?: string;
        offlineMethod?: 'physical_counter' | 'registered_post' | 'route_to_court';
      };
      milestonesJson?: Array<{ id: string; stage: string; label: string; note: string; timestamp: string; source: string }>;
    };

    let nextMilestones = milestonesJson ?? existing.milestonesJson ?? [];
    if (pathwayMode && pathwayMode !== existing.pathwayMode) {
      nextMilestones = [
        ...nextMilestones,
        {
          id: `ms-${Date.now()}`,
          stage: 'pathway_switch',
          label: `Switched to ${pathwayMode === 'online' ? 'Online' : 'Offline'} Pathway`,
          note: `Filing pathway changed from ${existing.pathwayMode} to ${pathwayMode}.`,
          timestamp: new Date().toISOString(),
          source: 'user',
        },
      ];
      await db.insert(notifications).values({
        userUid: uid,
        matterId,
        title: `${existing.trackingRef} Pathway Updated`,
        body: `Complaint switched to the ${pathwayMode === 'online' ? 'Online' : 'Offline'} filing pathway.`,
        kind: 'pathway_update',
      });
    }

    const [updated] = await db
      .update(matters)
      .set({
        ...(typeof sentConfirmed === 'boolean' ? { sentConfirmed } : {}),
        ...(typeof sentChannel === 'string' ? { sentChannel } : {}),
        ...(typeof status === 'string' ? { status } : {}),
        ...(typeof outcomeNotes === 'string' ? { outcomeNotes: cleanDash(outcomeNotes) } : {}),
        ...(typeof selectedRoute === 'string' ? { selectedRoute: cleanDash(selectedRoute) } : {}),
        ...(typeof selectedAuthority === 'string' ? { selectedAuthority: cleanDash(selectedAuthority) } : {}),
        ...(typeof courtOnly === 'boolean' ? { courtOnly } : {}),
        ...(typeof deadlineDate === 'string' ? { deadlineDate: cleanDash(deadlineDate) } : {}),
        ...(typeof activeWindow === 'number' ? { activeWindow } : {}),
        ...(userFactsJson ? { userFactsJson } : {}),
        ...(Array.isArray(chronologyJson) ? { chronologyJson } : {}),
        ...(docPackJson ? { docPackJson } : {}),
        ...(typeof documentDraftText === 'string' ? { documentDraftText: cleanDash(documentDraftText) } : {}),
        ...(pathwayMode ? { pathwayMode } : {}),
        ...(authorityAccountJson ? { authorityAccountJson } : {}),
        milestonesJson: nextMilestones,
        updatedAt: new Date(),
      })
      .where(and(eq(matters.id, matterId), eq(matters.userUid, uid)))
      .returning();

    res.json(updated);
  } catch (error) {
    console.error('PATCH /api/matters/:id error:', error);
    res.status(500).json({ error: 'Failed to update matter.' });
  }
});

app.post('/api/public/matters/:id/end-action', requireAuth, async (req: AuthRequest, res) => {
  try {
    const matterId = parsePositiveIntId(req.params.id);
    if (!matterId) return res.status(400).json({ error: 'Invalid matter ID.' });
    const uid = req.user!.uid;

    const [existing] = await db
      .select()
      .from(matters)
      .where(and(eq(matters.id, matterId), eq(matters.userUid, uid)));
    if (!existing) return res.status(404).json({ error: 'Matter not found.' });

    const nextMilestones = [
      ...(existing.milestonesJson || []),
      {
        id: `ms-${Date.now()}`,
        stage: 'info_completed',
        label: 'Legal Information Inquiry Completed',
        note: 'Reviewed statutory rights under Legality and concluded inquiry without filing a claim.',
        timestamp: new Date().toISOString(),
        source: 'user',
      },
    ];

    const [updated] = await db
      .update(matters)
      .set({
        status: 'info_completed',
        activeWindow: 2,
        milestonesJson: nextMilestones,
        completedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(and(eq(matters.id, matterId), eq(matters.userUid, uid)))
      .returning();

    await db.insert(notifications).values({
      userUid: uid,
      matterId,
      title: `${existing.trackingRef} - Inquiry Saved`,
      body: 'Your legal rights analysis has been saved under Complaint History.',
      kind: 'info_completed',
    });

    res.json(updated);
  } catch (error) {
    console.error('POST end-action error:', error);
    res.status(500).json({ error: 'Failed to save completed inquiry.' });
  }
});

app.post('/api/public/matters/:id/verify-doc', requireAuth, async (req: AuthRequest, res) => {
  try {
    const matterId = parsePositiveIntId(req.params.id);
    if (!matterId) return res.status(400).json({ error: 'Invalid matter ID.' });
    const uid = req.user!.uid;
    const { docId, verified } = req.body as { docId?: string; verified?: boolean };

    const [existing] = await db
      .select()
      .from(matters)
      .where(and(eq(matters.id, matterId), eq(matters.userUid, uid)));
    if (!existing) return res.status(404).json({ error: 'Matter not found.' });

    const nextDocs = (existing.docPackJson || []).map((doc) =>
      doc.id === docId ? { ...doc, verified: Boolean(verified) } : doc
    );

    const [updated] = await db
      .update(matters)
      .set({
        docPackJson: nextDocs,
        updatedAt: new Date(),
      })
      .where(and(eq(matters.id, matterId), eq(matters.userUid, uid)))
      .returning();

    res.json(updated);
  } catch (error) {
    console.error('POST verify-doc error:', error);
    res.status(500).json({ error: 'Failed to update document verification.' });
  }
});

app.post('/api/public/matters/:id/regenerate-doc', requireAuth, async (req: AuthRequest, res) => {
  try {
    const matterId = parsePositiveIntId(req.params.id);
    if (!matterId) return res.status(400).json({ error: 'Invalid matter ID.' });
    const uid = req.user!.uid;
    const { docId, instruction, language = 'en' } = req.body as {
      docId?: string;
      instruction?: string;
      language?: string;
    };

    if (!docId || !instruction?.trim()) {
      return res.status(400).json({ error: 'Document ID and correction details are required.' });
    }

    const [existing] = await db
      .select()
      .from(matters)
      .where(and(eq(matters.id, matterId), eq(matters.userUid, uid)));
    if (!existing) return res.status(404).json({ error: 'Matter not found.' });
    if (!existing.documentUnlocked) {
      return res.status(403).json({ error: 'Unlock the document pack first before requesting revisions.' });
    }

    const targetDoc = (existing.docPackJson || []).find((d) => d.id === docId);
    if (!targetDoc) return res.status(404).json({ error: 'Document not found in pack.' });

    const [areaRow] = await db.select().from(rightsMaps).where(eq(rightsMaps.areaSlug, existing.areaSlug));
    const revisedContent = await regenerateSinglePublicDoc({
      language,
      areaName: areaRow ? getFieldByLang(areaRow as unknown as Record<string, unknown>, 'name', language) : existing.areaSlug,
      authorityName: areaRow
        ? getFieldByLang(areaRow as unknown as Record<string, unknown>, 'authorityName', language)
        : existing.selectedAuthority || 'Competent Authority',
      docTitle: targetDoc.title,
      existingContent: targetDoc.content,
      correctionInstruction: instruction.trim(),
      verifiedStatutes: areaRow?.primaryStatutes || ['Constitution of Sri Lanka'],
    });

    const nowIso = new Date().toISOString();
    const nextDocs = (existing.docPackJson || []).map((d) =>
      d.id === docId ? { ...d, content: revisedContent, generatedAt: nowIso, verified: false } : d
    );
    const primaryDraftText = nextDocs.map((d) => `=== ${d.title} ===\n\n${d.content}`).join('\n\n\n');
    const nextMilestones = [
      ...(existing.milestonesJson || []),
      {
        id: `ms-${Date.now()}`,
        stage: 'doc_revised',
        label: `Document Revised (LKR 0) - ${targetDoc.title}`,
        note: instruction.trim().slice(0, 160),
        timestamp: nowIso,
        source: 'user',
      },
    ];

    const [updated] = await db
      .update(matters)
      .set({
        docPackJson: nextDocs,
        documentDraftText: primaryDraftText,
        milestonesJson: nextMilestones,
        updatedAt: new Date(),
      })
      .where(and(eq(matters.id, matterId), eq(matters.userUid, uid)))
      .returning();

    res.json({ matter: updated, revisedDocId: docId });
  } catch (error) {
    console.error('POST regenerate-doc error:', error);
    res.status(geminiErrorStatus(error)).json({
      error: error instanceof Error ? error.message : 'Unable to revise document.',
    });
  }
});

app.post('/api/payments/checkout', requireAuth, async (req: AuthRequest, res) => {
  const uid = req.user!.uid;
  const {
    purpose,
    matterId,
    paymentMethod = 'card',
    language = 'en',
    areaSlug,
    userFacts,
    plan,
    addons,
  } = req.body as {
    purpose: 'public_doc_attempt' | 'premium_subscription';
    matterId?: number;
    paymentMethod?: string;
    language?: string;
    areaSlug?: string;
    plan?: 'monthly' | 'half_year' | 'annual';
    addons?: string[];
    userFacts?: {
      complainantName: string;
      complainantAddress: string;
      respondentName: string;
      respondentAddress: string;
      incidentDate: string;
      claimAmountLkr?: string;
      summaryOfFacts: string;
      reliefRequested: string;
    };
  };

  try {
    await initCorpusOnce();

    if (purpose === 'premium_subscription') {
      const selectedPlan = plan && PREMIUM_PLAN_PRICES_LKR[plan] ? plan : 'monthly';
      const validAddons = Array.isArray(addons)
        ? addons.filter((code) => Boolean(PREMIUM_ADDON_PRICES_LKR[code]))
        : [];
      const baseAmount = PREMIUM_PLAN_PRICES_LKR[selectedPlan];
      const addonsAmount = validAddons.reduce(
        (sum, code) => sum + (PREMIUM_ADDON_PRICES_LKR[code] || 0),
        0
      );
      const totalLkr = baseAmount + addonsAmount;
      const gatewayRef = `PRO-${Date.now()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;

      const [tx] = await db
        .insert(paymentTransactions)
        .values({
          userUid: uid,
          matterId: null,
          purpose: 'premium_subscription',
          attemptNumber: 1,
          amountLkr: totalLkr,
          gatewayRef,
          paymentMethod,
          status: 'paid',
        })
        .returning();

      const [updatedUser] = await db
        .update(users)
        .set({
          subscriptionTier: 'premium',
          premiumPlan: selectedPlan,
          activeAddonsJson: validAddons,
          role: 'lawyer',
        })
        .where(eq(users.uid, uid))
        .returning();

      await db.insert(notifications).values({
        userUid: uid,
        title: `Premium Tier Activated (${selectedPlan.replace('_', '-')})`,
        body: `Subscription (${baseAmount.toLocaleString()} LKR) and ${validAddons.length} add-on(s) active. Total: ${totalLkr.toLocaleString()} LKR (Ref: ${gatewayRef}).`,
        kind: 'premium_activation',
      });

      return res.json({
        transaction: tx,
        user: updatedUser ? toSafeUserDto(updatedUser) : null,
        totalLkr,
        plan: selectedPlan,
        addons: validAddons,
        refunded: false,
      });
    }

    const existingMatter = matterId
      ? (
          await db
            .select()
            .from(matters)
            .where(and(eq(matters.id, matterId), eq(matters.userUid, uid)))
        )[0]
      : undefined;

    if (matterId && !existingMatter) {
      return res.status(404).json({ error: 'Complaint record not found.' });
    }
    if (existingMatter?.courtOnly) {
      return res.status(400).json({
        error: 'Court-only matters bypass administrative document packs and fees. Proceed directly to Route to Court.',
      });
    }

    const alreadyUnlocked = Boolean(existingMatter?.documentUnlocked);
    const gatewayRef = alreadyUnlocked
      ? `UNLOCKED-${existingMatter!.trackingRef}`
      : `PH-${Date.now()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;

    let txRecord: typeof paymentTransactions.$inferSelect | null = null;

    if (!alreadyUnlocked) {
      const prior = matterId
        ? await db
            .select()
            .from(paymentTransactions)
            .where(and(eq(paymentTransactions.matterId, matterId), eq(paymentTransactions.userUid, uid)))
        : [];
      const [tx] = await db
        .insert(paymentTransactions)
        .values({
          userUid: uid,
          matterId: matterId || null,
          purpose: 'public_doc_attempt',
          attemptNumber: prior.length + 1,
          amountLkr: 500,
          gatewayRef,
          paymentMethod,
          status: 'paid',
        })
        .returning();
      txRecord = tx;
    }

    try {
      const targetAreaSlug = areaSlug || existingMatter?.areaSlug || 'consumer-affairs';
      const [areaRow] = await db.select().from(rightsMaps).where(eq(rightsMaps.areaSlug, targetAreaSlug));
      const areaTemplates = (areaRow?.docTemplates || []).map((t) => ({
        id: t.id,
        title: getFieldByLang(t as unknown as Record<string, unknown>, 'name', language) || t.nameEn,
        templateType: t.templateType,
      }));

      const chronologyInput = (req.body as { chronology?: Array<{ date: string; event: string }> }).chronology ||
        existingMatter?.chronologyJson || [];

      const factsPayload = userFacts || {
        complainantName: req.dbUser?.displayName || 'Complainant',
        complainantAddress: 'Sri Lanka',
        respondentName: 'Respondent',
        respondentAddress: 'Sri Lanka',
        incidentDate: new Date().toISOString().slice(0, 10),
        summaryOfFacts: existingMatter?.enquiryText || 'Facts as outlined in enquiry.',
        reliefRequested: 'Statutory redress and compliance.',
      };

      const docPack = await generatePublicDocumentPack({
        language,
        areaName: areaRow
          ? getFieldByLang(areaRow as unknown as Record<string, unknown>, 'name', language)
          : targetAreaSlug,
        authorityName: areaRow
          ? getFieldByLang(areaRow as unknown as Record<string, unknown>, 'authorityName', language)
          : 'Competent Authority',
        templates: areaTemplates,
        userFacts: factsPayload,
        chronology: Array.isArray(chronologyInput) ? chronologyInput : [],
        verifiedStatutes: areaRow?.primaryStatutes || ['Constitution of Sri Lanka'],
      });

      const primaryDraftText = docPack.map((d) => `=== ${d.title} ===\n\n${d.content}`).join('\n\n\n');
      let updatedMatter = existingMatter || null;

      if (existingMatter) {
        const nextMilestones = [
          ...(existingMatter.milestonesJson || []),
          {
            id: `ms-${Date.now()}`,
            stage: 'docs_unlocked',
            label: alreadyUnlocked
              ? 'Complaint Document Pack Regenerated (LKR 0)'
              : 'LKR 500 Paid - Full Document Pack Ready for Verification',
            note: `${docPack.length} official documents prepared in Step 5.`,
            timestamp: new Date().toISOString(),
            source: 'system',
          },
        ];

        const [saved] = await db
          .update(matters)
          .set({
            documentDraftText: primaryDraftText,
            docPackJson: docPack,
            documentUnlocked: true,
            userFactsJson: factsPayload as unknown as Record<string, string>,
            chronologyJson: Array.isArray(chronologyInput) ? chronologyInput : existingMatter.chronologyJson,
            status: existingMatter.status === 'draft' ? 'paid' : existingMatter.status,
            activeWindow: 5,
            milestonesJson: nextMilestones,
            updatedAt: new Date(),
          })
          .where(and(eq(matters.id, existingMatter.id), eq(matters.userUid, uid)))
          .returning();
        updatedMatter = saved;

        await db.insert(notifications).values({
          userUid: uid,
          matterId: existingMatter.id,
          title: `${existingMatter.trackingRef} - Document Pack Ready`,
          body: `${docPack.length} documents generated. Verify every document in Step 5 before PDF download or filing.`,
          kind: 'payment_unlock',
        });
      }

      return res.json({
        transaction: txRecord,
        alreadyUnlocked,
        matter: updatedMatter,
        docPack,
        documentText: primaryDraftText,
        refunded: false,
      });
    } catch (genErr: unknown) {
      const reason = genErr instanceof Error ? genErr.message : 'Document generation failure';
      if (txRecord) {
        const [refundedTx] = await db
          .update(paymentTransactions)
          .set({ status: 'refunded', failureReason: reason })
          .where(eq(paymentTransactions.id, txRecord.id))
          .returning();

        if (existingMatter) {
          await db.insert(notifications).values({
            userUid: uid,
            matterId: existingMatter.id,
            title: `${existingMatter.trackingRef} Auto-Refund Logged`,
            body: `LKR 500 payment (${gatewayRef}) was automatically marked REFUNDED because document generation failed.`,
            kind: 'refund',
          });
        }

        return res.status(geminiErrorStatus(genErr)).json({
          error: `Document drafting could not be completed (${reason}). Your LKR 500 payment (${gatewayRef}) has been automatically marked REFUNDED.`,
          transaction: refundedTx,
          refunded: true,
        });
      }
      return res.status(geminiErrorStatus(genErr)).json({ error: reason, refunded: false });
    }
  } catch (error) {
    console.error('/api/payments/checkout error:', error);
    res.status(500).json({ error: 'Checkout failed.' });
  }
});

// ---------------- PUBLIC NOTIFICATIONS, ONLINE/OFFLINE PATHWAY & NEARBY ATTORNEYS ----------------

app.get('/api/notifications', requireAuth, async (req: AuthRequest, res) => {
  try {
    const rows = await db
      .select()
      .from(notifications)
      .where(eq(notifications.userUid, req.user!.uid))
      .orderBy(desc(notifications.createdAt))
      .limit(30);
    res.json(rows);
  } catch (error) {
    console.error('GET /api/notifications error:', error);
    res.status(500).json({ error: 'Failed to load notifications.' });
  }
});

app.patch('/api/notifications/:id/read', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = parsePositiveIntId(req.params.id);
    if (!id) return res.status(400).json({ error: 'Invalid notification ID.' });
    const [updated] = await db
      .update(notifications)
      .set({ isRead: true })
      .where(and(eq(notifications.id, id), eq(notifications.userUid, req.user!.uid)))
      .returning();
    res.json(updated || { id, isRead: true });
  } catch (error) {
    console.error('PATCH notification read error:', error);
    res.status(500).json({ error: 'Failed to mark notification read.' });
  }
});

app.post('/api/notifications/read-all', requireAuth, async (req: AuthRequest, res) => {
  try {
    await db
      .update(notifications)
      .set({ isRead: true })
      .where(eq(notifications.userUid, req.user!.uid));
    res.json({ ok: true });
  } catch (error) {
    console.error('POST notifications read-all error:', error);
    res.status(500).json({ error: 'Failed to mark all notifications read.' });
  }
});

function encodeUtf8Base64Header(text: string): string {
  return `=?UTF-8?B?${Buffer.from(text, 'utf8').toString('base64')}?=`;
}

app.post('/api/public/matters/:id/dispatch-email', requireAuth, async (req: AuthRequest, res) => {
  try {
    const matterId = parsePositiveIntId(req.params.id);
    if (!matterId) return res.status(400).json({ error: 'Invalid matter ID.' });
    const uid = req.user!.uid;

    const [matter] = await db
      .select()
      .from(matters)
      .where(and(eq(matters.id, matterId), eq(matters.userUid, uid)));
    if (!matter) return res.status(404).json({ error: 'Complaint record not found.' });

    const {
      confirmed,
      toEmail,
      subject,
      bodyText,
      portalUrl,
      portalUsername,
      portalRef,
      method = 'gmail_oauth',
    } = req.body as {
      confirmed?: boolean;
      toEmail?: string;
      subject?: string;
      bodyText?: string;
      portalUrl?: string;
      portalUsername?: string;
      portalRef?: string;
      method?: 'gmail_oauth' | 'reply_to_courier';
    };

    if (!confirmed) {
      return res.status(400).json({ error: 'Explicit user confirmation is required before sending any complaint.' });
    }
    if (!toEmail?.trim() || !toEmail.includes('@')) {
      return res.status(400).json({ error: 'A valid recipient authority email address is required.' });
    }

    const finalSubject = cleanDash(subject?.trim() || `[${matter.trackingRef}] ${matter.title}`);
    const finalBody = cleanDash(bodyText?.trim() || matter.documentDraftText || matter.enquiryText);
    const gmailToken = String(req.headers['x-gmail-token'] || '').trim();

    let gmailMessageId = '';
    let gmailThreadId = '';
    let dispatchMode: string = method;

    if (method === 'gmail_oauth') {
      if (!gmailToken) {
        return res.status(401).json({
          error: 'Gmail permission is not connected yet. Click "Connect Gmail Access" or select Reply-To Courier.',
          code: 'GMAIL_TOKEN_MISSING',
        });
      }

      const rawMime = [
        `To: ${toEmail.trim()}`,
        `Reply-To: ${req.dbUser?.email || ''}`,
        `Subject: ${encodeUtf8Base64Header(finalSubject)}`,
        'MIME-Version: 1.0',
        'Content-Type: text/plain; charset="UTF-8"',
        'Content-Transfer-Encoding: base64',
        '',
        Buffer.from(finalBody, 'utf8').toString('base64'),
      ].join('\r\n');

      const rawEncoded = Buffer.from(rawMime, 'utf8').toString('base64url');
      const gRes = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${gmailToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ raw: rawEncoded }),
      });

      const gJson = (await gRes.json().catch(() => ({}))) as {
        id?: string;
        threadId?: string;
        error?: { message?: string; code?: number };
      };

      if (!gRes.ok) {
        return res.status(gRes.status === 401 ? 401 : 502).json({
          error: gJson.error?.message || 'Gmail API rejected message send. Reconnect Gmail or switch to Reply-To Courier.',
        });
      }
      gmailMessageId = gJson.id || '';
      gmailThreadId = gJson.threadId || '';
    } else {
      dispatchMode = 'reply_to_courier';
      gmailMessageId = `COURIER-${matter.trackingRef}`;
    }

    const nextAuthorityAcc = {
      ...(matter.authorityAccountJson || {}),
      portalUrl: portalUrl ?? matter.authorityAccountJson?.portalUrl ?? '',
      portalUsername: portalUsername ?? matter.authorityAccountJson?.portalUsername ?? '',
      portalRef: portalRef ?? matter.authorityAccountJson?.portalRef ?? '',
      authorityEmail: toEmail.trim(),
      courierMethod: dispatchMode,
    };

    const nextMilestones = [
      ...(matter.milestonesJson || []),
      {
        id: `ms-${Date.now()}`,
        stage: 'sent',
        label:
          dispatchMode === 'gmail_oauth'
            ? `Dispatched via Your Gmail (${toEmail.trim()})`
            : `Submitted via Reply-To Courier (${toEmail.trim()})`,
        note: `Subject: ${finalSubject}${portalRef ? ` · Portal Ref: ${portalRef}` : ''}`,
        timestamp: new Date().toISOString(),
        source: dispatchMode,
      },
    ];

    const [updated] = await db
      .update(matters)
      .set({
        pathwayMode: 'online',
        sentConfirmed: true,
        sentChannel: dispatchMode,
        gmailMessageId,
        gmailThreadId,
        authorityAccountJson: nextAuthorityAcc,
        milestonesJson: nextMilestones,
        status: 'sent',
        activeWindow: 7,
        updatedAt: new Date(),
      })
      .where(and(eq(matters.id, matterId), eq(matters.userUid, uid)))
      .returning();

    await db.insert(notifications).values({
      userUid: uid,
      matterId,
      title: `${matter.trackingRef} Complaint Dispatched`,
      body: `Sent to ${toEmail.trim()} via ${dispatchMode === 'gmail_oauth' ? 'Gmail' : 'Reply-To Courier'}. Follow-up tracking is now active.`,
      kind: 'dispatch',
    });

    res.json({ dispatched: true, matter: updated });
  } catch (error) {
    console.error('POST dispatch-email error:', error);
    res.status(500).json({ error: 'Failed to dispatch online complaint.' });
  }
});

app.post('/api/public/matters/:id/dispatch-channel', requireAuth, async (req: AuthRequest, res) => {
  try {
    const matterId = parsePositiveIntId(req.params.id);
    if (!matterId) return res.status(400).json({ error: 'Invalid matter ID.' });
    const uid = req.user!.uid;

    const [matter] = await db
      .select()
      .from(matters)
      .where(and(eq(matters.id, matterId), eq(matters.userUid, uid)));
    if (!matter) return res.status(404).json({ error: 'Complaint record not found.' });

    const {
      confirmed,
      channel,
      portalUrl = '',
      portalUsername = '',
      portalRef = '',
      authorityWhatsapp = '',
      note = '',
    } = req.body as {
      confirmed?: boolean;
      channel: 'portal' | 'whatsapp';
      portalUrl?: string;
      portalUsername?: string;
      portalRef?: string;
      authorityWhatsapp?: string;
      note?: string;
    };

    if (!confirmed) {
      return res.status(400).json({ error: 'Explicit Proceed confirmation is required before logging dispatch.' });
    }

    const label =
      channel === 'whatsapp'
        ? `Dispatched via Official Authority WhatsApp (${authorityWhatsapp || 'Authority Desk'})`
        : `Filed via Official Authority Portal${portalRef ? ` (Ref: ${portalRef})` : ''}`;

    const nextMilestones = [
      ...(matter.milestonesJson || []),
      {
        id: `ms-${Date.now()}`,
        stage: 'sent',
        label,
        note: cleanDash(note.trim() || `Confirmed proceeding via ${channel.toUpperCase()} channel.`),
        timestamp: new Date().toISOString(),
        source: channel,
      },
    ];

    const [updated] = await db
      .update(matters)
      .set({
        pathwayMode: 'online',
        sentConfirmed: true,
        sentChannel: channel,
        authorityAccountJson: {
          ...(matter.authorityAccountJson || {}),
          portalUrl: portalUrl || matter.authorityAccountJson?.portalUrl || '',
          portalUsername: portalUsername || matter.authorityAccountJson?.portalUsername || '',
          portalRef: portalRef || matter.authorityAccountJson?.portalRef || '',
          authorityWhatsapp: authorityWhatsapp || matter.authorityAccountJson?.authorityWhatsapp || '',
        },
        milestonesJson: nextMilestones,
        status: 'sent',
        activeWindow: 7,
        updatedAt: new Date(),
      })
      .where(and(eq(matters.id, matterId), eq(matters.userUid, uid)))
      .returning();

    await db.insert(notifications).values({
      userUid: uid,
      matterId,
      title: `${matter.trackingRef} - ${channel === 'whatsapp' ? 'WhatsApp' : 'Portal'} Dispatch Logged`,
      body: cleanDash(label),
      kind: 'dispatch',
    });

    res.json({ dispatched: true, matter: updated });
  } catch (error) {
    console.error('POST dispatch-channel error:', error);
    res.status(500).json({ error: 'Failed to log portal or WhatsApp dispatch.' });
  }
});

app.post('/api/public/matters/:id/check-gmail-replies', requireAuth, async (req: AuthRequest, res) => {
  try {
    const matterId = parsePositiveIntId(req.params.id);
    if (!matterId) return res.status(400).json({ error: 'Invalid matter ID.' });
    const uid = req.user!.uid;

    const [matter] = await db
      .select()
      .from(matters)
      .where(and(eq(matters.id, matterId), eq(matters.userUid, uid)));
    if (!matter) return res.status(404).json({ error: 'Complaint record not found.' });

    const gmailToken = String(req.headers['x-gmail-token'] || '').trim();
    if (!gmailToken) {
      return res.status(401).json({ error: 'Connect Gmail access first to sync authority email replies.' });
    }
    if (!matter.gmailThreadId) {
      return res.json({ checked: true, messageCount: 0, replyDetected: false, latestSnippet: '', matter });
    }

    const gRes = await fetch(
      `https://gmail.googleapis.com/gmail/v1/users/me/threads/${encodeURIComponent(matter.gmailThreadId)}?format=metadata`,
      { headers: { Authorization: `Bearer ${gmailToken}` } }
    );
    const threadData = (await gRes.json().catch(() => ({}))) as {
      messages?: Array<{ id: string; snippet?: string }>;
      error?: { message?: string };
    };

    if (!gRes.ok) {
      return res.status(gRes.status === 401 ? 401 : 502).json({
        error: threadData.error?.message || 'Unable to inspect Gmail thread.',
      });
    }

    const messages = threadData.messages || [];
    const replyDetected = messages.length > 1;
    const latestSnippet = replyDetected ? messages[messages.length - 1]?.snippet || '' : '';

    let updatedMatter = matter;
    if (replyDetected && matter.status === 'sent') {
      const nextMilestones = [
        ...(matter.milestonesJson || []),
        {
          id: `ms-${Date.now()}`,
          stage: 'received',
          label: 'Authority Reply Received in Gmail Thread',
          note: latestSnippet || 'A reply was detected in your linked Gmail thread.',
          timestamp: new Date().toISOString(),
          source: 'gmail_sync',
        },
      ];
      const [saved] = await db
        .update(matters)
        .set({
          status: 'received',
          milestonesJson: nextMilestones,
          updatedAt: new Date(),
        })
        .where(and(eq(matters.id, matterId), eq(matters.userUid, uid)))
        .returning();
      updatedMatter = saved;

      await db.insert(notifications).values({
        userUid: uid,
        matterId,
        title: `${matter.trackingRef} New Gmail Reply`,
        body: latestSnippet || 'Authority replied to your dispatched complaint email.',
        kind: 'gmail_reply',
      });
    }

    res.json({
      checked: true,
      messageCount: messages.length,
      replyDetected,
      latestSnippet,
      matter: updatedMatter,
    });
  } catch (error) {
    console.error('check-gmail-replies error:', error);
    res.status(500).json({ error: 'Unable to check Gmail thread replies.' });
  }
});

app.post('/api/public/matters/:id/milestone', requireAuth, async (req: AuthRequest, res) => {
  try {
    const matterId = parsePositiveIntId(req.params.id);
    if (!matterId) return res.status(400).json({ error: 'Invalid matter ID.' });
    const uid = req.user!.uid;

    const [matter] = await db
      .select()
      .from(matters)
      .where(and(eq(matters.id, matterId), eq(matters.userUid, uid)));
    if (!matter) return res.status(404).json({ error: 'Complaint record not found.' });

    const { stage, label, note = '', nextStatus } = req.body as {
      stage: string;
      label: string;
      note?: string;
      nextStatus?: string;
    };

    if (!stage || !label?.trim()) {
      return res.status(400).json({ error: 'Milestone stage and label are required.' });
    }

    const nextMilestones = [
      ...(matter.milestonesJson || []),
      {
        id: `ms-${Date.now()}`,
        stage,
        label: label.trim(),
        note: note.trim(),
        timestamp: new Date().toISOString(),
        source: matter.pathwayMode === 'offline' ? 'offline_log' : 'user_update',
      },
    ];

    const [updated] = await db
      .update(matters)
      .set({
        milestonesJson: nextMilestones,
        status: nextStatus || stage,
        sentConfirmed: true,
        sentChannel: matter.sentChannel || (matter.pathwayMode === 'offline' ? 'offline_physical' : 'online_portal'),
        activeWindow: Math.max(matter.activeWindow || 7, 7),
        updatedAt: new Date(),
      })
      .where(and(eq(matters.id, matterId), eq(matters.userUid, uid)))
      .returning();

    await db.insert(notifications).values({
      userUid: uid,
      matterId,
      title: `${matter.trackingRef} - ${label.trim()}`,
      body: note.trim() || `Complaint status updated to ${nextStatus || stage}.`,
      kind: 'milestone',
    });

    res.json(updated);
  } catch (error) {
    console.error('POST milestone error:', error);
    res.status(500).json({ error: 'Failed to log milestone update.' });
  }
});

app.post('/api/public/matters/:id/complete', requireAuth, async (req: AuthRequest, res) => {
  try {
    const matterId = parsePositiveIntId(req.params.id);
    if (!matterId) return res.status(400).json({ error: 'Invalid matter ID.' });
    const uid = req.user!.uid;

    const [matter] = await db
      .select()
      .from(matters)
      .where(and(eq(matters.id, matterId), eq(matters.userUid, uid)));
    if (!matter) return res.status(404).json({ error: 'Complaint record not found.' });

    const { rating, feedback = '', outcomeNotes = '' } = req.body as {
      rating: number;
      feedback?: string;
      outcomeNotes?: string;
    };

    const starRating = Number(rating);
    if (!Number.isInteger(starRating) || starRating < 1 || starRating > 5) {
      return res.status(400).json({ error: 'Please select a mandatory 1 to 5 star Neethi App Rating before closing.' });
    }

    const nextMilestones = [
      ...(matter.milestonesJson || []),
      {
        id: `ms-${Date.now()}`,
        stage: 'completed',
        label: `Complaint Completed · Rated ${starRating}/5 Stars`,
        note: outcomeNotes.trim() || feedback.trim() || 'Matter closed by citizen.',
        timestamp: new Date().toISOString(),
        source: 'user',
      },
    ];

    const [updated] = await db
      .update(matters)
      .set({
        status: 'completed',
        activeWindow: 8,
        appRating: starRating,
        appRatingFeedback: feedback.trim().slice(0, 800),
        outcomeNotes: outcomeNotes.trim() || matter.outcomeNotes,
        completedAt: new Date(),
        milestonesJson: nextMilestones,
        updatedAt: new Date(),
      })
      .where(and(eq(matters.id, matterId), eq(matters.userUid, uid)))
      .returning();

    await db.insert(notifications).values({
      userUid: uid,
      matterId,
      title: `${matter.trackingRef} Closed (${starRating}/5 Stars)`,
      body: 'Your complaint summary PDF pack remains available anytime under Downloads & History.',
      kind: 'completed',
    });

    res.json(updated);
  } catch (error) {
    console.error('POST complete error:', error);
    res.status(500).json({ error: 'Failed to complete complaint and save rating.' });
  }
});

app.get('/api/public/lawyers-nearby', async (req, res) => {
  try {
    await initCorpusOnce();
    const lat = Number(req.query.lat) || 6.9271;
    const lng = Number(req.query.lng) || 79.8612;
    const areaSlug = typeof req.query.areaSlug === 'string' ? req.query.areaSlug.trim() : '';
    const lang = typeof req.query.lang === 'string' && ['en', 'si', 'ta'].includes(req.query.lang) ? req.query.lang : 'en';

    const rows = await db.select().from(verifiedLegalDirectory);
    const ranked = rows
      .map((row) => {
        const distanceKm = haversineKm(lat, lng, row.lat, row.lng);
        const specialtyMatch = areaSlug ? row.areaSlugs.includes(areaSlug) : false;
        const specs =
          lang === 'si'
            ? row.specialtiesSi
            : lang === 'ta'
              ? row.specialtiesTa
              : row.specialtiesEn;
        return {
          id: row.slug,
          kind: row.kind,
          name: getFieldByLang(row as unknown as Record<string, unknown>, 'name', lang),
          district: row.district,
          address: getFieldByLang(row as unknown as Record<string, unknown>, 'address', lang),
          phone: row.phone,
          email: row.email,
          website: row.website,
          specialties: specs,
          specialtyMatch,
          lat: row.lat,
          lng: row.lng,
          distanceKm,
          source: 'verified_basl_lac_registry',
        };
      })
      .sort((a, b) => {
        if (a.specialtyMatch !== b.specialtyMatch) return a.specialtyMatch ? -1 : 1;
        return a.distanceKm - b.distanceKm;
      });

    res.json({
      places: ranked,
      source: 'verified_basl_lac_registry',
    });
  } catch (err) {
    console.error('lawyers-nearby error:', err);
    res.status(500).json({ error: 'Unable to load verified BASL & Legal Aid directory.' });
  }
});

// ---------------- FREE LIBRARY (CASE LIBRARY, STATUTES, GAZETTES, DICTIONARY, NEWS) ----------------

app.get('/api/library/cases', async (req, res) => {
  try {
    await initCorpusOnce();
    const series = typeof req.query.series === 'string' ? req.query.series.toUpperCase() : '';
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';

    const filters = [];
    if (series && ['NLR', 'SLR', 'OTHER'].includes(series)) {
      filters.push(eq(caseReports.series, series));
    }
    if (q) {
      filters.push(
        or(
          ilike(caseReports.caseName, `%${q}%`),
          ilike(caseReports.citation, `%${q}%`),
          ilike(caseReports.legalArea, `%${q}%`),
          ilike(caseReports.heldEn, `%${q}%`)
        )
      );
    }

    const rows =
      filters.length > 0
        ? await db.select().from(caseReports).where(and(...filters))
        : await db.select().from(caseReports);
    res.json(rows);
  } catch (error) {
    console.error('/api/library/cases error:', error);
    res.status(500).json({ error: 'Failed to load Case Library.' });
  }
});

app.get('/api/library/statutes', async (req, res) => {
  try {
    await initCorpusOnce();
    const category = typeof req.query.category === 'string' ? req.query.category.toLowerCase() : '';
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';

    const filters = [];
    if (category && ['constitution', 'act', 'ordinance', 'amendment'].includes(category)) {
      filters.push(eq(primaryLegislation.category, category));
    }
    if (q) {
      filters.push(
        or(
          ilike(primaryLegislation.titleEn, `%${q}%`),
          ilike(primaryLegislation.titleSi, `%${q}%`),
          ilike(primaryLegislation.titleTa, `%${q}%`),
          ilike(primaryLegislation.actNumber, `%${q}%`)
        )
      );
    }

    const statutes =
      filters.length > 0
        ? await db.select().from(primaryLegislation).where(and(...filters))
        : await db.select().from(primaryLegislation);
    const provisions = await db.select().from(legislationProvisions);
    const gazettes = await db.select().from(gazetteNotifications);

    res.json({ statutes, provisions, gazettes });
  } catch (error) {
    console.error('/api/library/statutes error:', error);
    res.status(500).json({ error: 'Failed to load Statutes Library.' });
  }
});

app.get('/api/dictionary', async (req, res) => {
  try {
    await initCorpusOnce();
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const rows = q
      ? await db
          .select()
          .from(legalDictionary)
          .where(
            or(
              ilike(legalDictionary.termEn, `%${q}%`),
              ilike(legalDictionary.termSi, `%${q}%`),
              ilike(legalDictionary.termTa, `%${q}%`),
              ilike(legalDictionary.definitionEn, `%${q}%`)
            )
          )
      : await db.select().from(legalDictionary);
    res.json(rows);
  } catch (error) {
    console.error('/api/dictionary error:', error);
    res.status(500).json({ error: 'Failed to load Legal Dictionary.' });
  }
});

app.get('/api/news', async (req, res) => {
  try {
    await initCorpusOnce();
    const kind = typeof req.query.kind === 'string' ? req.query.kind : '';
    const rows =
      kind && ['news', 'trending'].includes(kind)
        ? await db.select().from(legalNews).where(eq(legalNews.kind, kind))
        : await db.select().from(legalNews);
    res.json(rows);
  } catch (error) {
    console.error('/api/news error:', error);
    res.status(500).json({ error: 'Failed to load Legal News.' });
  }
});

// ---------------- PREMIUM TIER: CHAMBER, ADVISOR & SECRETARY (PHASES 01-03) ----------------

app.get('/api/pro/cases', requireAuth, requirePremium, async (req: AuthRequest, res) => {
  try {
    const uid = req.user!.uid;
    const cases = await db
      .select()
      .from(chamberCases)
      .where(eq(chamberCases.userUid, uid))
      .orderBy(desc(chamberCases.updatedAt));

    const evidence = await db.select().from(caseEvidence).where(eq(caseEvidence.userUid, uid));
    const witnesses = await db.select().from(caseWitnesses).where(eq(caseWitnesses.userUid, uid));
    const clocks = await db.select().from(statutoryClocks).where(eq(statutoryClocks.userUid, uid));
    const pleadings = await db
      .select()
      .from(pleadingDrafts)
      .where(eq(pleadingDrafts.userUid, uid))
      .orderBy(desc(pleadingDrafts.createdAt));

    res.json({ cases, evidence, witnesses, clocks, pleadings });
  } catch (error) {
    console.error('GET /api/pro/cases error:', error);
    res.status(500).json({ error: 'Failed to load Chamber cases.' });
  }
});

app.post('/api/pro/cases', requireAuth, requirePremium, async (req: AuthRequest, res) => {
  try {
    const uid = req.user!.uid;
    const {
      clientName,
      opponentName,
      caseTitle,
      legalCategory = 'civil',
      claimValueLkr = 0,
      accrualDate = '',
      dataJson = {},
    } = req.body as {
      clientName: string;
      opponentName: string;
      caseTitle: string;
      legalCategory?: string;
      claimValueLkr?: number;
      accrualDate?: string;
      dataJson?: Record<string, unknown>;
    };

    if (!clientName?.trim() || !caseTitle?.trim()) {
      return res.status(400).json({ error: 'Client name and matter title are required.' });
    }

    const caseCode = `CH-${new Date().getFullYear()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;

    const [created] = await db
      .insert(chamberCases)
      .values({
        userUid: uid,
        caseCode,
        clientName: clientName.trim(),
        opponentName: (opponentName || 'Respondent').trim(),
        caseTitle: caseTitle.trim(),
        legalCategory,
        claimValueLkr: Number(claimValueLkr) || 0,
        accrualDate,
        dataJson,
      })
      .returning();

    res.json(created);
  } catch (error) {
    console.error('POST /api/pro/cases error:', error);
    res.status(500).json({ error: 'Failed to create Chamber case.' });
  }
});

app.patch('/api/pro/cases/:id', requireAuth, requirePremium, async (req: AuthRequest, res) => {
  try {
    const id = parsePositiveIntId(req.params.id);
    if (!id) return res.status(400).json({ error: 'Invalid case ID.' });
    const uid = req.user!.uid;
    const body = req.body as Partial<typeof chamberCases.$inferInsert>;

    const [updated] = await db
      .update(chamberCases)
      .set({
        ...(body.currentPhase !== undefined ? { currentPhase: body.currentPhase } : {}),
        ...(body.currentStep !== undefined ? { currentStep: body.currentStep } : {}),
        ...(body.forumCode !== undefined ? { forumCode: body.forumCode } : {}),
        ...(body.proceduralTrack !== undefined ? { proceduralTrack: body.proceduralTrack } : {}),
        ...(body.claimValueLkr !== undefined ? { claimValueLkr: Number(body.claimValueLkr) } : {}),
        ...(body.accrualDate !== undefined ? { accrualDate: body.accrualDate } : {}),
        ...(body.prescriptionExpiryDate !== undefined
          ? { prescriptionExpiryDate: body.prescriptionExpiryDate }
          : {}),
        ...(body.adrStatus !== undefined ? { adrStatus: body.adrStatus } : {}),
        ...(body.sec461NoticeDate !== undefined ? { sec461NoticeDate: body.sec461NoticeDate } : {}),
        ...(body.sec461EarliestFilingDate !== undefined
          ? { sec461EarliestFilingDate: body.sec461EarliestFilingDate }
          : {}),
        ...(body.dataJson !== undefined ? { dataJson: body.dataJson } : {}),
        updatedAt: new Date(),
      })
      .where(and(eq(chamberCases.id, id), eq(chamberCases.userUid, uid)))
      .returning();

    if (!updated) return res.status(404).json({ error: 'Chamber case not found.' });
    res.json(updated);
  } catch (error) {
    console.error('PATCH /api/pro/cases/:id error:', error);
    res.status(500).json({ error: 'Failed to update Chamber case.' });
  }
});

app.post('/api/pro/cases/:id/evidence', requireAuth, requirePremium, async (req: AuthRequest, res) => {
  try {
    const chamberCaseId = parsePositiveIntId(req.params.id);
    if (!chamberCaseId) return res.status(400).json({ error: 'Invalid case ID.' });
    const uid = req.user!.uid;
    const [owned] = await db
      .select()
      .from(chamberCases)
      .where(and(eq(chamberCases.id, chamberCaseId), eq(chamberCases.userUid, uid)));
    if (!owned) return res.status(404).json({ error: 'Case not found.' });

    const { markCode, title, eventDate, custodyStatus, eEvidenceActReady, translationStatus, notes } =
      req.body as {
        markCode: string;
        title: string;
        eventDate?: string;
        custodyStatus?: string;
        eEvidenceActReady?: boolean;
        translationStatus?: string;
        notes?: string;
      };

    const [created] = await db
      .insert(caseEvidence)
      .values({
        chamberCaseId,
        userUid: uid,
        markCode,
        title,
        eventDate: eventDate || '',
        custodyStatus: custodyStatus || 'vault_original',
        eEvidenceActReady: Boolean(eEvidenceActReady),
        translationStatus: translationStatus || 'not_needed',
        notes: notes || '',
      })
      .returning();

    res.json(created);
  } catch (error) {
    console.error('POST evidence error:', error);
    res.status(500).json({ error: 'Failed to add evidence item.' });
  }
});

app.delete('/api/pro/cases/:id/evidence/:evId', requireAuth, requirePremium, async (req: AuthRequest, res) => {
  try {
    const chamberCaseId = parsePositiveIntId(req.params.id);
    const evId = parsePositiveIntId(req.params.evId);
    if (!chamberCaseId || !evId) return res.status(400).json({ error: 'Invalid evidence or case ID.' });
    await db
      .delete(caseEvidence)
      .where(
        and(
          eq(caseEvidence.id, evId),
          eq(caseEvidence.chamberCaseId, chamberCaseId),
          eq(caseEvidence.userUid, req.user!.uid)
        )
      );
    res.json({ deleted: true });
  } catch (error) {
    console.error('DELETE evidence error:', error);
    res.status(500).json({ error: 'Failed to delete evidence item.' });
  }
});

app.post('/api/pro/cases/:id/witnesses', requireAuth, requirePremium, async (req: AuthRequest, res) => {
  try {
    const chamberCaseId = parsePositiveIntId(req.params.id);
    if (!chamberCaseId) return res.status(400).json({ error: 'Invalid case ID.' });
    const uid = req.user!.uid;
    const [owned] = await db
      .select()
      .from(chamberCases)
      .where(and(eq(chamberCases.id, chamberCaseId), eq(chamberCases.userUid, uid)));
    if (!owned) return res.status(404).json({ error: 'Case not found.' });

    const { fullName, nic, address, phone, factToProve, cpc121Listed } = req.body as {
      fullName: string;
      nic?: string;
      address?: string;
      phone?: string;
      factToProve: string;
      cpc121Listed?: boolean;
    };

    const [created] = await db
      .insert(caseWitnesses)
      .values({
        chamberCaseId,
        userUid: uid,
        fullName,
        nic: nic || '',
        address: address || '',
        phone: phone || '',
        factToProve,
        cpc121Listed: cpc121Listed !== false,
      })
      .returning();

    res.json(created);
  } catch (error) {
    console.error('POST witness error:', error);
    res.status(500).json({ error: 'Failed to add witness.' });
  }
});

app.delete('/api/pro/cases/:id/witnesses/:wId', requireAuth, requirePremium, async (req: AuthRequest, res) => {
  try {
    const chamberCaseId = parsePositiveIntId(req.params.id);
    const wId = parsePositiveIntId(req.params.wId);
    if (!chamberCaseId || !wId) return res.status(400).json({ error: 'Invalid witness or case ID.' });
    await db
      .delete(caseWitnesses)
      .where(
        and(
          eq(caseWitnesses.id, wId),
          eq(caseWitnesses.chamberCaseId, chamberCaseId),
          eq(caseWitnesses.userUid, req.user!.uid)
        )
      );
    res.json({ deleted: true });
  } catch (error) {
    console.error('DELETE witness error:', error);
    res.status(500).json({ error: 'Failed to delete witness.' });
  }
});

// Python 3.11 Deterministic Engines + AI Advisor & Secretary

app.post('/api/pro/advisor/prescription', requireAuth, requirePremium, async (req: AuthRequest, res) => {
  try {
    const audit = await runPythonEngine<{
      statuteRef: string;
      periodLabel: string;
      accrualDate: string;
      expiryDate: string;
      daysRemaining: number;
      status: string;
      sec461EarliestFilingDate: string;
    }>('prescription_audit', req.body);

    if (req.body.chamberCaseId) {
      const caseId = Number(req.body.chamberCaseId);
      await db
        .update(chamberCases)
        .set({
          accrualDate: audit.accrualDate,
          prescriptionExpiryDate: audit.expiryDate,
          ...(req.body.sec461NoticeDate ? { sec461NoticeDate: String(req.body.sec461NoticeDate) } : {}),
          ...(audit.sec461EarliestFilingDate
            ? { sec461EarliestFilingDate: audit.sec461EarliestFilingDate }
            : {}),
          updatedAt: new Date(),
        })
        .where(and(eq(chamberCases.id, caseId), eq(chamberCases.userUid, req.user!.uid)));

      await db.insert(statutoryClocks).values({
        chamberCaseId: caseId,
        userUid: req.user!.uid,
        clockType: String(req.body.category || 'written_contract'),
        title: `${audit.periodLabel} Limitation Clock`,
        statuteRef: audit.statuteRef,
        triggerDate: audit.accrualDate,
        expiryDate: audit.expiryDate,
        hrcslPausedDays: Number(req.body.hrcslPausedDays || 0),
        status: audit.status === 'expired' ? 'expired' : 'active',
      });
    }

    res.json(audit);
  } catch (error) {
    console.error('prescription audit error:', error);
    res.status(500).json({ error: 'Prescription calculation failed.' });
  }
});

app.post('/api/pro/advisor/jurisdiction', requireAuth, requirePremium, async (req: AuthRequest, res) => {
  try {
    await initCorpusOnce();
    const [chcGazette] = await db
      .select()
      .from(gazetteNotifications)
      .where(eq(gazetteNotifications.gazetteNumber, 'Extraordinary Gazette (CHC Threshold Revision)'));

    const chcThresholdLkr = chcGazette?.monetaryThresholdLkr || 50000000;
    const result = await runPythonEngine<{
      forumCode: string;
      forumName: string;
      proceduralTrack: string;
      adrGate: string;
      mandatoryChecks: string[];
      warnings: string[];
    }>('jurisdiction_engine', { ...req.body, chcThresholdLkr });

    if (req.body.chamberCaseId) {
      const caseId = Number(req.body.chamberCaseId);
      await db
        .update(chamberCases)
        .set({
          forumCode: result.forumCode,
          proceduralTrack: result.proceduralTrack,
          adrStatus: result.adrGate,
          updatedAt: new Date(),
        })
        .where(and(eq(chamberCases.id, caseId), eq(chamberCases.userUid, req.user!.uid)));
    }

    res.json(result);
  } catch (error) {
    console.error('jurisdiction engine error:', error);
    res.status(500).json({ error: 'Jurisdiction engine failed.' });
  }
});

app.post('/api/pro/advisor/memo', requireAuth, requirePremium, async (req: AuthRequest, res) => {
  try {
    await initCorpusOnce();
    const { language = 'en', caseTitle, legalCategory, facts, prescriptionSummary, jurisdictionSummary } =
      req.body as {
        language?: string;
        caseTitle: string;
        legalCategory: string;
        facts: string;
        prescriptionSummary: string;
        jurisdictionSummary: string;
      };
    const laws = await db.select().from(primaryLegislation).limit(8);
    const cases = await db.select().from(caseReports).limit(4);

    const memo = await generateAdvisorMemo({
      language,
      caseTitle,
      legalCategory,
      facts,
      prescriptionSummary,
      jurisdictionSummary,
      statutes: laws.map((l) => `${l.actNumber}: ${l.titleEn}`),
      cases: cases.map((c) => `${c.caseName} (${c.citation}): ${c.heldEn}`),
    });

    res.json({ memo });
  } catch (error: unknown) {
    console.error('advisor memo error:', error);
    res.status(geminiErrorStatus(error)).json({
      error: error instanceof Error ? error.message : 'Unable to generate legal evaluation memo.',
    });
  }
});

app.post('/api/pro/secretary/budget', requireAuth, requirePremium, async (req: AuthRequest, res) => {
  try {
    const budget = await runPythonEngine('stamp_budget', req.body);
    res.json(budget);
  } catch (error) {
    console.error('stamp_budget error:', error);
    res.status(500).json({ error: 'Stamp duty calculation failed.' });
  }
});

app.post('/api/pro/secretary/pleading', requireAuth, requirePremium, async (req: AuthRequest, res) => {
  try {
    await initCorpusOnce();
    const {
      chamberCaseId,
      sectionCode,
      forumName,
      language = 'en',
      title,
      customInstructions = '',
      checklistState = {},
      stampDutyLkr = 0,
    } = req.body as {
      chamberCaseId: number;
      sectionCode: string;
      forumName: string;
      language?: string;
      title: string;
      customInstructions?: string;
      checklistState?: Record<string, boolean>;
      stampDutyLkr?: number;
    };

    const [chamberCase] = await db
      .select()
      .from(chamberCases)
      .where(and(eq(chamberCases.id, chamberCaseId), eq(chamberCases.userUid, req.user!.uid)));
    if (!chamberCase) return res.status(404).json({ error: 'Chamber case not found.' });

    const ev = await db
      .select()
      .from(caseEvidence)
      .where(and(eq(caseEvidence.chamberCaseId, chamberCaseId), eq(caseEvidence.userUid, req.user!.uid)));
    const laws = await db.select().from(primaryLegislation).limit(8);

    const factsText =
      typeof chamberCase.dataJson?.chronologySummary === 'string'
        ? chamberCase.dataJson.chronologySummary
        : JSON.stringify(chamberCase.dataJson);

    const content = await generateLegalPleading({
      sectionCode,
      forumName,
      language,
      caseTitle: chamberCase.caseTitle,
      clientName: chamberCase.clientName,
      opponentName: chamberCase.opponentName,
      claimValueLkr: chamberCase.claimValueLkr,
      factsSummary: factsText,
      statutes: laws.map((l) => `${l.actNumber} - ${l.titleEn}`),
      evidenceMarks: ev.map((e) => `${e.markCode}: ${e.title}`),
      customInstructions,
    });

    const [saved] = await db
      .insert(pleadingDrafts)
      .values({
        chamberCaseId,
        userUid: req.user!.uid,
        sectionCode,
        forumName,
        language,
        title,
        content,
        checklistState,
        stampDutyLkr: Number(stampDutyLkr) || 0,
      })
      .returning();

    res.json(saved);
  } catch (error: unknown) {
    console.error('POST pleading error:', error);
    res.status(geminiErrorStatus(error)).json({
      error: error instanceof Error ? error.message : 'Failed to draft court pleading.',
    });
  }
});

// ---------------- PREMIUM AI PLUGINS: RAG READER, TRANSLATORS ----------------

app.get('/api/pro/plugins/uploads', requireAuth, requirePremium, async (req: AuthRequest, res) => {
  try {
    const rows = await db
      .select()
      .from(userUploads)
      .where(eq(userUploads.userUid, req.user!.uid))
      .orderBy(desc(userUploads.createdAt));
    res.json(rows);
  } catch (error) {
    console.error('GET uploads error:', error);
    res.status(500).json({ error: 'Failed to load private document vault.' });
  }
});

app.post('/api/pro/plugins/rag-upload', requireAuth, requirePremium, async (req: AuthRequest, res) => {
  try {
    const uid = req.user!.uid;
    const { fileName, text, language = 'en', chamberCaseId } = req.body as {
      fileName: string;
      text: string;
      language?: string;
      chamberCaseId?: number;
    };

    if (!text || text.trim().length < 20) {
      return res.status(400).json({ error: 'Please paste or upload document text (at least 20 characters).' });
    }

    const { chunks } = await runPythonEngine<{
      chunks: Array<{ chunkIndex: number; content: string; keywords: string }>;
    }>('chunk_text', { text });

    const summary = await summarizeUploadedDocument({
      fileName: fileName || 'Legal Document.txt',
      language,
      chunks,
    });

    const [uploadRow] = await db
      .insert(userUploads)
      .values({
        userUid: uid,
        chamberCaseId: chamberCaseId || null,
        fileName: (fileName || 'Uploaded Document').slice(0, 180),
        mimeType: 'text/plain',
        language,
        extractedText: text,
        summaryJson: summary,
        chunkCount: chunks.length,
      })
      .returning();

    if (chunks.length > 0) {
      await db.insert(ragDocumentChunks).values(
        chunks.map((c) => ({
          uploadId: uploadRow.id,
          userUid: uid,
          chunkIndex: c.chunkIndex,
          content: c.content,
          keywords: c.keywords,
        }))
      );
    }

    res.json({ upload: uploadRow, chunks });
  } catch (error: unknown) {
    console.error('RAG upload error:', error);
    res.status(geminiErrorStatus(error)).json({
      error: error instanceof Error ? error.message : 'Failed to process RAG document.',
    });
  }
});

app.post('/api/pro/plugins/rag-query', requireAuth, requirePremium, async (req: AuthRequest, res) => {
  try {
    const uid = req.user!.uid;
    const { uploadId, question, language = 'en' } = req.body as {
      uploadId: number;
      question: string;
      language?: string;
    };

    const [upload] = await db
      .select()
      .from(userUploads)
      .where(and(eq(userUploads.id, uploadId), eq(userUploads.userUid, uid)));
    if (!upload) return res.status(404).json({ error: 'Document not found in your vault.' });

    const allChunks = await db
      .select()
      .from(ragDocumentChunks)
      .where(and(eq(ragDocumentChunks.uploadId, uploadId), eq(ragDocumentChunks.userUid, uid)));

    const terms = question
      .toLowerCase()
      .split(/\s+/)
      .filter((w) => w.length >= 3);

    const scored = allChunks
      .map((c) => {
        const hay = `${c.content} ${c.keywords}`.toLowerCase();
        const score = terms.reduce((acc, t) => acc + (hay.includes(t) ? 1 : 0), 0);
        return { ...c, score };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, 6);

    const answer = await queryUploadedDocumentRAG({
      fileName: upload.fileName,
      question,
      language,
      relevantChunks: scored.map((c) => ({ chunkIndex: c.chunkIndex, content: c.content })),
    });

    res.json({ answer, citedChunks: scored.map((c) => c.chunkIndex) });
  } catch (error: unknown) {
    console.error('RAG query error:', error);
    res.status(geminiErrorStatus(error)).json({ error: error instanceof Error ? error.message : 'RAG query failed.' });
  }
});

app.get('/api/pro/plugins/translations', requireAuth, requirePremium, async (req: AuthRequest, res) => {
  try {
    const rows = await db
      .select()
      .from(translationJobs)
      .where(eq(translationJobs.userUid, req.user!.uid))
      .orderBy(desc(translationJobs.createdAt))
      .limit(20);
    res.json(rows);
  } catch (error) {
    console.error('GET translations error:', error);
    res.status(500).json({ error: 'Failed to load translation history.' });
  }
});

app.post('/api/pro/plugins/translate', requireAuth, requirePremium, async (req: AuthRequest, res) => {
  try {
    await initCorpusOnce();
    const { text, sourceLang, targetLang, mode = 'phrase' } = req.body as {
      text: string;
      sourceLang: string;
      targetLang: string;
      mode?: 'document' | 'phrase';
    };

    if (!text || !text.trim()) {
      return res.status(400).json({ error: 'Enter legal text to translate.' });
    }

    const dict = await db.select().from(legalDictionary);
    const lower = text.toLowerCase();
    const lockedTerms = dict
      .filter(
        (d) =>
          lower.includes(d.termEn.toLowerCase()) ||
          text.includes(d.termSi) ||
          text.includes(d.termTa)
      )
      .map((d) => ({
        source: getFieldByLang(d as unknown as Record<string, unknown>, 'term', sourceLang),
        target: getFieldByLang(d as unknown as Record<string, unknown>, 'term', targetLang),
        statute: d.statutoryRef,
      }));

    const translated = await translateLegalText({
      text,
      sourceLang,
      targetLang,
      mode,
      glossaryLocks: lockedTerms,
    });

    const [saved] = await db
      .insert(translationJobs)
      .values({
        userUid: req.user!.uid,
        jobType: mode,
        sourceLang,
        targetLang,
        sourceText: text,
        formalTranslation: translated.formalTranslation,
        plainExplanation: translated.plainExplanation,
        lockedTerms,
      })
      .returning();

    res.json(saved);
  } catch (error: unknown) {
    console.error('POST translate error:', error);
    res.status(geminiErrorStatus(error)).json({ error: error instanceof Error ? error.message : 'Translation failed.' });
  }
});

app.post('/api/pro/plugins/generate-document', requireAuth, requirePremium, async (req: AuthRequest, res) => {
  try {
    await initCorpusOnce();
    const {
      language = 'en',
      documentType,
      clientName,
      opponentName,
      claimValueLkr = 0,
      facts,
    } = req.body as {
      language?: string;
      documentType: string;
      clientName?: string;
      opponentName?: string;
      claimValueLkr?: number;
      facts: string;
    };

    if (!facts || !facts.trim()) {
      return res.status(400).json({ error: 'Enter material chronological facts to generate the document.' });
    }

    const laws = await db.select().from(primaryLegislation).limit(8);
    const documentText = await generateStandaloneDocument({
      language,
      documentType: documentType || 'District Court Plaint (CPC s.40)',
      clientName: clientName?.trim() || 'Petitioner / Plaintiff',
      opponentName: opponentName?.trim() || 'Respondent / Defendant',
      claimValueLkr: Number(claimValueLkr) || 0,
      facts: facts.trim(),
      statutes: laws.map((l) => `${l.actNumber} - ${l.titleEn}`),
    });

    res.json({ documentText });
  } catch (error: unknown) {
    console.error('POST generate-document error:', error);
    res.status(geminiErrorStatus(error)).json({
      error: error instanceof Error ? error.message : 'Failed to generate legal document.',
    });
  }
});

// ---------------- PREMIUM SPECIALIST DESKS & STUDENT ASSISTANT ----------------

app.get('/api/pro/desk-sessions', requireAuth, requirePremium, async (req: AuthRequest, res) => {
  try {
    const uid = req.user!.uid;
    const deskType = typeof req.query.deskType === 'string' ? req.query.deskType : '';
    const rows = deskType
      ? await db
          .select()
          .from(proDeskSessions)
          .where(and(eq(proDeskSessions.userUid, uid), eq(proDeskSessions.deskType, deskType)))
          .orderBy(desc(proDeskSessions.createdAt))
          .limit(25)
      : await db
          .select()
          .from(proDeskSessions)
          .where(eq(proDeskSessions.userUid, uid))
          .orderBy(desc(proDeskSessions.createdAt))
          .limit(35);
    res.json(rows);
  } catch (error) {
    console.error('GET /api/pro/desk-sessions error:', error);
    res.status(500).json({ error: 'Failed to load workspace sessions.' });
  }
});

app.post('/api/pro/desk-assist', requireAuth, requirePremium, async (req: AuthRequest, res) => {
  try {
    await initCorpusOnce();
    const uid = req.user!.uid;
    const {
      deskType,
      subSector = '',
      language = 'en',
      title,
      partyA = '',
      partyB = '',
      facts,
    } = req.body as {
      deskType: 'practice_sim' | 'corporate' | 'banking' | 'adr';
      subSector?: string;
      language?: string;
      title?: string;
      partyA?: string;
      partyB?: string;
      facts?: string;
    };

    if (!['practice_sim', 'corporate', 'banking', 'adr'].includes(deskType)) {
      return res.status(400).json({ error: 'Invalid specialist desk selected.' });
    }
    if (!facts?.trim() || facts.trim().length < 10) {
      return res.status(400).json({ error: 'Please describe the matter facts or legal instruction.' });
    }

    const laws = await db.select().from(primaryLegislation).limit(8);
    const lang = ['en', 'si', 'ta'].includes(language) ? language : 'en';
    const sessionTitle = cleanDash((title || `${deskType.toUpperCase()} - ${subSector || 'Brief'}`).trim()).slice(0, 160);

    const responseText = await runPremiumDeskAssist({
      deskType,
      subSector: subSector || deskType,
      language: lang,
      title: sessionTitle,
      partyA: partyA.trim(),
      partyB: partyB.trim(),
      facts: facts.trim(),
      statutes: laws.map((l) => `${l.actNumber} - ${l.titleEn}`),
    });

    const [saved] = await db
      .insert(proDeskSessions)
      .values({
        userUid: uid,
        deskType,
        subSector: subSector.slice(0, 100),
        language: lang,
        title: sessionTitle,
        promptText: facts.trim(),
        responseText,
      })
      .returning();

    res.json(saved);
  } catch (error: unknown) {
    console.error('POST /api/pro/desk-assist error:', error);
    res.status(geminiErrorStatus(error)).json({
      error: error instanceof Error ? error.message : 'Unable to run specialist legal desk.',
    });
  }
});

app.post('/api/pro/student/ask', requireAuth, requirePremium, async (req: AuthRequest, res) => {
  try {
    await initCorpusOnce();
    const uid = req.user!.uid;
    const {
      level = 'LL.B / Sri Lanka Law College',
      question,
      language = 'en',
    } = req.body as {
      level?: string;
      question?: string;
      language?: string;
    };

    if (!question?.trim() || question.trim().length < 4) {
      return res.status(400).json({ error: 'Please enter a legal study question.' });
    }

    const laws = await db.select().from(primaryLegislation).limit(8);
    const cases = await db.select().from(caseReports).limit(6);
    const lang = ['en', 'si', 'ta'].includes(language) ? language : 'en';

    const answerText = await askStudentAssistant({
      level,
      question: question.trim(),
      language: lang,
      statutes: laws.map((l) => `${l.actNumber} - ${l.titleEn}`),
      cases: cases.map((c) => `${c.caseName} (${c.citation}) - ${c.heldEn}`),
    });

    const [saved] = await db
      .insert(proDeskSessions)
      .values({
        userUid: uid,
        deskType: 'student_ai',
        subSector: level.slice(0, 80),
        language: lang,
        title: cleanDash(question.trim()).slice(0, 120),
        promptText: question.trim(),
        responseText: answerText,
      })
      .returning();

    res.json(saved);
  } catch (error: unknown) {
    console.error('POST /api/pro/student/ask error:', error);
    res.status(geminiErrorStatus(error)).json({
      error: error instanceof Error ? error.message : 'Student AI Assistant unavailable.',
    });
  }
});

app.post('/api/pro/plugins/dictionary-lookup', requireAuth, requirePremium, async (req: AuthRequest, res) => {
  try {
    const { term, language = 'en' } = req.body as { term?: string; language?: string };
    if (!term?.trim() || term.trim().length < 2) {
      return res.status(400).json({ error: 'Enter a legal term or Latin maxim to look up.' });
    }
    const lang = ['en', 'si', 'ta'].includes(language) ? language : 'en';
    const entry = await explainLegalDictionaryTerm({
      term: term.trim(),
      language: lang,
    });
    res.json(entry);
  } catch (error: unknown) {
    console.error('POST /api/pro/plugins/dictionary-lookup error:', error);
    res.status(geminiErrorStatus(error)).json({
      error: error instanceof Error ? error.message : 'Dictionary lookup failed.',
    });
  }
});

app.post('/api/pro/addons/activate', requireAuth, requirePremium, async (req: AuthRequest, res) => {
  try {
    const uid = req.user!.uid;
    const { addonCode, action = 'activate' } = req.body as {
      addonCode?: string;
      action?: 'activate' | 'deactivate';
    };
    if (!addonCode || !PREMIUM_ADDON_PRICES_LKR[addonCode]) {
      return res.status(400).json({ error: 'Unknown add-on module.' });
    }
    const current = Array.isArray(req.dbUser?.activeAddonsJson) ? req.dbUser!.activeAddonsJson : [];
    const nextAddons =
      action === 'deactivate'
        ? current.filter((c) => c !== addonCode)
        : Array.from(new Set([...current, addonCode]));

    if (action !== 'deactivate' && !current.includes(addonCode)) {
      const price = PREMIUM_ADDON_PRICES_LKR[addonCode];
      const gatewayRef = `ADDON-${Date.now()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
      await db.insert(paymentTransactions).values({
        userUid: uid,
        matterId: null,
        purpose: 'premium_subscription',
        attemptNumber: 1,
        amountLkr: price,
        gatewayRef,
        paymentMethod: 'card',
        status: 'paid',
      });
    }

    const [updated] = await db
      .update(users)
      .set({ activeAddonsJson: nextAddons })
      .where(eq(users.uid, uid))
      .returning();

    res.json({ user: updated ? toSafeUserDto(updated) : null, activeAddonsJson: nextAddons });
  } catch (error) {
    console.error('POST /api/pro/addons/activate error:', error);
    res.status(500).json({ error: 'Failed to update add-on status.' });
  }
});

// ---------------- START SERVER & VITE MIDDLEWARE ----------------

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: 'spa',
    });
    app.get('/@vite/client', async (_req, res, next) => {
      try {
        const result = await vite.transformRequest('/@vite/client');
        if (!result) {
          return next();
        }
        const safeCode = result.code.replace(
          /const transport = normalizeModuleRunnerTransport\(\(\(\) => \{[\s\S]*?\}\)\(\)\);/,
          'const transport = normalizeModuleRunnerTransport({ connect() {}, disconnect() {}, send() {} });',
        );
        res.setHeader('Cache-Control', 'no-cache');
        res.type('application/javascript').send(safeCode);
      } catch (err) {
        next(err);
      }
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Neethi server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();

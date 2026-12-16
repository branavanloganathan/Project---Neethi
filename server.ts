import 'dotenv/config';
import crypto from 'node:crypto';
import path from 'node:path';
import express from 'express';
import { and, desc, eq, gte, ilike, or, sql } from 'drizzle-orm';
import { createServer as createViteServer } from 'vite';
import { db } from './src/db/index.ts';
import {
  assistantMessages,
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
  userFrequentQuestions,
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
  askScopedChatbot,
  askSecondBrain,
  askStudentAssistant,
  explainLegalDictionaryTerm,
  generateAdvisorMemo,
  generateLegalPleading,
  generatePublicDocument,
  generatePublicDocumentPack,
  generateStandaloneDocument,
  heuristicAreaClassify,
  lookupDistrictBaslAttorneys,
  queryUploadedDocumentRAG,
  refreshLiveSriLankaLegalNews,
  regenerateSinglePublicDoc,
  runPremiumDeskAssist,
  summarizeUploadedDocument,
  translateLegalText,
  translatePublicSections,
  type TranslatablePublicSectionsPayload,
} from './src/lib/gemini.ts';
import {
  ADDON_CATALOG,
  ADDON_PRICES_LKR,
  BILLING_CYCLES,
  PRIMARY_DESK_CATALOG,
  PUBLIC_DOC_FEE_LKR,
  computePlanTotals,
  getSubscriptionStatus,
  isValidAddonCode,
  isValidBillingCycle,
  isValidPrimaryDesk,
  resolveDistrictCoords,
  resolveNearestDistrictFromCoords,
  type AddonCode,
  type BillingCycle,
  type PrimaryDeskCode,
} from './src/lib/pricing-and-districts.ts';
import { runPythonEngine } from './src/lib/python-bridge.ts';
import {
  AuthRequest,
  clearNeethiSessionCookie,
  optionalAuth,
  requireAuth,
  setNeethiSessionCookie,
  signNeethiToken,
} from './src/middleware/auth.ts';
import { createWorkflowRouter } from './src/routes/workflowRoutes.ts';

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

const requireDesk =
  (desk: PrimaryDeskCode) =>
  (req: AuthRequest, res: express.Response, next: express.NextFunction) => {
    if (!req.dbUser) {
      return res.status(401).json({ error: 'Authentication required.' });
    }
    const status = getSubscriptionStatus(req.dbUser);
    if (status.isExpired) {
      return res.status(403).json({
        error: 'Your Premium subscription has expired. Renew your plan to restore workspace access.',
        code: 'SUBSCRIPTION_EXPIRED',
      });
    }
    if (!status.activeDesks.includes(desk)) {
      return res.status(403).json({
        error: `Activate the "${desk}" Primary Desk in your Premium subscription to use this workspace.`,
        code: 'PRIMARY_DESK_REQUIRED',
      });
    }
    next();
  };

const requireAnyDesk = (req: AuthRequest, res: express.Response, next: express.NextFunction) => {
  if (!req.dbUser) {
    return res.status(401).json({ error: 'Authentication required.' });
  }
  const status = getSubscriptionStatus(req.dbUser);
  if (status.isExpired) {
    return res.status(403).json({
      error: 'Your Premium subscription has expired. Renew your plan to continue.',
      code: 'SUBSCRIPTION_EXPIRED',
    });
  }
  if (status.activeDesks.length === 0) {
    return res.status(403).json({
      error: 'Select at least one Primary Desk to access desk workspaces.',
      code: 'PRIMARY_DESK_REQUIRED',
    });
  }
  next();
};

const requireAddon =
  (addon: AddonCode) =>
  (req: AuthRequest, res: express.Response, next: express.NextFunction) => {
    if (!req.dbUser) {
      return res.status(401).json({ error: 'Authentication required.' });
    }
    const status = getSubscriptionStatus(req.dbUser);
    if (status.isExpired) {
      return res.status(403).json({
        error: 'Your add-on subscription has expired. Renew to restore tool access.',
        code: 'SUBSCRIPTION_EXPIRED',
      });
    }
    if (!status.activeAddons.includes(addon)) {
      return res.status(403).json({
        error: `Activate this standalone or bundled Add-On (${addon}) to use this tool.`,
        code: 'ADDON_REQUIRED',
      });
    }
    next();
  };

const requireAnyAddon =
  (addonsList: AddonCode[]) =>
  (req: AuthRequest, res: express.Response, next: express.NextFunction) => {
    if (!req.dbUser) {
      return res.status(401).json({ error: 'Authentication required.' });
    }
    const status = getSubscriptionStatus(req.dbUser);
    if (status.isExpired) {
      return res.status(403).json({
        error: 'Your add-on subscription has expired. Renew to restore tool access.',
        code: 'SUBSCRIPTION_EXPIRED',
      });
    }
    if (!addonsList.some((a) => status.activeAddons.includes(a))) {
      return res.status(403).json({
        error: 'Activate a Translator Add-On (standalone or bundled) to access this feature.',
        code: 'ADDON_REQUIRED',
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
      permanentDistrict,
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
      permanentDistrict?: string;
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
    const districtEntry = resolveDistrictCoords(permanentDistrict);
    if (!districtEntry) {
      return res.status(400).json({ error: 'Please choose your Permanent Administrative District.' });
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
      permanentDistrict: districtEntry.nameEn,
      permanentLat: districtEntry.lat,
      permanentLng: districtEntry.lng,
      password,
      preferredLang: lang,
    });

    await db.insert(notifications).values({
      userUid: created.uid,
      title: `Welcome ${created.firstName}!`,
      body: 'Your Neethi account is verified and ready. Public Tier inquiries are unlimited and free.',
      kind: 'welcome',
      actionTarget: 'public:home',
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
    const subStatus = getSubscriptionStatus(user);

    // Emit deduplicated Bell notifications when subscription approaches 7-day expiry or expires
    if (subStatus.hasAnyModule && subStatus.expiresAtIso) {
      const expiresDate = new Date(subStatus.expiresAtIso);
      const sevenDayCutoff = new Date(expiresDate.getTime() - 7 * 86_400_000);

      if (subStatus.isExpired) {
        const existingExpired = await db
          .select({ id: notifications.id })
          .from(notifications)
          .where(
            and(
              eq(notifications.userUid, user.uid),
              eq(notifications.kind, 'subscription_expiry_expired'),
              gte(notifications.createdAt, expiresDate)
            )
          )
          .limit(1);
        if (existingExpired.length === 0) {
          await db.insert(notifications).values({
            userUid: user.uid,
            title: 'Subscription Expired - Renew Premium Modules',
            body: `Your ${BILLING_CYCLES[subStatus.cycle].labelEn} plan expired on ${subStatus.expiresAtIso.slice(0, 10)}. Renew in Premium Tier to restore your active Primary Desks and Add-ons.`,
            kind: 'subscription_expiry_expired',
            actionTarget: 'menu:subscription',
          });
        }
      } else if (subStatus.isExpiringSoon) {
        const existingReminder = await db
          .select({ id: notifications.id })
          .from(notifications)
          .where(
            and(
              eq(notifications.userUid, user.uid),
              eq(notifications.kind, 'subscription_expiry'),
              gte(notifications.createdAt, sevenDayCutoff)
            )
          )
          .limit(1);
        if (existingReminder.length === 0) {
          await db.insert(notifications).values({
            userUid: user.uid,
            title: `Subscription Expiring in ${subStatus.daysRemaining} Day(s)`,
            body: `Your ${BILLING_CYCLES[subStatus.cycle].labelEn} subscription (${subStatus.activeDesks.length} desk(s), ${subStatus.activeAddons.length} add-on(s)) expires on ${subStatus.expiresAtIso.slice(0, 10)}. Renew early to avoid interruption.`,
            kind: 'subscription_expiry',
            actionTarget: 'menu:subscription',
          });
        }
      }
    }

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
      subscriptionStatus: subStatus,
      recentPayments: payments,
    });
  } catch (error) {
    console.error('/api/me error:', error);
    res.status(500).json({ error: 'Unable to load user profile.' });
  }
});

app.post('/api/me/ack-expiry-notice', requireAuth, async (req: AuthRequest, res) => {
  try {
    const uid = req.user!.uid;
    const [updated] = await db
      .update(users)
      .set({ expiryNoticeAckAt: new Date() })
      .where(eq(users.uid, uid))
      .returning();
    res.json(updated ? toSafeUserDto(updated) : null);
  } catch (error) {
    console.error('POST /api/me/ack-expiry-notice error:', error);
    res.status(500).json({ error: 'Unable to acknowledge expiry notice.' });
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
      permanentDistrict,
      consentGranted,
      consentType,
    } = req.body as {
      preferredLang?: string;
      displayName?: string;
      firstName?: string;
      lastName?: string;
      contactPhone?: string;
      contactAddress?: string;
      permanentDistrict?: string;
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
    if (typeof permanentDistrict === 'string' && permanentDistrict.trim()) {
      const resolved = resolveDistrictCoords(permanentDistrict);
      if (resolved) {
        updates.permanentDistrict = resolved.nameEn;
        updates.permanentLat = resolved.lat;
        updates.permanentLng = resolved.lng;
      }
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

    const lawRows = await db.select().from(primaryLegislation);
    const provisionRows = await db.select().from(legislationProvisions);
    const caseRows = await db.select().from(caseReports);
    const actNumberById = new globalThis.Map(lawRows.map((l) => [l.id, l.actNumber]));

    // Narrow retrieved context strictly to predicted legal area & query keywords to keep prompt concise & prevent API timeouts
    const queryWords = Array.from(
      new Set(
        query
          .toLowerCase()
          .split(/[^a-z0-9\u0D80-\u0DFF\u0B80-\u0BFF]+/)
          .filter((w) => w.length >= 3)
      )
    );
    const areaTokens = [
      defaultArea.nameEn.toLowerCase(),
      defaultArea.areaSlug.replace(/-/g, ' '),
      ...(defaultArea.primaryStatutes || []).map((s) => s.toLowerCase()),
    ];

    const scoreMatch = (text: string): number => {
      const hay = text.toLowerCase();
      let score = 0;
      for (const stat of areaTokens) {
        if (stat.length >= 4 && hay.includes(stat.slice(0, 14))) score += 4;
      }
      for (const word of queryWords) {
        if (hay.includes(word)) score += 2;
      }
      return score;
    };

    const selectedLaws = [...lawRows]
      .map((l) => ({ row: l, score: scoreMatch(`${l.actNumber} ${l.titleEn} ${l.summaryEn}`) }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 8)
      .map((x) => x.row);

    const selectedLawIds = new Set(selectedLaws.map((l) => l.id));
    const selectedProvisions = [...provisionRows]
      .map((p) => ({
        row: p,
        score:
          (selectedLawIds.has(p.legislationId) ? 5 : 0) +
          scoreMatch(`${p.provisionNumber} ${p.titleEn} ${p.textEn}`),
      }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 10)
      .map((x) => x.row);

    const selectedCases = [...caseRows]
      .map((c) => ({ row: c, score: scoreMatch(`${c.legalArea} ${c.caseName} ${c.heldEn}`) }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 6)
      .map((x) => x.row);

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
      retrievedLaws: selectedLaws.map((l) => ({
        title: getFieldByLang(l as unknown as Record<string, unknown>, 'title', lang),
        actNumber: l.actNumber,
        summary: getFieldByLang(l as unknown as Record<string, unknown>, 'summary', lang),
        dateChecked: l.dateChecked,
      })),
      retrievedProvisions: selectedProvisions.map((p) => ({
        actNumber: actNumberById.get(p.legislationId) || `Statute #${p.legislationId}`,
        provisionNumber: p.provisionNumber,
        title: getFieldByLang(p as unknown as Record<string, unknown>, 'title', lang),
        text: getFieldByLang(p as unknown as Record<string, unknown>, 'text', lang),
        effectiveFrom: p.effectiveFrom,
      })),
      retrievedCases: selectedCases.map((c) => ({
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
        statutes: Array.from(new Set(defaultArea.primaryStatutes || [])).slice(0, 12),
      },
      imageBase64,
      imageMimeType,
    });

    if (!result.whatHappened?.trim() || !result.yourRights?.trim() || !result.remedies?.length) {
      return res.status(502).json({
        error: 'Legal analysis response was incomplete. Please retry in a few seconds.',
      });
    }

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

    // Store anonymized popular question pattern (no PII) for User's Frequently Asked Questions
    const cleanSnippet = cleanDash(query.trim().replace(/\s+/g, ' ').slice(0, 140));
    if (cleanSnippet.length >= 12) {
      try {
        const userDistrict = req.dbUser?.permanentDistrict || 'Colombo';
        const dCoords = resolveDistrictCoords(userDistrict) || { lat: 6.9271, lng: 79.8612 };
        const [existingFaq] = await db
          .select()
          .from(userFrequentQuestions)
          .where(ilike(userFrequentQuestions.questionEn, cleanSnippet))
          .limit(1);
        if (existingFaq) {
          await db
            .update(userFrequentQuestions)
            .set({ askCount: existingFaq.askCount + 1, lastAskedAt: new Date() })
            .where(eq(userFrequentQuestions.id, existingFaq.id));
        } else {
          await db.insert(userFrequentQuestions).values({
            areaSlug: resolvedArea.areaSlug,
            district: userDistrict,
            lat: dCoords.lat,
            lng: dCoords.lng,
            questionEn: cleanSnippet,
            questionSi: cleanSnippet,
            questionTa: cleanSnippet,
            askCount: 1,
          });
        }
      } catch {
        // non-blocking analytics update
      }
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

app.get('/api/public/faqs', optionalAuth, async (req: AuthRequest, res) => {
  try {
    await initCorpusOnce();
    const lang = typeof req.query.lang === 'string' && ['en', 'si', 'ta'].includes(req.query.lang)
      ? req.query.lang
      : 'en';
    const areaRows = await db.select().from(rightsMaps).orderBy(rightsMaps.sortOrder);
    const areaBySlug = new globalThis.Map(areaRows.map((a) => [a.areaSlug, a]));

    const recommendedFaqs = areaRows.flatMap((area) => {
      const areaName = getFieldByLang(area as unknown as Record<string, unknown>, 'name', lang);
      return (area.faqs || []).map((f, idx) => ({
        id: `rec-${area.areaSlug}-${idx}`,
        areaSlug: area.areaSlug,
        areaName,
        question: lang === 'si' ? f.qSi : lang === 'ta' ? f.qTa : f.qEn,
        answer: lang === 'si' ? f.aSi : lang === 'ta' ? f.aTa : f.aEn,
        source: 'recommended' as const,
      }));
    });

    const userFaqItems: Array<{
      id: string;
      areaSlug: string;
      areaName: string;
      question: string;
      answer: string;
      source: 'my_history' | 'popular_citizen';
    }> = [];
    const seen = new Set<string>();

    if (req.dbUser) {
      const myMatters = await db
        .select({
          id: matters.id,
          areaSlug: matters.areaSlug,
          enquiryText: matters.enquiryText,
          title: matters.title,
        })
        .from(matters)
        .where(eq(matters.userUid, req.dbUser.uid))
        .orderBy(desc(matters.updatedAt))
        .limit(8);

      for (const m of myMatters) {
        const qText = cleanDash((m.enquiryText || m.title || '').trim().slice(0, 140));
        const key = qText.toLowerCase();
        if (qText.length >= 6 && !seen.has(key)) {
          seen.add(key);
          const area = areaBySlug.get(m.areaSlug);
          userFaqItems.push({
            id: `my-${m.id}`,
            areaSlug: m.areaSlug,
            areaName: area ? getFieldByLang(area as unknown as Record<string, unknown>, 'name', lang) : m.areaSlug,
            question: qText,
            answer: '',
            source: 'my_history',
          });
        }
      }
    }

    const popularRows = await db
      .select()
      .from(userFrequentQuestions)
      .orderBy(desc(userFrequentQuestions.askCount), desc(userFrequentQuestions.lastAskedAt))
      .limit(12);

    for (const p of popularRows) {
      const qText = cleanDash(
        (lang === 'si' ? p.questionSi : lang === 'ta' ? p.questionTa : p.questionEn).trim()
      );
      const key = qText.toLowerCase();
      if (qText.length >= 6 && !seen.has(key)) {
        seen.add(key);
        const area = areaBySlug.get(p.areaSlug);
        userFaqItems.push({
          id: `pop-${p.id}`,
          areaSlug: p.areaSlug,
          areaName: area ? getFieldByLang(area as unknown as Record<string, unknown>, 'name', lang) : p.areaSlug,
          question: qText,
          answer: '',
          source: 'popular_citizen',
        });
      }
    }

    // Supplement with curated citizen inquiry templates if user/popular list is initially sparse
    const fallbackCitizenTemplates: Array<{
      slug: string;
      en: string;
      si: string;
      ta: string;
    }> = [
      {
        slug: 'labor-laws',
        en: 'Employer terminated my employment without notice and withheld EPF/gratuity payments.',
        si: 'දැනුම්දීමකින් තොරව මගේ සේවය අවසන් කර EPF සහ පාරිතෝෂික මුදල් රඳවාගෙන ඇත.',
        ta: 'அறிவிப்பின்றி பணிநீக்கம் செய்து EPF மற்றும் பணிக்கொடைத் தொகையை நிறுத்தி வைத்துள்ளனர்.',
      },
      {
        slug: 'consumer-affairs',
        en: 'Seller refused warranty repair or cash refund for a defective electrical appliance within warranty.',
        si: 'වගකීම් කාලය තුළ දෝෂ සහිත විදුලි උපකරණයක් අලුත්වැඩියා කිරීම හෝ මුදල් ආපසු දීම ප්‍රතික්ෂේප කළේය.',
        ta: 'உத்தரவாத காலத்திற்குள் பழுதான மின் சாதனத்திற்கு பழுதுபார்ப்பு அல்லது பணம் திருப்பித் தர மறுக்கப்பட்டது.',
      },
      {
        slug: 'land-laws',
        en: 'Neighbour encroached onto my surveyed residential boundary and erected a fence without consent.',
        si: 'අසල්වැසියෙකු මගේ මැනුම් කළ ඉඩමේ මායිම ආක්‍රමණය කර අනවසරයෙන් වැටක් ඉදිකර ඇත.',
        ta: 'அண்டை வீட்டார் எனது அளவீடு செய்யப்பட்ட காணியின் எல்லையை ஆக்கிரமித்து வேலி அமைத்துள்ளார்.',
      },
      {
        slug: 'financial-matters',
        en: 'Cheque issued for settled goods was dishonoured due to insufficient funds.',
        si: 'සැපයූ භාණ්ඩ සඳහා ලබා දුන් චෙක්පත ගිණුමේ මුදල් නොමැති වීමෙන් අගරු විය.',
        ta: 'வழங்கிய பொருட்களுக்கான காசோலை கணக்கில் பணம் இல்லாததால் மறுக்கப்பட்டது.',
      },
    ];

    for (const tpl of fallbackCitizenTemplates) {
      if (userFaqItems.length >= 8) break;
      const qText = lang === 'si' ? tpl.si : lang === 'ta' ? tpl.ta : tpl.en;
      if (!seen.has(qText.toLowerCase())) {
        seen.add(qText.toLowerCase());
        const area = areaBySlug.get(tpl.slug);
        userFaqItems.push({
          id: `cit-${tpl.slug}`,
          areaSlug: tpl.slug,
          areaName: area ? getFieldByLang(area as unknown as Record<string, unknown>, 'name', lang) : tpl.slug,
          question: qText,
          answer: '',
          source: 'popular_citizen',
        });
      }
    }

    res.json({
      userFaqs: userFaqItems.slice(0, 10),
      recommendedFaqs,
    });
  } catch (error) {
    console.error('GET /api/public/faqs error:', error);
    res.status(500).json({ error: 'Unable to load sample legal questions.' });
  }
});

app.post('/api/public/translate-sections', optionalAuth, async (req, res) => {
  try {
    const { targetLanguage, payload } = req.body as {
      targetLanguage?: string;
      payload?: TranslatablePublicSectionsPayload;
    };
    const lang = targetLanguage && ['en', 'si', 'ta'].includes(targetLanguage) ? targetLanguage : 'en';
    if (!payload) {
      return res.status(400).json({ error: 'Translation payload is required.' });
    }
    const translated = await translatePublicSections({
      targetLanguage: lang,
      payload,
    });
    res.json({ language: lang, translated });
  } catch (error) {
    console.error('POST /api/public/translate-sections error:', error);
    res.status(geminiErrorStatus(error)).json({
      error: error instanceof Error ? error.message : 'Unable to translate sections.',
    });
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

    if (req.user?.uid) {
      await db.insert(notifications).values({
        userUid: req.user.uid,
        title: 'User Query & Feedback Recorded',
        body: `Accuracy feedback logged under "${areaSlug || 'general'}" and visible in User Queries.`,
        kind: 'user_query',
        actionTarget: 'menu:queries',
      });
    }

    res.json({ flagged: true, id: row.id });
  } catch (error) {
    console.error('wrong-answer error:', error);
    res.status(500).json({ error: 'Unable to submit accuracy report.' });
  }
});

app.get('/api/queries', requireAuth, async (req: AuthRequest, res) => {
  try {
    const uid = req.user!.uid;
    const [userMatters, accuracyFlags, assistantRows] = await Promise.all([
      db
        .select({
          id: matters.id,
          trackingRef: matters.trackingRef,
          areaSlug: matters.areaSlug,
          language: matters.language,
          title: matters.title,
          enquiryText: matters.enquiryText,
          status: matters.status,
          appRating: matters.appRating,
          appRatingFeedback: matters.appRatingFeedback,
          outcomeNotes: matters.outcomeNotes,
          createdAt: matters.createdAt,
          updatedAt: matters.updatedAt,
          completedAt: matters.completedAt,
        })
        .from(matters)
        .where(eq(matters.userUid, uid))
        .orderBy(desc(matters.updatedAt))
        .limit(40),
      db
        .select()
        .from(wrongAnswerFlags)
        .where(eq(wrongAnswerFlags.userUid, uid))
        .orderBy(desc(wrongAnswerFlags.createdAt))
        .limit(30),
      db
        .select({ id: assistantMessages.id })
        .from(assistantMessages)
        .where(eq(assistantMessages.userUid, uid)),
    ]);

    res.json({
      matters: userMatters,
      accuracyFlags,
      assistantCount: assistantRows.length,
    });
  } catch (error) {
    console.error('GET /api/queries error:', error);
    res.status(500).json({ error: 'Failed to load user queries and feedback.' });
  }
});

// ---------------- PUBLIC MATTERS & LKR 299 PAY-PER-ATTEMPT GATE ----------------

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
      areaSlug,
      language,
      title,
      aiResponseJson,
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
      areaSlug?: string;
      language?: string;
      title?: string;
      aiResponseJson?: Record<string, unknown>;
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
        title: 'Filing Pathway Updated',
        body: `Complaint switched to the ${pathwayMode === 'online' ? 'Online' : 'Offline'} filing pathway.`,
        kind: 'pathway_update',
        actionTarget: 'matter:6',
      });
    }

    const [updated] = await db
      .update(matters)
      .set({
        ...(typeof areaSlug === 'string' && areaSlug.trim() ? { areaSlug: areaSlug.trim() } : {}),
        ...(typeof language === 'string' && ['en', 'si', 'ta'].includes(language) ? { language } : {}),
        ...(typeof title === 'string' && title.trim() ? { title: cleanDash(title.trim().slice(0, 160)) } : {}),
        ...(aiResponseJson && typeof aiResponseJson === 'object' ? { aiResponseJson } : {}),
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

app.delete('/api/matters/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const matterId = parsePositiveIntId(req.params.id);
    if (!matterId) return res.status(400).json({ error: 'Invalid matter ID.' });
    const uid = req.user!.uid;

    const deleted = await db
      .delete(matters)
      .where(and(eq(matters.id, matterId), eq(matters.userUid, uid)))
      .returning({ id: matters.id });

    if (!deleted.length) {
      return res.status(404).json({ error: 'Complaint record not found.' });
    }
    res.json({ deleted: true, id: matterId });
  } catch (error) {
    console.error('DELETE /api/matters/:id error:', error);
    res.status(500).json({ error: 'Failed to delete complaint record.' });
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
      title: 'Inquiry Saved to History',
      body: 'Your legal rights analysis has been saved under Complaint History.',
      kind: 'info_completed',
      actionTarget: 'matter:2',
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
        label: `Document Revised - ${targetDoc.title}`,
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
    cycle,
    primaryDesks,
    addons,
  } = req.body as {
    purpose: 'public_doc_attempt' | 'premium_subscription';
    matterId?: number;
    paymentMethod?: string;
    language?: string;
    areaSlug?: string;
    plan?: BillingCycle;
    cycle?: BillingCycle;
    primaryDesks?: string[];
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
      const rawCycle = cycle ?? plan;
      const selectedCycle: BillingCycle = isValidBillingCycle(rawCycle) ? rawCycle : 'monthly';
      const validDesks = Array.isArray(primaryDesks) ? primaryDesks.filter(isValidPrimaryDesk) : [];
      const validAddons = Array.isArray(addons) ? addons.filter(isValidAddonCode) : [];

      if (validDesks.length === 0 && validAddons.length === 0) {
        return res.status(400).json({
          error: 'Select at least one Primary Desk or standalone Add-on module before proceeding to checkout.',
        });
      }

      const totals = computePlanTotals(selectedCycle, validDesks, validAddons);
      const startedAt = new Date();
      const expiresAt = new Date(
        startedAt.getTime() + BILLING_CYCLES[selectedCycle].days * 86_400_000
      );
      const gatewayRef = `PRO-${Date.now()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;

      const paymentCategory =
        totals.primaryDesks.length > 0 && totals.addons.length > 0
          ? 'primary_and_secondary'
          : totals.primaryDesks.length > 0
            ? 'primary'
            : 'secondary';

      const [tx] = await db
        .insert(paymentTransactions)
        .values({
          userUid: uid,
          matterId: null,
          purpose: 'premium_subscription',
          attemptNumber: 1,
          amountLkr: totals.totalLkr,
          gatewayRef,
          paymentMethod,
          status: 'paid',
          metadataJson: {
            category: paymentCategory,
            cycle: selectedCycle,
            primaryDesks: totals.primaryDesks,
            addons: totals.addons,
            desksSubtotalLkr: totals.desksSubtotalLkr,
            addonsSubtotalLkr: totals.addonsSubtotalLkr,
            deskNames: totals.primaryDesks.map(
              (code) => PRIMARY_DESK_CATALOG.find((d) => d.id === code)?.nameEn || code
            ),
            addonNames: totals.addons.map(
              (code) => ADDON_CATALOG.find((a) => a.id === code)?.nameEn || code
            ),
          },
        })
        .returning();

      const [updatedUser] = await db
        .update(users)
        .set({
          subscriptionTier: 'premium',
          premiumPlan: selectedCycle,
          activePrimaryDesksJson: totals.primaryDesks,
          activeAddonsJson: totals.addons,
          subscriptionStartedAt: startedAt,
          subscriptionExpiresAt: expiresAt,
          expiryNoticeAckAt: null,
          role: totals.primaryDesks.length > 0 ? 'lawyer' : req.dbUser?.role || 'citizen',
        })
        .where(eq(users.uid, uid))
        .returning();

      await db.insert(notifications).values({
        userUid: uid,
        title: `Subscription Activated - ${BILLING_CYCLES[selectedCycle].labelEn} (${totals.totalLkr.toLocaleString()} LKR)`,
        body: `Active through ${expiresAt.toISOString().slice(0, 10)} - ${totals.primaryDesks.length} Primary Desk(s) (LKR ${totals.desksSubtotalLkr.toLocaleString()}) and ${totals.addons.length} Add-on(s) (LKR ${totals.addonsSubtotalLkr.toLocaleString()}). Ref: ${gatewayRef}.`,
        kind: 'premium_activation',
        actionTarget: 'menu:subscription',
      });

      return res.json({
        transaction: tx,
        user: updatedUser ? toSafeUserDto(updatedUser) : null,
        totalLkr: totals.totalLkr,
        desksSubtotalLkr: totals.desksSubtotalLkr,
        addonsSubtotalLkr: totals.addonsSubtotalLkr,
        plan: selectedCycle,
        cycle: selectedCycle,
        primaryDesks: totals.primaryDesks,
        addons: totals.addons,
        subscriptionExpiresAt: expiresAt.toISOString(),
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
    const subStatus = req.dbUser ? getSubscriptionStatus(req.dbUser) : null;
    const isProWaiver = Boolean(subStatus?.isEntitled);
    const effectiveFeeLkr = alreadyUnlocked || isProWaiver ? 0 : PUBLIC_DOC_FEE_LKR;
    const gatewayRef = alreadyUnlocked
      ? `UNLOCKED-${existingMatter!.trackingRef}`
      : isProWaiver
        ? `PROFREE-${Date.now()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`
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
          amountLkr: effectiveFeeLkr,
          gatewayRef,
          paymentMethod: isProWaiver ? 'premium_waiver' : paymentMethod,
          status: 'paid',
          metadataJson: {
            category: 'public',
            feeWaivedByPremium: isProWaiver,
            matterTitle: existingMatter?.title || areaSlug || 'Public Complaint Pack',
          },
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
              ? 'Complaint Document Pack Regenerated'
              : isProWaiver
                ? 'Premium Subscriber Waiver (LKR 0) - Full Document Pack Ready'
                : `LKR ${PUBLIC_DOC_FEE_LKR} Paid - Full Document Pack Ready for Verification`,
            note: `${docPack.length} official documents prepared in Complaint Document Pack.`,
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
          title: 'Complaint Document Pack Ready',
          body: `${docPack.length} official documents prepared${isProWaiver ? ' (LKR 0 Premium subscriber waiver)' : ''}. Verify every document before downloading or filing.`,
          kind: 'payment_unlock',
          actionTarget: 'matter:5',
        });
      }

      return res.json({
        transaction: txRecord,
        alreadyUnlocked,
        feeWaivedByPremium: isProWaiver,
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

        if (existingMatter && effectiveFeeLkr > 0) {
          await db.insert(notifications).values({
            userUid: uid,
            matterId: existingMatter.id,
            title: 'Auto-Refund Logged',
            body: `LKR ${effectiveFeeLkr} payment (${gatewayRef}) was automatically marked REFUNDED because document generation failed.`,
            kind: 'refund',
            actionTarget: 'menu:subscription',
          });
        }

        return res.status(geminiErrorStatus(genErr)).json({
          error:
            effectiveFeeLkr > 0
              ? `Document drafting could not be completed (${reason}). Your LKR ${effectiveFeeLkr} payment (${gatewayRef}) has been automatically marked REFUNDED.`
              : `Document drafting could not be completed (${reason}). Please retry in a few seconds.`,
          transaction: refundedTx,
          refunded: effectiveFeeLkr > 0,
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

    const finalSubject = cleanDash(subject?.trim() || `Official Submission: ${matter.title}`);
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
      title: 'Complaint Dispatched',
      body: `Sent to ${toEmail.trim()} via ${dispatchMode === 'gmail_oauth' ? 'Gmail' : 'Reply-To Courier'}. Follow-up tracking is now active.`,
      kind: 'dispatch',
      actionTarget: 'matter:7',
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
      title: `${channel === 'whatsapp' ? 'WhatsApp' : 'Portal'} Dispatch Logged`,
      body: cleanDash(label),
      kind: 'dispatch',
      actionTarget: 'matter:7',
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
        title: 'New Authority Gmail Reply',
        body: latestSnippet || 'Authority replied to your dispatched complaint email.',
        kind: 'gmail_reply',
        actionTarget: 'matter:7',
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
      title: label.trim(),
      body: note.trim() || `Complaint status updated to ${nextStatus || stage}.`,
      kind: 'milestone',
      actionTarget: 'matter:7',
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
      title: `Complaint Closed (${starRating}/5 Stars)`,
      body: 'Your complaint summary and history remain available anytime under Complaint History.',
      kind: 'completed',
      actionTarget: 'matter:8',
    });

    res.json(updated);
  } catch (error) {
    console.error('POST complete error:', error);
    res.status(500).json({ error: 'Failed to complete complaint and save rating.' });
  }
});

const liveBaslCache = new globalThis.Map<
  string,
  {
    ts: number;
    entries: Array<{
      id: string;
      kind: 'attorney' | 'basl_chamber';
      name: string;
      district: string;
      address: string;
      phone: string;
      email: string;
      website: string;
      specialties: string[];
      specialtyMatch: boolean;
      lat: number;
      lng: number;
      distanceKm: number;
      source: string;
      sourceUrl?: string;
    }>;
    groundingSources: Array<{ title: string; uri: string }>;
  }
>();

app.get('/api/public/lawyers-nearby', async (req, res) => {
  try {
    await initCorpusOnce();
    const lat = Number(req.query.lat) || 6.9271;
    const lng = Number(req.query.lng) || 79.8612;
    const areaSlug = typeof req.query.areaSlug === 'string' ? req.query.areaSlug.trim() : '';
    const lang = typeof req.query.lang === 'string' && ['en', 'si', 'ta'].includes(req.query.lang) ? req.query.lang : 'en';
    const explicitDistrict = typeof req.query.district === 'string' ? req.query.district.trim() : '';
    const districtEntry = resolveDistrictCoords(explicitDistrict) || resolveNearestDistrictFromCoords(lat, lng);
    const resolvedDistrict = districtEntry.nameEn;

    const rows = await db.select().from(verifiedLegalDirectory);
    // Strict district filtering ONLY - zero out-of-district entries
    const districtRows = rows.filter(
      (row) => row.district.trim().toLowerCase() === resolvedDistrict.toLowerCase()
    );

    const mapped = districtRows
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

    let attorneys = mapped.filter((p) => p.kind !== 'lac_centre');
    const legalAidCentres = mapped.filter((p) => p.kind === 'lac_centre');
    let groundingSources: Array<{ title: string; uri: string }> = [];

    // Supplement sparse district counsel strictly within resolvedDistrict via Google Search grounding
    if (attorneys.length < 3 && process.env.GEMINI_API_KEY) {
      const cacheKey = `${resolvedDistrict}::${areaSlug || 'all'}::${lang}`;
      const cached = liveBaslCache.get(cacheKey);
      if (cached && Date.now() - cached.ts < 30 * 60 * 1000) {
        attorneys = [
          ...attorneys,
          ...cached.entries.filter(
            (e) => !attorneys.some((a) => a.name.toLowerCase() === e.name.toLowerCase())
          ),
        ];
        groundingSources = cached.groundingSources;
      } else {
        try {
          const [areaRow] = areaSlug
            ? await db.select().from(rightsMaps).where(eq(rightsMaps.areaSlug, areaSlug)).limit(1)
            : [];
          const areaName = areaRow
            ? getFieldByLang(areaRow as unknown as Record<string, unknown>, 'name', lang)
            : areaSlug;
          const live = await lookupDistrictBaslAttorneys({
            district: resolvedDistrict,
            areaName,
            language: lang,
          });
          const liveMapped = live.entries.map((item) => ({
            ...item,
            specialtyMatch: true,
            lat: districtEntry.lat,
            lng: districtEntry.lng,
            distanceKm: haversineKm(lat, lng, districtEntry.lat, districtEntry.lng),
            source: 'open_web_basl_lookup',
          }));
          liveBaslCache.set(cacheKey, {
            ts: Date.now(),
            entries: liveMapped,
            groundingSources: live.groundingSources,
          });
          attorneys = [
            ...attorneys,
            ...liveMapped.filter(
              (e) => !attorneys.some((a) => a.name.toLowerCase() === e.name.toLowerCase())
            ),
          ];
          groundingSources = live.groundingSources;
        } catch (webErr) {
          console.warn('Live BASL web lookup skipped:', webErr instanceof Error ? webErr.message : webErr);
        }
      }
    }

    res.json({
      district: resolvedDistrict,
      attorneys,
      legalAidCentres,
      places: [...attorneys, ...legalAidCentres],
      groundingSources,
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

app.post('/api/news/refresh', optionalAuth, async (req, res) => {
  try {
    await initCorpusOnce();
    const kind = req.body?.kind === 'trending' ? 'trending' : 'news';
    const existingRows = await db.select().from(legalNews).where(eq(legalNews.kind, kind));
    const corpusHints = existingRows.map((r) => `${r.slug}: ${r.titleEn}`);
    const drafts = await refreshLiveSriLankaLegalNews(kind, corpusHints);
    for (const item of drafts) {
      await db
        .insert(legalNews)
        .values(item)
        .onConflictDoUpdate({
          target: legalNews.slug,
          set: {
            kind: item.kind,
            publishedDate: item.publishedDate,
            titleEn: item.titleEn,
            titleSi: item.titleSi,
            titleTa: item.titleTa,
            summaryEn: item.summaryEn,
            summarySi: item.summarySi,
            summaryTa: item.summaryTa,
            impactEn: item.impactEn,
            impactSi: item.impactSi,
            impactTa: item.impactTa,
            linkedCitation: item.linkedCitation,
            sourceUrl: item.sourceUrl,
          },
        });
    }
    const updatedRows = await db.select().from(legalNews).where(eq(legalNews.kind, kind));
    res.json({ refreshedCount: drafts.length, items: updatedRows });
  } catch (error) {
    console.error('POST /api/news/refresh error:', error);
    res.status(geminiErrorStatus(error)).json({
      error: error instanceof Error ? error.message : 'Unable to refresh live Sri Lankan legal feed.',
    });
  }
});

// ---------------- SCOPED AI CHATBOT (NEETHI AI & NEETHI AI PRO) ----------------

app.get('/api/assistant/history', requireAuth, async (req: AuthRequest, res) => {
  try {
    const uid = req.user!.uid;
    const tier = req.query.tier === 'premium' ? 'premium' : 'public';
    const rows = await db
      .select()
      .from(assistantMessages)
      .where(and(eq(assistantMessages.userUid, uid), eq(assistantMessages.tier, tier)))
      .orderBy(assistantMessages.createdAt)
      .limit(40);
    res.json(rows);
  } catch (error) {
    console.error('GET /api/assistant/history error:', error);
    res.status(500).json({ error: 'Failed to load assistant chat history.' });
  }
});

app.delete('/api/assistant/history', requireAuth, async (req: AuthRequest, res) => {
  try {
    const uid = req.user!.uid;
    const tier = req.query.tier === 'premium' ? 'premium' : 'public';
    await db
      .delete(assistantMessages)
      .where(and(eq(assistantMessages.userUid, uid), eq(assistantMessages.tier, tier)));
    res.json({ cleared: true });
  } catch (error) {
    console.error('DELETE /api/assistant/history error:', error);
    res.status(500).json({ error: 'Failed to clear assistant history.' });
  }
});

app.post('/api/assistant/chat', requireAuth, async (req: AuthRequest, res) => {
  try {
    await initCorpusOnce();
    const uid = req.user!.uid;
    const {
      tier = 'public',
      question,
      language = 'en',
    } = req.body as {
      tier?: 'public' | 'premium';
      question?: string;
      language?: string;
    };

    if (!question?.trim() || question.trim().length < 2) {
      return res.status(400).json({ error: 'Please enter a concise question.' });
    }

    const activeTier: 'public' | 'premium' = tier === 'premium' ? 'premium' : 'public';
    const lang = ['en', 'si', 'ta'].includes(language) ? language : 'en';
    const allAreas = await db.select().from(rightsMaps).orderBy(rightsMaps.sortOrder);
    const subStatus = getSubscriptionStatus(req.dbUser || {});

    const subscribedDesks =
      activeTier === 'premium' && subStatus.isEntitled
        ? subStatus.activeDesks.map(
            (d) => PRIMARY_DESK_CATALOG.find((item) => item.id === d)?.nameEn || d
          )
        : [];
    const subscribedAddons =
      activeTier === 'premium' && subStatus.isEntitled
        ? subStatus.activeAddons.map(
            (a) => ADDON_CATALOG.find((item) => item.id === a)?.nameEn || a
          )
        : [];

    const priorRows = await db
      .select()
      .from(assistantMessages)
      .where(and(eq(assistantMessages.userUid, uid), eq(assistantMessages.tier, activeTier)))
      .orderBy(desc(assistantMessages.createdAt))
      .limit(6);

    const historyForModel = [...priorRows].reverse().map((r) => ({
      role: r.role,
      text: r.messageText,
    }));

    const aiReply = await askScopedChatbot({
      tier: activeTier,
      language: lang,
      question: question.trim(),
      publicAreas: allAreas.map((a) => a.nameEn),
      subscribedDesks,
      subscribedAddons,
      history: historyForModel,
    });

    const [userMsg] = await db
      .insert(assistantMessages)
      .values({
        userUid: uid,
        tier: activeTier,
        language: lang,
        role: 'user',
        messageText: cleanDash(question.trim()),
        isOffScope: false,
      })
      .returning();

    const [assistantMsg] = await db
      .insert(assistantMessages)
      .values({
        userUid: uid,
        tier: activeTier,
        language: lang,
        role: 'assistant',
        messageText: cleanDash(aiReply.reply),
        isOffScope: aiReply.isOffScope,
      })
      .returning();

    res.json({
      userMessage: userMsg,
      assistantMessage: assistantMsg,
      isOffScope: aiReply.isOffScope,
    });
  } catch (error) {
    console.error('POST /api/assistant/chat error:', error);
    res.status(geminiErrorStatus(error)).json({
      error: error instanceof Error ? error.message : 'Assistant service is temporarily unavailable.',
    });
  }
});

// ---------------- PREMIUM TIER: CHAMBER, ADVISOR & SECRETARY (PHASES 01-03) ----------------

app.get('/api/pro/cases', requireAuth, requireDesk('practice'), async (req: AuthRequest, res) => {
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

app.post('/api/pro/cases', requireAuth, requireDesk('practice'), async (req: AuthRequest, res) => {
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

app.patch('/api/pro/cases/:id', requireAuth, requireDesk('practice'), async (req: AuthRequest, res) => {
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

app.post('/api/pro/cases/:id/evidence', requireAuth, requireDesk('practice'), async (req: AuthRequest, res) => {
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

app.delete('/api/pro/cases/:id/evidence/:evId', requireAuth, requireDesk('practice'), async (req: AuthRequest, res) => {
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

app.post('/api/pro/cases/:id/witnesses', requireAuth, requireDesk('practice'), async (req: AuthRequest, res) => {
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

app.delete('/api/pro/cases/:id/witnesses/:wId', requireAuth, requireDesk('practice'), async (req: AuthRequest, res) => {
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

app.post('/api/pro/advisor/prescription', requireAuth, requireDesk('practice'), async (req: AuthRequest, res) => {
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

app.post('/api/pro/advisor/jurisdiction', requireAuth, requireDesk('practice'), async (req: AuthRequest, res) => {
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

app.post('/api/pro/advisor/memo', requireAuth, requireDesk('practice'), async (req: AuthRequest, res) => {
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

app.post('/api/pro/secretary/budget', requireAuth, requireDesk('practice'), async (req: AuthRequest, res) => {
  try {
    const budget = await runPythonEngine('stamp_budget', req.body);
    res.json(budget);
  } catch (error) {
    console.error('stamp_budget error:', error);
    res.status(500).json({ error: 'Stamp duty calculation failed.' });
  }
});

app.post('/api/pro/secretary/pleading', requireAuth, requireDesk('practice'), async (req: AuthRequest, res) => {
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

app.get('/api/pro/plugins/uploads', requireAuth, requireAddon('doc_reader'), async (req: AuthRequest, res) => {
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

app.post('/api/pro/plugins/rag-upload', requireAuth, requireAddon('doc_reader'), async (req: AuthRequest, res) => {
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

app.post('/api/pro/plugins/rag-query', requireAuth, requireAddon('doc_reader'), async (req: AuthRequest, res) => {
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

app.get(
  '/api/pro/plugins/translations',
  requireAuth,
  requireAnyAddon(['phrase_translator', 'doc_translator']),
  async (req: AuthRequest, res) => {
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
  }
);

app.post('/api/pro/plugins/translate', requireAuth, async (req: AuthRequest, res) => {
  try {
    await initCorpusOnce();
    const { text, sourceLang, targetLang, mode = 'phrase' } = req.body as {
      text: string;
      sourceLang: string;
      targetLang: string;
      mode?: 'document' | 'phrase';
    };

    const requiredAddon: AddonCode = mode === 'document' ? 'doc_translator' : 'phrase_translator';
    const subStatus = getSubscriptionStatus(req.dbUser!);
    if (subStatus.isExpired) {
      return res.status(403).json({
        error: 'Your add-on subscription has expired. Renew to restore Translator access.',
        code: 'SUBSCRIPTION_EXPIRED',
      });
    }
    if (!subStatus.activeAddons.includes(requiredAddon)) {
      return res.status(403).json({
        error:
          mode === 'document'
            ? 'Activate the Legal Document Translator (PDF) add-on (standalone or bundled) to run full document translations.'
            : 'Activate the Legal Translator add-on (standalone or bundled) to run phrase translations.',
        code: 'ADDON_REQUIRED',
      });
    }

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

app.post('/api/pro/plugins/generate-document', requireAuth, requireAddon('doc_generator'), async (req: AuthRequest, res) => {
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

app.get('/api/pro/desk-sessions', requireAuth, requireAnyDesk, async (req: AuthRequest, res) => {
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

app.post('/api/pro/desk-assist', requireAuth, async (req: AuthRequest, res) => {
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

    const deskMap: Record<'practice_sim' | 'corporate' | 'banking' | 'adr', PrimaryDeskCode> = {
      practice_sim: 'practice',
      corporate: 'corporate',
      banking: 'banking',
      adr: 'adr',
    };
    const requiredDesk = deskMap[deskType];
    const subStatus = getSubscriptionStatus(req.dbUser!);
    if (subStatus.isExpired) {
      return res.status(403).json({
        error: 'Your Premium subscription has expired. Renew your plan to run specialist desks.',
        code: 'SUBSCRIPTION_EXPIRED',
      });
    }
    if (!subStatus.activeDesks.includes(requiredDesk)) {
      return res.status(403).json({
        error: `Activate the "${requiredDesk}" Primary Desk to execute queries in this workspace.`,
        code: 'PRIMARY_DESK_REQUIRED',
      });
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

app.post('/api/pro/student/ask', requireAuth, requireDesk('study'), async (req: AuthRequest, res) => {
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

app.post('/api/pro/plugins/dictionary-lookup', requireAuth, requireAddon('legal_dictionary'), async (req: AuthRequest, res) => {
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

app.post('/api/pro/addons/activate', requireAuth, async (req: AuthRequest, res) => {
  try {
    const uid = req.user!.uid;
    const { addonCode, action = 'activate', cycle: reqCycle } = req.body as {
      addonCode?: string;
      action?: 'activate' | 'deactivate';
      cycle?: BillingCycle;
    };
    if (!isValidAddonCode(addonCode)) {
      return res.status(400).json({ error: 'Unknown add-on module.' });
    }

    const dbUser = req.dbUser!;
    const subStatus = getSubscriptionStatus(dbUser);
    const activeCycle: BillingCycle = isValidBillingCycle(reqCycle)
      ? reqCycle
      : subStatus.cycle;

    const currentAddons = Array.isArray(dbUser.activeAddonsJson)
      ? dbUser.activeAddonsJson.filter(isValidAddonCode)
      : [];
    const currentDesks = Array.isArray(dbUser.activePrimaryDesksJson)
      ? dbUser.activePrimaryDesksJson.filter(isValidPrimaryDesk)
      : [];

    const nextAddons =
      action === 'deactivate'
        ? currentAddons.filter((c) => c !== addonCode)
        : Array.from(new Set([...currentAddons, addonCode]));

    const updates: Partial<typeof users.$inferInsert> = {
      activeAddonsJson: nextAddons,
    };

    if (action !== 'deactivate' && (!currentAddons.includes(addonCode) || subStatus.isExpired || !dbUser.subscriptionExpiresAt)) {
      const price = ADDON_PRICES_LKR[addonCode][activeCycle];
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
        metadataJson: {
          category: 'secondary',
          cycle: activeCycle,
          primaryDesks: [],
          addons: [addonCode],
          desksSubtotalLkr: 0,
          addonsSubtotalLkr: price,
          deskNames: [],
          addonNames: [ADDON_CATALOG.find((a) => a.id === addonCode)?.nameEn || addonCode],
        },
      });

      const startedAt = new Date();
      const expiresAt =
        !dbUser.subscriptionExpiresAt || subStatus.isExpired
          ? new Date(startedAt.getTime() + BILLING_CYCLES[activeCycle].days * 86_400_000)
          : new Date(dbUser.subscriptionExpiresAt);

      updates.subscriptionTier = 'premium';
      updates.premiumPlan = activeCycle;
      if (!dbUser.subscriptionStartedAt || subStatus.isExpired) {
        updates.subscriptionStartedAt = startedAt;
      }
      updates.subscriptionExpiresAt = expiresAt;
      updates.expiryNoticeAckAt = null;

      await db.insert(notifications).values({
        userUid: uid,
        title: `Standalone Add-on Activated (${BILLING_CYCLES[activeCycle].labelEn})`,
        body: `Add-on "${addonCode.replace(/_/g, ' ')}" unlocked for LKR ${price.toLocaleString()} (Ref: ${gatewayRef}). Valid until ${expiresAt.toISOString().slice(0, 10)}.`,
        kind: 'premium_activation',
        actionTarget: 'menu:subscription',
      });
    } else if (action === 'deactivate' && currentDesks.length === 0 && nextAddons.length === 0) {
      updates.subscriptionTier = 'public';
    }

    const [updated] = await db
      .update(users)
      .set(updates)
      .where(eq(users.uid, uid))
      .returning();

    res.json({
      user: updated ? toSafeUserDto(updated) : null,
      activeAddonsJson: nextAddons,
    });
  } catch (error) {
    console.error('POST /api/pro/addons/activate error:', error);
    res.status(500).json({ error: 'Failed to update add-on status.' });
  }
});

app.use('/api/pro', createWorkflowRouter({ requireDesk }));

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

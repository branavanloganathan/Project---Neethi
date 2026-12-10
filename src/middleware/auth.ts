import crypto from 'node:crypto';
import { Request, Response, NextFunction } from 'express';
import { DecodedIdToken } from 'firebase-admin/auth';
import { adminAuth } from '../lib/firebase-admin.ts';
import { DbUser, getOrCreateUser, getUserByUid } from '../db/users.ts';

export const NEETHI_COOKIE_NAME = 'neethi_session';

const RUNTIME_EPHEMERAL_SECRET = crypto.randomBytes(32).toString('hex');
function getAuthSecret(): string {
  return process.env.NEETHI_AUTH_SECRET || process.env.SESSION_SECRET || RUNTIME_EPHEMERAL_SECRET;
}

export interface AuthPrincipal {
  uid: string;
  email?: string;
  name?: string;
  provider: 'neethi' | 'google';
}

export interface AuthRequest extends Request {
  user?: (Partial<DecodedIdToken> & AuthPrincipal) | DecodedIdToken;
  dbUser?: DbUser;
  authSource?: 'bearer_firebase' | 'bearer_neethi' | 'cookie_neethi';
}

interface NeethiJwtPayload {
  uid: string;
  email: string;
  authProvider: 'neethi';
  iat: number;
  exp: number;
}

export function signNeethiToken(uid: string, email: string, ttlSeconds = 60 * 60 * 24 * 7): string {
  const nowSec = Math.floor(Date.now() / 1000);
  const payload: NeethiJwtPayload = {
    uid,
    email,
    authProvider: 'neethi',
    iat: nowSec,
    exp: nowSec + ttlSeconds,
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getAuthSecret())
    .update(encodedPayload)
    .digest('base64url');
  return `neethi_v1.${encodedPayload}.${sig}`;
}

export function verifyNeethiToken(token: string): NeethiJwtPayload | null {
  if (!token || !token.startsWith('neethi_v1.')) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [, encodedPayload, providedSig] = parts;
  if (!encodedPayload || !providedSig) return null;

  const expectedSig = crypto
    .createHmac('sha256', getAuthSecret())
    .update(encodedPayload)
    .digest('base64url');

  const bufA = Buffer.from(providedSig, 'utf8');
  const bufB = Buffer.from(expectedSig, 'utf8');
  if (bufA.length !== bufB.length || !crypto.timingSafeEqual(bufA, bufB)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(encodedPayload, 'base64url').toString('utf8')) as NeethiJwtPayload;
    if (!parsed?.uid || typeof parsed.exp !== 'number') return null;
    if (Math.floor(Date.now() / 1000) > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function parseCookieHeader(cookieHeader: string | undefined, name: string): string | null {
  if (!cookieHeader) return null;
  const pairs = cookieHeader.split(';');
  for (const pair of pairs) {
    const idx = pair.indexOf('=');
    if (idx === -1) continue;
    const key = pair.slice(0, idx).trim();
    if (key === name) {
      return decodeURIComponent(pair.slice(idx + 1).trim());
    }
  }
  return null;
}

export function setNeethiSessionCookie(res: Response, token: string) {
  res.cookie(NEETHI_COOKIE_NAME, token, {
    httpOnly: true,
    secure: true,
    sameSite: 'none',
    path: '/',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
}

export function clearNeethiSessionCookie(res: Response) {
  res.cookie(NEETHI_COOKIE_NAME, '', {
    httpOnly: true,
    secure: true,
    sameSite: 'none',
    path: '/',
    maxAge: 0,
  });
}

function passesCookieCsrfCheck(req: Request): boolean {
  const method = req.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') return true;
  if (req.headers['x-requested-with'] === 'NeethiClient') return true;
  const origin = req.headers.origin;
  const host = req.headers.host;
  if (origin && host) {
    try {
      const originHost = new URL(origin).host;
      if (originHost === host) return true;
    } catch {
      return false;
    }
  }
  return false;
}

async function resolveAuth(req: AuthRequest): Promise<{ ok: boolean; csrfFailed?: boolean }> {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice('Bearer '.length).trim();
    if (token.startsWith('neethi_v1.')) {
      const payload = verifyNeethiToken(token);
      if (payload) {
        const dbUser = await getUserByUid(payload.uid);
        if (dbUser) {
          req.user = {
            uid: dbUser.uid,
            email: dbUser.email,
            name: dbUser.displayName || dbUser.firstName || '',
            provider: 'neethi',
          };
          req.dbUser = dbUser;
          req.authSource = 'bearer_neethi';
          return { ok: true };
        }
      }
      return { ok: false };
    }

    try {
      const decodedToken = await adminAuth.verifyIdToken(token);
      req.user = decodedToken;
      req.dbUser = await getOrCreateUser(
        decodedToken.uid,
        decodedToken.email || '',
        typeof decodedToken.name === 'string' ? decodedToken.name : '',
        'google'
      );
      req.authSource = 'bearer_firebase';
      return { ok: true };
    } catch (error) {
      console.error('Error verifying Firebase ID token:', error);
      return { ok: false };
    }
  }

  const cookieToken = parseCookieHeader(req.headers.cookie, NEETHI_COOKIE_NAME);
  if (cookieToken) {
    if (!passesCookieCsrfCheck(req)) {
      return { ok: false, csrfFailed: true };
    }
    const payload = verifyNeethiToken(cookieToken);
    if (payload) {
      const dbUser = await getUserByUid(payload.uid);
      if (dbUser) {
        req.user = {
          uid: dbUser.uid,
          email: dbUser.email,
          name: dbUser.displayName || dbUser.firstName || '',
          provider: 'neethi',
        };
        req.dbUser = dbUser;
        req.authSource = 'cookie_neethi';
        return { ok: true };
      }
    }
  }

  return { ok: false };
}

export const requireAuth = async (req: AuthRequest, res: Response, next: NextFunction) => {
  const result = await resolveAuth(req);
  if (result.csrfFailed) {
    return res.status(403).json({ error: 'Forbidden: Missing CSRF confirmation header.' });
  }
  if (!result.ok || !req.dbUser) {
    return res.status(401).json({ error: 'Unauthorized: Missing or invalid authentication session.' });
  }
  next();
};

export const optionalAuth = async (req: AuthRequest, _res: Response, next: NextFunction) => {
  await resolveAuth(req);
  next();
};

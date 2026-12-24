import type { NextFunction, Request, Response } from 'express';
import { SignJWT, jwtVerify } from 'jose';
import type { AppEnv } from '../config/env.js';
import type { CmRole, CmStudent, CmUser, ConsciousnessMapStore } from './store.js';

export interface CmAuthRequest extends Request {
  cmUser?: CmUser;
}

export function getCmJwtSecret(env: AppEnv): Uint8Array {
  const raw = env.CM_JWT_SECRET || env.AUTH_TEST_JWT_SECRET || 'cm-dev-secret-change-in-production-32bytes';
  return new TextEncoder().encode(raw);
}

export async function signCmToken(user: CmUser, env: AppEnv): Promise<string> {
  return new SignJWT({ sub: String(user.id), role: user.role })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('8h')
    .sign(getCmJwtSecret(env));
}

export function createCmAuthMiddleware(store: ConsciousnessMapStore, env: AppEnv) {
  return async (req: CmAuthRequest, res: Response, next: NextFunction): Promise<void> => {
    const header = req.header('authorization') ?? '';
    const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
    if (!token) {
      res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required.' } });
      return;
    }

    try {
      const { payload } = await jwtVerify(token, getCmJwtSecret(env));
      const userId = Number(payload.sub);
      const user = store.users.find((u) => u.id === userId && u.isActive);
      if (!user) {
        res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Invalid or inactive user.' } });
        return;
      }
      req.cmUser = user;
      next();
    } catch {
      res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Invalid or expired token.' } });
    }
  };
}

export function requireCmRoles(...roles: CmRole[]) {
  return (req: CmAuthRequest, res: Response, next: NextFunction): void => {
    const user = req.cmUser;
    if (!user || !roles.includes(user.role)) {
      res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Insufficient role permissions.' } });
      return;
    }
    next();
  };
}

export function canAccessStudent(user: CmUser, stu: CmStudent): boolean {
  if (user.role === 'admin') return true;
  if (user.role === 'department_head') return stu.departmentId === user.departmentId;
  if (user.role === 'faculty') return user.assignedClassIds.includes(stu.classId);
  if (user.role === 'student') return user.studentId === stu.id;
  return false;
}

export function canAccessScope(
  store: ConsciousnessMapStore,
  user: CmUser,
  scopeType: 'university' | 'department' | 'class',
  scopeId: number | null,
): { ok: boolean; status: number; message: string } {
  if (user.role === 'student') {
    return { ok: false, status: 403, message: 'Students cannot access aggregate scopes.' };
  }
  if (user.role === 'admin') return { ok: true, status: 200, message: 'ok' };

  if (scopeType === 'university') {
    return { ok: false, status: 403, message: 'University-wide scope requires Administrator access.' };
  }
  if (scopeType === 'department') {
    if (user.role !== 'department_head' || scopeId !== user.departmentId) {
      return { ok: false, status: 403, message: 'Access restricted to your assigned department.' };
    }
    return { ok: true, status: 200, message: 'ok' };
  }
  if (scopeType === 'class') {
    if (scopeId === null) {
      return { ok: false, status: 400, message: 'Class ID is required.' };
    }
    const cls = store.classes.find((c) => c.id === scopeId);
    if (!cls) return { ok: false, status: 404, message: 'Class not found.' };
    if (user.role === 'department_head' && cls.departmentId === user.departmentId) {
      return { ok: true, status: 200, message: 'ok' };
    }
    if (user.role === 'faculty' && user.assignedClassIds.includes(cls.id)) {
      return { ok: true, status: 200, message: 'ok' };
    }
    return { ok: false, status: 403, message: 'Access restricted to assigned classes.' };
  }
  return { ok: false, status: 400, message: 'Invalid scope type.' };
}

export function getCmPolicies(user: CmUser, env: AppEnv) {
  return {
    canViewE: user.role !== 'student' ? true : env.CM_ALLOW_STUDENT_E,
    canViewRanks: user.role !== 'student' ? true : env.CM_ALLOW_STUDENT_RANKS,
    canGeneratePresentation: user.role !== 'student' ? true : env.CM_ALLOW_STUDENT_PRESENTATIONS,
  };
}

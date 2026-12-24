import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import { Router } from 'express';
import { z } from 'zod';
import {
  CM_E_QUALIFICATION,
  CM_FORMULA_VERSION,
  CM_TRIANGLE_EXAGGERATION_NOTE,
  calculateTrianglePosition,
  computeBrainAuraProfile,
  computeMedian,
} from '@sai/shared';
import type { AppEnv } from '../config/env.js';
import {
  canAccessScope,
  canAccessStudent,
  createCmAuthMiddleware,
  getCmPolicies,
  requireCmRoles,
  signCmToken,
  type CmAuthRequest,
} from '../consciousnessMap/auth.js';
import {
  commitImportPreview,
  previewCsvImport,
  previewPdfImport,
} from '../consciousnessMap/imports.js';
import { renderMarksheetPdfBuffer } from '../consciousnessMap/marksheetPdf.js';
import { runCmPresentationJob } from '../consciousnessMap/presentationService.js';
import {
  CM_DEFAULT_SEMESTER,
  ConsciousnessMapStore,
  verifyPasswordSync,
  type CmPresentationJob,
  type CmUser,
} from '../consciousnessMap/store.js';

const LoginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

const CsvPreviewSchema = z.object({
  csvText: z.string().min(1),
  semester: z.string().default(CM_DEFAULT_SEMESTER),
});

const PdfPreviewSchema = z.object({
  fileBase64: z.string().min(1),
  classCode: z.string().min(1),
  semester: z.string().default(CM_DEFAULT_SEMESTER),
});

const ConfirmImportSchema = z.object({
  previewId: z.string().min(1),
  duplicatePolicy: z.enum(['skip', 'overwrite', 'reject']).default('skip'),
});

const CreatePresentationSchema = z.object({
  scopeType: z.enum(['university', 'department', 'class']),
  scopeId: z.number().int().nullable().optional().default(null),
  semester: z.string().min(2).max(32).default(CM_DEFAULT_SEMESTER),
  purpose: z.string().min(3).max(255),
  slideCount: z.number().int().min(4).max(14).default(8),
  theme: z.enum(['light', 'dark']).default('light'),
  includeE: z.boolean().default(false),
  includeStudentRecords: z.boolean().default(false),
});

function serializeUser(user: CmUser, env: AppEnv) {
  return {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    role: user.role,
    departmentId: user.departmentId,
    studentId: user.studentId,
    assignedClassIds: user.assignedClassIds,
    policies: getCmPolicies(user, env),
  };
}

export function createConsciousnessMapRouter(
  env: AppEnv,
  storeInstance?: ConsciousnessMapStore,
): Router {
  const router = Router();
  const store = storeInstance ?? new ConsciousnessMapStore(120);
  const requireCmAuth = createCmAuthMiddleware(store, env);

  router.post('/auth/login', async (req, res) => {
    const parsed = LoginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'Valid email and password are required.' } });
      return;
    }
    const email = parsed.data.email.trim().toLowerCase();
    const user = store.users.find((u) => u.email.toLowerCase() === email);
    if (!user || !user.isActive || !verifyPasswordSync(parsed.data.password, user.passwordSalt, user.passwordHash)) {
      store.logAudit({
        actor: null,
        action: 'cm_login_failed',
        resourceType: 'user',
        resourceId: email,
        status: 'failed',
      });
      res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Invalid email or password.' } });
      return;
    }

    const token = await signCmToken(user, env);
    store.logAudit({ actor: user, action: 'cm_login_success', resourceType: 'user', resourceId: String(user.id) });
    res.json({ accessToken: token, tokenType: 'bearer', user: serializeUser(user, env) });
  });

  router.get('/auth/me', requireCmAuth, (req: CmAuthRequest, res) => {
    res.json(serializeUser(req.cmUser!, env));
  });

  router.get('/dashboard/overview', requireCmAuth, (req: CmAuthRequest, res) => {
    const user = req.cmUser!;
    const policies = getCmPolicies(user, env);
    const semester = String(req.query.semester || CM_DEFAULT_SEMESTER);
    const departmentId = req.query.departmentId ? Number(req.query.departmentId) : null;
    const classId = req.query.classId ? Number(req.query.classId) : null;

    let departments = store.departments;
    let classes = store.classes;
    if (user.role === 'department_head') {
      departments = departments.filter((d) => d.id === user.departmentId);
      classes = classes.filter((c) => c.departmentId === user.departmentId);
    } else if (user.role === 'faculty') {
      departments = departments.filter((d) => d.id === user.departmentId);
      classes = classes.filter((c) => user.assignedClassIds.includes(c.id));
    } else if (user.role === 'student') {
      const stu = store.students.find((s) => s.id === user.studentId);
      departments = stu ? departments.filter((d) => d.id === stu.departmentId) : [];
      classes = stu ? classes.filter((c) => c.id === stu.classId) : [];
    }

    if (departmentId !== null && !departments.some((d) => d.id === departmentId)) {
      res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Department access denied.' } });
      return;
    }
    if (classId !== null && !classes.some((c) => c.id === classId)) {
      res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Class access denied.' } });
      return;
    }

    const authorizedStudents = store.students.filter((s) => {
      if (!canAccessStudent(user, s)) return false;
      if (departmentId !== null && s.departmentId !== departmentId) return false;
      if (classId !== null && s.classId !== classId) return false;
      return true;
    });

    const pctList: number[] = [];
    const sgpaList: number[] = [];
    const thList: number[] = [];
    const prList: number[] = [];
    const tutList: number[] = [];
    const eList: number[] = [];
    const tList: number[] = [];
    const cList: number[] = [];

    const authorizedSet = new Set(authorizedStudents.map((s) => s.id));
    for (const s of authorizedStudents) {
      const sum = store.summaries.get(`${s.id}:${semester}`);
      if (sum) {
        pctList.push(sum.averagePercentage);
        if (sum.sgpa !== null) sgpaList.push(sum.sgpa);
        if (sum.theoryPct !== null) thList.push(sum.theoryPct);
        if (sum.practicalPct !== null) prList.push(sum.practicalPct);
        if (sum.tutorialPct !== null) tutList.push(sum.tutorialPct);
      }
      if (policies.canViewE) {
        const es = store.eScores.get(`${s.id}:${semester}`);
        if (es && es.eValue !== null && es.truth !== null && es.consciousness !== null) {
          eList.push(es.eValue);
          tList.push(es.truth);
          cList.push(es.consciousness);
        }
      }
    }

    const courseById = new Map(store.courses.map((c) => [c.id, c]));
    const mathList: number[] = [];
    const engList: number[] = [];
    const aiList: number[] = [];
    for (const r of store.results) {
      if (r.semester !== semester || !authorizedSet.has(r.studentId)) continue;
      const c = courseById.get(r.courseId);
      if (!c) continue;
      const cname = c.name.toLowerCase();
      if (cname.includes('math')) mathList.push(r.percentage);
      else if (cname.includes('english') || cname.includes('communication')) engList.push(r.percentage);
      else if (cname.includes('artificial intelligence') || cname.includes('ai')) aiList.push(r.percentage);
    }

    const thMed = computeMedian(thList);
    const prMed = computeMedian(prList);
    const tutMed = computeMedian(tutList);
    const tri = calculateTrianglePosition(thMed, prMed, tutMed);
    const brainProfile = computeBrainAuraProfile({
      mathPct: computeMedian(mathList),
      englishPct: computeMedian(engList),
      aiPct: computeMedian(aiList),
      vivaPrPct: prMed,
      dominantType: tri.dominantType,
      averagePct: computeMedian(pctList),
      tutorialPct: tutMed,
    });

    res.json({
      semester,
      aggregationMethod: 'median',
      formulaVersion: CM_FORMULA_VERSION,
      eQualification: CM_E_QUALIFICATION,
      triangleExaggerationNote: CM_TRIANGLE_EXAGGERATION_NOTE,
      departments,
      classes,
      overview: {
        studentCount: pctList.length,
        averagePercentage: computeMedian(pctList) ?? 0,
        averageSgpa: computeMedian(sgpaList),
        courseTypes: { TH: thMed, PR: prMed, TUT: tutMed },
        groupTriangle: { available: tri.available, x: tri.x, y: tri.y, dominantType: tri.dominantType },
        brainProfile,
        eSummary: policies.canViewE
          ? {
              averageE: computeMedian(eList),
              medianTruth: computeMedian(tList),
              medianConsciousness: computeMedian(cList),
              completeCount: eList.length,
            }
          : null,
      },
    });
  });

  router.get('/dashboard/students', requireCmAuth, (req: CmAuthRequest, res) => {
    const user = req.cmUser!;
    const policies = getCmPolicies(user, env);
    const semester = String(req.query.semester || CM_DEFAULT_SEMESTER);
    const departmentId = req.query.departmentId ? Number(req.query.departmentId) : null;
    const classId = req.query.classId ? Number(req.query.classId) : null;
    const search = String(req.query.search || '').trim().toLowerCase();
    const dominantType = String(req.query.dominantType || '');
    const sortBy = String(req.query.sortBy || 'rollNumber');
    const sortDir = String(req.query.sortDir || 'asc').toLowerCase() === 'desc' ? -1 : 1;
    const page = Math.max(1, Number(req.query.page || 1));
    const pageSize = Math.min(200, Math.max(1, Number(req.query.pageSize || 50)));

    const deptMap = new Map(store.departments.map((d) => [d.id, d]));
    const classMap = new Map(store.classes.map((c) => [c.id, c]));

    const filtered = store.students.filter((s) => {
      if (!canAccessStudent(user, s)) return false;
      if (departmentId !== null && s.departmentId !== departmentId) return false;
      if (classId !== null && s.classId !== classId) return false;
      if (search) {
        const hit =
          s.fullName.toLowerCase().includes(search) ||
          s.prn.toLowerCase().includes(search) ||
          s.rollNumber.toLowerCase().includes(search);
        if (!hit) return false;
      }
      if (dominantType === 'TH' || dominantType === 'PR' || dominantType === 'TUT') {
        const sum = store.summaries.get(`${s.id}:${semester}`);
        if (!sum || sum.dominantType !== dominantType) return false;
      }
      return true;
    });

    const enriched = filtered.map((s) => {
      const sum = store.summaries.get(`${s.id}:${semester}`);
      const es = policies.canViewE ? store.eScores.get(`${s.id}:${semester}`) : undefined;
      return {
        id: s.id,
        prn: s.prn,
        rollNumber: s.rollNumber,
        fullName: s.fullName,
        departmentId: s.departmentId,
        departmentCode: deptMap.get(s.departmentId)?.code ?? '',
        classId: s.classId,
        classCode: classMap.get(s.classId)?.code ?? '',
        averagePercentage: sum?.averagePercentage ?? null,
        sgpa: sum?.sgpa ?? null,
        theoryPct: sum?.theoryPct ?? null,
        practicalPct: sum?.practicalPct ?? null,
        tutorialPct: sum?.tutorialPct ?? null,
        triangleX: sum?.triangleX ?? null,
        triangleY: sum?.triangleY ?? null,
        dominantType: sum?.dominantType ?? null,
        classRank: policies.canViewRanks ? (sum?.classRank ?? null) : null,
        universityRank: policies.canViewRanks ? (sum?.universityRank ?? null) : null,
        eValue: policies.canViewE ? (es?.eValue ?? null) : null,
      };
    });

    enriched.sort((a, b) => {
      const av = (a as Record<string, unknown>)[sortBy];
      const bv = (b as Record<string, unknown>)[sortBy];
      if (typeof av === 'number' && typeof bv === 'number') return (av - bv) * sortDir;
      return String(av ?? '').localeCompare(String(bv ?? '')) * sortDir;
    });

    const start = (page - 1) * pageSize;
    res.json({
      items: enriched.slice(start, start + pageSize),
      total: enriched.length,
      page,
      pageSize,
      semester,
    });
  });

  const buildMarksheet = (user: CmUser, studentId: number, semester: string) => {
    const stu = store.students.find((s) => s.id === studentId);
    if (!stu) return { error: 404 as const, message: 'Student not found.' };
    if (!canAccessStudent(user, stu)) return { error: 403 as const, message: 'Access to this student record is not authorized.' };

    const policies = getCmPolicies(user, env);
    const dept = store.departments.find((d) => d.id === stu.departmentId)!;
    const cls = store.classes.find((c) => c.id === stu.classId)!;
    const summary = store.summaries.get(`${stu.id}:${semester}`);
    const courseMap = new Map(store.courses.map((c) => [c.id, c]));
    const courses = store.results
      .filter((r) => r.studentId === stu.id && r.semester === semester)
      .map((r) => {
        const c = courseMap.get(r.courseId)!;
        return {
          courseCode: c.code,
          courseName: c.name,
          courseType: c.courseType,
          marksObtained: r.marksObtained,
          maxMarks: r.maxMarks,
          percentage: r.percentage,
          printedGrade: r.printedGrade,
        };
      })
      .sort((a, b) => a.courseCode.localeCompare(b.courseCode));

    const classSums = store.students
      .filter((s) => s.classId === stu.classId)
      .map((s) => store.summaries.get(`${s.id}:${semester}`)?.averagePercentage)
      .filter((v): v is number => v !== undefined);
    const uniSums = store.students
      .map((s) => store.summaries.get(`${s.id}:${semester}`)?.averagePercentage)
      .filter((v): v is number => v !== undefined);

    const es = policies.canViewE ? store.eScores.get(`${stu.id}:${semester}`) : undefined;
    const mathCourse = courses.find((c) => c.courseName.toLowerCase().includes('math'));
    const engCourse = courses.find((c) => c.courseName.toLowerCase().includes('english') || c.courseName.toLowerCase().includes('communication'));
    const aiCourse = courses.find((c) => c.courseName.toLowerCase().includes('artificial intelligence') || c.courseName.toLowerCase().includes('ai'));
    const brainProfile = computeBrainAuraProfile({
      mathPct: mathCourse?.percentage ?? summary?.theoryPct ?? null,
      englishPct: engCourse?.percentage ?? summary?.tutorialPct ?? null,
      aiPct: aiCourse?.percentage ?? summary?.practicalPct ?? null,
      vivaPrPct: summary?.practicalPct ?? null,
      dominantType: summary?.dominantType ?? null,
      averagePct: summary?.averagePercentage ?? null,
      tutorialPct: summary?.tutorialPct ?? null,
    });

    return {
      error: null,
      payload: {
        semester,
        student: {
          id: stu.id,
          prn: stu.prn,
          rollNumber: stu.rollNumber,
          fullName: stu.fullName,
          departmentId: dept.id,
          departmentName: dept.name,
          classId: cls.id,
          className: cls.name,
        },
        courses,
        summary: {
          totalMarks: summary?.totalMarks ?? 0,
          maxTotalMarks: summary?.maxTotalMarks ?? 0,
          averagePercentage: summary?.averagePercentage ?? 0,
          sgpa: summary?.sgpa ?? null,
          theoryPct: summary?.theoryPct ?? null,
          practicalPct: summary?.practicalPct ?? null,
          tutorialPct: summary?.tutorialPct ?? null,
          triangleX: summary?.triangleX ?? null,
          triangleY: summary?.triangleY ?? null,
          dominantType: summary?.dominantType ?? null,
          classRank: policies.canViewRanks ? (summary?.classRank ?? null) : null,
          universityRank: policies.canViewRanks ? (summary?.universityRank ?? null) : null,
        },
        brainProfile,
        classAveragePct: computeMedian(classSums) ?? 0,
        universityAveragePct: computeMedian(uniSums) ?? 0,
        eScore: policies.canViewE
          ? {
              truth: es?.truth ?? null,
              consciousness: es?.consciousness ?? null,
              eValue: es?.eValue ?? null,
              formulaVersion: es?.formulaVersion ?? CM_FORMULA_VERSION,
              qualification: CM_E_QUALIFICATION,
            }
          : null,
        triangleExaggerationNote: CM_TRIANGLE_EXAGGERATION_NOTE,
      },
    };
  };

  router.get('/dashboard/students/:studentId/marksheet', requireCmAuth, (req: CmAuthRequest, res) => {
    const out = buildMarksheet(req.cmUser!, Number(req.params.studentId), String(req.query.semester || CM_DEFAULT_SEMESTER));
    if (out.error) {
      res.status(out.error).json({ error: { code: out.error === 403 ? 'FORBIDDEN' : 'NOT_FOUND', message: out.message } });
      return;
    }
    res.json(out.payload);
  });

  router.get('/dashboard/students/:studentId/marksheet.pdf', requireCmAuth, (req: CmAuthRequest, res) => {
    const out = buildMarksheet(req.cmUser!, Number(req.params.studentId), String(req.query.semester || CM_DEFAULT_SEMESTER));
    if (out.error) {
      res.status(out.error).json({ error: { code: out.error === 403 ? 'FORBIDDEN' : 'NOT_FOUND', message: out.message } });
      return;
    }
    const pdfBuf = renderMarksheetPdfBuffer(out.payload);
    store.logAudit({
      actor: req.cmUser!,
      action: 'cm_marksheet_pdf_export',
      resourceType: 'student',
      resourceId: String(req.params.studentId),
      scopeSummary: `semester=${out.payload.semester}`,
    });
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="marksheet_${out.payload.student.prn}_${out.payload.semester}.pdf"`);
    res.status(200).send(pdfBuf);
  });

  router.delete('/dashboard/students/:studentId', requireCmAuth, requireCmRoles('admin'), (req: CmAuthRequest, res) => {
    const sid = Number(req.params.studentId);
    const idx = store.students.findIndex((s) => s.id === sid);
    if (idx === -1) {
      res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Student not found.' } });
      return;
    }
    const [removed] = store.students.splice(idx, 1);
    store.results = store.results.filter((r) => r.studentId !== sid);
    store.summaries.delete(`${sid}:${CM_DEFAULT_SEMESTER}`);
    store.eInputs.delete(`${sid}:${CM_DEFAULT_SEMESTER}`);
    store.eScores.delete(`${sid}:${CM_DEFAULT_SEMESTER}`);
    store.recomputeSummariesAndRanks(CM_DEFAULT_SEMESTER);
    store.logAudit({
      actor: req.cmUser!,
      action: 'cm_student_deleted',
      resourceType: 'student',
      resourceId: String(sid),
      scopeSummary: `prn=${removed!.prn}`,
    });
    res.json({ deleted: true, studentId: sid });
  });

  router.get('/dashboard/audit-events', requireCmAuth, requireCmRoles('admin'), (req: CmAuthRequest, res) => {
    const limit = Math.min(200, Math.max(1, Number(req.query.limit || 50)));
    res.json([...store.auditEvents].reverse().slice(0, limit));
  });

  router.post('/imports/csv/preview', requireCmAuth, requireCmRoles('admin', 'department_head'), (req: CmAuthRequest, res) => {
    const parsed = CsvPreviewSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'csvText is required.' } });
      return;
    }
    try {
      const preview = previewCsvImport(store, req.cmUser!, parsed.data.csvText, parsed.data.semester);
      store.logAudit({
        actor: req.cmUser!,
        action: 'cm_csv_preview',
        resourceType: 'import',
        resourceId: preview.previewId,
        scopeSummary: `valid=${preview.validRows.length}, rejected=${preview.rejectedRows.length}`,
      });
      res.json({
        ...preview,
        validCount: preview.validRows.length,
        rejectedCount: preview.rejectedRows.length,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Invalid CSV.';
      store.logAudit({ actor: req.cmUser!, action: 'cm_csv_preview_rejected', resourceType: 'import', status: 'failed', details: { reason: msg } });
      res.status(400).json({ error: { code: 'BAD_REQUEST', message: msg } });
    }
  });

  router.post('/imports/pdf/preview', requireCmAuth, requireCmRoles('admin', 'department_head'), (req: CmAuthRequest, res) => {
    const parsed = PdfPreviewSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'fileBase64 and classCode are required.' } });
      return;
    }
    try {
      const buf = Buffer.from(parsed.data.fileBase64, 'base64');
      const preview = previewPdfImport(store, req.cmUser!, buf, parsed.data.classCode, parsed.data.semester);
      store.logAudit({
        actor: req.cmUser!,
        action: 'cm_pdf_preview',
        resourceType: 'import',
        resourceId: preview.previewId,
        scopeSummary: `class=${parsed.data.classCode}, valid=${preview.validRows.length}, rejected=${preview.rejectedRows.length}`,
      });
      res.json({
        ...preview,
        validCount: preview.validRows.length,
        rejectedCount: preview.rejectedRows.length,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Invalid PDF.';
      store.logAudit({ actor: req.cmUser!, action: 'cm_pdf_preview_rejected', resourceType: 'import', status: 'failed', details: { reason: msg } });
      res.status(400).json({ error: { code: 'BAD_REQUEST', message: msg } });
    }
  });

  router.post('/imports/confirm', requireCmAuth, requireCmRoles('admin', 'department_head'), (req: CmAuthRequest, res) => {
    const parsed = ConfirmImportSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'previewId and duplicatePolicy are required.' } });
      return;
    }
    try {
      const result = commitImportPreview(store, req.cmUser!, parsed.data.previewId, parsed.data.duplicatePolicy);
      store.logAudit({
        actor: req.cmUser!,
        action: 'cm_import_committed',
        resourceType: 'import',
        resourceId: parsed.data.previewId,
        scopeSummary: `policy=${parsed.data.duplicatePolicy}`,
        details: result,
      });
      res.json(result);
    } catch (err) {
      res.status(400).json({ error: { code: 'BAD_REQUEST', message: err instanceof Error ? err.message : 'Commit failed.' } });
    }
  });

  router.get('/presentations/status', requireCmAuth, (req: CmAuthRequest, res) => {
    const policies = getCmPolicies(req.cmUser!, env);
    if (!policies.canGeneratePresentation) {
      res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Presentation generation is disabled for your role.' } });
      return;
    }
    res.json({
      aiAvailable: Boolean(env.ANTHROPIC_API_KEY?.trim()),
      defaultModel: env.CLAUDE_SONNET_MODEL,
      escalationModel: env.CLAUDE_OPUS_MODEL,
      maxCostUsd: env.PRESENTATION_MAX_SPEND_USD ?? null,
    });
  });

  router.get('/presentations/jobs', requireCmAuth, (req: CmAuthRequest, res) => {
    const user = req.cmUser!;
    const policies = getCmPolicies(user, env);
    if (!policies.canGeneratePresentation) {
      res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Presentation access denied.' } });
      return;
    }
    const jobs = user.role === 'admin'
      ? store.presentationJobs
      : store.presentationJobs.filter((j) => j.requestedByUserId === user.id);
    res.json([...jobs].reverse().slice(0, 50));
  });

  router.post('/presentations/jobs', requireCmAuth, async (req: CmAuthRequest, res) => {
    const user = req.cmUser!;
    const policies = getCmPolicies(user, env);
    if (!policies.canGeneratePresentation) {
      res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Presentation generation is disabled for your role.' } });
      return;
    }
    const parsed = CreatePresentationSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'Invalid presentation request.' } });
      return;
    }
    const body = parsed.data;
    const scopeCheck = canAccessScope(store, user, body.scopeType, body.scopeId);
    if (!scopeCheck.ok) {
      res.status(scopeCheck.status).json({ error: { code: 'FORBIDDEN', message: scopeCheck.message } });
      return;
    }
    if (!env.ANTHROPIC_API_KEY?.trim()) {
      res.status(503).json({ error: { code: 'SERVICE_UNAVAILABLE', message: 'ANTHROPIC_API_KEY is not configured. AI presentation generation is unavailable.' } });
      return;
    }

    const rawKey = `${user.id}:${body.scopeType}:${body.scopeId}:${body.semester}:${body.purpose}:${body.slideCount}:${body.theme}:${body.includeE}`;
    const idemKey = crypto.createHash('sha256').update(rawKey).digest('hex').slice(0, 32);
    const existing = store.presentationJobs.find((j) => j.idempotencyKey === idemKey);
    if (existing && (existing.status === 'queued' || existing.status === 'generating' || existing.status === 'completed')) {
      res.status(202).json(existing);
      return;
    }

    const job: CmPresentationJob = {
      id: store.allocateJobId(),
      requestedByUserId: user.id,
      scopeType: body.scopeType,
      scopeId: body.scopeId,
      semester: body.semester,
      purpose: body.purpose,
      slideCount: body.slideCount,
      theme: body.theme,
      includeE: body.includeE,
      includeStudentRecords: body.includeStudentRecords,
      status: 'queued' as const,
      idempotencyKey: idemKey,
      snapshotRef: 'pending',
      modelUsed: null,
      escalatedToOpus: false,
      escalationReason: null,
      formulaVersion: CM_FORMULA_VERSION,
      tokenUsage: null,
      estimatedCostUsd: null,
      filePath: null,
      errorMessage: null,
      retryCount: 0,
      createdAt: new Date().toISOString(),
      completedAt: null,
    };
    store.presentationJobs.push(job);
    store.logAudit({
      actor: user,
      action: 'cm_presentation_queued',
      resourceType: 'presentation_job',
      resourceId: String(job.id),
      scopeSummary: `${job.scopeType}:${job.scopeId} (${job.semester})`,
    });

    await runCmPresentationJob(store, env, job, user);
    res.status(job.status === 'completed' ? 201 : 202).json(job);
  });

  router.get('/presentations/jobs/:jobId/download', requireCmAuth, async (req: CmAuthRequest, res) => {
    const user = req.cmUser!;
    const policies = getCmPolicies(user, env);
    if (!policies.canGeneratePresentation) {
      res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Presentation download denied.' } });
      return;
    }
    const job = store.presentationJobs.find((j) => j.id === Number(req.params.jobId));
    if (!job) {
      res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Presentation job not found.' } });
      return;
    }
    const scopeCheck = canAccessScope(store, user, job.scopeType, job.scopeId);
    if (!scopeCheck.ok) {
      res.status(scopeCheck.status).json({ error: { code: 'FORBIDDEN', message: scopeCheck.message } });
      return;
    }
    if (job.status !== 'completed' || !job.filePath) {
      res.status(409).json({ error: { code: 'CONFLICT', message: `Presentation is not ready (${job.status}).` } });
      return;
    }
    const buf = await fs.readFile(job.filePath);
    store.logAudit({
      actor: user,
      action: 'cm_presentation_downloaded',
      resourceType: 'presentation_job',
      resourceId: String(job.id),
      scopeSummary: `${job.scopeType}:${job.scopeId} (${job.semester})`,
    });
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.presentationml.presentation');
    res.setHeader('Content-Disposition', `attachment; filename="consciousness_map_${job.scopeType}_${job.semester}_job${job.id}.pptx"`);
    res.status(200).send(buf);
  });

  return router;
}

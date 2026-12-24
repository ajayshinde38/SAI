import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import express from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { CM_E_QUALIFICATION, CM_TRIANGLE_EXAGGERATION_NOTE } from '@sai/shared';
import { parseEnv } from '../src/config/env.js';
import {
  buildCmSnapshot,
  buildOfflineTemplateDeckSpec,
  generateCmDeckWithRouting,
  renderCmDeckToPptx,
} from '../src/consciousnessMap/presentationService.js';
import { ConsciousnessMapStore } from '../src/consciousnessMap/store.js';
import { createConsciousnessMapRouter } from '../src/routes/consciousnessMap.js';

function createTestApp(extraEnv: Record<string, string> = {}, students = 24) {
  const env = parseEnv({
    NODE_ENV: 'test',
    DATABASE_URL: 'postgres://user:pass@localhost:5432/test',
    CLERK_JWT_KEY: 'test-key',
    CM_JWT_SECRET: 'test-cm-secret-32-chars-minimum-length',
    ...extraEnv,
  });
  const store = new ConsciousnessMapStore(students);
  const app = express();
  app.use(express.json({ limit: '5mb' }));
  app.use('/api/v1/cm', createConsciousnessMapRouter(env, store));
  return { app, env, store };
}

async function loginAs(app: express.Express, email: string, password: string): Promise<string> {
  const res = await request(app).post('/api/v1/cm/auth/login').send({ email, password });
  expect(res.status).toBe(200);
  return res.body.accessToken as string;
}

describe('Consciousness Map API RBAC, Imports & Presentations', () => {
  it('blocks student from accessing another student record or PDF marksheet', async () => {
    const { app, store } = createTestApp();
    const token = await loginAs(app, 'student1@nextarcher.edu', 'Student@123');
    const ownId = store.students[0]!.id;
    const otherId = store.students[1]!.id;

    const ok = await request(app)
      .get(`/api/v1/cm/dashboard/students/${ownId}/marksheet`)
      .set('Authorization', `Bearer ${token}`);
    expect(ok.status).toBe(200);

    const forbidden = await request(app)
      .get(`/api/v1/cm/dashboard/students/${otherId}/marksheet`)
      .set('Authorization', `Bearer ${token}`);
    expect(forbidden.status).toBe(403);

    const forbiddenPdf = await request(app)
      .get(`/api/v1/cm/dashboard/students/${otherId}/marksheet.pdf`)
      .set('Authorization', `Bearer ${token}`);
    expect(forbiddenPdf.status).toBe(403);
  });

  it('enforces department_head and faculty scope restrictions including presentations', async () => {
    const { app } = createTestApp({ ANTHROPIC_API_KEY: 'sk-ant-test' });
    const hodToken = await loginAs(app, 'hod.cse@nextarcher.edu', 'Head@123');

    const uniPptx = await request(app)
      .post('/api/v1/cm/presentations/jobs')
      .set('Authorization', `Bearer ${hodToken}`)
      .send({ scopeType: 'university', semester: 'SEM-6', purpose: 'Board Review', slideCount: 8 });
    expect(uniPptx.status).toBe(403);

    const facToken = await loginAs(app, 'faculty.cse@nextarcher.edu', 'Faculty@123');
    const otherDept = await request(app)
      .get('/api/v1/cm/dashboard/overview?departmentId=2')
      .set('Authorization', `Bearer ${facToken}`);
    expect(otherDept.status).toBe(403);
  });

  it('handles CSV quoted commas, row/field validation, and damaged files safely', async () => {
    const { app, store } = createTestApp();
    const token = await loginAs(app, 'admin@nextarcher.edu', 'Admin@123');
    const initialCount = store.students.length;

    const bad = await request(app)
      .post('/api/v1/cm/imports/csv/preview')
      .set('Authorization', `Bearer ${token}`)
      .send({ csvText: 'wrong,header\n1,2', semester: 'SEM-6' });
    expect(bad.status).toBe(400);
    expect(store.students.length).toBe(initialCount);

    const csvText = [
      'class,roll,name,english,ai,math,ti,tw,tk,ci,cm,cx',
      'CSE-TY-A,901,"Kulkarni, Aarav",82,88,91,80,70,60,90,80,70',
      'CSE-TY-A,902,Bad Score,105,80,75,,,,,,',
    ].join('\n');

    const prev = await request(app)
      .post('/api/v1/cm/imports/csv/preview')
      .set('Authorization', `Bearer ${token}`)
      .send({ csvText, semester: 'SEM-6' });
    expect(prev.status).toBe(200);
    expect(prev.body.validCount).toBe(1);
    expect(prev.body.rejectedCount).toBe(1);
    expect(prev.body.rejectedRows[0].field).toBe('english');

    const conf = await request(app)
      .post('/api/v1/cm/imports/confirm')
      .set('Authorization', `Bearer ${token}`)
      .send({ previewId: prev.body.previewId, duplicatePolicy: 'skip' });
    expect(conf.status).toBe(200);
    expect(conf.body.importedStudents).toBe(1);
    expect(store.students.some((s) => s.fullName === 'Kulkarni, Aarav')).toBe(true);
  });

  it('strips mother name on PDF import and rejects damaged PDFs', async () => {
    const { app, store } = createTestApp();
    const token = await loginAs(app, 'admin@nextarcher.edu', 'Admin@123');

    const bad = await request(app)
      .post('/api/v1/cm/imports/pdf/preview')
      .set('Authorization', `Bearer ${token}`)
      .send({
        fileBase64: Buffer.from('%PDF-corrupt').toString('base64'),
        classCode: 'CSE-TY-A',
        semester: 'SEM-6',
      });
    expect(bad.status).toBe(400);

    const streamBody = [
      'BT',
      '(PRN: PDF20260099) Tj',
      '(Candidate Name: Riya Deshmukh) Tj',
      "(Mother's Name: Sunita SecretMotherName) Tj",
      '(CS601-TH Distributed Systems 84/100 84.0 A+) Tj',
      '(CS604-PR AI Systems Lab 90/100 90.0 O) Tj',
      '(CS606-TUT Research Seminar 88/100 88.0 A+) Tj',
      '(SGPA: 8.95) Tj',
      'ET',
    ].join('\n');
    const validPdf = `%PDF-1.4\n1 0 obj\n<< /Length ${streamBody.length} >>\nstream\n${streamBody}\nendstream\nendobj\n%%EOF`;

    const prev = await request(app)
      .post('/api/v1/cm/imports/pdf/preview')
      .set('Authorization', `Bearer ${token}`)
      .send({
        fileBase64: Buffer.from(validPdf, 'latin1').toString('base64'),
        classCode: 'CSE-TY-A',
        semester: 'SEM-6',
      });
    expect(prev.status).toBe(200);
    expect(prev.body.validCount).toBe(1);

    const conf = await request(app)
      .post('/api/v1/cm/imports/confirm')
      .set('Authorization', `Bearer ${token}`)
      .send({ previewId: prev.body.previewId, duplicatePolicy: 'overwrite' });
    expect(conf.status).toBe(200);

    const stu = store.students.find((s) => s.prn === 'PDF20260099');
    expect(stu?.fullName).toBe('Riya Deshmukh');
    for (const evt of store.auditEvents) {
      expect(evt.detailsJson ?? '').not.toContain('SecretMotherName');
      expect(evt.scopeSummary ?? '').not.toContain('SecretMotherName');
    }
  });

  it('uses Sonnet without Opus for standard decks and renders valid .pptx', async () => {
    const { env, store } = createTestApp({ ANTHROPIC_API_KEY: 'sk-ant-test' });
    const snap = buildCmSnapshot(store, {
      scopeType: 'university',
      scopeId: null,
      semester: 'SEM-6',
      includeE: true,
    });

    const calledRoles: string[] = [];
    const fakeClient = {
      isAvailable: true,
      async generateText(params: { role: 'sonnet' | 'opus' }) {
        calledRoles.push(params.role);
        const spec = buildOfflineTemplateDeckSpec(snap, { purpose: 'Semester Overview', includeE: true });
        return { text: JSON.stringify(spec), inputTokens: 400, outputTokens: 600 };
      },
    };

    const routed = await generateCmDeckWithRouting(
      env,
      snap,
      { purpose: 'Semester Overview', slideCount: 8, includeE: true },
      fakeClient,
    );
    expect(calledRoles).toEqual(['sonnet']);
    expect(routed.escalatedToOpus).toBe(false);

    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'sai-cm-pptx-'));
    try {
      const outPath = path.join(tmpDir, 'test.pptx');
      await renderCmDeckToPptx(routed.deck, snap, {
        theme: 'light',
        modelUsed: routed.modelUsed,
        outputPath: outPath,
      });
      const stat = await fs.stat(outPath);
      expect(stat.size).toBeGreaterThan(10_000);
      expect(JSON.stringify(routed.deck)).toContain(CM_E_QUALIFICATION);
      expect(JSON.stringify(routed.deck)).toContain(CM_TRIANGLE_EXAGGERATION_NOTE);
    } finally {
      await fs.rm(tmpDir, { recursive: true, force: true });
    }
  });

  it('meets <3s overview target for 5,000 students', async () => {
    const { app } = createTestApp({}, 5000);
    const token = await loginAs(app, 'admin@nextarcher.edu', 'Admin@123');
    const t0 = performance.now();
    const [ov, stu] = await Promise.all([
      request(app).get('/api/v1/cm/dashboard/overview?semester=SEM-6').set('Authorization', `Bearer ${token}`),
      request(app).get('/api/v1/cm/dashboard/students?semester=SEM-6&page=1&pageSize=50').set('Authorization', `Bearer ${token}`),
    ]);
    const elapsedMs = performance.now() - t0;
    expect(ov.status).toBe(200);
    expect(stu.status).toBe(200);
    expect(ov.body.overview.studentCount).toBe(5000);
    expect(stu.body.total).toBe(5000);
    expect(elapsedMs).toBeLessThan(3000);
  });
});

import crypto from 'node:crypto';
import {
  CM_FORMULA_VERSION,
  calculateConsciousnessMapE,
  calculateTrianglePosition,
  computeAcademicRanks,
  type CourseType,
} from '@sai/shared';

export type CmRole = 'admin' | 'department_head' | 'faculty' | 'student';

export interface CmDepartment {
  id: number;
  code: string;
  name: string;
}

export interface CmClass {
  id: number;
  departmentId: number;
  code: string;
  name: string;
  academicYear: string;
}

export interface CmStudent {
  id: number;
  prn: string;
  rollNumber: string;
  fullName: string;
  classId: number;
  departmentId: number;
}

export interface CmUser {
  id: number;
  email: string;
  fullName: string;
  passwordSalt: string;
  passwordHash: string;
  role: CmRole;
  departmentId: number | null;
  studentId: number | null;
  assignedClassIds: number[];
  isActive: boolean;
}

export interface CmCourse {
  id: number;
  code: string;
  name: string;
  courseType: CourseType;
  maxMarks: number;
}

export interface CmResult {
  id: number;
  studentId: number;
  courseId: number;
  semester: string;
  marksObtained: number;
  maxMarks: number;
  percentage: number;
  printedGrade: string;
}

export interface CmSemesterSummary {
  studentId: number;
  semester: string;
  totalMarks: number;
  maxTotalMarks: number;
  averagePercentage: number;
  sgpa: number | null;
  theoryPct: number | null;
  practicalPct: number | null;
  tutorialPct: number | null;
  triangleX: number | null;
  triangleY: number | null;
  dominantType: CourseType | null;
  classRank: number | null;
  universityRank: number | null;
}

export interface CmEInput {
  id: number;
  studentId: number;
  semester: string;
  ti: number | null;
  tw: number | null;
  tk: number | null;
  ci: number | null;
  cm: number | null;
  cx: number | null;
  source: string;
  recordedAt: string;
}

export interface CmEScore {
  studentId: number;
  semester: string;
  eInputId: number;
  truth: number | null;
  consciousness: number | null;
  eValue: number | null;
  formulaVersion: string;
  calculatedAt: string;
}

export interface CmAuditEvent {
  id: number;
  actorUserId: number | null;
  actorRole: string;
  action: string;
  resourceType: string;
  resourceId: string | null;
  scopeSummary: string | null;
  status: 'success' | 'failed';
  detailsJson: string | null;
  createdAt: string;
}

export interface CmPresentationJob {
  id: number;
  requestedByUserId: number;
  scopeType: 'university' | 'department' | 'class';
  scopeId: number | null;
  semester: string;
  purpose: string;
  slideCount: number;
  theme: 'light' | 'dark';
  includeE: boolean;
  includeStudentRecords: boolean;
  status: 'queued' | 'generating' | 'completed' | 'failed';
  idempotencyKey: string;
  snapshotRef: string;
  modelUsed: string | null;
  escalatedToOpus: boolean;
  escalationReason: string | null;
  formulaVersion: string;
  tokenUsage: { inputTokens: number; outputTokens: number } | null;
  estimatedCostUsd: number | null;
  filePath: string | null;
  errorMessage: string | null;
  retryCount: number;
  createdAt: string;
  completedAt: string | null;
}

export const CM_DEFAULT_SEMESTER = 'SEM-6';

const MOTHER_NAME_REGEX = /mother(?:'s)?\s*name\s*[:\-]?\s*[^\n\r,;]+/gi;

export function sanitizeAuditText(text: string | null): string | null {
  if (text === null) return null;
  return text.replace(MOTHER_NAME_REGEX, '[REDACTED]');
}

export function hashPasswordSync(password: string, salt?: string): { salt: string; hash: string } {
  const s = salt ?? crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, s, 64).toString('hex');
  return { salt: s, hash };
}

export function verifyPasswordSync(password: string, salt: string, expectedHash: string): boolean {
  const computed = crypto.scryptSync(password, salt, 64).toString('hex');
  return crypto.timingSafeEqual(Buffer.from(computed, 'hex'), Buffer.from(expectedHash, 'hex'));
}

export function gradeForPercentage(pct: number): string {
  if (pct >= 90) return 'O';
  if (pct >= 80) return 'A+';
  if (pct >= 70) return 'A';
  if (pct >= 60) return 'B+';
  if (pct >= 50) return 'B';
  if (pct >= 40) return 'C';
  return 'F';
}

export class ConsciousnessMapStore {
  departments: CmDepartment[] = [];
  classes: CmClass[] = [];
  students: CmStudent[] = [];
  users: CmUser[] = [];
  courses: CmCourse[] = [];
  results: CmResult[] = [];
  summaries = new Map<string, CmSemesterSummary>(); // `${studentId}:${semester}`
  eInputs = new Map<string, CmEInput>();
  eScores = new Map<string, CmEScore>();
  auditEvents: CmAuditEvent[] = [];
  presentationJobs: CmPresentationJob[] = [];

  private nextId = {
    dept: 1,
    cls: 1,
    stu: 1,
    user: 1,
    course: 1,
    res: 1,
    ein: 1,
    audit: 1,
    job: 1,
  };

  constructor(initialStudents = 120) {
    this.seed(initialStudents);
  }

  logAudit(params: {
    actor: CmUser | null;
    action: string;
    resourceType: string;
    resourceId?: string | null;
    scopeSummary?: string | null;
    status?: 'success' | 'failed';
    details?: Record<string, unknown> | null;
  }): CmAuditEvent {
    const evt: CmAuditEvent = {
      id: this.nextId.audit++,
      actorUserId: params.actor?.id ?? null,
      actorRole: params.actor?.role ?? 'anonymous',
      action: params.action,
      resourceType: params.resourceType,
      resourceId: params.resourceId ?? null,
      scopeSummary: sanitizeAuditText(params.scopeSummary ?? null),
      status: params.status ?? 'success',
      detailsJson: params.details ? sanitizeAuditText(JSON.stringify(params.details)) : null,
      createdAt: new Date().toISOString(),
    };
    this.auditEvents.push(evt);
    return evt;
  }

  recomputeSummariesAndRanks(semester: string): void {
    const courseById = new Map(this.courses.map((c) => [c.id, c]));
    const byStudent = new Map<number, Array<{ res: CmResult; ctype: CourseType }>>();

    for (const r of this.results) {
      if (r.semester !== semester) continue;
      const course = courseById.get(r.courseId);
      if (!course) continue;
      const arr = byStudent.get(r.studentId) ?? [];
      arr.push({ res: r, ctype: course.courseType });
      byStudent.set(r.studentId, arr);
    }

    const classCohorts = new Map<number, Array<{ studentId: number; sgpa: number | null; averagePercentage: number }>>();
    const uniCohort: Array<{ studentId: number; sgpa: number | null; averagePercentage: number }> = [];

    for (const stu of this.students) {
      const rows = byStudent.get(stu.id);
      if (!rows || rows.length === 0) continue;

      let total = 0;
      let maxTotal = 0;
      const buckets: Record<CourseType, number[]> = { TH: [], PR: [], TUT: [] };
      for (const { res, ctype } of rows) {
        total += res.marksObtained;
        maxTotal += res.maxMarks;
        buckets[ctype].push(res.percentage);
      }

      const avgPct = maxTotal > 0 ? Number(((total / maxTotal) * 100).toFixed(2)) : 0;
      const sgpa = Number(Math.min(10, Math.max(0, avgPct / 9.5)).toFixed(2));
      const thPct = buckets.TH.length ? Number((buckets.TH.reduce((a, b) => a + b, 0) / buckets.TH.length).toFixed(2)) : null;
      const prPct = buckets.PR.length ? Number((buckets.PR.reduce((a, b) => a + b, 0) / buckets.PR.length).toFixed(2)) : null;
      const tutPct = buckets.TUT.length ? Number((buckets.TUT.reduce((a, b) => a + b, 0) / buckets.TUT.length).toFixed(2)) : null;

      const tri = calculateTrianglePosition(thPct, prPct, tutPct);
      const key = `${stu.id}:${semester}`;
      this.summaries.set(key, {
        studentId: stu.id,
        semester,
        totalMarks: Number(total.toFixed(2)),
        maxTotalMarks: Number(maxTotal.toFixed(2)),
        averagePercentage: avgPct,
        sgpa,
        theoryPct: thPct,
        practicalPct: prPct,
        tutorialPct: tutPct,
        triangleX: tri.x,
        triangleY: tri.y,
        dominantType: tri.dominantType,
        classRank: null,
        universityRank: null,
      });

      const cohortArr = classCohorts.get(stu.classId) ?? [];
      cohortArr.push({ studentId: stu.id, sgpa, averagePercentage: avgPct });
      classCohorts.set(stu.classId, cohortArr);
      uniCohort.push({ studentId: stu.id, sgpa, averagePercentage: avgPct });
    }

    const uniRanks = computeAcademicRanks(uniCohort);
    const classRanks = new Map<number, number>();
    for (const cohort of classCohorts.values()) {
      for (const [sid, rank] of computeAcademicRanks(cohort)) {
        classRanks.set(sid, rank);
      }
    }

    for (const stu of this.students) {
      const s = this.summaries.get(`${stu.id}:${semester}`);
      if (!s) continue;
      s.universityRank = uniRanks.get(stu.id) ?? null;
      s.classRank = classRanks.get(stu.id) ?? null;
    }
  }

  seed(targetStudents = 120): void {
    const depts: Array<[string, string]> = [
      ['CSE', 'Computer Science & Engineering'],
      ['ECE', 'Electronics & Communication Engineering'],
      ['MECH', 'Mechanical Engineering'],
      ['BIO', 'Biotechnology & Life Sciences'],
    ];

    for (const [code, name] of depts) {
      this.departments.push({ id: this.nextId.dept++, code, name });
    }

    for (const dept of this.departments) {
      for (const sec of ['A', 'B', 'C']) {
        this.classes.push({
          id: this.nextId.cls++,
          departmentId: dept.id,
          code: `${dept.code}-TY-${sec}`,
          name: `Third Year ${dept.code} - Section ${sec}`,
          academicYear: '2025-26',
        });
      }
    }

    const coursesData: Array<[string, string, CourseType, number]> = [
      ['CS601-TH', 'Distributed Systems', 'TH', 100],
      ['CS602-TH', 'Artificial Intelligence', 'TH', 100],
      ['CS603-TH', 'Applied Mathematics', 'TH', 100],
      ['CS604-PR', 'AI Systems Lab', 'PR', 100],
      ['CS605-PR', 'Distributed Computing Lab', 'PR', 100],
      ['CS606-TUT', 'Research Seminar & Ethics', 'TUT', 100],
      ['CS607-TUT', 'Technical Communication', 'TUT', 100],
    ];
    for (const [code, name, courseType, maxMarks] of coursesData) {
      this.courses.push({ id: this.nextId.course++, code, name, courseType, maxMarks });
    }

    const firstNames = [
      'Aarav', 'Ananya', 'Bhavya', 'Chirag', 'Diya', 'Eshan', 'Farah', 'Gaurav',
      'Harini', 'Ishaan', 'Jhanvi', 'Kabir', 'Lavanya', 'Meera', 'Nikhil', 'Ojas',
    ];
    const lastNames = [
      'Sharma', 'Patel', 'Kulkarni', 'Nair', 'Verma', 'Deshmukh', 'Iyer', 'Rao',
      'Joshi', 'Menon', 'Gupta', 'Mehta', 'Reddy', 'Bhat', 'Das', 'Choudhary',
    ];

    let rngState = 42;
    const rand = (min: number, max: number) => {
      rngState = (rngState * 1664525 + 1013904223) % 4294967296;
      return min + (rngState / 4294967296) * (max - min);
    };

    for (let i = 0; i < targetStudents; i++) {
      const cls = this.classes[i % this.classes.length]!;
      const stu: CmStudent = {
        id: this.nextId.stu++,
        prn: `NA2026${String(i + 1).padStart(5, '0')}`,
        rollNumber: `${cls.code}-${String(Math.floor(i / this.classes.length) + 1).padStart(3, '0')}`,
        fullName: `${firstNames[i % firstNames.length]} ${lastNames[(i * 7) % lastNames.length]}`,
        classId: cls.id,
        departmentId: cls.departmentId,
      };
      this.students.push(stu);

      const profile = i % 4;
      for (const course of this.courses) {
        let base = rand(58, 92);
        if (profile === 0 && course.courseType === 'TH') base = Math.min(98, base + 10);
        if (profile === 1 && course.courseType === 'PR') base = Math.min(98, base + 10);
        if (profile === 2 && course.courseType === 'TUT') base = Math.min(98, base + 10);
        const marks = Number(Math.max(35, Math.min(100, base)).toFixed(1));
        const pct = Number(((marks / course.maxMarks) * 100).toFixed(2));
        this.results.push({
          id: this.nextId.res++,
          studentId: stu.id,
          courseId: course.id,
          semester: CM_DEFAULT_SEMESTER,
          marksObtained: marks,
          maxMarks: course.maxMarks,
          percentage: pct,
          printedGrade: gradeForPercentage(pct),
        });
      }

      const incomplete = i > 0 && i % 8 === 0;
      const ein: CmEInput = {
        id: this.nextId.ein++,
        studentId: stu.id,
        semester: CM_DEFAULT_SEMESTER,
        ti: i === 0 ? 80 : Number(rand(50, 95).toFixed(1)),
        tw: i === 0 ? 70 : Number(rand(50, 95).toFixed(1)),
        tk: i === 0 ? 60 : Number(rand(50, 95).toFixed(1)),
        ci: i === 0 ? 90 : Number(rand(50, 95).toFixed(1)),
        cm: i === 0 ? 80 : Number(rand(50, 95).toFixed(1)),
        cx: i === 0 ? 70 : incomplete ? null : Number(rand(50, 95).toFixed(1)),
        source: 'synthetic-seed-v1',
        recordedAt: new Date().toISOString(),
      };
      const key = `${stu.id}:${CM_DEFAULT_SEMESTER}`;
      this.eInputs.set(key, ein);

      const calc = calculateConsciousnessMapE(ein);
      this.eScores.set(key, {
        studentId: stu.id,
        semester: CM_DEFAULT_SEMESTER,
        eInputId: ein.id,
        truth: calc.truth,
        consciousness: calc.consciousness,
        eValue: calc.eValue,
        formulaVersion: calc.formulaVersion,
        calculatedAt: new Date().toISOString(),
      });
    }

    this.recomputeSummariesAndRanks(CM_DEFAULT_SEMESTER);

    const cseClasses = this.classes.filter((c) => c.departmentId === this.departments[0]!.id).slice(0, 2);
    const addUser = (
      email: string,
      fullName: string,
      password: string,
      role: CmRole,
      departmentId: number | null,
      studentId: number | null,
      assignedClassIds: number[],
    ) => {
      const { salt, hash } = hashPasswordSync(password);
      this.users.push({
        id: this.nextId.user++,
        email,
        fullName,
        passwordSalt: salt,
        passwordHash: hash,
        role,
        departmentId,
        studentId,
        assignedClassIds,
        isActive: true,
      });
    };

    addUser('admin@nextarcher.edu', 'Dr. Meera Kulkarni (Admin)', 'Admin@123', 'admin', null, null, []);
    addUser('hod.cse@nextarcher.edu', 'Prof. Arvind Deshmukh (CSE Head)', 'Head@123', 'department_head', this.departments[0]!.id, null, []);
    addUser('faculty.cse@nextarcher.edu', 'Prof. Kavita Nair (Faculty)', 'Faculty@123', 'faculty', this.departments[0]!.id, null, cseClasses.map((c) => c.id));
    addUser('student1@nextarcher.edu', this.students[0]!.fullName, 'Student@123', 'student', this.students[0]!.departmentId, this.students[0]!.id, []);
  }

  allocateStudentId(): number { return this.nextId.stu++; }
  allocateClassId(): number { return this.nextId.cls++; }
  allocateCourseId(): number { return this.nextId.course++; }
  allocateResultId(): number { return this.nextId.res++; }
  allocateEInputId(): number { return this.nextId.ein++; }
  allocateJobId(): number { return this.nextId.job++; }
}

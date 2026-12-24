import crypto from 'node:crypto';
import zlib from 'node:zlib';
import { calculateConsciousnessMapE, type CourseType } from '@sai/shared';
import {
  CM_DEFAULT_SEMESTER,
  gradeForPercentage,
  type CmUser,
  type ConsciousnessMapStore,
} from './store.js';

export type DuplicatePolicy = 'skip' | 'overwrite' | 'reject';

export interface ImportRowError {
  rowNumber: number;
  field: string;
  message: string;
}

export interface ParsedCourseResult {
  courseCode: string;
  courseName: string;
  courseType: CourseType;
  marksObtained: number;
  maxMarks: number;
  percentage: number;
  printedGrade: string;
}

export interface ParsedStudentImport {
  rowNumber: number;
  classCode: string;
  rollNumber: string;
  prn: string;
  fullName: string;
  sgpa: number | null;
  courses: ParsedCourseResult[];
  eInputs: {
    ti: number | null;
    tw: number | null;
    tk: number | null;
    ci: number | null;
    cm: number | null;
    cx: number | null;
  } | null;
  isDuplicate: boolean;
}

export interface ImportPreview {
  previewId: string;
  sourceType: 'csv' | 'pdf';
  semester: string;
  totalRows: number;
  validRows: ParsedStudentImport[];
  rejectedRows: ImportRowError[];
  duplicateCount: number;
}

const PREVIEW_STORE = new Map<string, { userId: number; preview: ImportPreview }>();

const CSV_BASE = ['class', 'roll', 'name', 'english', 'ai', 'math'];
const CSV_E = ['ti', 'tw', 'tk', 'ci', 'cm', 'cx'];
const MOTHER_LINE_RE = /^.*mother(?:'s)?\s*name.*$/gim;
const PRN_RE = /(?:PRN|Seat\s*No|Reg(?:istration)?\s*No)\s*[:\-]?\s*([A-Z0-9\-]{4,32})/i;
const CANDIDATE_RE = /(?:Candidate\s*Name|Student\s*Name|Name)\s*[:\-]?\s*([A-Za-z][A-Za-z \t.']{1,120})/i;
const SGPA_RE = /SGPA\s*[:\-]?\s*(\d{1,2}(?:\.\d{1,2})?)/i;
const COURSE_ROW_RE = /^\s*([A-Z0-9\-]+(?:TH|PR|TUT))\s+(.+?)\s+(\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)\s+(\d+(?:\.\d+)?)%?\s+([A-Z][+\-]?|F|P)\s*$/i;

function parseCsvLine(line: string): string[] {
  const fields: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]!;
    if (inQuotes) {
      if (ch === '"') {
        if (line[i + 1] === '"') {
          cur += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        cur += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      fields.push(cur);
      cur = '';
    } else {
      cur += ch;
    }
  }
  fields.push(cur);
  return fields;
}

function parseScore0To100(
  raw: string,
  rowNumber: number,
  field: string,
  required: boolean,
): { value: number | null; error: ImportRowError | null } {
  const trimmed = raw.trim();
  if (trimmed === '') {
    if (required) {
      return { value: null, error: { rowNumber, field, message: `Missing required value for '${field}'.` } };
    }
    return { value: null, error: null };
  }
  const num = Number(trimmed);
  if (!Number.isFinite(num)) {
    return { value: null, error: { rowNumber, field, message: `Invalid numeric value '${trimmed}' for '${field}'.` } };
  }
  if (num < 0 || num > 100) {
    return { value: null, error: { rowNumber, field, message: `Value ${num} for '${field}' must be between 0 and 100.` } };
  }
  return { value: num, error: null };
}

function allowedClassCodes(store: ConsciousnessMapStore, user: CmUser): Set<string> | null {
  if (user.role === 'admin') return null;
  if (user.role === 'department_head') {
    return new Set(store.classes.filter((c) => c.departmentId === user.departmentId).map((c) => c.code));
  }
  if (user.role === 'faculty') {
    return new Set(store.classes.filter((c) => user.assignedClassIds.includes(c.id)).map((c) => c.code));
  }
  return new Set();
}

export function previewCsvImport(
  store: ConsciousnessMapStore,
  user: CmUser,
  csvText: string,
  semester = CM_DEFAULT_SEMESTER,
): ImportPreview {
  const cleanText = csvText.replace(/^\uFEFF/, '');
  const lines = cleanText.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length === 0) {
    throw new Error('CSV file is empty or missing header row.');
  }

  const headers = parseCsvLine(lines[0]!).map((h) => h.trim().toLowerCase());
  const baseMatch = CSV_BASE.every((col, idx) => headers[idx] === col);
  if (!baseMatch) {
    throw new Error('CSV header must start with: class,roll,name,english,ai,math (with optional ti,tw,tk,ci,cm,cx).');
  }
  const hasECols = headers.length === 12 && CSV_E.every((col, idx) => headers[idx + 6] === col);
  if (headers.length !== 6 && !hasECols) {
    throw new Error('CSV columns must be either 6 base columns or 12 columns ending with ti,tw,tk,ci,cm,cx.');
  }

  const allowed = allowedClassCodes(store, user);
  const existingPrns = new Set(store.students.map((s) => s.prn));
  const classById = new Map(store.classes.map((c) => [c.id, c]));
  const rollToPrn = new Map<string, string>();
  for (const s of store.students) {
    const cls = classById.get(s.classId);
    if (cls) rollToPrn.set(`${cls.code}:${s.rollNumber}`, s.prn);
  }

  const validRows: ParsedStudentImport[] = [];
  const rejectedRows: ImportRowError[] = [];
  let duplicateCount = 0;

  for (let i = 1; i < lines.length; i++) {
    const rowNumber = i + 1;
    const cols = parseCsvLine(lines[i]!);
    const clsCode = (cols[0] ?? '').trim();
    const roll = (cols[1] ?? '').trim();
    const name = (cols[2] ?? '').trim();

    const rowErrs: ImportRowError[] = [];
    if (!clsCode) rowErrs.push({ rowNumber, field: 'class', message: 'Class code is required.' });
    else if (allowed !== null && !allowed.has(clsCode)) {
      rowErrs.push({ rowNumber, field: 'class', message: `Class '${clsCode}' is outside your authorized scope.` });
    }
    if (!roll) rowErrs.push({ rowNumber, field: 'roll', message: 'Roll number is required.' });
    if (!name) rowErrs.push({ rowNumber, field: 'name', message: 'Student name is required.' });

    const eng = parseScore0To100(cols[3] ?? '', rowNumber, 'english', true);
    const ai = parseScore0To100(cols[4] ?? '', rowNumber, 'ai', true);
    const math = parseScore0To100(cols[5] ?? '', rowNumber, 'math', true);
    for (const r of [eng, ai, math]) {
      if (r.error) rowErrs.push(r.error);
    }

    let eInputs: ParsedStudentImport['eInputs'] = null;
    if (hasECols) {
      const parsedE: Record<string, number | null> = {};
      for (let j = 0; j < CSV_E.length; j++) {
        const colName = CSV_E[j]!;
        const r = parseScore0To100(cols[6 + j] ?? '', rowNumber, colName, false);
        if (r.error) rowErrs.push(r.error);
        parsedE[colName] = r.value;
      }
      eInputs = {
        ti: parsedE.ti ?? null,
        tw: parsedE.tw ?? null,
        tk: parsedE.tk ?? null,
        ci: parsedE.ci ?? null,
        cm: parsedE.cm ?? null,
        cx: parsedE.cx ?? null,
      };
    }

    if (rowErrs.length > 0) {
      rejectedRows.push(...rowErrs);
      continue;
    }

    const prn = rollToPrn.get(`${clsCode}:${roll}`) ?? `CSV-${clsCode}-${roll}`;
    const isDuplicate = existingPrns.has(prn) || rollToPrn.has(`${clsCode}:${roll}`);
    if (isDuplicate) duplicateCount++;

    validRows.push({
      rowNumber,
      classCode: clsCode,
      rollNumber: roll,
      prn,
      fullName: name,
      sgpa: null,
      courses: [
        {
          courseCode: 'CSV-ENG-TH',
          courseName: 'English',
          courseType: 'TH',
          marksObtained: eng.value!,
          maxMarks: 100,
          percentage: eng.value!,
          printedGrade: gradeForPercentage(eng.value!),
        },
        {
          courseCode: 'CSV-AI-PR',
          courseName: 'Artificial Intelligence',
          courseType: 'PR',
          marksObtained: ai.value!,
          maxMarks: 100,
          percentage: ai.value!,
          printedGrade: gradeForPercentage(ai.value!),
        },
        {
          courseCode: 'CSV-MATH-TUT',
          courseName: 'Mathematics',
          courseType: 'TUT',
          marksObtained: math.value!,
          maxMarks: 100,
          percentage: math.value!,
          printedGrade: gradeForPercentage(math.value!),
        },
      ],
      eInputs,
      isDuplicate,
    });
  }

  const preview: ImportPreview = {
    previewId: crypto.randomUUID(),
    sourceType: 'csv',
    semester,
    totalRows: lines.length - 1,
    validRows,
    rejectedRows,
    duplicateCount,
  };
  PREVIEW_STORE.set(preview.previewId, { userId: user.id, preview });
  return preview;
}

/**
 * Extract selectable text from uncompressed or FlateDecode PDF streams.
 * Rejects damaged or scanned (image-only) PDFs.
 */
function extractPdfTextLines(pdfBuffer: Buffer): string[] {
  const raw = pdfBuffer.toString('latin1');
  if (!raw.startsWith('%PDF-') || !raw.includes('%%EOF')) {
    throw new Error('Damaged or unrecognized PDF file. No database changes were made.');
  }

  const textSegments: string[] = [];
  const streamRegex = /stream\r?\n([\s\S]*?)endstream/g;
  let match: RegExpExecArray | null;
  while ((match = streamRegex.exec(raw)) !== null) {
    let content = match[1]!;
    // Attempt FlateDecode inflate if compressed
    try {
      const inflated = zlib.inflateSync(Buffer.from(content, 'latin1')).toString('latin1');
      content = inflated;
    } catch {
      // Plain uncompressed stream
    }
    // Extract PDF Tj / TJ string literals
    const tjRegex = /\(([^()\\]*(?:\\.[^()\\]*)*)\)\s*Tj/g;
    let tjMatch: RegExpExecArray | null;
    while ((tjMatch = tjRegex.exec(content)) !== null) {
      const decoded = tjMatch[1]!
        .replace(/\\n/g, '\n')
        .replace(/\\r/g, '')
        .replace(/\\\(/g, '(')
        .replace(/\\\)/g, ')')
        .replace(/\\\\/g, '\\');
      textSegments.push(decoded);
    }
  }

  // Immediately strip any line containing Mother's Name
  const joined = textSegments.join('\n').replace(MOTHER_LINE_RE, '');
  const lines = joined.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (lines.length === 0) {
    throw new Error('No selectable text found (scanned/image PDFs are unsupported without OCR).');
  }
  return lines;
}

function courseTypeFromCode(code: string): CourseType | null {
  const u = code.trim().toUpperCase();
  if (u.endsWith('TUT')) return 'TUT';
  if (u.endsWith('PR')) return 'PR';
  if (u.endsWith('TH')) return 'TH';
  return null;
}

export function previewPdfImport(
  store: ConsciousnessMapStore,
  user: CmUser,
  pdfBuffer: Buffer,
  classCode: string,
  semester = CM_DEFAULT_SEMESTER,
): ImportPreview {
  const allowed = allowedClassCodes(store, user);
  if (allowed !== null && !allowed.has(classCode)) {
    throw new Error(`Class '${classCode}' is outside your authorized scope.`);
  }

  const lines = extractPdfTextLines(pdfBuffer);
  const fullText = lines.join('\n');

  const prnMatch = PRN_RE.exec(fullText);
  const nameMatch = CANDIDATE_RE.exec(fullText);
  const sgpaMatch = SGPA_RE.exec(fullText);

  const rejectedRows: ImportRowError[] = [];
  const validRows: ParsedStudentImport[] = [];

  if (!prnMatch || !nameMatch) {
    rejectedRows.push({
      rowNumber: 1,
      field: 'student_header',
      message: 'Could not extract PRN and candidate name from text-based PDF.',
    });
  } else {
    const prn = prnMatch[1]!.trim();
    const fullName = nameMatch[1]!.trim().replace(/\s+/g, ' ');
    const sgpa = sgpaMatch ? Number(sgpaMatch[1]) : null;
    const courses: ParsedCourseResult[] = [];

    for (const line of lines) {
      const m = COURSE_ROW_RE.exec(line);
      if (!m) continue;
      const code = m[1]!.trim().toUpperCase();
      const cname = m[2]!.trim();
      const marks = Number(m[3]);
      const maxM = Number(m[4]);
      const pct = Number(m[5]);
      const grade = m[6]!.trim().toUpperCase();
      const ctype = courseTypeFromCode(code);
      if (!ctype) {
        rejectedRows.push({ rowNumber: 1, field: code, message: `Course code '${code}' must end with TH, PR, or TUT.` });
        continue;
      }
      if (maxM <= 0 || marks < 0 || marks > maxM || pct < 0 || pct > 100) {
        rejectedRows.push({ rowNumber: 1, field: code, message: `Out-of-range marks or percentage for '${code}'.` });
        continue;
      }
      courses.push({
        courseCode: code,
        courseName: cname,
        courseType: ctype,
        marksObtained: marks,
        maxMarks: maxM,
        percentage: pct,
        printedGrade: grade,
      });
    }

    if (courses.length === 0) {
      rejectedRows.push({
        rowNumber: 1,
        field: 'courses',
        message: 'No valid course rows (TH/PR/TUT suffix, marks/max, %, grade) found in PDF.',
      });
    } else {
      const isDuplicate = store.students.some((s) => s.prn === prn);
      validRows.push({
        rowNumber: 1,
        classCode,
        rollNumber: prn,
        prn,
        fullName,
        sgpa,
        courses,
        eInputs: null,
        isDuplicate,
      });
    }
  }

  const preview: ImportPreview = {
    previewId: crypto.randomUUID(),
    sourceType: 'pdf',
    semester,
    totalRows: 1,
    validRows,
    rejectedRows,
    duplicateCount: validRows.filter((r) => r.isDuplicate).length,
  };
  PREVIEW_STORE.set(preview.previewId, { userId: user.id, preview });
  return preview;
}

export function commitImportPreview(
  store: ConsciousnessMapStore,
  user: CmUser,
  previewId: string,
  duplicatePolicy: DuplicatePolicy,
): { importedStudents: number; updatedDuplicates: number; skippedDuplicates: number; semester: string } {
  const entry = PREVIEW_STORE.get(previewId);
  if (!entry || entry.userId !== user.id) {
    throw new Error('Import preview not found or expired.');
  }
  const { preview } = entry;

  if (duplicatePolicy === 'reject' && preview.duplicateCount > 0) {
    throw new Error(`Import aborted: ${preview.duplicateCount} duplicate student(s) found and policy is 'reject'.`);
  }

  let importedStudents = 0;
  let updatedDuplicates = 0;
  let skippedDuplicates = 0;

  for (const item of preview.validRows) {
    let cls = store.classes.find((c) => c.code === item.classCode);
    if (!cls) {
      if (user.role !== 'admin') {
        throw new Error(`Class '${item.classCode}' does not exist in your authorized scope.`);
      }
      const dept = store.departments[0]!;
      cls = {
        id: store.allocateClassId(),
        departmentId: dept.id,
        code: item.classCode,
        name: item.classCode,
        academicYear: '2025-26',
      };
      store.classes.push(cls);
    }

    let stu = store.students.find((s) => s.prn === item.prn);
    if (stu) {
      if (duplicatePolicy === 'skip') {
        skippedDuplicates++;
        continue;
      }
      updatedDuplicates++;
      stu.fullName = item.fullName;
      stu.rollNumber = item.rollNumber;
      stu.classId = cls.id;
      stu.departmentId = cls.departmentId;
    } else {
      stu = {
        id: store.allocateStudentId(),
        prn: item.prn,
        rollNumber: item.rollNumber,
        fullName: item.fullName,
        classId: cls.id,
        departmentId: cls.departmentId,
      };
      store.students.push(stu);
      importedStudents++;
    }

    for (const cr of item.courses) {
      let course = store.courses.find((c) => c.code === cr.courseCode);
      if (!course) {
        course = {
          id: store.allocateCourseId(),
          code: cr.courseCode,
          name: cr.courseName,
          courseType: cr.courseType,
          maxMarks: cr.maxMarks,
        };
        store.courses.push(course);
      }

      const existingRes = store.results.find(
        (r) => r.studentId === stu!.id && r.courseId === course!.id && r.semester === preview.semester,
      );
      if (existingRes) {
        existingRes.marksObtained = cr.marksObtained;
        existingRes.maxMarks = cr.maxMarks;
        existingRes.percentage = cr.percentage;
        existingRes.printedGrade = cr.printedGrade;
      } else {
        store.results.push({
          id: store.allocateResultId(),
          studentId: stu.id,
          courseId: course.id,
          semester: preview.semester,
          marksObtained: cr.marksObtained,
          maxMarks: cr.maxMarks,
          percentage: cr.percentage,
          printedGrade: cr.printedGrade,
        });
      }
    }

    if (item.eInputs) {
      const key = `${stu.id}:${preview.semester}`;
      const ein = {
        id: store.allocateEInputId(),
        studentId: stu.id,
        semester: preview.semester,
        ...item.eInputs,
        source: `${preview.sourceType}-import`,
        recordedAt: new Date().toISOString(),
      };
      store.eInputs.set(key, ein);
      const calc = calculateConsciousnessMapE(ein);
      store.eScores.set(key, {
        studentId: stu.id,
        semester: preview.semester,
        eInputId: ein.id,
        truth: calc.truth,
        consciousness: calc.consciousness,
        eValue: calc.eValue,
        formulaVersion: calc.formulaVersion,
        calculatedAt: new Date().toISOString(),
      });
    }
  }

  store.recomputeSummariesAndRanks(preview.semester);
  PREVIEW_STORE.delete(previewId);

  return {
    importedStudents,
    updatedDuplicates,
    skippedDuplicates,
    semester: preview.semester,
  };
}

import { CM_E_QUALIFICATION, CM_FORMULA_VERSION } from '@sai/shared';

function escapePdfText(text: string): string {
  return text.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
}

export interface MarksheetPdfInput {
  semester: string;
  student: {
    prn: string;
    rollNumber: string;
    fullName: string;
    departmentName: string;
    className: string;
  };
  courses: Array<{
    courseCode: string;
    courseName: string;
    courseType: string;
    marksObtained: number;
    maxMarks: number;
    percentage: number;
    printedGrade: string;
  }>;
  summary: {
    totalMarks: number;
    maxTotalMarks: number;
    averagePercentage: number;
    sgpa: number | null;
    classRank: number | null;
    universityRank: number | null;
  };
  classAveragePct: number;
  universityAveragePct: number;
  eScore: {
    truth: number | null;
    consciousness: number | null;
    eValue: number | null;
  } | null;
}

/**
 * Render a clean, valid PDF 1.4 marksheet buffer without external native binaries.
 */
export function renderMarksheetPdfBuffer(data: MarksheetPdfInput): Buffer {
  const lines: string[] = [
    'Next Archer - Consciousness Map',
    'Official Academic Marksheet',
    `Student: ${data.student.fullName} | PRN: ${data.student.prn} | Roll: ${data.student.rollNumber}`,
    `Department: ${data.student.departmentName} | Class: ${data.student.className} | Semester: ${data.semester}`,
    '--------------------------------------------------------------------------------',
    'Code       | Course                       | Type | Marks      | %      | Grade',
    '--------------------------------------------------------------------------------',
  ];

  for (const c of data.courses) {
    const code = c.courseCode.padEnd(10).slice(0, 10);
    const name = c.courseName.padEnd(28).slice(0, 28);
    const ctype = c.courseType.padEnd(4).slice(0, 4);
    const marks = `${c.marksObtained.toFixed(1)}/${c.maxMarks.toFixed(0)}`.padEnd(10);
    const pct = `${c.percentage.toFixed(1)}%`.padEnd(6);
    lines.push(`${code} | ${name} | ${ctype} | ${marks} | ${pct} | ${c.printedGrade}`);
  }

  lines.push('--------------------------------------------------------------------------------');
  lines.push(
    `Total: ${data.summary.totalMarks.toFixed(1)} / ${data.summary.maxTotalMarks.toFixed(0)} | ` +
      `Avg: ${data.summary.averagePercentage.toFixed(2)}% | ` +
      `SGPA: ${data.summary.sgpa !== null ? data.summary.sgpa.toFixed(2) : '-'}`,
  );
  lines.push(
    `Class Avg: ${data.classAveragePct.toFixed(2)}% | University Avg: ${data.universityAveragePct.toFixed(2)}%`,
  );
  lines.push(
    `Class Rank: ${data.summary.classRank !== null ? `#${data.summary.classRank}` : 'Restricted'} | ` +
      `University Rank: ${data.summary.universityRank !== null ? `#${data.summary.universityRank}` : 'Restricted'}`,
  );

  if (data.eScore) {
    lines.push('');
    lines.push(
      `Experimental Human Energy (${CM_FORMULA_VERSION}): ` +
        `Truth=${data.eScore.truth !== null ? data.eScore.truth.toFixed(2) : '-'}, ` +
        `Consciousness=${data.eScore.consciousness !== null ? data.eScore.consciousness.toFixed(2) : '-'}, ` +
        `E=${data.eScore.eValue !== null ? data.eScore.eValue.toFixed(2) : '-'}`,
    );
    lines.push(CM_E_QUALIFICATION);
  }

  const streamOps: string[] = ['BT', '/F1 10 Tf', '50 780 Td', '14 TL'];
  lines.forEach((line, idx) => {
    const escaped = escapePdfText(line);
    if (idx === 0) streamOps.push(`(${escaped}) Tj`);
    else streamOps.push(`T* (${escaped}) Tj`);
  });
  streamOps.push('ET');
  const streamContent = streamOps.join('\n');

  const objects: string[] = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n',
    `4 0 obj\n<< /Length ${Buffer.byteLength(streamContent, 'latin1')} >>\nstream\n${streamContent}\nendstream\nendobj\n`,
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Courier >>\nendobj\n',
  ];

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, 'latin1'));
    pdf += obj;
  }
  const xrefOffset = Buffer.byteLength(pdf, 'latin1');
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]!).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

  return Buffer.from(pdf, 'latin1');
}

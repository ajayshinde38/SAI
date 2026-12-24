import React, { useEffect, useState } from 'react';
import { Download, FileSpreadsheet, LogOut, Moon, Printer, Sun, Upload, X } from 'lucide-react';
import BrandMark from '../components/BrandMark';
import { API_BASE_URL } from '../lib/api';
import { TriangleThreeViews, type BrainProfileView } from '../components/cm/TriangleThreeViews';
import '../styles/consciousnessMap.css';

const API_BASE = `${API_BASE_URL}/api/v1/cm`;

type CourseType = 'TH' | 'PR' | 'TUT';
type CmRole = 'admin' | 'department_head' | 'faculty' | 'student';

interface UserProfile {
  id: number;
  email: string;
  fullName: string;
  role: CmRole;
  departmentId: number | null;
  studentId: number | null;
  policies: {
    canViewE: boolean;
    canViewRanks: boolean;
    canGeneratePresentation: boolean;
  };
}

interface DepartmentItem {
  id: number;
  code: string;
  name: string;
}

interface ClassItem {
  id: number;
  departmentId: number;
  code: string;
  name: string;
}

interface OverviewResponse {
  semester: string;
  formulaVersion: string;
  eQualification: string;
  triangleExaggerationNote: string;
  departments: DepartmentItem[];
  classes: ClassItem[];
  overview: {
    studentCount: number;
    averagePercentage: number;
    averageSgpa: number | null;
    courseTypes: { TH: number | null; PR: number | null; TUT: number | null };
    groupTriangle: { available: boolean; x: number | null; y: number | null; dominantType: CourseType | null };
    brainProfile?: BrainProfileView;
    eSummary: {
      averageE: number | null;
      medianTruth?: number | null;
      medianConsciousness?: number | null;
      completeCount: number;
    } | null;
  };
}

interface StudentRow {
  id: number;
  prn: string;
  rollNumber: string;
  fullName: string;
  classCode: string;
  averagePercentage: number | null;
  sgpa: number | null;
  triangleX: number | null;
  triangleY: number | null;
  dominantType: CourseType | null;
  classRank: number | null;
  eValue: number | null;
}

interface MarksheetResponse {
  semester: string;
  student: {
    id: number;
    prn: string;
    rollNumber: string;
    fullName: string;
    departmentName: string;
    className: string;
  };
  courses: Array<{
    courseCode: string;
    courseName: string;
    courseType: CourseType;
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
  brainProfile?: BrainProfileView;
  eScore: {
    truth: number | null;
    consciousness: number | null;
    eValue: number | null;
    formulaVersion: string;
    qualification: string;
  } | null;
}

interface PresentationJobItem {
  id: number;
  scopeType: string;
  semester: string;
  status: string;
  modelUsed: string | null;
  escalatedToOpus: boolean;
  escalationReason: string | null;
  errorMessage: string | null;
}

const DEMO_ACCOUNTS = [
  { label: 'Administrator', email: 'admin@nextarcher.edu', pass: 'Admin@123' },
  { label: 'CSE Dept Head', email: 'hod.cse@nextarcher.edu', pass: 'Head@123' },
  { label: 'Faculty (CSE)', email: 'faculty.cse@nextarcher.edu', pass: 'Faculty@123' },
  { label: 'Student', email: 'student1@nextarcher.edu', pass: 'Student@123' },
];

async function cmFetch<T>(path: string, init: RequestInit = {}, token?: string | null): Promise<T> {
  const headers = new Headers(init.headers || {});
  if (token) headers.set('Authorization', `Bearer ${token}`);
  if (!headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  const res = await fetch(`${API_BASE}${path}`, { ...init, headers });
  if (!res.ok) {
    let msg = `Request failed (${res.status})`;
    try {
      const data = await res.json();
      if (data?.error?.message) msg = data.error.message;
    } catch {
      // ignore
    }
    throw new Error(msg);
  }
  return res.json() as Promise<T>;
}

async function cmDownload(path: string, token: string, filename: string): Promise<void> {
  const res = await fetch(`${API_BASE}${path}`, { headers: { Authorization: `Bearer ${token}` } });
  if (!res.ok) throw new Error(`Download failed (${res.status})`);
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export default function ConsciousnessMapPage() {
  const [theme, setTheme] = useState<'light' | 'dark'>('dark');
  const [token, setToken] = useState<string | null>(() => localStorage.getItem('cm_token'));
  const [user, setUser] = useState<UserProfile | null>(null);
  const [email, setEmail] = useState('admin@nextarcher.edu');
  const [password, setPassword] = useState('Admin@123');
  const [authError, setAuthError] = useState<string | null>(null);

  const [semester] = useState('SEM-6');
  const [departmentId, setDepartmentId] = useState<number | null>(null);
  const [classId, setClassId] = useState<number | null>(null);
  const [search, setSearch] = useState('');
  const [dominantFilter, setDominantFilter] = useState('');
  const [sortBy, setSortBy] = useState('rollNumber');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [page, setPage] = useState(1);

  const [overview, setOverview] = useState<OverviewResponse | null>(null);
  const [students, setStudents] = useState<StudentRow[]>([]);
  const [totalStudents, setTotalStudents] = useState(0);
  const [selectedStudentId, setSelectedStudentId] = useState<number | null>(null);
  const [marksheet, setMarksheet] = useState<MarksheetResponse | null>(null);

  const [showImport, setShowImport] = useState(false);
  const [importMode, setImportMode] = useState<'csv' | 'pdf'>('csv');
  const [importClassCode, setImportClassCode] = useState('');
  const [importFile, setImportFile] = useState<File | null>(null);
  const [dupPolicy, setDupPolicy] = useState<'skip' | 'overwrite' | 'reject'>('skip');
  const [importPreview, setImportPreview] = useState<any>(null);
  const [importError, setImportError] = useState<string | null>(null);

  const [showPptx, setShowPptx] = useState(false);
  const [pptxScopeType, setPptxScopeType] = useState<'university' | 'department' | 'class'>('university');
  const [pptxScopeId, setPptxScopeId] = useState<number | null>(null);
  const [pptxPurpose, setPptxPurpose] = useState('Semester Academic Overview');
  const [pptxSlides, setPptxSlides] = useState(8);
  const [pptxTheme, setPptxTheme] = useState<'light' | 'dark'>('light');
  const [pptxIncludeE, setPptxIncludeE] = useState(false);
  const [aiStatus, setAiStatus] = useState<{ aiAvailable: boolean } | null>(null);
  const [pptxJobs, setPptxJobs] = useState<PresentationJobItem[]>([]);
  const [pptxError, setPptxError] = useState<string | null>(null);
  const [pptxBusy, setPptxBusy] = useState(false);

  useEffect(() => {
    if (!token) return;
    cmFetch<UserProfile>('/auth/me', {}, token)
      .then((u) => {
        setUser(u);
        setPptxScopeType(u.role === 'admin' ? 'university' : u.role === 'department_head' ? 'department' : 'class');
      })
      .catch(() => {
        localStorage.removeItem('cm_token');
        setToken(null);
        setUser(null);
      });
  }, [token]);

  const loadDashboard = async () => {
    if (!token || !user) return;
    const qp = new URLSearchParams({ semester });
    if (departmentId !== null) qp.set('departmentId', String(departmentId));
    if (classId !== null) qp.set('classId', String(classId));

    const ov = await cmFetch<OverviewResponse>(`/dashboard/overview?${qp.toString()}`, {}, token);
    setOverview(ov);
    if (!importClassCode && ov.classes.length > 0) setImportClassCode(ov.classes[0]!.code);

    const sp = new URLSearchParams({ semester, page: String(page), pageSize: '50', sortBy, sortDir });
    if (departmentId !== null) sp.set('departmentId', String(departmentId));
    if (classId !== null) sp.set('classId', String(classId));
    if (search.trim()) sp.set('search', search.trim());
    if (dominantFilter) sp.set('dominantType', dominantFilter);

    const list = await cmFetch<{ items: StudentRow[]; total: number }>(`/dashboard/students?${sp.toString()}`, {}, token);
    setStudents(list.items);
    setTotalStudents(list.total);
    if (user.role === 'student' && list.items.length > 0 && selectedStudentId === null) {
      setSelectedStudentId(list.items[0]!.id);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, [token, user, semester, departmentId, classId, search, dominantFilter, sortBy, sortDir, page]);

  useEffect(() => {
    if (!token || selectedStudentId === null) {
      setMarksheet(null);
      return;
    }
    cmFetch<MarksheetResponse>(`/dashboard/students/${selectedStudentId}/marksheet?semester=${semester}`, {}, token)
      .then(setMarksheet)
      .catch(() => setMarksheet(null));
  }, [token, selectedStudentId, semester]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    try {
      const res = await cmFetch<{ accessToken: string; user: UserProfile }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      localStorage.setItem('cm_token', res.accessToken);
      setToken(res.accessToken);
      setUser(res.user);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Login failed.');
    }
  };

  const loadPptxData = async () => {
    if (!token) return;
    try {
      const [st, jb] = await Promise.all([
        cmFetch<{ aiAvailable: boolean }>('/presentations/status', {}, token),
        cmFetch<PresentationJobItem[]>('/presentations/jobs', {}, token),
      ]);
      setAiStatus(st);
      setPptxJobs(jb);
    } catch (err) {
      setPptxError(err instanceof Error ? err.message : 'Failed to load presentation status.');
    }
  };

  const handlePreviewImport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!importFile || !token) return;
    setImportError(null);
    try {
      if (importMode === 'csv') {
        const csvText = await importFile.text();
        const res = await cmFetch('/imports/csv/preview', { method: 'POST', body: JSON.stringify({ csvText, semester }) }, token);
        setImportPreview(res);
      } else {
        const buf = await importFile.arrayBuffer();
        const bytes = new Uint8Array(buf);
        let bin = '';
        for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]!);
        const fileBase64 = btoa(bin);
        const res = await cmFetch('/imports/pdf/preview', {
          method: 'POST',
          body: JSON.stringify({ fileBase64, classCode: importClassCode, semester }),
        }, token);
        setImportPreview(res);
      }
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Preview failed.');
    }
  };

  const handleConfirmImport = async () => {
    if (!importPreview || !token) return;
    try {
      await cmFetch('/imports/confirm', {
        method: 'POST',
        body: JSON.stringify({ previewId: importPreview.previewId, duplicatePolicy: dupPolicy }),
      }, token);
      setShowImport(false);
      setImportPreview(null);
      await loadDashboard();
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Confirm failed.');
    }
  };

  const handleQueuePptx = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setPptxError(null);
    setPptxBusy(true);
    try {
      await cmFetch('/presentations/jobs', {
        method: 'POST',
        body: JSON.stringify({
          scopeType: pptxScopeType,
          scopeId: pptxScopeType === 'university' ? null : pptxScopeId,
          semester,
          purpose: pptxPurpose,
          slideCount: pptxSlides,
          theme: pptxTheme,
          includeE: pptxIncludeE,
          includeStudentRecords: false,
        }),
      }, token);
      await loadPptxData();
    } catch (err) {
      setPptxError(err instanceof Error ? err.message : 'Failed to queue job.');
    } finally {
      setPptxBusy(false);
    }
  };

  useEffect(() => {
    if (!showPptx || !token) return;
    const hasActive = pptxJobs.some((j) => j.status === 'queued' || j.status === 'generating');
    if (!hasActive) return;
    const id = window.setInterval(() => {
      void loadPptxData();
    }, 2000);
    return () => window.clearInterval(id);
  }, [showPptx, token, pptxJobs]);

  if (!token || !user) {
    return (
      <div className="cm-root" data-cm-theme={theme}>
        <main className="cm-shell" style={{ maxWidth: 460, paddingTop: 48 }}>
          <div className="cm-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <BrandMark size={34} />
                <div>
                  <div style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--cm-theory)', letterSpacing: '0.1em' }}>KAAL QUANT</div>
                  <h1 className="cm-kq-title" style={{ fontSize: 26 }}>Admin Login</h1>
                </div>
              </div>
              <button type="button" className="cm-btn" onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')} aria-label="Toggle color theme">
                {theme === 'light' ? <Moon size={16} /> : <Sun size={16} />}
              </button>
            </div>
            <p style={{ fontSize: 14, color: 'var(--cm-muted)', marginBottom: 16 }}>
              University Results Dashboard &amp; Experimental Human Energy Model
            </p>
            <form onSubmit={handleLogin} style={{ display: 'grid', gap: 12 }}>
              <input type="email" aria-label="Email" className="cm-input" value={email} onChange={(e) => setEmail(e.target.value)} required />
              <input type="password" aria-label="Password" className="cm-input" value={password} onChange={(e) => setPassword(e.target.value)} required />
              {authError && <div role="alert" style={{ color: 'var(--cm-danger)', fontSize: 13 }}>{authError}</div>}
              <button type="submit" className="cm-btn cm-btn-primary">Sign In</button>
            </form>
            <div style={{ marginTop: 16, paddingTop: 12, borderTop: '1px solid var(--cm-border)', display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {DEMO_ACCOUNTS.map((a) => (
                <button key={a.email} type="button" className="cm-btn" style={{ fontSize: 12, padding: '5px 8px' }} onClick={() => { setEmail(a.email); setPassword(a.pass); }}>
                  {a.label}
                </button>
              ))}
            </div>
          </div>
        </main>
      </div>
    );
  }

  const visibleClasses = (overview?.classes || []).filter((c) => departmentId === null || c.departmentId === departmentId);
  const typeColor = (t: CourseType | null) => t === 'TH' ? 'var(--cm-theory)' : t === 'PR' ? 'var(--cm-practical)' : t === 'TUT' ? 'var(--cm-tutorial)' : 'var(--cm-muted)';
  const activeScopeLabel = marksheet
    ? marksheet.student.fullName
    : classId !== null
    ? visibleClasses.find((c) => c.id === classId)?.name ?? 'Class'
    : departmentId !== null
    ? overview?.departments.find((d) => d.id === departmentId)?.name ?? 'Department'
    : 'University Collective';

  return (
    <div className="cm-root" data-cm-theme={theme}>
      <div className="cm-shell">
        <header className="cm-header no-print">
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <BrandMark size={38} />
            <div>
              <div style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--cm-theory)', letterSpacing: '0.1em' }}>
                KAAL QUANT • {user.role.replace('_', ' ').toUpperCase()}
              </div>
              <h1 className="cm-kq-title" style={{ fontSize: 28 }}>Consciousness Map</h1>
            </div>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {(user.role === 'admin' || user.role === 'department_head') && (
              <button type="button" className="cm-btn" onClick={() => setShowImport(true)}>
                <Upload size={15} /> Import CSV / PDF
              </button>
            )}
            {user.policies.canGeneratePresentation && (
              <button type="button" className="cm-btn cm-btn-primary" onClick={() => { setShowPptx(true); void loadPptxData(); }}>
                <FileSpreadsheet size={15} /> Generate presentation
              </button>
            )}
            <button type="button" className="cm-btn" onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')} aria-label="Toggle theme">
              {theme === 'light' ? <Moon size={15} /> : <Sun size={15} />}
            </button>
            <button type="button" className="cm-btn" onClick={() => { localStorage.removeItem('cm_token'); setToken(null); setUser(null); }}>
              <LogOut size={15} /> Sign Out
            </button>
          </div>
        </header>

        <nav aria-label="Academic Scope Drill-down" className="no-print" style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginBottom: 16 }}>
          <select aria-label="Department" className="cm-select" value={departmentId ?? ''} onChange={(e) => { setDepartmentId(e.target.value ? Number(e.target.value) : null); setClassId(null); setSelectedStudentId(null); setPage(1); }}>
            {user.role === 'admin' && <option value="">All Departments (University Collective)</option>}
            {(overview?.departments || []).map((d) => <option key={d.id} value={d.id}>{d.name} ({d.code})</option>)}
          </select>
          <select aria-label="Class" className="cm-select" value={classId ?? ''} onChange={(e) => { setClassId(e.target.value ? Number(e.target.value) : null); setSelectedStudentId(null); setPage(1); }}>
            <option value="">All Authorized Classes</option>
            {visibleClasses.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          {selectedStudentId !== null && user.role !== 'student' && (
            <button type="button" className="cm-btn" onClick={() => setSelectedStudentId(null)}>
              Back to Collective Median
            </button>
          )}
        </nav>

        {overview && (
          <section className="cm-kpi-row no-print">
            {overview.overview.eSummary && (
              <div className="cm-card" style={{ borderColor: 'var(--cm-theory)' }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--cm-theory)' }}>
                  COLLECTIVE E = T × C ({overview.formulaVersion})
                </div>
                <div style={{ fontSize: 24, fontWeight: 700 }}>
                  {overview.overview.eSummary.averageE !== null ? overview.overview.eSummary.averageE.toFixed(2) : '—'}
                </div>
                <div style={{ fontSize: 12, color: 'var(--cm-muted)' }}>
                  Median T: {overview.overview.eSummary.medianTruth != null ? overview.overview.eSummary.medianTruth.toFixed(2) : '—'} • C: {overview.overview.eSummary.medianConsciousness != null ? overview.overview.eSummary.medianConsciousness.toFixed(2) : '—'}
                </div>
              </div>
            )}
            <div className="cm-card"><div style={{ fontSize: 12, color: 'var(--cm-muted)' }}>Authorized Students</div><div style={{ fontSize: 24, fontWeight: 700 }}>{overview.overview.studentCount}</div></div>
            <div className="cm-card"><div style={{ fontSize: 12, color: 'var(--cm-muted)' }}>Median Percentage</div><div style={{ fontSize: 24, fontWeight: 700 }}>{overview.overview.averagePercentage.toFixed(2)}%</div></div>
            <div className="cm-card"><div style={{ fontSize: 12, color: 'var(--cm-muted)' }}>Median SGPA</div><div style={{ fontSize: 24, fontWeight: 700 }}>{overview.overview.averageSgpa !== null ? overview.overview.averageSgpa.toFixed(2) : '—'}</div></div>
          </section>
        )}

        {overview?.overview.eSummary && <p className="cm-note no-print" style={{ marginBottom: 16 }}>{overview.eQualification}</p>}

        <div className="cm-grid-top">
          <TriangleThreeViews
            scopeLabel={activeScopeLabel}
            isIndividual={Boolean(marksheet)}
            brainProfile={marksheet?.brainProfile ?? overview?.overview.brainProfile ?? null}
            students={students}
            selectedStudentId={selectedStudentId}
            onSelectStudent={setSelectedStudentId}
            groupTriangle={overview?.overview.groupTriangle ?? { available: false, x: null, y: null, dominantType: null }}
            exaggerationNote={overview?.triangleExaggerationNote ?? ''}
            canViewE={user.policies.canViewE}
          />

          <section className="cm-card" aria-labelledby="cm-ms-title">
            {!marksheet ? (
              <div>
                <h2 id="cm-ms-title" style={{ fontSize: 20, marginBottom: 8 }}>Collective Median Overview</h2>
                <p style={{ color: 'var(--cm-muted)', fontSize: 13.5 }}>
                  Currently displaying the collective median <strong>E = T × C</strong>, 360° Brain, Chakra Aura, and Psychological Need for <strong>{activeScopeLabel}</strong>.
                  Select any student from the table below to inspect their individual marksheet and personal brain/aura mapping.
                </p>
              </div>
            ) : (
              <>
                <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, marginBottom: 12 }}>
                  <div>
                    <h2 id="cm-ms-title" style={{ fontSize: 20 }}>{marksheet.student.fullName}</h2>
                    <div style={{ fontSize: 13, color: 'var(--cm-muted)' }}>PRN: <strong>{marksheet.student.prn}</strong> • Roll: <strong>{marksheet.student.rollNumber}</strong> • {marksheet.student.className}</div>
                  </div>
                  <div className="no-print" style={{ display: 'flex', gap: 8 }}>
                    <button type="button" className="cm-btn" onClick={() => window.print()}><Printer size={15} /> Print</button>
                    <button type="button" className="cm-btn cm-btn-primary" onClick={() => cmDownload(`/dashboard/students/${marksheet.student.id}/marksheet.pdf?semester=${semester}`, token, `marksheet_${marksheet.student.prn}.pdf`)}><Download size={15} /> Export PDF</button>
                  </div>
                </div>
                <div className="cm-table-wrap">
                  <table className="cm-table">
                    <thead><tr><th>Code</th><th>Course</th><th>Type</th><th>Marks</th><th>%</th><th>Grade</th></tr></thead>
                    <tbody>
                      {marksheet.courses.map((c) => (
                        <tr key={c.courseCode}>
                          <td>{c.courseCode}</td><td>{c.courseName}</td><td><span className="cm-badge" style={{ color: typeColor(c.courseType) }}>{c.courseType}</span></td>
                          <td>{c.marksObtained.toFixed(1)}/{c.maxMarks.toFixed(0)}</td><td>{c.percentage.toFixed(1)}%</td><td><strong>{c.printedGrade}</strong></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 8, marginTop: 12, padding: 10, background: 'var(--cm-soft)', borderRadius: 8, fontSize: 13 }}>
                  <div><strong>Avg:</strong> {marksheet.summary.averagePercentage.toFixed(2)}%</div>
                  <div><strong>SGPA:</strong> {marksheet.summary.sgpa !== null ? marksheet.summary.sgpa.toFixed(2) : '—'}</div>
                  <div><strong>Class Avg:</strong> {marksheet.classAveragePct.toFixed(2)}%</div>
                  <div><strong>Uni Avg:</strong> {marksheet.universityAveragePct.toFixed(2)}%</div>
                  <div><strong>Class Rank:</strong> {marksheet.summary.classRank !== null ? `#${marksheet.summary.classRank}` : '—'}</div>
                  <div><strong>Uni Rank:</strong> {marksheet.summary.universityRank !== null ? `#${marksheet.summary.universityRank}` : '—'}</div>
                </div>
                {marksheet.eScore && (
                  <div className="cm-note" style={{ marginTop: 12 }}>
                    <strong>Experimental Human Energy ({marksheet.eScore.formulaVersion}):</strong> Truth {marksheet.eScore.truth !== null ? marksheet.eScore.truth.toFixed(2) : '—'} • Consciousness {marksheet.eScore.consciousness !== null ? marksheet.eScore.consciousness.toFixed(2) : '—'} • E <strong>{marksheet.eScore.eValue !== null ? marksheet.eScore.eValue.toFixed(2) : '—'}</strong>
                    <div style={{ marginTop: 4 }}>{marksheet.eScore.qualification}</div>
                  </div>
                )}
              </>
            )}
          </section>
        </div>

        <section className="cm-card no-print">
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 10, marginBottom: 12 }}>
            <h2 style={{ fontSize: 20 }}>Student Records ({totalStudents})</h2>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              <input type="search" aria-label="Search students" placeholder="Search name, PRN, roll…" className="cm-input" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
              <select aria-label="Filter course type" className="cm-select" value={dominantFilter} onChange={(e) => { setDominantFilter(e.target.value); setPage(1); }}>
                <option value="">All Course Types</option><option value="TH">Theory (TH)</option><option value="PR">Practical (PR)</option><option value="TUT">Tutorial (TUT)</option>
              </select>
              <select aria-label="Sort students" className="cm-select" value={`${sortBy}:${sortDir}`} onChange={(e) => { const [c, d] = e.target.value.split(':'); setSortBy(c!); setSortDir(d as 'asc' | 'desc'); }}>
                <option value="rollNumber:asc">Roll Number (Asc)</option><option value="fullName:asc">Name (A–Z)</option><option value="averagePercentage:desc">Average % (High–Low)</option><option value="sgpa:desc">SGPA (High–Low)</option>
              </select>
            </div>
          </div>
          <div className="cm-table-wrap">
            <table className="cm-table">
              <thead><tr><th>Roll</th><th>PRN</th><th>Name</th><th>Class</th><th>Avg %</th><th>SGPA</th><th>Dominant</th>{user.policies.canViewRanks && <th>Rank</th>}{user.policies.canViewE && <th>E</th>}</tr></thead>
              <tbody>
                {students.map((s) => (
                  <tr key={s.id} onClick={() => setSelectedStudentId(s.id)} style={{ cursor: 'pointer', background: s.id === selectedStudentId ? 'var(--cm-soft)' : undefined }}>
                    <td>{s.rollNumber}</td><td>{s.prn}</td><td><strong>{s.fullName}</strong></td><td>{s.classCode}</td>
                    <td>{s.averagePercentage !== null ? `${s.averagePercentage.toFixed(2)}%` : '—'}</td>
                    <td>{s.sgpa !== null ? s.sgpa.toFixed(2) : '—'}</td><td>{s.dominantType ?? '—'}</td>
                    {user.policies.canViewRanks && <td>{s.classRank !== null ? `#${s.classRank}` : '—'}</td>}
                    {user.policies.canViewE && <td>{s.eValue !== null ? s.eValue.toFixed(2) : '—'}</td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {showImport && (
          <div role="dialog" aria-modal="true" style={{ position: 'fixed', inset: 0, background: 'rgba(18,19,43,0.65)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16, zIndex: 50 }}>
            <div className="cm-card" style={{ width: '100%', maxWidth: 660, maxHeight: '90vh', overflowY: 'auto' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 12 }}>
                <h2 style={{ fontSize: 22 }}>Import Results (Preview &amp; Validate)</h2>
                <button type="button" className="cm-btn" onClick={() => setShowImport(false)}><X size={16} /></button>
              </div>
              <form onSubmit={handlePreviewImport} style={{ display: 'grid', gap: 10 }}>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button type="button" className={`cm-btn ${importMode === 'csv' ? 'cm-btn-primary' : ''}`} onClick={() => setImportMode('csv')}>CSV</button>
                  <button type="button" className={`cm-btn ${importMode === 'pdf' ? 'cm-btn-primary' : ''}`} onClick={() => setImportMode('pdf')}>Text PDF</button>
                </div>
                {importMode === 'pdf' && (
                  <select className="cm-select" value={importClassCode} onChange={(e) => setImportClassCode(e.target.value)}>
                    {(overview?.classes || []).map((c) => <option key={c.id} value={c.code}>{c.name}</option>)}
                  </select>
                )}
                <input type="file" accept={importMode === 'csv' ? '.csv,text/csv' : '.pdf,application/pdf'} onChange={(e) => setImportFile(e.target.files?.[0] || null)} />
                <button type="submit" className="cm-btn cm-btn-primary">Preview &amp; Validate</button>
              </form>
              {importError && <div role="alert" style={{ color: 'var(--cm-danger)', marginTop: 10 }}>{importError}</div>}
              {importPreview && (
                <div style={{ marginTop: 14, borderTop: '1px solid var(--cm-border)', paddingTop: 12 }}>
                  <div style={{ fontSize: 13.5, marginBottom: 10 }}>Valid: <strong>{importPreview.validCount}</strong> • Rejected: <strong>{importPreview.rejectedCount}</strong> • Duplicates: <strong>{importPreview.duplicateCount}</strong></div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <select className="cm-select" value={dupPolicy} onChange={(e) => setDupPolicy(e.target.value as any)}>
                      <option value="skip">Skip duplicates</option><option value="overwrite">Overwrite duplicates</option><option value="reject">Reject on duplicates</option>
                    </select>
                    <button type="button" className="cm-btn cm-btn-primary" disabled={importPreview.validCount === 0} onClick={handleConfirmImport}>Confirm Import</button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {showPptx && (
          <div role="dialog" aria-modal="true" style={{ position: 'fixed', inset: 0, background: 'rgba(18,19,43,0.65)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16, zIndex: 50 }}>
            <div className="cm-card" style={{ width: '100%', maxWidth: 700, maxHeight: '90vh', overflowY: 'auto' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 12 }}>
                <h2 style={{ fontSize: 22 }}>Generate Editable PowerPoint (.pptx)</h2>
                <button type="button" className="cm-btn" onClick={() => setShowPptx(false)}><X size={16} /></button>
              </div>
              {aiStatus && !aiStatus.aiAvailable && (
                <div className="cm-note" style={{ marginBottom: 12 }}>AI provider credentials unavailable (ANTHROPIC_API_KEY not set). Live AI generation is disabled.</div>
              )}
              <form onSubmit={handleQueuePptx} style={{ display: 'grid', gap: 10 }}>
                <select className="cm-select" value={pptxScopeType} onChange={(e) => { const v = e.target.value as any; setPptxScopeType(v); setPptxScopeId(v === 'department' ? overview?.departments[0]?.id ?? null : v === 'class' ? overview?.classes[0]?.id ?? null : null); }}>
                  {user.role === 'admin' && <option value="university">University-Wide</option>}
                  {(user.role === 'admin' || user.role === 'department_head') && <option value="department">Department</option>}
                  <option value="class">Class</option>
                </select>
                {pptxScopeType !== 'university' && (
                  <select className="cm-select" value={pptxScopeId ?? ''} onChange={(e) => setPptxScopeId(Number(e.target.value))}>
                    {pptxScopeType === 'department' ? overview?.departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>) : overview?.classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                )}
                <input className="cm-input" value={pptxPurpose} onChange={(e) => setPptxPurpose(e.target.value)} required />
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  <input type="number" min={4} max={14} className="cm-input" value={pptxSlides} onChange={(e) => setPptxSlides(Number(e.target.value))} />
                  <select className="cm-select" value={pptxTheme} onChange={(e) => setPptxTheme(e.target.value as any)}><option value="light">Light Theme</option><option value="dark">Dark Theme</option></select>
                </div>
                {user.policies.canViewE && <label style={{ fontSize: 13 }}><input type="checkbox" checked={pptxIncludeE} onChange={(e) => setPptxIncludeE(e.target.checked)} /> Include experimental E section</label>}
                <button type="submit" className="cm-btn cm-btn-primary" disabled={pptxBusy || !aiStatus?.aiAvailable}>
                  {pptxBusy ? 'Generating…' : 'Generate Presentation'}
                </button>
              </form>
              {pptxError && <div role="alert" style={{ color: 'var(--cm-danger)', marginTop: 10 }}>{pptxError}</div>}
              <div style={{ marginTop: 14 }}>
                {pptxJobs.map((j) => (
                  <div key={j.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, padding: '8px 0', borderBottom: '1px solid var(--cm-border)', fontSize: 13 }}>
                    <div>
                      <span>#{j.id} • {j.scopeType} • <strong>{j.status}</strong> {j.modelUsed ? `(${j.modelUsed})` : ''}</span>
                      {j.errorMessage && <div style={{ fontSize: 11.5, color: 'var(--cm-danger)' }}>{j.errorMessage}</div>}
                    </div>
                    {j.status === 'completed' && <button type="button" className="cm-btn" onClick={() => cmDownload(`/presentations/jobs/${j.id}/download`, token, `consciousness_map_job${j.id}.pptx`)}><Download size={14} /> .pptx</button>}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

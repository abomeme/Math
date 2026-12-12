import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getFirestore,
  increment,
  initializeFirestore,
  limit,
  onSnapshot,
  persistentLocalCache,
  persistentMultipleTabManager,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Firestore,
  type Timestamp,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);

let firestoreInstance: Firestore;
try {
  firestoreInstance = initializeFirestore(
    app,
    {
      localCache: persistentLocalCache({
        tabManager: persistentMultipleTabManager(),
      }),
    },
    firebaseConfig.firestoreDatabaseId
  );
} catch {
  firestoreInstance = getFirestore(app, firebaseConfig.firestoreDatabaseId);
}

export const db = firestoreInstance;
export const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();

export const TEACHER_EMAIL = 'mf39343934@gmail.com';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// Startup connectivity validation per Firebase skill guidelines
async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (
      error instanceof Error &&
      error.message.includes('the client is offline')
    ) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

export type StageId = 'primary' | 'intermediate' | 'secondary' | 'university';
export type LessonIconKey =
  | 'castle'
  | 'calculator'
  | 'book'
  | 'compass'
  | 'cpu'
  | 'sparkles';

export interface CloudLessonRecord {
  id: string;
  stageId: StageId;
  gradeId: string;
  title: string;
  description: string;
  content: string;
  iconKey: LessonIconKey;
  isPublished: boolean;
  authorUid: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface CreateLessonPayload {
  stageId: StageId;
  gradeId: string;
  title: string;
  description: string;
  content: string;
  iconKey: LessonIconKey;
}

export async function signInTeacherWithGoogle(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function signOutTeacher(): Promise<void> {
  await signOut(auth);
}

export function isAuthorizedTeacher(user: User | null): boolean {
  if (!user || !user.emailVerified) return false;
  return user.email === TEACHER_EMAIL;
}

// Subscribe to published lessons across all grades (cached offline by Firestore + localStorage mirror)
const LESSONS_CACHE_KEY = 'sudan_math_academy_cloud_lessons_v1';

export function readCachedCloudLessons(): CloudLessonRecord[] {
  try {
    const raw = localStorage.getItem(LESSONS_CACHE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function subscribePublishedLessons(
  onUpdate: (lessons: CloudLessonRecord[]) => void,
  onError?: (err: Error) => void
): () => void {
  const path = 'lessons';
  const q = query(
    collection(db, path),
    where('isPublished', '==', true),
    limit(100)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const list: CloudLessonRecord[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          stageId: data.stageId as StageId,
          gradeId: String(data.gradeId || ''),
          title: String(data.title || ''),
          description: String(data.description || ''),
          content: String(data.content || ''),
          iconKey: (data.iconKey as LessonIconKey) || 'book',
          isPublished: Boolean(data.isPublished),
          authorUid: String(data.authorUid || ''),
          createdAt: data.createdAt ?? null,
          updatedAt: data.updatedAt ?? null,
        };
      });
      list.sort((a, b) => {
        const ta = a.createdAt?.toMillis?.() ?? 0;
        const tb = b.createdAt?.toMillis?.() ?? 0;
        return tb - ta;
      });
      try {
        localStorage.setItem(
          LESSONS_CACHE_KEY,
          JSON.stringify(
            list.map((item) => ({
              ...item,
              createdAt: null,
              updatedAt: null,
            }))
          )
        );
      } catch {
        // Ignore storage quota errors
      }
      onUpdate(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) {
          onError(wrapped);
        }
      }
    }
  );
}

// Create a lesson adhering strictly to firebase-blueprint.json boundaries
export async function createCloudLesson(
  payload: CreateLessonPayload
): Promise<string> {
  const uid = auth.currentUser?.uid;
  if (!uid) {
    throw new Error('يجب تسجيل دخول المعلم أولاً قبل نشر الدرس سحابياً.');
  }

  const lessonId = `lsn_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const sanitized = {
    stageId: payload.stageId,
    gradeId: payload.gradeId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40),
    title: payload.title.trim().slice(0, 120),
    description: payload.description.trim().slice(0, 400),
    content: payload.content.trim().slice(0, 12000),
    iconKey: payload.iconKey,
    isPublished: true,
    authorUid: uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (sanitized.title.length < 2) {
    throw new Error('عنوان الدرس يجب أن يكون حرفين على الأقل.');
  }
  if (sanitized.description.length < 4) {
    throw new Error('وصف الدرس يجب أن يكون 4 أحرف على الأقل.');
  }
  if (sanitized.content.length < 10) {
    throw new Error('محتوى الدرس يجب أن يكون 10 أحرف على الأقل.');
  }

  const path = `lessons/${lessonId}`;
  try {
    await setDoc(doc(db, 'lessons', lessonId), sanitized);
    return lessonId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteCloudLesson(lessonId: string): Promise<void> {
  const safeId = lessonId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
  const path = `lessons/${safeId}`;
  try {
    await deleteDoc(doc(db, 'lessons', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Anonymous Presence Tracking ---
const SESSION_KEY = 'sudan_math_academy_session_id';

export function getAnonymousSessionId(): string {
  try {
    const existing = sessionStorage.getItem(SESSION_KEY);
    if (existing && /^stu_[a-zA-Z0-9_-]{10,36}$/.test(existing)) {
      return existing;
    }
    const randomPart =
      Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
    const created = `stu_${randomPart}`.slice(0, 32);
    sessionStorage.setItem(SESSION_KEY, created);
    return created;
  } catch {
    return `stu_${Date.now().toString(36)}fallback`;
  }
}

export type PresenceStage =
  | 'home'
  | 'primary'
  | 'intermediate'
  | 'secondary'
  | 'university'
  | 'lesson';

export async function sendPresenceHeartbeat(
  stageId: PresenceStage,
  isOnline = true
): Promise<void> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return;
  const sessionId = getAnonymousSessionId();
  const ref = doc(db, 'presence', sessionId);
  try {
    await setDoc(
      ref,
      {
        sessionId,
        stageId,
        isOnline,
        lastActive: serverTimestamp(),
      },
      { merge: false }
    );
  } catch (error) {
    // Presence is non-blocking telemetry; log structured context safely without crashing UI
    console.warn('Presence heartbeat skipped:', error instanceof Error ? error.message : String(error));
  }
}

export function subscribeActiveStudentsCount(
  onCount: (count: number) => void
): () => void {
  const path = 'presence';
  const q = query(
    collection(db, path),
    where('isOnline', '==', true),
    limit(200)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const now = Date.now();
      const activeThresholdMs = 3 * 60 * 1000; // Active within last 3 minutes
      let activeCount = 0;
      snapshot.docs.forEach((d) => {
        const data = d.data();
        const ts = data.lastActive as Timestamp | null | undefined;
        if (!ts) {
          // Local pending serverTimestamp counts as active right now
          activeCount += 1;
        } else if (now - ts.toMillis() <= activeThresholdMs) {
          activeCount += 1;
        }
      });
      onCount(Math.max(1, activeCount));
    },
    (error) => {
      console.warn('Presence listener warning:', error.message);
    }
  );
}

// --- Singleton App Install Counter (/stats/academy) ---
const INSTALL_RECORDED_KEY = 'sudan_math_academy_install_recorded_v1';

export function subscribeInstallCount(
  onCount: (count: number) => void
): () => void {
  const ref = doc(db, 'stats', 'academy');
  return onSnapshot(
    ref,
    (snap) => {
      if (snap.exists()) {
        const val = Number(snap.data().installCount ?? 0);
        onCount(Number.isFinite(val) ? val : 0);
      } else {
        onCount(0);
      }
    },
    (error) => {
      console.warn('Install counter listener warning:', error.message);
    }
  );
}

export async function recordAppInstall(): Promise<void> {
  try {
    if (localStorage.getItem(INSTALL_RECORDED_KEY) === '1') {
      return;
    }
  } catch {
    // continue
  }

  const ref = doc(db, 'stats', 'academy');
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        installCount: 1,
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        installCount: increment(1),
        updatedAt: serverTimestamp(),
      });
    }
    try {
      localStorage.setItem(INSTALL_RECORDED_KEY, '1');
    } catch {
      // ignore
    }
  } catch (error) {
    console.warn('Failed to record install count:', error instanceof Error ? error.message : String(error));
  }
}

// --- Student Leaderboard (/leaderboard/{studentId}) ---
export type LeaderboardMedalTier =
  | 'none'
  | 'bronze'
  | 'silver'
  | 'gold'
  | 'diamond'
  | 'crown';

export interface LeaderboardRecord {
  studentId: string;
  studentName: string;
  totalScore: number; // 0..100
  passedExams: number; // 0..20
  completedLessons: number; // 0..200
  averagePercent: number; // 0..100
  medalTier: LeaderboardMedalTier;
  updatedAt?: Timestamp | null;
}

const PERSISTENT_STUDENT_ID_KEY = 'sudan_math_academy_student_uid_v1';
const LEADERBOARD_CACHE_KEY = 'sudan_math_academy_leaderboard_cache_v1';

export function getPersistentStudentId(): string {
  try {
    const existing = localStorage.getItem(PERSISTENT_STUDENT_ID_KEY);
    if (existing && /^stu_[a-zA-Z0-9_-]{10,36}$/.test(existing)) {
      return existing;
    }
    const randomPart =
      Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
    const created = `stu_${randomPart}`.slice(0, 32);
    localStorage.setItem(PERSISTENT_STUDENT_ID_KEY, created);
    return created;
  } catch {
    return getAnonymousSessionId();
  }
}

export function readCachedLeaderboard(): LeaderboardRecord[] {
  try {
    const raw = localStorage.getItem(LEADERBOARD_CACHE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function syncStudentLeaderboardEntry(params: {
  studentName: string;
  totalScore: number;
  passedExams: number;
  completedLessons: number;
  averagePercent: number;
  medalTier: LeaderboardMedalTier;
}): Promise<void> {
  const cleanName = params.studentName.trim().slice(0, 40);
  if (cleanName.length < 2) return;
  if (typeof navigator !== 'undefined' && !navigator.onLine) return;

  const studentId = getPersistentStudentId();
  const payload = {
    studentId,
    studentName: cleanName,
    totalScore: Math.max(0, Math.min(100, Math.round(params.totalScore))),
    passedExams: Math.max(0, Math.min(20, Math.round(params.passedExams))),
    completedLessons: Math.max(
      0,
      Math.min(200, Math.round(params.completedLessons))
    ),
    averagePercent: Math.max(
      0,
      Math.min(100, Math.round(params.averagePercent))
    ),
    medalTier: params.medalTier,
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'leaderboard', studentId), payload);
  } catch (error) {
    console.warn(
      'Leaderboard sync skipped:',
      error instanceof Error ? error.message : String(error)
    );
  }
}

export function subscribeLeaderboard(
  onUpdate: (entries: LeaderboardRecord[]) => void,
  onError?: (err: Error) => void
): () => void {
  const path = 'leaderboard';
  const q = query(
    collection(db, path),
    where('totalScore', '>=', 0),
    limit(50)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const list: LeaderboardRecord[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          studentId: String(data.studentId || d.id),
          studentName: String(data.studentName || 'طالب'),
          totalScore: Number(data.totalScore ?? 0),
          passedExams: Number(data.passedExams ?? 0),
          completedLessons: Number(data.completedLessons ?? 0),
          averagePercent: Number(data.averagePercent ?? 0),
          medalTier:
            (data.medalTier as LeaderboardMedalTier) || 'none',
          updatedAt: data.updatedAt ?? null,
        };
      });
      list.sort((a, b) => {
        if (b.totalScore !== a.totalScore) return b.totalScore - a.totalScore;
        if (b.passedExams !== a.passedExams)
          return b.passedExams - a.passedExams;
        return b.averagePercent - a.averagePercent;
      });
      try {
        localStorage.setItem(
          LEADERBOARD_CACHE_KEY,
          JSON.stringify(list.map((item) => ({ ...item, updatedAt: null })))
        );
      } catch {
        // ignore storage quota errors
      }
      onUpdate(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) {
          onError(wrapped);
        }
      }
    }
  );
}

// --- Parent Follow-Up Student Report (/studentReports/{studentId}) ---
export interface StudentReportRecord {
  studentId: string;
  studentName: string;
  totalScore: number; // 0..100
  passedExams: number; // 0..20
  attemptedExams: number; // 0..20
  totalAttempts: number; // 0..5000
  completedLessons: number; // 0..200
  averagePercent: number; // 0..100
  overallPercent: number; // 0..100
  medalTier: LeaderboardMedalTier;
  examScoresCode: string; // 20 chars: '-' or '0'..'5'
  updatedAt?: Timestamp | null;
}

export function isValidStudentReportId(id: string): boolean {
  return /^stu_[a-zA-Z0-9_-]{10,36}$/.test(id);
}

export function encodeExamScoresCode(
  levels: Record<number, { bestScore: number; attempts: number }>
): string {
  let code = '';
  for (let i = 1; i <= 20; i++) {
    const rec = levels[i];
    if (rec && rec.attempts > 0) {
      const clamped = Math.max(0, Math.min(5, Math.round(rec.bestScore)));
      code += String(clamped);
    } else {
      code += '-';
    }
  }
  return code;
}

export function decodeExamScoresCode(
  examScoresCode: string
): Array<number | null> {
  const safe =
    typeof examScoresCode === 'string' && /^[0-5-]{20}$/.test(examScoresCode)
      ? examScoresCode
      : '--------------------';
  return safe.split('').map((ch) => (ch === '-' ? null : Number(ch)));
}

export async function syncStudentReport(params: {
  studentName: string;
  totalScore: number;
  passedExams: number;
  attemptedExams: number;
  totalAttempts: number;
  completedLessons: number;
  averagePercent: number;
  overallPercent: number;
  medalTier: LeaderboardMedalTier;
  examScoresCode: string;
}): Promise<boolean> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return false;

  const studentId = getPersistentStudentId();
  if (!isValidStudentReportId(studentId)) return false;

  const trimmedName = params.studentName.trim().slice(0, 40);
  const safeName = trimmedName.length >= 2 ? trimmedName : 'طالب الأكاديمية';
  const safeCode = /^[0-5-]{20}$/.test(params.examScoresCode)
    ? params.examScoresCode
    : '--------------------';

  const payload = {
    studentId,
    studentName: safeName,
    totalScore: Math.max(0, Math.min(100, Math.round(params.totalScore))),
    passedExams: Math.max(0, Math.min(20, Math.round(params.passedExams))),
    attemptedExams: Math.max(0, Math.min(20, Math.round(params.attemptedExams))),
    totalAttempts: Math.max(0, Math.min(5000, Math.round(params.totalAttempts))),
    completedLessons: Math.max(
      0,
      Math.min(200, Math.round(params.completedLessons))
    ),
    averagePercent: Math.max(
      0,
      Math.min(100, Math.round(params.averagePercent))
    ),
    overallPercent: Math.max(
      0,
      Math.min(100, Math.round(params.overallPercent))
    ),
    medalTier: params.medalTier,
    examScoresCode: safeCode,
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'studentReports', studentId), payload);
    return true;
  } catch (error) {
    console.warn(
      'Student report sync skipped:',
      error instanceof Error ? error.message : String(error)
    );
    return false;
  }
}

export async function fetchStudentReport(
  studentId: string
): Promise<StudentReportRecord | null> {
  if (!isValidStudentReportId(studentId)) return null;

  const reportPath = `studentReports/${studentId}`;
  try {
    const reportSnap = await getDoc(doc(db, 'studentReports', studentId));
    if (reportSnap.exists()) {
      const data = reportSnap.data();
      return {
        studentId: String(data.studentId || reportSnap.id),
        studentName: String(data.studentName || 'طالب الأكاديمية'),
        totalScore: Number(data.totalScore ?? 0),
        passedExams: Number(data.passedExams ?? 0),
        attemptedExams: Number(data.attemptedExams ?? 0),
        totalAttempts: Number(data.totalAttempts ?? 0),
        completedLessons: Number(data.completedLessons ?? 0),
        averagePercent: Number(data.averagePercent ?? 0),
        overallPercent: Number(data.overallPercent ?? 0),
        medalTier: (data.medalTier as LeaderboardMedalTier) || 'none',
        examScoresCode:
          typeof data.examScoresCode === 'string' &&
          /^[0-5-]{20}$/.test(data.examScoresCode)
            ? data.examScoresCode
            : '--------------------',
        updatedAt: data.updatedAt ?? null,
      };
    }

    // Fallback to leaderboard entry if the student synced leaderboard earlier
    const lbSnap = await getDoc(doc(db, 'leaderboard', studentId));
    if (lbSnap.exists()) {
      const data = lbSnap.data();
      const passedExams = Number(data.passedExams ?? 0);
      return {
        studentId: String(data.studentId || lbSnap.id),
        studentName: String(data.studentName || 'طالب الأكاديمية'),
        totalScore: Number(data.totalScore ?? 0),
        passedExams,
        attemptedExams: passedExams,
        totalAttempts: passedExams,
        completedLessons: Number(data.completedLessons ?? 0),
        averagePercent: Number(data.averagePercent ?? 0),
        overallPercent: Math.round((passedExams / 20) * 100),
        medalTier: (data.medalTier as LeaderboardMedalTier) || 'none',
        examScoresCode: '--------------------',
        updatedAt: data.updatedAt ?? null,
      };
    }

    return null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, reportPath);
  }
}

// --- Teacher Voice Clips Studio (/voiceClips/{clipId}) ---
export const TEACHER_DISPLAY_NAME = 'مجتبى فتح الرحمن العوض';

export type VoiceClipId =
  | 'home_welcome'
  | 'demo_intro'
  | 'demo_gate_2'
  | 'demo_gate_3'
  | 'demo_gate_5'
  | 'demo_gate_7'
  | 'demo_outro'
  | 'secret_2'
  | 'secret_5'
  | 'secret_3'
  | 'secret_7'
  | 'guard_2'
  | 'guard_5'
  | 'guard_3'
  | 'guard_7'
  | 'alarm_wrong'
  | 'praise_correct'
  | 'verdict_prime'
  | 'verdict_composite'
  | 'special_one'
  | 'special_two'
  | 'final_question'
  | 'quiz_pass'
  | 'royal_victory';

export interface VoiceClipRecord {
  clipId: VoiceClipId;
  teacherName: string;
  audioDataUrl: string;
  source: 'cloud' | 'local';
}

export type VoiceClipsMap = Partial<Record<VoiceClipId, VoiceClipRecord>>;

const LOCAL_VOICE_CLIPS_KEY = 'sudan_math_academy_teacher_voice_clips_v1';

export function readLocalVoiceClips(): VoiceClipsMap {
  try {
    const raw = localStorage.getItem(LOCAL_VOICE_CLIPS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as VoiceClipsMap;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function saveLocalVoiceClip(
  clipId: VoiceClipId,
  audioDataUrl: string,
  source: 'cloud' | 'local' = 'local'
): VoiceClipsMap {
  const current = readLocalVoiceClips();
  const next: VoiceClipsMap = {
    ...current,
    [clipId]: {
      clipId,
      teacherName: TEACHER_DISPLAY_NAME,
      audioDataUrl,
      source,
    },
  };
  try {
    localStorage.setItem(LOCAL_VOICE_CLIPS_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota errors
  }
  return next;
}

export function removeLocalVoiceClip(clipId: VoiceClipId): VoiceClipsMap {
  const current = readLocalVoiceClips();
  const next: VoiceClipsMap = { ...current };
  delete next[clipId];
  try {
    localStorage.setItem(LOCAL_VOICE_CLIPS_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

export function subscribeVoiceClips(
  onUpdate: (clips: VoiceClipsMap) => void
): () => void {
  const path = 'voiceClips';
  const q = query(collection(db, path), limit(30));
  return onSnapshot(
    q,
    (snapshot) => {
      const cloudMap: VoiceClipsMap = {};
      snapshot.docs.forEach((d) => {
        const data = d.data();
        const cid = String(data.clipId || d.id) as VoiceClipId;
        const url = String(data.audioDataUrl || '');
        if (url.startsWith('data:audio/')) {
          cloudMap[cid] = {
            clipId: cid,
            teacherName: String(data.teacherName || TEACHER_DISPLAY_NAME),
            audioDataUrl: url,
            source: 'cloud',
          };
        }
      });
      // Merge with local clips (cloud takes priority when synced, local fills unsynced drafts)
      const localMap = readLocalVoiceClips();
      const merged: VoiceClipsMap = { ...localMap, ...cloudMap };
      try {
        localStorage.setItem(LOCAL_VOICE_CLIPS_KEY, JSON.stringify(merged));
      } catch {
        // ignore quota errors
      }
      onUpdate(merged);
    },
    (error) => {
      console.warn('Voice clips listener warning:', error.message);
    }
  );
}

export async function saveVoiceClipToCloud(
  clipId: VoiceClipId,
  audioDataUrl: string
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) {
    throw new Error(
      'تم حفظ الصوت محلياً على جهازك. سجّل دخولك بحساب Google للمعلم لنشر صوتك لجميع الطلاب سحابياً.'
    );
  }
  if (audioDataUrl.length > 600000) {
    throw new Error(
      'حجم التسجيل الصوتي كبير قليلاً. يرجى تسجيل مقطع لا يتجاوز 60 ثانية.'
    );
  }
  const path = `voiceClips/${clipId}`;
  try {
    await setDoc(doc(db, 'voiceClips', clipId), {
      clipId,
      teacherName: TEACHER_DISPLAY_NAME,
      audioDataUrl,
      authorUid: uid,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteVoiceClipFromCloud(
  clipId: VoiceClipId
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  const path = `voiceClips/${clipId}`;
  try {
    await deleteDoc(doc(db, 'voiceClips', clipId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

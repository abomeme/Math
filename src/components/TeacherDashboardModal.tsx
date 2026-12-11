import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Download,
  Lock,
  LogIn,
  LogOut,
  Mic,
  PlusCircle,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  createCloudLesson,
  deleteCloudLesson,
  isAuthorizedTeacher,
  signInTeacherWithGoogle,
  signOutTeacher,
  TEACHER_DISPLAY_NAME,
  TEACHER_EMAIL,
  type CloudLessonRecord,
  type LessonIconKey,
  type StageId,
  type VoiceClipsMap,
} from '../firebase';
import { CURRICULUM_STAGES, getStageById } from '../data/curriculum';
import { TeacherVoiceStudio } from './TeacherVoiceStudio';

const TEACHER_PIN = '1234';

export type TeacherModalTab = 'lessons' | 'voice';

interface TeacherDashboardModalProps {
  open: boolean;
  initialTab?: TeacherModalTab;
  onClose: () => void;
  firebaseUser: User | null;
  cloudLessons: CloudLessonRecord[];
  voiceClips: VoiceClipsMap;
  onVoiceClipsChange: (next: VoiceClipsMap) => void;
  activeStudentsCount: number;
  installCount: number;
}

export const TeacherDashboardModal: React.FC<TeacherDashboardModalProps> = ({
  open,
  initialTab = 'lessons',
  onClose,
  firebaseUser,
  cloudLessons,
  voiceClips,
  onVoiceClipsChange,
  activeStudentsCount,
  installCount,
}) => {
  const [pinInput, setPinInput] = useState('');
  const [unlocked, setUnlocked] = useState(false);
  const [pinError, setPinError] = useState('');
  const [activeTab, setActiveTab] = useState<TeacherModalTab>(initialTab);

  useEffect(() => {
    if (open) {
      setActiveTab(initialTab);
    }
  }, [open, initialTab]);

  const [stageId, setStageId] = useState<StageId>('primary');
  const [gradeId, setGradeId] = useState<string>('primary-4');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [content, setContent] = useState('');
  const [iconKey, setIconKey] = useState<LessonIconKey>('book');

  const [submitting, setSubmitting] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  if (!open) return null;

  const selectedStage = getStageById(stageId);
  const teacherVerified = isAuthorizedTeacher(firebaseUser);
  const isUnlocked = unlocked || teacherVerified;

  const handleStageChange = (newStage: StageId) => {
    setStageId(newStage);
    const stage = getStageById(newStage);
    if (stage.grades[0]) {
      setGradeId(stage.grades[0].id);
    }
  };

  const handlePinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (pinInput.trim() === TEACHER_PIN) {
      setUnlocked(true);
      setPinError('');
    } else {
      setPinError('الرقم السري غير صحيح. جرب الرقم السري الخاص بالمعلم (1234).');
    }
  };

  const handleGoogleSignIn = async () => {
    setAuthLoading(true);
    setStatusMessage(null);
    try {
      await signInTeacherWithGoogle();
    } catch (err) {
      setStatusMessage({
        type: 'error',
        text:
          err instanceof Error
            ? `تعذر تسجيل الدخول: ${err.message}`
            : 'تعذر تسجيل الدخول عبر Google.',
      });
    } finally {
      setAuthLoading(false);
    }
  };

  const handlePublishLesson = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMessage(null);

    if (!teacherVerified) {
      setStatusMessage({
        type: 'error',
        text: `للنشر السحابي المباشر في Firebase، يرجى أولاً تسجيل الدخول بحساب المعلم المعتمد (${TEACHER_EMAIL}).`,
      });
      return;
    }

    setSubmitting(true);
    try {
      await createCloudLesson({
        stageId,
        gradeId,
        title,
        description,
        content,
        iconKey,
      });
      setTitle('');
      setDescription('');
      setContent('');
      setStatusMessage({
        type: 'success',
        text: 'تم نشر الدرس بنجاح في Firebase وسيظهر لجميع الطلاب فوراً!',
      });
    } catch (err) {
      setStatusMessage({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'حدث خطأ أثناء حفظ الدرس في قاعدة البيانات.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteLesson = async (lessonId: string) => {
    if (!teacherVerified) return;
    try {
      await deleteCloudLesson(lessonId);
      setStatusMessage({
        type: 'success',
        text: 'تم حذف الدرس من قاعدة البيانات.',
      });
    } catch (err) {
      setStatusMessage({
        type: 'error',
        text:
          err instanceof Error ? err.message : 'تعذر حذف الدرس حالياً.',
      });
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-3 sm:p-5 backdrop-blur-xs">
      <div className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl">
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 sm:px-6">
          <div>
            <h2 className="text-lg font-extrabold text-slate-900 sm:text-xl">
              لوحة تحكم الأستاذ: {TEACHER_DISPLAY_NAME}
            </h2>
            <p className="text-xs text-slate-500">
              إدارة الدروس السحابية واستوديو الصوت المرتبط بـ Firebase Firestore
            </p>
          </div>
          <button
            type="button"
            aria-label="إغلاق لوحة المعلم"
            onClick={onClose}
            className="flex min-h-[42px] min-w-[42px] items-center justify-center rounded-xl text-slate-500 transition hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6">
          {!isUnlocked ? (
            <form
              onSubmit={handlePinSubmit}
              className="mx-auto max-w-sm py-8 text-center"
            >
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-sky-100 text-sky-700">
                <Lock className="h-7 w-7" />
              </div>
              <h3 className="mt-4 text-xl font-extrabold text-slate-900">
                أدخل الرقم السري للمعلم
              </h3>
              <p className="mt-1.5 text-sm text-slate-600">
                هذه اللوحة مخصصة للمعلم لإضافة دروس جديدة ومتابعة إحصائيات
                الطلاب المباشرة.
              </p>

              <input
                type="password"
                inputMode="numeric"
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value)}
                placeholder="الرقم السري (1234)"
                autoFocus
                className="mt-5 min-h-[48px] w-full rounded-xl border border-slate-300 bg-slate-50 px-4 text-center text-xl font-extrabold tracking-widest text-slate-900 focus:border-sky-600 focus:bg-white"
              />

              {pinError && (
                <p className="mt-2.5 text-xs font-bold text-rose-700">
                  {pinError}
                </p>
              )}

              <button
                type="submit"
                className="mt-4 min-h-[48px] w-full rounded-xl bg-sky-700 py-3 text-sm font-bold text-white transition hover:bg-sky-800"
              >
                فتح لوحة المعلم
              </button>
            </form>
          ) : (
            <div className="space-y-5">
              {/* Live Telemetry Counters (shown on Lessons tab so Voice Studio opens immediately at top) */}
              {activeTab === 'lessons' && (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4">
                    <div className="flex items-center justify-between text-xs font-bold text-emerald-800">
                      <span>الطلاب المتواجدون الآن</span>
                      <Users className="h-4 w-4" />
                    </div>
                    <p className="mt-2 text-2xl font-extrabold text-emerald-950 tabular-nums">
                      {activeStudentsCount}
                    </p>
                    <p className="mt-0.5 text-[11px] text-emerald-800">
                      عداد مباشر عبر Firestore
                    </p>
                  </div>

                  <div className="rounded-2xl border border-sky-200 bg-sky-50/70 p-4">
                    <div className="flex items-center justify-between text-xs font-bold text-sky-800">
                      <span>مرات تثبيت التطبيق</span>
                      <Download className="h-4 w-4" />
                    </div>
                    <p className="mt-2 text-2xl font-extrabold text-sky-950 tabular-nums">
                      {installCount}
                    </p>
                    <p className="mt-0.5 text-[11px] text-sky-800">
                      تثبيت PWA على الهواتف
                    </p>
                  </div>

                  <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4">
                    <div className="flex items-center justify-between text-xs font-bold text-amber-800">
                      <span>الدروس السحابية المنشورة</span>
                      <PlusCircle className="h-4 w-4" />
                    </div>
                    <p className="mt-2 text-2xl font-extrabold text-amber-950 tabular-nums">
                      {cloudLessons.length}
                    </p>
                    <p className="mt-0.5 text-[11px] text-amber-800">
                      تصل لجميع الطلاب فورياً
                    </p>
                  </div>
                </div>
              )}

              {/* Firebase Auth Verification Strip */}
              <div className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:flex-row sm:items-center">
                <div>
                  <p className="text-xs font-bold text-slate-700">
                    {teacherVerified
                      ? `متصل بحساب المعلم المعتمد: ${firebaseUser?.email}`
                      : 'توثيق النشر السحابي الآمن (Firebase Auth)'}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {teacherVerified
                      ? 'يمكنك إضافة وحذف الدروس لتظهر فوراً لجميع الطلاب.'
                      : `سجّل الدخول بحساب Google (${TEACHER_EMAIL}) لحماية قاعدة البيانات والسماح بالنشر الفوري.`}
                  </p>
                </div>

                {firebaseUser ? (
                  <button
                    type="button"
                    onClick={() => void signOutTeacher()}
                    className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-100 whitespace-nowrap shrink-0"
                  >
                    <LogOut className="h-4 w-4" />
                    <span>تسجيل خروج</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={authLoading}
                    onClick={() => void handleGoogleSignIn()}
                    className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl bg-sky-700 px-4 py-2 text-xs font-bold text-white transition hover:bg-sky-800 disabled:opacity-60 whitespace-nowrap shrink-0"
                  >
                    <LogIn className="h-4 w-4" />
                    <span>
                      {authLoading
                        ? 'جارٍ الدخول...'
                        : 'تسجيل دخول المعلم بـ Google'}
                    </span>
                  </button>
                )}
              </div>

              {/* Teacher Dashboard Tabs: Lessons vs Voice Studio */}
              <div
                role="tablist"
                aria-label="أقسام لوحة تحكم المعلم"
                className="grid grid-cols-2 gap-2 rounded-2xl border border-slate-200 bg-slate-100 p-1.5"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'lessons'}
                  onClick={() => setActiveTab('lessons')}
                  className={`flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-extrabold transition sm:text-sm ${
                    activeTab === 'lessons'
                      ? 'bg-sky-700 text-white shadow-xs'
                      : 'text-slate-700 hover:bg-white'
                  }`}
                >
                  <BookOpen className="h-4 w-4 shrink-0" />
                  <span>إدارة الدروس السحابية</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'voice'}
                  onClick={() => setActiveTab('voice')}
                  className={`flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-extrabold transition sm:text-sm ${
                    activeTab === 'voice'
                      ? 'bg-sky-700 text-white shadow-xs'
                      : 'text-slate-700 hover:bg-white'
                  }`}
                >
                  <Mic className="h-4 w-4 shrink-0" />
                  <span>استوديو صوت أ. مجتبى</span>
                </button>
              </div>

              {activeTab === 'voice' ? (
                <TeacherVoiceStudio
                  teacherVerified={teacherVerified}
                  voiceClips={voiceClips}
                  onVoiceClipsChange={onVoiceClipsChange}
                />
              ) : (
                <>
              {/* Add Lesson Form */}
              <form
                onSubmit={(e) => void handlePublishLesson(e)}
                className="space-y-4 rounded-2xl border border-slate-200 p-4 sm:p-5"
              >
                <h3 className="text-base font-extrabold text-slate-900">
                  إضافة درس تفاعلي جديد
                </h3>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="teacher-stage"
                      className="mb-1.5 block text-xs font-bold text-slate-700"
                    >
                      المرحلة الدراسية
                    </label>
                    <select
                      id="teacher-stage"
                      value={stageId}
                      onChange={(e) =>
                        handleStageChange(e.target.value as StageId)
                      }
                      className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-900"
                    >
                      {CURRICULUM_STAGES.map((st) => (
                        <option key={st.id} value={st.id}>
                          {st.title}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="teacher-grade"
                      className="mb-1.5 block text-xs font-bold text-slate-700"
                    >
                      الصف أو المستوى
                    </label>
                    <select
                      id="teacher-grade"
                      value={gradeId}
                      onChange={(e) => setGradeId(e.target.value)}
                      className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-900"
                    >
                      {selectedStage.grades.map((g) => (
                        <option key={g.id} value={g.id}>
                          {g.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div className="sm:col-span-2">
                    <label
                      htmlFor="teacher-title"
                      className="mb-1.5 block text-xs font-bold text-slate-700"
                    >
                      عنوان الدرس (حد أقصى 120 حرفاً)
                    </label>
                    <input
                      id="teacher-title"
                      type="text"
                      required
                      minLength={2}
                      maxLength={120}
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="مثال: الكسور المتكافئة وتبسيطها"
                      className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-semibold text-slate-900"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="teacher-icon"
                      className="mb-1.5 block text-xs font-bold text-slate-700"
                    >
                      رمز الدرس
                    </label>
                    <select
                      id="teacher-icon"
                      value={iconKey}
                      onChange={(e) =>
                        setIconKey(e.target.value as LessonIconKey)
                      }
                      className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-900"
                    >
                      <option value="book">كتاب دراسي</option>
                      <option value="calculator">آلة وحساب</option>
                      <option value="compass">هندسة وأشكال</option>
                      <option value="castle">تحدي وقلعة</option>
                      <option value="cpu">مهارات الحاسوب</option>
                      <option value="sparkles">مراجعة وتدريب</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="teacher-desc"
                    className="mb-1.5 block text-xs font-bold text-slate-700"
                  >
                    وصف مختصر يظهر في قائمة الصف
                  </label>
                  <input
                    id="teacher-desc"
                    type="text"
                    required
                    minLength={4}
                    maxLength={400}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="شرح مبسط وأمثلة محلولة من المنهج السوداني..."
                    className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-semibold text-slate-900"
                  />
                </div>

                <div>
                  <label
                    htmlFor="teacher-content"
                    className="mb-1.5 block text-xs font-bold text-slate-700"
                  >
                    محتوى صفحة الدرس (الشرح، القواعد، والأمثلة)
                  </label>
                  <textarea
                    id="teacher-content"
                    required
                    minLength={10}
                    maxLength={12000}
                    rows={5}
                    value={content}
                    onChange={(e) => setContent(e.target.value)}
                    placeholder="اكتب شرح الدرس فقرة تلو الأخرى مع أمثلة وتمارين للطالب..."
                    className="w-full rounded-xl border border-slate-300 bg-white p-3.5 text-sm leading-relaxed text-slate-900"
                  />
                </div>

                {statusMessage && (
                  <div
                    className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-xs font-bold ${
                      statusMessage.type === 'success'
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                        : 'border-rose-200 bg-rose-50 text-rose-900'
                    }`}
                  >
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    <span>{statusMessage.text}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-sky-700 px-6 py-3 text-sm font-bold text-white transition hover:bg-sky-800 disabled:opacity-60"
                >
                  <PlusCircle className="h-4 w-4" />
                  <span>
                    {submitting
                      ? 'جارٍ النشر الفوري...'
                      : 'نشر الدرس الآن ليظهر لجميع الطلاب'}
                  </span>
                </button>
              </form>

              {/* Published Cloud Lessons Management */}
              {cloudLessons.length > 0 && (
                <div className="space-y-3">
                  <h3 className="text-sm font-extrabold text-slate-900">
                    الدروس المضافة عبر لوحة المعلم ({cloudLessons.length})
                  </h3>
                  <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200">
                    {cloudLessons.map((lesson) => (
                      <div
                        key={lesson.id}
                        className="flex items-center justify-between gap-3 p-3.5"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-bold text-slate-900">
                            {lesson.title}
                          </p>
                          <p className="text-xs text-slate-500">
                            {getStageById(lesson.stageId).shortTitle} ·{' '}
                            {lesson.description}
                          </p>
                        </div>
                        {teacherVerified && (
                          <button
                            type="button"
                            onClick={() => void handleDeleteLesson(lesson.id)}
                            aria-label={`حذف درس ${lesson.title}`}
                            className="flex min-h-[40px] min-w-[40px] shrink-0 items-center justify-center rounded-xl text-rose-600 transition hover:bg-rose-50"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

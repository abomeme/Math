import React, { useState } from 'react';
import {
  Download,
  Lock,
  LogIn,
  LogOut,
  Mic,
  Users,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  isAuthorizedTeacher,
  signInTeacherWithGoogle,
  signOutTeacher,
  TEACHER_DISPLAY_NAME,
  TEACHER_EMAIL,
  type VoiceClipsMap,
} from '../firebase';
import { TeacherVoiceStudio } from './TeacherVoiceStudio';

const TEACHER_PIN = '1234';

interface TeacherDashboardModalProps {
  open: boolean;
  onClose: () => void;
  firebaseUser: User | null;
  voiceClips: VoiceClipsMap;
  onVoiceClipsChange: (next: VoiceClipsMap) => void;
  activeStudentsCount: number;
  installCount: number;
}

export const TeacherDashboardModal: React.FC<TeacherDashboardModalProps> = ({
  open,
  onClose,
  firebaseUser,
  voiceClips,
  onVoiceClipsChange,
  activeStudentsCount,
  installCount,
}) => {
  const [pinInput, setPinInput] = useState('');
  const [unlocked, setUnlocked] = useState(false);
  const [pinError, setPinError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  if (!open) return null;

  const teacherVerified = isAuthorizedTeacher(firebaseUser);
  const isUnlocked = unlocked || teacherVerified;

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
    setAuthError(null);
    try {
      await signInTeacherWithGoogle();
    } catch (err) {
      setAuthError(
        err instanceof Error
          ? `تعذر تسجيل الدخول: ${err.message}`
          : 'تعذر تسجيل الدخول عبر Google.'
      );
    } finally {
      setAuthLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-3 sm:p-5 backdrop-blur-xs">
      <div className="book-page-flat flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border shadow-2xl">
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-stone-300/80 bg-[#F7F1E3] px-5 py-4 sm:px-6">
          <div>
            <h2 className="book-heading text-xl font-bold text-slate-900 sm:text-2xl">
              استوديو المعلم: {TEACHER_DISPLAY_NAME}
            </h2>
            <p className="text-xs font-semibold text-stone-600">
              إدارة الصوت التفاعلي وإحصائيات لعبة تعلم الاعداد الاولية
            </p>
          </div>
          <button
            type="button"
            aria-label="إغلاق لوحة المعلم"
            onClick={onClose}
            className="flex min-h-[42px] min-w-[42px] items-center justify-center rounded-xl text-slate-600 transition hover:bg-stone-200/70"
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
              <h3 className="book-heading mt-4 text-xl font-bold text-slate-900">
                أدخل الرقم السري للمعلم
              </h3>
              <p className="mt-1.5 text-sm text-stone-600">
                هذه اللوحة مخصصة للمعلم لتسجيل صوت الشرح التفاعلي ومتابعة
                إحصائيات الطلاب المباشرة.
              </p>

              <input
                type="password"
                inputMode="numeric"
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value)}
                placeholder="الرقم السري (1234)"
                autoFocus
                className="mt-5 min-h-[48px] w-full rounded-xl border border-stone-300 bg-white px-4 text-center text-xl font-extrabold tracking-widest text-slate-900 focus:border-sky-600"
              />

              {pinError && (
                <p className="mt-2.5 text-xs font-bold text-rose-700">
                  {pinError}
                </p>
              )}

              <button
                type="submit"
                className="mt-4 min-h-[48px] w-full rounded-xl bg-sky-800 py-3 text-sm font-bold text-white transition hover:bg-sky-900"
              >
                فتح استوديو المعلم
              </button>
            </form>
          ) : (
            <div className="space-y-5">
              {/* Live Counters */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-emerald-300 bg-emerald-50/75 p-4">
                  <div className="flex items-center justify-between text-xs font-bold text-emerald-800">
                    <span>الطلاب المتواجدون الآن</span>
                    <Users className="h-4 w-4" />
                  </div>
                  <p className="mt-2 text-2xl font-extrabold text-emerald-950 tabular-nums">
                    {activeStudentsCount}
                  </p>
                </div>

                <div className="rounded-xl border border-sky-300 bg-sky-50/75 p-4">
                  <div className="flex items-center justify-between text-xs font-bold text-sky-800">
                    <span>مرات تثبيت التطبيق</span>
                    <Download className="h-4 w-4" />
                  </div>
                  <p className="mt-2 text-2xl font-extrabold text-sky-950 tabular-nums">
                    {installCount}
                  </p>
                </div>
              </div>

              {/* Firebase Auth Verification Strip */}
              <div className="flex flex-col justify-between gap-3 rounded-xl border border-stone-300 bg-[#FAF6EB] p-4 sm:flex-row sm:items-center">
                <div>
                  <p className="text-xs font-bold text-slate-800">
                    {teacherVerified
                      ? `متصل بحساب المعلم المعتمد: ${firebaseUser?.email}`
                      : 'توثيق النشر السحابي الآمن (Firebase Auth)'}
                  </p>
                  <p className="mt-0.5 text-xs text-stone-600">
                    {teacherVerified
                      ? 'يمكنك حفظ التسجيلات الصوتية لتظهر لجميع الطلاب فوراً.'
                      : `سجّل الدخول بحساب Google (${TEACHER_EMAIL}) لنشر الصوتيات لجميع الطلاب.`}
                  </p>
                  {authError && (
                    <p className="mt-1 text-xs font-bold text-rose-700">
                      {authError}
                    </p>
                  )}
                </div>

                {firebaseUser ? (
                  <button
                    type="button"
                    onClick={() => void signOutTeacher()}
                    className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-stone-300 bg-white px-4 py-2 text-xs font-bold text-slate-700 transition hover:bg-stone-100 whitespace-nowrap shrink-0"
                  >
                    <LogOut className="h-4 w-4" />
                    <span>تسجيل خروج</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={authLoading}
                    onClick={() => void handleGoogleSignIn()}
                    className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl bg-sky-800 px-4 py-2 text-xs font-bold text-white transition hover:bg-sky-900 disabled:opacity-60 whitespace-nowrap shrink-0"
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

              <div className="flex items-center gap-2 border-b border-stone-300/80 pb-2 text-sm font-extrabold text-slate-900">
                <Mic className="h-4 w-4 text-sky-800" />
                <span>استوديو صوت أ. مجتبى</span>
              </div>

              <TeacherVoiceStudio
                teacherVerified={teacherVerified}
                voiceClips={voiceClips}
                onVoiceClipsChange={onVoiceClipsChange}
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

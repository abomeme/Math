import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  Check,
  Edit3,
  Shield,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  computeOverallPercent,
  getHeroAvatarById,
  type KidRewardProfile,
  type StudentProgressState,
} from '../utils/studentStorage';
import type { VoiceClipsMap } from '../firebase';
import { soundEngine } from '../utils/soundEngine';
import { PalaceGatesSimulator } from './PalaceGatesSimulator';
import { PrimeDetectorMachine } from './PrimeDetectorMachine';
import { PrimeQuizArena } from './PrimeQuizArena';

interface PrimeFortressLessonProps {
  progress: StudentProgressState;
  kidRewards: KidRewardProfile;
  onUpdateKidRewards: (updater: (prev: KidRewardProfile) => KidRewardProfile) => void;
  voiceClips: VoiceClipsMap;
  onOpenVoiceStudio: () => void;
  onUpdateStudentName: (name: string) => void;
  onRecordExamResult: (level: number, score: number) => void;
  onBack?: () => void;
}

type LessonTab = 'story' | 'secrets' | 'detector' | 'quizzes';

const GUARDS_REFERENCE = [
  {
    number: 2,
    name: 'الحارس (2)',
    colorClasses: 'border-sky-200 bg-sky-50/70',
    numBadgeClasses: 'bg-sky-700 text-white',
    rule: 'الآحاد زوجي: 0، 2، 4، 6، 8',
    heroNote: 'الرقم (2) هو الزوجي الوحيد الأولي!',
    examples: [
      { value: 2, label: '2' },
      { value: 14, label: '14' },
      { value: 28, label: '28' },
    ],
  },
  {
    number: 3,
    name: 'الحارس (3)',
    colorClasses: 'border-amber-200 bg-amber-50/70',
    numBadgeClasses: 'bg-amber-600 text-white',
    rule: 'مجموع الأرقام يقبل ÷ 3',
    heroNote: 'مثال: 111 ← 1+1+1 = 3',
    examples: [
      { value: 51, label: '51' },
      { value: 111, label: '111' },
      { value: 2001, label: '2001' },
    ],
  },
  {
    number: 5,
    name: 'الحارس (5)',
    colorClasses: 'border-emerald-200 bg-emerald-50/70',
    numBadgeClasses: 'bg-emerald-700 text-white',
    rule: 'الآحاد: 0 أو 5',
    heroNote: 'الرقم (5) نفسه أولي!',
    examples: [
      { value: 5, label: '5' },
      { value: 25, label: '25' },
      { value: 205, label: '205' },
    ],
  },
  {
    number: 7,
    name: 'الحارس (7)',
    colorClasses: 'border-rose-200 bg-rose-50/70',
    numBadgeClasses: 'bg-rose-700 text-white',
    rule: 'مضاعفات 7: 49، 77، 91',
    heroNote: '49 = 7×7 · 77 = 7×11 · 91 = 7×13',
    examples: [
      { value: 49, label: '49' },
      { value: 77, label: '77' },
      { value: 91, label: '91' },
    ],
  },
];

export const PrimeFortressLesson: React.FC<PrimeFortressLessonProps> = ({
  progress,
  kidRewards,
  onUpdateKidRewards,
  voiceClips,
  onOpenVoiceStudio,
  onUpdateStudentName,
  onRecordExamResult,
  onBack,
}) => {
  const [activeTab, setActiveTab] = useState<LessonTab>('story');
  const [nameInput, setNameInput] = useState(progress.studentName);
  const [editingName, setEditingName] = useState(!progress.studentName.trim());
  const [simulatorNumber, setSimulatorNumber] = useState<number | null>(null);
  const [detectorSeed, setDetectorSeed] = useState<number | null>(null);
  const [muted, setMuted] = useState(() => soundEngine.isMuted());
  const overallPercent = computeOverallPercent(progress.levels);
  const heroAvatar = getHeroAvatarById(kidRewards.avatarId);

  const handleSaveName = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = nameInput.trim();
    if (trimmed.length < 2) return;
    soundEngine.playCorrect();
    onUpdateStudentName(trimmed);
    setEditingName(false);
  };

  const handleTestOnPalaceDoors = (val: number) => {
    soundEngine.playClick();
    setSimulatorNumber(val);
    setDetectorSeed(val);
    setActiveTab('story');
  };

  const toggleSound = () => {
    const next = !muted;
    setMuted(next);
    soundEngine.setMuted(next);
    if (!next) soundEngine.playClick();
  };

  return (
    <div className="flex flex-1 min-h-0 flex-col gap-1 sm:gap-1.5">
      {/* Unified Slim Single-Window Book Toolbar */}
      <div className="book-page-flat flex shrink-0 items-center justify-between gap-1.5 rounded-xl border px-2 py-1 shadow-xs sm:gap-2 sm:px-3">
        {/* Student Name (plus optional Back when provided) */}
        <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="inline-flex h-8 items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs font-extrabold text-slate-700 transition hover:bg-slate-100 whitespace-nowrap shrink-0"
            >
              <ArrowRight className="h-3.5 w-3.5 shrink-0" />
              <span>رجوع</span>
            </button>
          )}

          {editingName ? (
            <form
              onSubmit={handleSaveName}
              className="flex min-w-0 items-center gap-1"
            >
              <label htmlFor="student-name-input" className="sr-only">
                اسم الطالب
              </label>
              <input
                id="student-name-input"
                type="text"
                value={nameInput}
                maxLength={40}
                onChange={(e) => setNameInput(e.target.value)}
                placeholder="اسمك..."
                className="h-8 w-24 min-w-0 rounded-xl border border-sky-300 bg-white px-2 text-xs font-bold text-slate-900 focus:border-sky-600 sm:w-32 sm:px-2.5"
              />
              <button
                type="submit"
                className="inline-flex h-8 items-center gap-1 rounded-xl bg-sky-700 px-2.5 text-xs font-bold text-white transition hover:bg-sky-800 whitespace-nowrap shrink-0"
              >
                <Check className="h-3.5 w-3.5" />
                <span>حفظ</span>
              </button>
            </form>
          ) : (
            <button
              type="button"
              onClick={() => {
                setNameInput(progress.studentName);
                setEditingName(true);
              }}
              className="inline-flex h-8 min-w-0 items-center gap-1 rounded-xl border border-sky-200 bg-sky-50 px-2 text-xs font-extrabold text-sky-900 transition hover:bg-sky-100 sm:gap-1.5"
            >
              <span className="text-sm leading-none shrink-0">
                {heroAvatar.emoji}
              </span>
              <span className="max-w-[80px] truncate sm:max-w-[130px]">
                {progress.studentName}
              </span>
              <Edit3 className="h-3 w-3 text-sky-600 shrink-0" />
            </button>
          )}
        </div>

        {/* Desktop Compact 4-Tab Switcher inside the same single top bar */}
        <div
          role="tablist"
          aria-label="أقسام قلعة الأعداد الأولية"
          className="hidden items-center gap-1 rounded-xl bg-slate-100/90 p-0.5 lg:flex"
        >
          <button
            role="tab"
            type="button"
            aria-selected={activeTab === 'story'}
            onClick={() => {
              soundEngine.playClick();
              setActiveTab('story');
            }}
            className={`flex h-7 items-center justify-center gap-1 rounded-lg px-3 text-xs font-extrabold transition whitespace-nowrap ${
              activeTab === 'story'
                ? 'bg-sky-700 text-white shadow-xs'
                : 'text-slate-700 hover:bg-white'
            }`}
          >
            <BookOpen className="h-3.5 w-3.5 shrink-0" />
            <span>البوابات</span>
          </button>

          <button
            role="tab"
            type="button"
            aria-selected={activeTab === 'secrets'}
            onClick={() => {
              soundEngine.playClick();
              setActiveTab('secrets');
            }}
            className={`flex h-7 items-center justify-center gap-1 rounded-lg px-3 text-xs font-extrabold transition whitespace-nowrap ${
              activeTab === 'secrets'
                ? 'bg-sky-700 text-white shadow-xs'
                : 'text-slate-700 hover:bg-white'
            }`}
          >
            <Shield className="h-3.5 w-3.5 shrink-0" />
            <span>الأسرار</span>
          </button>

          <button
            role="tab"
            type="button"
            aria-selected={activeTab === 'detector'}
            onClick={() => {
              soundEngine.playClick();
              setActiveTab('detector');
            }}
            className={`flex h-7 items-center justify-center gap-1 rounded-lg px-3 text-xs font-extrabold transition whitespace-nowrap ${
              activeTab === 'detector'
                ? 'bg-sky-700 text-white shadow-xs'
                : 'text-slate-700 hover:bg-white'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5 shrink-0" />
            <span>الكشف</span>
          </button>

          <button
            role="tab"
            type="button"
            aria-selected={activeTab === 'quizzes'}
            onClick={() => {
              soundEngine.playClick();
              setActiveTab('quizzes');
            }}
            className={`flex h-7 items-center justify-center gap-1 rounded-lg px-3 text-xs font-extrabold transition whitespace-nowrap ${
              activeTab === 'quizzes'
                ? 'bg-sky-700 text-white shadow-xs'
                : 'text-slate-700 hover:bg-white'
            }`}
          >
            <Trophy className="h-3.5 w-3.5 shrink-0" />
            <span>الاختبارات ({overallPercent}%)</span>
          </button>
        </div>

        {/* Sound Toggle */}
        <button
          type="button"
          onClick={toggleSound}
          aria-label={muted ? 'تفعيل الصوت' : 'كتم الصوت'}
          className="inline-flex h-8 items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-bold text-slate-700 transition hover:bg-slate-50 whitespace-nowrap shrink-0"
        >
          {muted ? (
            <>
              <VolumeX className="h-4 w-4 text-slate-500" />
              <span className="hidden sm:inline">مكتوم</span>
            </>
          ) : (
            <>
              <Volume2 className="h-4 w-4 text-sky-700" />
              <span className="hidden sm:inline">الصوت</span>
            </>
          )}
        </button>
      </div>

      {/* SCREEN 1: INTERACTIVE PALACE GATES GAME (SINGLE FIXED WINDOW — ZERO SCROLLING!) */}
      {activeTab === 'story' && (
        <div className="flex flex-1 min-h-0 flex-col overflow-hidden">
          <PalaceGatesSimulator
            externalNumber={simulatorNumber}
            studentName={progress.studentName}
            kidRewards={kidRewards}
            onUpdateKidRewards={onUpdateKidRewards}
            voiceClips={voiceClips}
            onOpenVoiceStudio={onOpenVoiceStudio}
          />
        </div>
      )}

      {/* SCREEN 2: GUARD SECRETS — SINGLE-WINDOW TEXTBOOK PAGE 2x2 CARDS */}
      {activeTab === 'secrets' && (
        <div className="book-page flex flex-1 min-h-0 flex-col gap-2 overflow-hidden rounded-xl pr-4 pl-2.5 py-2.5 sm:pr-7 sm:pl-4 sm:py-4">
          <div className="flex shrink-0 items-center justify-between gap-2 border-b border-stone-300/80 pb-1.5">
            <h3 className="book-heading text-base font-bold text-slate-900 sm:text-xl">
              أسرار الحراس الأربعة (2 · 3 · 5 · 7)
            </h3>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setActiveTab('quizzes');
                }}
                className="inline-flex h-8 items-center gap-1 rounded-xl bg-sky-700 px-3 text-xs font-extrabold text-white transition hover:bg-sky-800 whitespace-nowrap"
              >
                <Trophy className="h-3.5 w-3.5" />
                <span>ابدأ الاختبار</span>
              </button>
            </div>
          </div>

          <div className="grid flex-1 min-h-0 grid-cols-2 gap-2 sm:gap-3">
            {GUARDS_REFERENCE.map((guard) => {
              const secretClipUrl =
                guard.number === 2
                  ? (voiceClips.secret_2?.audioDataUrl ?? voiceClips.demo_gate_2?.audioDataUrl ?? voiceClips.guard_2?.audioDataUrl)
                  : guard.number === 3
                    ? (voiceClips.secret_3?.audioDataUrl ?? voiceClips.demo_gate_3?.audioDataUrl ?? voiceClips.guard_3?.audioDataUrl)
                    : guard.number === 5
                      ? (voiceClips.secret_5?.audioDataUrl ?? voiceClips.demo_gate_5?.audioDataUrl ?? voiceClips.guard_5?.audioDataUrl)
                      : (voiceClips.secret_7?.audioDataUrl ?? voiceClips.demo_gate_7?.audioDataUrl ?? voiceClips.guard_7?.audioDataUrl);

              return (
                <article
                  key={guard.number}
                  className={`kid-pop flex min-h-0 flex-col justify-between rounded-2xl border p-2.5 sm:p-4 ${guard.colorClasses}`}
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <div className="flex items-center gap-2 min-w-0">
                      <div
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-base font-black tabular-nums sm:h-10 sm:w-10 sm:text-xl ${guard.numBadgeClasses}`}
                      >
                        {guard.number}
                      </div>
                      <h4 className="truncate text-xs font-black text-slate-900 sm:text-base">
                        {guard.name}
                      </h4>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        soundEngine.playTeacherVoiceOrSpeak(
                          secretClipUrl,
                          `${guard.name}: ${guard.rule}. ${guard.heroNote}`
                        )
                      }
                      aria-label={`استمع إلى ${guard.name} بصوت الأستاذ مجتبى`}
                      className="inline-flex h-7 shrink-0 items-center gap-1 rounded-lg border border-slate-300 bg-white px-2 text-[11px] font-extrabold text-sky-900 transition hover:bg-sky-50 active:scale-95"
                    >
                      <Volume2 className="h-3.5 w-3.5 text-sky-700" />
                      <span className="hidden sm:inline">أ. مجتبى</span>
                    </button>
                  </div>

                  <p className="text-xs font-black text-slate-900 sm:text-base">
                    {guard.rule}
                  </p>

                  <p className="text-[11px] font-bold text-slate-600 sm:text-xs">
                    {guard.heroNote}
                  </p>

                  <div className="flex flex-wrap gap-1 sm:gap-1.5">
                    {guard.examples.map((ex) => (
                      <button
                        key={ex.value}
                        type="button"
                        onClick={() => handleTestOnPalaceDoors(ex.value)}
                        className="h-7 rounded-lg border border-slate-200 bg-white px-2 text-xs font-extrabold text-slate-800 tabular-nums transition hover:border-sky-400 hover:bg-sky-50 active:scale-95 sm:h-8 sm:px-2.5"
                      >
                        جرّب {ex.label}
                      </button>
                    ))}
                  </div>
                </article>
              );
            })}
          </div>

          {/* Slim 1-Line Number 1 & Prime Rule Footer */}
          <div className="flex shrink-0 items-center justify-center gap-2 rounded-xl border border-amber-300 bg-amber-50/85 px-3 py-1.5 text-center text-[11px] font-extrabold text-amber-950 sm:text-xs">
            <AlertCircle className="h-4 w-4 shrink-0 text-amber-700" />
            <span>
              تذكّر: (1) غير أولي (له قاسم واحد) · (2) الزوجي الوحيد الأولي!
            </span>
          </div>
        </div>
      )}

      {/* TAB 3: NUMBER DETECTOR MACHINE */}
      {activeTab === 'detector' && (
        <div className="flex-1 min-h-0 overflow-y-auto pb-2">
          <PrimeDetectorMachine
            initialNumber={detectorSeed}
            voiceClips={voiceClips}
          />
        </div>
      )}

      {/* TAB 4: 20 QUIZZES ARENA */}
      {activeTab === 'quizzes' && (
        <div className="flex-1 min-h-0 overflow-y-auto pb-2">
          <PrimeQuizArena
            progress={progress}
            voiceClips={voiceClips}
            onRecordExamResult={onRecordExamResult}
          />
        </div>
      )}

      {/* Mobile & Tablet Slim Thumb-Zone Bottom Tab Bar (< lg) */}
      <nav
        role="tablist"
        aria-label="التنقل بين أقسام اللعبة"
        className="book-page-flat grid shrink-0 grid-cols-4 gap-1 rounded-xl border p-1 shadow-xs lg:hidden"
      >
        <button
          role="tab"
          type="button"
          aria-selected={activeTab === 'story'}
          onClick={() => {
            soundEngine.playClick();
            setActiveTab('story');
          }}
          className={`flex min-h-[40px] flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-0.5 text-[10px] font-extrabold transition ${
            activeTab === 'story'
              ? 'bg-sky-700 text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-50'
          }`}
        >
          <BookOpen className="h-4 w-4 shrink-0" />
          <span className="truncate">البوابات</span>
        </button>

        <button
          role="tab"
          type="button"
          aria-selected={activeTab === 'secrets'}
          onClick={() => {
            soundEngine.playClick();
            setActiveTab('secrets');
          }}
          className={`flex min-h-[40px] flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-0.5 text-[10px] font-extrabold transition ${
            activeTab === 'secrets'
              ? 'bg-sky-700 text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-50'
          }`}
        >
          <Shield className="h-4 w-4 shrink-0" />
          <span className="truncate">الأسرار</span>
        </button>

        <button
          role="tab"
          type="button"
          aria-selected={activeTab === 'detector'}
          onClick={() => {
            soundEngine.playClick();
            setActiveTab('detector');
          }}
          className={`flex min-h-[40px] flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-0.5 text-[10px] font-extrabold transition ${
            activeTab === 'detector'
              ? 'bg-sky-700 text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-50'
          }`}
        >
          <Sparkles className="h-4 w-4 shrink-0" />
          <span className="truncate">الكشف</span>
        </button>

        <button
          role="tab"
          type="button"
          aria-selected={activeTab === 'quizzes'}
          onClick={() => {
            soundEngine.playClick();
            setActiveTab('quizzes');
          }}
          className={`flex min-h-[40px] flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-0.5 text-[10px] font-extrabold transition ${
            activeTab === 'quizzes'
              ? 'bg-sky-700 text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-50'
          }`}
        >
          <Trophy className="h-4 w-4 shrink-0" />
          <span className="truncate tabular-nums">
            اختبارات ({overallPercent}%)
          </span>
        </button>
      </nav>
    </div>
  );
};

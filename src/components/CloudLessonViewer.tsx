import React from 'react';
import { ArrowRight, BookOpen, CheckCircle2 } from 'lucide-react';
import type { CloudLessonRecord } from '../firebase';
import { getGradeById, getStageById } from '../data/curriculum';
import { soundEngine } from '../utils/soundEngine';

interface CloudLessonViewerProps {
  lesson: CloudLessonRecord;
  isCompleted: boolean;
  onToggleComplete: (lessonId: string) => void;
  onBack: () => void;
}

export const CloudLessonViewer: React.FC<CloudLessonViewerProps> = ({
  lesson,
  isCompleted,
  onToggleComplete,
  onBack,
}) => {
  const stage = getStageById(lesson.stageId);
  const grade = getGradeById(lesson.stageId, lesson.gradeId);
  const paragraphs = lesson.content
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean);

  return (
    <div className="space-y-6 pb-12">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-bold text-slate-700 transition hover:bg-slate-50"
        >
          <ArrowRight className="h-4 w-4" />
          <span>العودة لقائمة الدروس</span>
        </button>

        <button
          type="button"
          onClick={() => {
            soundEngine.playCorrect();
            onToggleComplete(lesson.id);
          }}
          className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold transition ${
            isCompleted
              ? 'border border-emerald-300 bg-emerald-50 text-emerald-800'
              : 'bg-sky-700 text-white hover:bg-sky-800'
          }`}
        >
          <CheckCircle2 className="h-4 w-4" />
          <span>
            {isCompleted ? 'تم إكمال هذا الدرس ✓' : 'تحديد الدرس كمكتمل'}
          </span>
        </button>
      </div>

      <article className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs sm:p-10">
        <div className="flex items-center gap-2 text-xs font-semibold text-sky-700">
          <BookOpen className="h-4 w-4" />
          <span>{stage.title}</span>
          <span aria-hidden="true">·</span>
          <span>{grade?.name ?? lesson.gradeId}</span>
        </div>

        <h1 className="mt-3 text-2xl font-extrabold text-slate-900 sm:text-3xl">
          {lesson.title}
        </h1>
        <p className="mt-2 text-base font-medium text-slate-600">
          {lesson.description}
        </p>

        <hr className="my-6 border-slate-100" />

        <div className="space-y-4 text-base leading-loose text-slate-800">
          {paragraphs.map((para, idx) => (
            <p key={idx}>{para}</p>
          ))}
        </div>
      </article>
    </div>
  );
};

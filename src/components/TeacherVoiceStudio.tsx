import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Cloud,
  CloudUpload,
  HardDrive,
  Mic,
  Play,
  Square,
  Trash2,
  Upload,
  Volume2,
} from 'lucide-react';
import {
  deleteVoiceClipFromCloud,
  removeLocalVoiceClip,
  saveLocalVoiceClip,
  saveVoiceClipToCloud,
  TEACHER_DISPLAY_NAME,
  type VoiceClipId,
  type VoiceClipsMap,
} from '../firebase';
import { soundEngine } from '../utils/soundEngine';

interface VoiceSlotConfig {
  id: VoiceClipId;
  group: 'demo' | 'secrets' | 'questions' | 'feedback';
  title: string;
  subtitle: string;
  suggestedScript: string;
  accentClass: string;
}

const VOICE_SLOTS: VoiceSlotConfig[] = [
  // Group 0: Home Welcome + Guided Auto-Demo Example (spoken in Mujtaba's voice!)
  {
    id: 'home_welcome',
    group: 'demo',
    title: 'ترحيب لعبة تعلم الاعداد الاولية',
    subtitle: 'يُشغَّل بصوتك عند الترحيب بالطالب في لعبة تعلم الاعداد الاولية',
    suggestedScript:
      'أهلاً بك يا بطل في لعبة تعلم الأعداد الأولية مع الأستاذ مجتبى فتح الرحمن العوض! كوّن الأرقام داخل خانات الآحاد والعشرات والمئات والآلاف واختبرها أمام الحراس الأربعة لتصل إلى قصر الأعداد الأولية!',
    accentClass: 'border-sky-400 bg-sky-50/85',
  },
  {
    id: 'demo_intro',
    group: 'demo',
    title: 'مقدمة المثال التلقائي (أول ما يفتح الطالب اللعبة)',
    subtitle: 'يُشغَّل تلقائياً بصوتك فور دخول الطالب للعبة ليرحب به ويبدأ المثال العشوائي',
    suggestedScript:
      'أهلاً بك يا بطل! أنا الأستاذ مجتبى، تابع معي هذا المثال لتتعرف على لعبة قلعة الأعداد الأولية. سنختبر رقماً عشوائياً في خانات الآحاد والعشرات والمئات والآلاف ونمر به على الحراس الأربعة بالترتيب!',
    accentClass: 'border-emerald-300 bg-emerald-50/70',
  },
  {
    id: 'demo_gate_2',
    group: 'demo',
    title: 'شرح المثال في بوابة الحارس (2)',
    subtitle: 'يُشغَّل بصوتك أثناء عرض المثال التوضيحي أمام بوابة الحارس (2)',
    suggestedScript:
      'المرحلة الأولى، بوابة الحارس اثنان! ننظر إلى خانة الآحاد؛ لو كان زوجياً يمسكه الحارس اثنان ويصبح غير أولي، ولو كان فردياً نختار لا ويهرب إلى بوابة الحارس ثلاثة!',
    accentClass: 'border-sky-300 bg-sky-50/65',
  },
  {
    id: 'demo_gate_3',
    group: 'demo',
    title: 'شرح المثال في بوابة الحارس (3)',
    subtitle: 'يُشغَّل بصوتك أثناء عرض المثال التوضيحي أمام بوابة الحارس (3)',
    suggestedScript:
      'المرحلة الثانية، بوابة الحارس ثلاثة! نجمع أرقام العدد معاً؛ لو كان المجموع من مضاعفات الثلاثة يمسكه الحارس ثلاثة، وإلا نختار لا ويهرب إلى بوابة الحارس خمسة!',
    accentClass: 'border-amber-300 bg-amber-50/65',
  },
  {
    id: 'demo_gate_5',
    group: 'demo',
    title: 'شرح المثال في بوابة الحارس (5)',
    subtitle: 'يُشغَّل بصوتك أثناء عرض المثال التوضيحي أمام بوابة الحارس (5)',
    suggestedScript:
      'المرحلة الثالثة، بوابة الحارس خمسة! ننظر إلى خانة الآحاد، هل هي خمسة أو صفر؟ لو نعم يمسكه الحارس خمسة، وإلا نختار لا ويهرب إلى بوابة الحارس سبعة!',
    accentClass: 'border-emerald-300 bg-emerald-50/65',
  },
  {
    id: 'demo_gate_7',
    group: 'demo',
    title: 'شرح المثال في بوابة الحارس (7)',
    subtitle: 'يُشغَّل بصوتك أثناء عرض المثال التوضيحي أمام بوابة الحارس (7)',
    suggestedScript:
      'المرحلة الرابعة والأخيرة، بوابة الحارس سبعة! نختبر هل العدد من مضاعفات السبعة أم لا؟ لو من مضاعفاتها يمسكه الحارس سبعة، وإلا يهرب من جميع الحراس ويدخل قصر الأعداد الأولية!',
    accentClass: 'border-rose-300 bg-rose-50/65',
  },
  {
    id: 'demo_outro',
    group: 'demo',
    title: 'خاتمة المثال ودعوة الطالب للبدء بنفسه',
    subtitle: 'يُشغَّل بصوتك في نهاية المثال عند ظهور نتيجة القصر ليشجع الطالب على اللعب',
    suggestedScript:
      'رائع يا بطل! الآن عرفت كيف تلعب قلعة الأعداد الأولية. أدخل أي رقم في خانات الآحاد والعشرات والمئات والآلاف وابدأ التحدي بنفسك الآن!',
    accentClass: 'border-amber-300 bg-amber-50/70',
  },

  // Group 1: Guard Secrets (spoken when tapping the Speaker icon on each Guard Gate!)
  {
    id: 'secret_2',
    group: 'secrets',
    title: 'سر بوابة الحارس (2)',
    subtitle: 'يُشغَّل عندما يضغط الطالب على السماعة أمام صورة البوابة (2)',
    suggestedScript:
      'سر الحارس اثنان: يمسك أي عدد آحاده زوجي صفر أو اثنان أو أربعة أو ستة أو ثمانية فيصبح غير أولي، والعدد اثنان نفسه هو البطل الوحيد الزوجي والأولي!',
    accentClass: 'border-sky-200 bg-sky-50/55',
  },
  {
    id: 'secret_3',
    group: 'secrets',
    title: 'سر بوابة الحارس (3)',
    subtitle: 'يُشغَّل عندما يضغط الطالب على السماعة أمام صورة البوابة (3)',
    suggestedScript:
      'سر الحارس ثلاثة: نجمع أرقام العدد معاً، لو كان المجموع من مضاعفات الثلاثة يمسكه فوراً مثل مئة وأحد عشر وألفين وواحد!',
    accentClass: 'border-amber-200 bg-amber-50/55',
  },
  {
    id: 'secret_5',
    group: 'secrets',
    title: 'سر بوابة الحارس (5)',
    subtitle: 'يُشغَّل عندما يضغط الطالب على السماعة أمام صورة البوابة (5)',
    suggestedScript:
      'سر الحارس خمسة: يمسك أي عدد رقم آحاده خمسة أو صفر ليصبح غير أولي، أما العدد خمسة نفسه فهو عدد أولي!',
    accentClass: 'border-emerald-200 bg-emerald-50/55',
  },
  {
    id: 'secret_7',
    group: 'secrets',
    title: 'سر بوابة الحارس (7)',
    subtitle: 'يُشغَّل عندما يضغط الطالب على السماعة أمام صورة البوابة (7)',
    suggestedScript:
      'سر الحارس سبعة: يمسك مضاعفات العدد سبعة المشهورة مثل تسعة وأربعين وسبعة وسبعين وواحد وتسعين!',
    accentClass: 'border-rose-200 bg-rose-50/55',
  },

  // Group 2: Guard Questions (spoken when student enters a gate to answer Yes/No)
  {
    id: 'guard_2',
    group: 'questions',
    title: 'سؤال بوابة الحارس (2)',
    subtitle: 'يُشغَّل عند المرحلة الأولى: بوابة الحارس (2)',
    suggestedScript:
      'أهلاً يا بطل! أنا الأستاذ مجتبى، هل الرقم الذي أدخلته يقبل القسمة على اثنان؟ انظر لرقم آحاده واختر نعم أو لا.',
    accentClass: 'border-sky-200 bg-white',
  },
  {
    id: 'guard_3',
    group: 'questions',
    title: 'سؤال بوابة الحارس (3)',
    subtitle: 'يُشغَّل عند المرحلة الثانية: بوابة الحارس (3)',
    suggestedScript:
      'أنت الآن أمام بوابة الحارس ثلاثة! اجمع أرقام العدد، هل يقبل القسمة على ثلاثة؟ اختر نعم أو لا.',
    accentClass: 'border-amber-200 bg-white',
  },
  {
    id: 'guard_5',
    group: 'questions',
    title: 'سؤال بوابة الحارس (5)',
    subtitle: 'يُشغَّل عند المرحلة الثالثة: بوابة الحارس (5)',
    suggestedScript:
      'الآن بوابة الحارس خمسة! هل الرقم الذي أدخلته يقبل القسمة على خمسة؟ انظر لرقم آحاده واختر نعم أو لا.',
    accentClass: 'border-emerald-200 bg-white',
  },
  {
    id: 'guard_7',
    group: 'questions',
    title: 'سؤال بوابة الحارس (7)',
    subtitle: 'يُشغَّل عندما يقف العدد أمام البوابة (7) للاختيار (نعم / لا)',
    suggestedScript:
      'الآن بوابة الحارس سبعة! هل الرقم الذي أدخلته يقبل القسمة على سبعة؟ اختر نعم أو لا.',
    accentClass: 'border-rose-200 bg-white',
  },

  // Group 3: Alarm, Praise & Final Verdict
  {
    id: 'alarm_wrong',
    group: 'feedback',
    title: 'صوت الإنذار عند الإجابة الخاطئة',
    subtitle: 'يُشغَّل فور اختيار الطالب إجابة خطأ ليتعلم الصواب',
    suggestedScript:
      'لقد أخطأت يا بطل! راجع سر هذا الحارس جيداً وحاول مرة أخرى.',
    accentClass: 'border-rose-200 bg-rose-50/35',
  },
  {
    id: 'praise_correct',
    group: 'feedback',
    title: 'صوت التشجيع عند الإجابة الصحيحة',
    subtitle: 'يُشغَّل عند اختيار الطالب الإجابة الصحيحة عند كل بوابة',
    suggestedScript:
      'أحسنت يا بطل! إجابة صحيحة وممتازة، واصل يا متفوق!',
    accentClass: 'border-emerald-200 bg-emerald-50/35',
  },
  {
    id: 'verdict_prime',
    group: 'feedback',
    title: 'إعلان النتيجة: العدد أولي!',
    subtitle: 'يُشغَّل عند هروب العدد من الحراس الأربعة ودخوله القصر',
    suggestedScript:
      'مبروك يا بطل! هرب العدد من الحراس الأربعة ودخل قصر الأعداد الأولية، فهو عدد أولي!',
    accentClass: 'border-amber-200 bg-amber-50/35',
  },
  {
    id: 'verdict_composite',
    group: 'feedback',
    title: 'إعلان النتيجة: العدد غير أولي',
    subtitle: 'يُشغَّل عندما يمسك أحد الحراس بالعدد',
    suggestedScript:
      'توقّف! لقد أمسك به الحارس، إذن هذا العدد غير أولي ولا يدخل القصر.',
    accentClass: 'border-slate-200 bg-slate-50/70',
  },
  {
    id: 'special_one',
    group: 'feedback',
    title: 'الرقم (1) في خانة الآحاد — غير أولي مع الشرط',
    subtitle: 'يُشغَّل فوراً عندما يُدخل الطالب الرقم (1) في خانة الآحاد',
    suggestedScript:
      'هذا الرقم واحد يُصنّف غير أولي! والشرط أن العدد الأولي يجب أن يكون له قاسمان مختلفان فقط هما الواحد ونفسه، أما الرقم واحد فله قاسم واحد فقط هو نفسه، لذلك يُصنّف غير أولي ولا يدخل قصر الأعداد الأولية.',
    accentClass: 'border-amber-300 bg-amber-50/70',
  },
  {
    id: 'special_two',
    group: 'feedback',
    title: 'الرقم (2) في خانة الآحاد — الزوجي الوحيد الأولي',
    subtitle: 'يُشغَّل فوراً عندما يُدخل الطالب الرقم (2) في خانة الآحاد',
    suggestedScript:
      'أحسنت يا بطل! الرقم اثنان هو الرقم الزوجي الوحيد الذي يكون أولياً، لأن له قاسمين مختلفين فقط هما الواحد والاثنان، لذلك يدخل قصر الأعداد الأولية!',
    accentClass: 'border-emerald-300 bg-emerald-50/70',
  },
  {
    id: 'final_question',
    group: 'questions',
    title: 'سؤال القرار الأخير (هل العدد أولي أم غير أولي؟)',
    subtitle: 'يُشغَّل بصوتك بعد انتهاء فحص الحراس ليختار الطالب أولي أم غير أولي',
    suggestedScript:
      'الآن قرارك الأخير يا بطل! بناءً على ما رأيته أمام الحراس، هل هذا العدد أولي أم غير أولي؟ اختر نعم أولي أو لا غير أولي.',
    accentClass: 'border-sky-300 bg-sky-50/60',
  },
  {
    id: 'quiz_pass',
    group: 'feedback',
    title: 'تهنئة النجاح في الاختبارات الـ 20',
    subtitle: 'يُشغَّل بصوتك عند نجاح الطالب في أي اختبار من اختبارات قلعة الأعداد الأولية',
    suggestedScript:
      'مبروك النجاح يا بطل! أحسنت الأداء في هذا الاختبار، واصل التقدم نحو التاج الملكي للأعداد الأولية!',
    accentClass: 'border-emerald-300 bg-emerald-50/70',
  },
  {
    id: 'royal_victory',
    group: 'feedback',
    title: 'تتويج البطل بالتاج الملكي ومهمة المغامرة',
    subtitle: 'يُشغَّل بصوتك عند إكمال مهمة المغامرة أو اجتياز الاختبار العشرين والتتويج الملكي',
    suggestedScript:
      'ألف مبروك يا بطل الأعداد الأولية! لقد حصلت على التاج الملكي بجدارة، وتاني ما حتواجهك أي مشكلة في مسألة الأعداد الأولية!',
    accentClass: 'border-amber-400 bg-amber-50/85',
  },
];

export const TOTAL_VOICE_SLOTS = VOICE_SLOTS.length;

const GROUPS: { id: VoiceSlotConfig['group']; title: string; desc: string }[] = [
  {
    id: 'demo',
    title: 'أولاً: شرح المثال التلقائي بصوت أ. مجتبى (يُشغَّل فور فتح اللعبة)',
    desc: 'سجّل هذه المقاطع بصوتك ليسمع الطالب شرحك الحقيقي تلقائياً عند فتح اللعبة وفي كل بوابة من المثال!',
  },
  {
    id: 'secrets',
    title: 'ثانياً: أسرار الحراس الأربعة (السماعة أمام كل صورة بوابة)',
    desc: 'سجّل شرح سر كل حارس بصوتك ليضغط الطالب على السماعة ويتعلم لوحده (وتُستخدم تلقائياً أيضاً في المثال إن لم تسجل مقطع المثال الخاص بالبوابة).',
  },
  {
    id: 'questions',
    title: 'ثالثاً: أسئلة البوابات بالترتيب (2 ← 3 ← 5 ← 7)',
    desc: 'تُسمع تلقائياً عندما يختبر الطالب رقماً جديداً أمام كل بوابة.',
  },
  {
    id: 'feedback',
    title: 'رابعاً: أصوات الإنذار والتشجيع والنتيجة النهائية',
    desc: 'تحفيز الطالب وتنبيهه بصوتك عند الإجابة الصحيحة والخاطئة.',
  },
];

const MAX_RECORD_SECONDS = 60;
const MAX_DATA_URL_LENGTH = 600000;

function formatTimer(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function pickBestAudioMimeType(): string {
  if (typeof MediaRecorder === 'undefined') return '';
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/ogg;codecs=opus',
  ];
  for (const mime of candidates) {
    if (MediaRecorder.isTypeSupported(mime)) {
      return mime;
    }
  }
  return '';
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('تعذر تحويل الملف الصوتي.'));
      }
    };
    reader.onerror = () => reject(new Error('فشل قراءة التسجيل الصوتي.'));
    reader.readAsDataURL(blob);
  });
}

interface TeacherVoiceStudioProps {
  teacherVerified: boolean;
  voiceClips: VoiceClipsMap;
  onVoiceClipsChange: (next: VoiceClipsMap) => void;
}

export const TeacherVoiceStudio: React.FC<TeacherVoiceStudioProps> = ({
  teacherVerified,
  voiceClips,
  onVoiceClipsChange,
}) => {
  const [recordingClipId, setRecordingClipId] = useState<VoiceClipId | null>(
    null
  );
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);
  const [busyClipId, setBusyClipId] = useState<VoiceClipId | null>(null);
  const [syncingAll, setSyncingAll] = useState<boolean>(false);
  const [strictTeacherOnly, setStrictTeacherOnly] = useState<boolean>(() =>
    soundEngine.isStrictTeacherVoiceOnly()
  );
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);

  const stopTracksAndTimer = () => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      if (recorderRef.current && recorderRef.current.state !== 'inactive') {
        try {
          recorderRef.current.stop();
        } catch {
          // ignore
        }
      }
      stopTracksAndTimer();
      soundEngine.stopSpeaking();
    };
  }, []);

  const persistAudioClip = async (clipId: VoiceClipId, dataUrl: string) => {
    if (!dataUrl.startsWith('data:audio/')) {
      setFeedback({
        type: 'error',
        text: 'الملف المختار ليس ملفاً صوتياً صالحاً.',
      });
      return;
    }
    if (dataUrl.length > MAX_DATA_URL_LENGTH) {
      setFeedback({
        type: 'error',
        text: 'حجم المقطع الصوتي أكبر من الحد المسموح (430 كيلوبايت). سجّل مقطعاً لا يتجاوز دقيقة واحدة (60 ثانية).',
      });
      return;
    }

    setBusyClipId(clipId);
    const localUpdated = saveLocalVoiceClip(clipId, dataUrl, 'local');
    onVoiceClipsChange(localUpdated);

    if (teacherVerified) {
      try {
        await saveVoiceClipToCloud(clipId, dataUrl);
        const cloudUpdated = saveLocalVoiceClip(clipId, dataUrl, 'cloud');
        onVoiceClipsChange(cloudUpdated);
        setFeedback({
          type: 'success',
          text: `تم حفظ ونشر صوت الأستاذ ${TEACHER_DISPLAY_NAME} سحابياً في Firebase ليسمعه جميع الطلاب فوراً!`,
        });
      } catch (err) {
        setFeedback({
          type: 'error',
          text:
            err instanceof Error
              ? err.message
              : 'تم الحفظ محلياً، لكن تعذر النشر السحابي حالياً.',
        });
      }
    } else {
      setFeedback({
        type: 'success',
        text: `تم حفظ صوت الأستاذ ${TEACHER_DISPLAY_NAME} محلياً وسيعمل فوراً على البوابات! سجّل دخولك بـ Google بالأعلى لنشره لكل الطلاب.`,
      });
    }
    setBusyClipId(null);
  };

  const startRecording = async (clipId: VoiceClipId) => {
    if (recordingClipId) return;
    setFeedback(null);
    soundEngine.stopSpeaking();

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === 'undefined'
    ) {
      setFeedback({
        type: 'error',
        text: 'متصفحك لا يدعم التسجيل المباشر بالميكروفون. يمكنك استخدام زر «رفع صوت» بجانب كل بوابة.',
      });
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];

      const mimeType = pickBestAudioMimeType();
      const options: MediaRecorderOptions = { audioBitsPerSecond: 12000 };
      if (mimeType) {
        options.mimeType = mimeType;
      }

      const recorder = new MediaRecorder(stream, options);
      recorderRef.current = recorder;

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onstop = () => {
        const finalType = recorder.mimeType || mimeType || 'audio/webm';
        const blob = new Blob(chunksRef.current, { type: finalType });
        stopTracksAndTimer();
        setRecordingClipId(null);
        setElapsedSeconds(0);

        if (blob.size < 400) {
          setFeedback({
            type: 'error',
            text: 'التسجيل قصير جداً. اضغط «تسجيل بصوتي» وتحدث بوضوح ثم اضغط «إيقاف وحفظ».',
          });
          return;
        }

        void blobToDataUrl(blob)
          .then((dataUrl) => persistAudioClip(clipId, dataUrl))
          .catch((err) => {
            setFeedback({
              type: 'error',
              text:
                err instanceof Error
                  ? err.message
                  : 'تعذر حفظ التسجيل الصوتي.',
            });
          });
      };

      recorder.start(250);
      setRecordingClipId(clipId);
      setElapsedSeconds(0);

      let sec = 0;
      timerRef.current = window.setInterval(() => {
        sec += 1;
        setElapsedSeconds(sec);
        if (sec >= MAX_RECORD_SECONDS) {
          if (recorder.state !== 'inactive') {
            recorder.stop();
          }
        }
      }, 1000);
    } catch {
      stopTracksAndTimer();
      setFeedback({
        type: 'error',
        text: 'لم يتم منح إذن الميكروفون. يرجى السماح للمتصفح باستخدام الميكروفون أو رفع ملف صوتي جاهز.',
      });
    }
  };

  const stopRecording = () => {
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
  };

  const handleUploadFile = async (
    clipId: VoiceClipId,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setFeedback(null);

    if (file.size > 430000) {
      setFeedback({
        type: 'error',
        text: 'حجم الملف الصوتي يجب أن يكون أقل من 430 كيلوبايت ليعمل بسرعة على هواتف الطلاب بدون إنترنت.',
      });
      return;
    }

    try {
      const dataUrl = await blobToDataUrl(file);
      await persistAudioClip(clipId, dataUrl);
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'تعذر قراءة الملف الصوتي.',
      });
    }
  };

  const handleDeleteClip = async (clipId: VoiceClipId) => {
    setBusyClipId(clipId);
    setFeedback(null);
    soundEngine.stopSpeaking();
    const updated = removeLocalVoiceClip(clipId);
    onVoiceClipsChange(updated);
    if (teacherVerified) {
      try {
        await deleteVoiceClipFromCloud(clipId);
      } catch {
        // Keep local deletion even if cloud doc did not exist
      }
    }
    setFeedback({
      type: 'success',
      text: 'تم حذف التسجيل الصوتي لهذا القسم.',
    });
    setBusyClipId(null);
  };

  const handleSyncAllLocalToCloud = async () => {
    if (!teacherVerified) return;
    const localEntries = VOICE_SLOTS.map((s) => voiceClips[s.id]).filter(
      (c): c is NonNullable<typeof c> => Boolean(c && c.source === 'local')
    );
    if (localEntries.length === 0) return;

    setSyncingAll(true);
    setFeedback(null);
    let currentMap = { ...voiceClips };
    try {
      for (const clip of localEntries) {
        await saveVoiceClipToCloud(clip.clipId, clip.audioDataUrl);
        currentMap = saveLocalVoiceClip(
          clip.clipId,
          clip.audioDataUrl,
          'cloud'
        );
      }
      onVoiceClipsChange(currentMap);
      setFeedback({
        type: 'success',
        text: `تم نشر جميع تسجيلات الأستاذ ${TEACHER_DISPLAY_NAME} (${localEntries.length}) سحابياً في Firebase لكل الطلاب!`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'حدث خطأ أثناء رفع التسجيلات السحابية.',
      });
    } finally {
      setSyncingAll(false);
    }
  };

  const recordedCount = VOICE_SLOTS.filter((s) =>
    Boolean(voiceClips[s.id]?.audioDataUrl)
  ).length;
  const localOnlyCount = VOICE_SLOTS.filter(
    (s) => voiceClips[s.id]?.source === 'local'
  ).length;
  const nextUnrecordedSlot =
    VOICE_SLOTS.find((s) => !voiceClips[s.id]?.audioDataUrl) ?? null;

  const toggleStrictTeacherOnly = () => {
    const next = !strictTeacherOnly;
    setStrictTeacherOnly(next);
    soundEngine.setStrictTeacherVoiceOnly(next);
    setFeedback({
      type: 'success',
      text: next
        ? 'تم تفعيل وضع «صوت أ. مجتبى فقط»: تم إيقاف الصوت الآلي تماماً ولن يعمل إلا صوتك المسجّل.'
        : 'تم السماح بالصوت الاحتياطي للمقاطع التي لم تسجلها بعد.',
    });
  };

  return (
    <div className="space-y-6">
      {/* Studio Overview Header */}
      <div className="rounded-2xl border border-sky-200 bg-gradient-to-l from-sky-50 to-white p-4 sm:p-5">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <p className="text-xs font-extrabold text-sky-700">
              استوديو الصوت الشخصي للمعلم
            </p>
            <h3 className="mt-0.5 text-lg font-extrabold text-slate-900">
              بصوت الأستاذ: {TEACHER_DISPLAY_NAME}
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              لجعل كل أصوات اللعبة بصوتك الحقيقي، اضغط «تسجيل بصوتي» أو «رفع
              صوت» (حتى رسائل واتساب الصوتية) لكل مقطع. بمجرد التسجيل يتوقف
              الصوت الآلي فوراً ويعمل صوتك أنت!
            </p>
          </div>
          <div className="shrink-0 rounded-2xl border border-sky-200 bg-white px-4 py-3 text-center">
            <p className="text-[11px] font-bold text-slate-500">
              المقاطع المسجلة بصوتك
            </p>
            <p className="mt-0.5 text-2xl font-extrabold text-sky-800 tabular-nums">
              {recordedCount} / {VOICE_SLOTS.length}
            </p>
          </div>
        </div>

        {/* Strict Teacher Voice Only Toggle */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5">
          <div className="min-w-0">
            <p className="text-xs font-extrabold text-slate-900">
              منع الصوت الآلي نهائياً (تشغيل صوت أ. مجتبى المسجّل فقط)
            </p>
            <p className="text-[11px] text-slate-500">
              عند التفعيل لن يظهر أي صوت آلي لأي مقطع لم يتم تسجيله بعد.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={strictTeacherOnly}
            onClick={toggleStrictTeacherOnly}
            className={`inline-flex min-h-[36px] items-center rounded-xl px-3.5 text-xs font-extrabold transition whitespace-nowrap ${
              strictTeacherOnly
                ? 'bg-emerald-600 text-white'
                : 'border border-slate-300 bg-slate-50 text-slate-700 hover:bg-slate-100'
            }`}
          >
            {strictTeacherOnly ? 'مُفعّل · صوتي فقط' : 'تفعيل صوتي فقط'}
          </button>
        </div>

        {/* Fast Step-by-Step Guided Recorder for the Next Missing Clip */}
        {nextUnrecordedSlot && (
          <div className="mt-3 rounded-2xl border-2 border-emerald-400 bg-emerald-50/85 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-extrabold text-emerald-900">
                ⚡ التسجيل السريع خطوة بخطوة · متبقٍ (
                {VOICE_SLOTS.length - recordedCount}) مقطع بصوتك
              </span>
              <span className="text-[11px] font-bold text-emerald-800">
                المقطع التالي: {nextUnrecordedSlot.title}
              </span>
            </div>
            <p className="mt-2 rounded-xl border border-emerald-200 bg-white px-3.5 py-2.5 text-sm leading-relaxed font-bold text-slate-900">
              اقرأ هذا النص بصوتك: «{nextUnrecordedSlot.suggestedScript}»
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              {recordingClipId === nextUnrecordedSlot.id ? (
                <button
                  type="button"
                  onClick={stopRecording}
                  className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl bg-rose-600 px-5 py-2.5 text-sm font-extrabold text-white shadow-sm transition hover:bg-rose-700 whitespace-nowrap"
                >
                  <Square className="h-4 w-4 fill-current" />
                  <span className="tabular-nums">
                    إيقاف وحفظ بصوت أ. مجتبى ({formatTimer(elapsedSeconds)} /
                    01:00)
                  </span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled={
                    Boolean(recordingClipId) ||
                    busyClipId === nextUnrecordedSlot.id
                  }
                  onClick={() => void startRecording(nextUnrecordedSlot.id)}
                  className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-extrabold text-white shadow-sm transition hover:bg-emerald-700 disabled:opacity-50 whitespace-nowrap"
                >
                  <Mic className="h-4 w-4" />
                  <span>اضغط هنا وسجّل هذا المقطع بصوتك الآن</span>
                </button>
              )}

              {recordingClipId !== nextUnrecordedSlot.id && (
                <label className="inline-flex min-h-[48px] cursor-pointer items-center gap-1.5 rounded-xl border border-emerald-300 bg-white px-4 py-2 text-xs font-extrabold text-emerald-900 transition hover:bg-emerald-50 whitespace-nowrap">
                  <Upload className="h-4 w-4 text-emerald-700" />
                  <span>أو رفع تسجيل جاهز</span>
                  <input
                    type="file"
                    accept="audio/*"
                    className="sr-only"
                    disabled={
                      Boolean(recordingClipId) ||
                      busyClipId === nextUnrecordedSlot.id
                    }
                    onChange={(e) =>
                      void handleUploadFile(nextUnrecordedSlot.id, e)
                    }
                  />
                </label>
              )}
            </div>
          </div>
        )}

        {teacherVerified && localOnlyCount > 0 && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3">
            <p className="text-xs font-bold text-amber-950">
              لديك ({localOnlyCount}) تسجيل محلي جاهز للنشر السحابي ليسمعه جميع
              طلابك في كل الهواتف.
            </p>
            <button
              type="button"
              disabled={syncingAll}
              onClick={() => void handleSyncAllLocalToCloud()}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-sky-700 px-4 py-2 text-xs font-extrabold text-white transition hover:bg-sky-800 disabled:opacity-60 whitespace-nowrap"
            >
              <CloudUpload className="h-4 w-4" />
              <span>
                {syncingAll
                  ? 'جارٍ النشر السحابي...'
                  : 'نشر كل التسجيلات للطلاب الآن'}
              </span>
            </button>
          </div>
        )}
      </div>

      {feedback && (
        <div
          role="status"
          className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-xs font-bold ${
            feedback.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-950'
              : 'border-rose-200 bg-rose-50 text-rose-950'
          }`}
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Grouped Voice Recording Cards */}
      {GROUPS.map((group) => {
        const slots = VOICE_SLOTS.filter((s) => s.group === group.id);
        return (
          <div key={group.id} className="space-y-3">
            <div className="border-b border-slate-100 pb-2">
              <h4 className="text-sm font-extrabold text-slate-900">
                {group.title}
              </h4>
              <p className="text-xs text-slate-500">{group.desc}</p>
            </div>

            {slots.map((slot) => {
              const existing = voiceClips[slot.id];
              const isRecordingThis = recordingClipId === slot.id;
              const isBusy = busyClipId === slot.id;

              return (
                <div
                  key={slot.id}
                  className={`rounded-2xl border p-4 transition ${
                    isRecordingThis
                      ? 'border-rose-500 bg-rose-50/70 ring-2 ring-rose-500/20'
                      : slot.accentClass
                  }`}
                >
                  <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h5 className="text-sm font-extrabold text-slate-900">
                          {slot.title}
                        </h5>
                        {existing && (
                          <span
                            className={`inline-flex items-center gap-1 text-[11px] font-extrabold ${
                              existing.source === 'cloud'
                                ? 'text-emerald-700'
                                : 'text-sky-700'
                            }`}
                          >
                            {existing.source === 'cloud' ? (
                              <>
                                <Cloud className="h-3.5 w-3.5" />
                                <span>منشور سحابياً لكل الطلاب</span>
                              </>
                            ) : (
                              <>
                                <HardDrive className="h-3.5 w-3.5" />
                                <span>محفوظ محلياً ويعمل الآن</span>
                              </>
                            )}
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-xs text-slate-600">
                        {slot.subtitle}
                      </p>
                      <p className="mt-2 rounded-xl border border-slate-200/80 bg-white px-3 py-2 text-xs leading-relaxed font-semibold text-slate-800">
                        النص المقترح للقراءة: «{slot.suggestedScript}»
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {isRecordingThis ? (
                        <button
                          type="button"
                          onClick={stopRecording}
                          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-rose-600 px-4 py-2 text-xs font-extrabold text-white shadow-xs transition hover:bg-rose-700 whitespace-nowrap"
                        >
                          <Square className="h-3.5 w-3.5 fill-current" />
                          <span className="tabular-nums">
                            إيقاف وحفظ ({formatTimer(elapsedSeconds)} / 01:00)
                          </span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={Boolean(recordingClipId) || isBusy}
                          onClick={() => void startRecording(slot.id)}
                          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-sky-700 px-3.5 py-2 text-xs font-extrabold text-white transition hover:bg-sky-800 disabled:opacity-50 whitespace-nowrap"
                        >
                          <Mic className="h-4 w-4" />
                          <span>
                            {existing ? 'إعادة التسجيل بصوتي' : 'تسجيل بصوتي'}
                          </span>
                        </button>
                      )}

                      {!isRecordingThis && (
                        <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-50 whitespace-nowrap">
                          <Upload className="h-3.5 w-3.5 text-slate-600" />
                          <span>رفع صوت</span>
                          <input
                            type="file"
                            accept="audio/*"
                            className="sr-only"
                            disabled={Boolean(recordingClipId) || isBusy}
                            onChange={(e) => void handleUploadFile(slot.id, e)}
                          />
                        </label>
                      )}

                      {existing && !isRecordingThis && (
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              soundEngine.playAudioDataUrl(
                                existing.audioDataUrl
                              )
                            }
                            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs font-extrabold text-emerald-900 transition hover:bg-emerald-100 whitespace-nowrap"
                          >
                            <Play className="h-3.5 w-3.5 fill-current" />
                            <span>استماع</span>
                          </button>

                          <button
                            type="button"
                            disabled={isBusy}
                            aria-label={`حذف تسجيل ${slot.title}`}
                            onClick={() => void handleDeleteClip(slot.id)}
                            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-rose-200 bg-white text-rose-600 transition hover:bg-rose-50 disabled:opacity-50"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        );
      })}

      {/* Footer note */}
      <div className="flex items-center gap-2 rounded-xl bg-slate-50 px-4 py-3 text-xs text-slate-600">
        <Volume2 className="h-4 w-4 shrink-0 text-sky-700" />
        <span>
          كل تسجيل يُحفظ مباشرة بحجم خفيف جداً ليعمل بسلاسة على هواتف الطلاب
          وحتى بدون إنترنت (Offline PWA).
        </span>
      </div>
    </div>
  );
};

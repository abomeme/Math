import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, RotateCcw } from 'lucide-react';
import { normalizeArabicDigits } from '../utils/primeAnalyzer';
import { soundEngine } from '../utils/soundEngine';

export interface PlaceValueDigits {
  thousands: string; // الآلاف
  hundreds: string; // المئات
  tens: string; // العشرات
  ones: string; // الآحاد
}

export function numberToPlaceDigits(num: number): PlaceValueDigits {
  const safe = Math.max(0, Math.min(9999, Math.floor(num)));
  const str = String(safe);
  const ones = str.length >= 1 ? str[str.length - 1] : '';
  const tens = str.length >= 2 ? str[str.length - 2] : '';
  const hundreds = str.length >= 3 ? str[str.length - 3] : '';
  const thousands = str.length >= 4 ? str[str.length - 4] : '';
  return { thousands, hundreds, tens, ones };
}

export function placeDigitsToNumber(d: PlaceValueDigits): number | null {
  if (!d.thousands && !d.hundreds && !d.tens && !d.ones) {
    return null;
  }
  const t = d.thousands ? Number(d.thousands) : 0;
  const h = d.hundreds ? Number(d.hundreds) : 0;
  const te = d.tens ? Number(d.tens) : 0;
  const o = d.ones ? Number(d.ones) : 0;
  return t * 1000 + h * 100 + te * 10 + o;
}

interface PlaceColumnConfig {
  key: keyof PlaceValueDigits;
  label: string;
  subLabel: string;
  multiplier: number;
  headerBg: string;
  borderColor: string;
  ringColor: string;
  textColor: string;
  activeBadge: string;
}

// Ordered in RTL display flow:
// 1st in RTL (Rightmost)  -> الآحاد (Ones)
// 2nd in RTL              -> العشرات (Tens)
// 3rd in RTL              -> المئات (Hundreds)
// 4th in RTL (Leftmost)   -> الآلاف (Thousands)
// So left-to-right the digits read naturally: [الآلاف] [المئات] [العشرات] [الآحاد] = e.g. 2 0 4 7
const PLACE_COLUMNS: PlaceColumnConfig[] = [
  {
    key: 'ones',
    label: 'خانة الآحاد',
    subLabel: '× 1',
    multiplier: 1,
    headerBg: 'bg-sky-700 text-white',
    borderColor: 'border-sky-300',
    ringColor: 'focus-within:ring-sky-500/25 focus-within:border-sky-600',
    textColor: 'text-sky-950',
    activeBadge: 'bg-sky-100 text-sky-900',
  },
  {
    key: 'tens',
    label: 'خانة العشرات',
    subLabel: '× 10',
    multiplier: 10,
    headerBg: 'bg-amber-600 text-white',
    borderColor: 'border-amber-300',
    ringColor: 'focus-within:ring-amber-500/25 focus-within:border-amber-600',
    textColor: 'text-amber-950',
    activeBadge: 'bg-amber-100 text-amber-950',
  },
  {
    key: 'hundreds',
    label: 'خانة المئات',
    subLabel: '× 100',
    multiplier: 100,
    headerBg: 'bg-emerald-700 text-white',
    borderColor: 'border-emerald-300',
    ringColor:
      'focus-within:ring-emerald-500/25 focus-within:border-emerald-600',
    textColor: 'text-emerald-950',
    activeBadge: 'bg-emerald-100 text-emerald-900',
  },
  {
    key: 'thousands',
    label: 'خانة الآلاف',
    subLabel: '× 1000',
    multiplier: 1000,
    headerBg: 'bg-rose-700 text-white',
    borderColor: 'border-rose-300',
    ringColor: 'focus-within:ring-rose-500/25 focus-within:border-rose-600',
    textColor: 'text-rose-950',
    activeBadge: 'bg-rose-100 text-rose-900',
  },
];

interface PlaceValueNumberInputProps {
  value: number;
  syncToken?: number;
  onChangeNumber: (nextNumber: number | null) => void;
  onSubmitNumber: (num: number) => void;
  highlightOnes?: boolean;
  highlightAllDigits?: boolean;
  submitLabel?: string;
  submitIcon?: React.ReactNode;
  extraAction?: React.ReactNode;
  errorText?: string;
  compact?: boolean;
}

export const PlaceValueNumberInput: React.FC<PlaceValueNumberInputProps> = ({
  value,
  syncToken = 0,
  onChangeNumber,
  onSubmitNumber,
  highlightOnes = false,
  highlightAllDigits = false,
  submitLabel = 'معرفة العدد الأولي',
  submitIcon,
  extraAction,
  errorText,
  compact = false,
}) => {
  const [digits, setDigits] = useState<PlaceValueDigits>(() =>
    numberToPlaceDigits(value)
  );
  const inputRefs = useRef<
    Record<keyof PlaceValueDigits, HTMLInputElement | null>
  >({
    ones: null,
    tens: null,
    hundreds: null,
    thousands: null,
  });

  // Sync boxes whenever parent changes value or triggers syncToken (e.g. clicking quick-test or random number)
  useEffect(() => {
    setDigits(numberToPlaceDigits(value));
  }, [value, syncToken]);

  const updateDigits = (next: PlaceValueDigits) => {
    setDigits(next);
    onChangeNumber(placeDigitsToNumber(next));
  };

  const handleDigitInput = (
    key: keyof PlaceValueDigits,
    rawVal: string
  ) => {
    const normalized = normalizeArabicDigits(rawVal).replace(/[^0-9]/g, '');
    const singleDigit = normalized.length > 0 ? normalized.slice(-1) : '';
    const next = { ...digits, [key]: singleDigit };
    updateDigits(next);
  };

  const handleStepDigit = (key: keyof PlaceValueDigits, delta: 1 | -1) => {
    soundEngine.playClick();
    const current = digits[key] === '' ? 0 : Number(digits[key]);
    const nextVal = (current + delta + 10) % 10;
    const next = { ...digits, [key]: String(nextVal) };
    updateDigits(next);
  };

  const handleKeyDown = (
    e: React.KeyboardEvent<HTMLInputElement>,
    key: keyof PlaceValueDigits
  ) => {
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      handleStepDigit(key, 1);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      handleStepDigit(key, -1);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const assembled = placeDigitsToNumber(digits);
      if (assembled !== null) {
        onSubmitNumber(assembled);
      }
    }
  };

  const handleClear = () => {
    soundEngine.playClick();
    const empty: PlaceValueDigits = {
      thousands: '',
      hundreds: '',
      tens: '',
      ones: '',
    };
    updateDigits(empty);
    inputRefs.current.ones?.focus();
  };

  const assembledNumber = placeDigitsToNumber(digits);

  // Build readable place-value expanded form e.g. "2000 + 40 + 7"
  const expandedParts = [
    digits.thousands && Number(digits.thousands) > 0
      ? Number(digits.thousands) * 1000
      : null,
    digits.hundreds && Number(digits.hundreds) > 0
      ? Number(digits.hundreds) * 100
      : null,
    digits.tens && Number(digits.tens) > 0 ? Number(digits.tens) * 10 : null,
    digits.ones !== '' && (Number(digits.ones) > 0 || assembledNumber === 0)
      ? Number(digits.ones)
      : null,
  ].filter((part): part is number => part !== null);

  if (compact) {
    return (
      <div className="space-y-1">
        <div className="flex flex-col gap-1 lg:flex-row lg:items-stretch lg:justify-between lg:gap-2">
          {/* 4 Giant Place-Value Boxes (RTL: الآحاد -> العشرات -> المئات -> الآلاف) */}
          <div className="grid flex-1 grid-cols-4 gap-1 sm:gap-1.5">
            {PLACE_COLUMNS.map((col) => {
              const val = digits[col.key];
              const isOnesFocus = highlightOnes && col.key === 'ones';
              const isSumFocus = highlightAllDigits && val !== '';
              return (
                <div
                  key={col.key}
                  className={`flex flex-col overflow-hidden rounded-xl border-2 bg-white shadow-xs transition sm:rounded-2xl ${
                    isOnesFocus
                      ? 'border-sky-600 ring-3 ring-sky-500/35'
                      : isSumFocus
                        ? 'border-amber-500 ring-2 ring-amber-400/40'
                        : `${col.borderColor} ${col.ringColor}`
                  }`}
                >
                  <div
                    className={`flex items-center justify-center px-0.5 py-0.5 text-center sm:px-1 ${col.headerBg}`}
                  >
                    <span className="text-[10px] font-extrabold leading-tight whitespace-nowrap sm:text-xs">
                      {col.label}
                    </span>
                  </div>

                  {/* Mobile (< sm): Large 48px tall box with 40px bold digit */}
                  <div className="flex items-center justify-center bg-slate-50/45 sm:hidden">
                    <label
                      htmlFor={`place-box-mob-${col.key}`}
                      className="sr-only"
                    >
                      {col.label}
                    </label>
                    <input
                      id={`place-box-mob-${col.key}`}
                      type="text"
                      inputMode="numeric"
                      autoComplete="off"
                      value={val}
                      placeholder="0"
                      onFocus={(e) => e.target.select()}
                      onChange={(e) =>
                        handleDigitInput(col.key, e.target.value)
                      }
                      onKeyDown={(e) => handleKeyDown(e, col.key)}
                      className={`h-12 w-full min-w-0 bg-transparent text-center text-4xl font-black leading-none tabular-nums outline-none transition placeholder:text-slate-300 focus:bg-white ${col.textColor}`}
                    />
                  </div>

                  {/* Tablet & Desktop (sm+): Giant digit box flanked by steppers */}
                  <div className="hidden flex-1 items-center justify-between gap-0.5 bg-slate-50/40 px-1 py-0.5 sm:flex">
                    <button
                      type="button"
                      onClick={() => handleStepDigit(col.key, 1)}
                      aria-label={`زيادة ${col.label}`}
                      className="flex h-10 w-7 shrink-0 items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 active:scale-95"
                    >
                      <ChevronUp className="h-5 w-5" />
                    </button>
                    <label
                      htmlFor={`place-box-${col.key}`}
                      className="sr-only"
                    >
                      {col.label}
                    </label>
                    <input
                      ref={(el) => {
                        inputRefs.current[col.key] = el;
                      }}
                      id={`place-box-${col.key}`}
                      type="text"
                      inputMode="numeric"
                      autoComplete="off"
                      value={val}
                      placeholder="0"
                      onFocus={(e) => e.target.select()}
                      onChange={(e) =>
                        handleDigitInput(col.key, e.target.value)
                      }
                      onKeyDown={(e) => handleKeyDown(e, col.key)}
                      className={`h-14 w-full min-w-0 bg-transparent text-center text-4xl font-black leading-none tabular-nums outline-none placeholder:text-slate-300 lg:h-16 lg:text-5xl ${col.textColor}`}
                    />
                    <button
                      type="button"
                      onClick={() => handleStepDigit(col.key, -1)}
                      aria-label={`إنقاص ${col.label}`}
                      className="flex h-10 w-7 shrink-0 items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 active:scale-95"
                    >
                      <ChevronDown className="h-5 w-5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Large Composed Number Readout + Submit + Clear + Extra Actions */}
          <div className="flex items-stretch gap-1.5 shrink-0">
            <div className="flex min-h-[42px] items-center gap-1.5 rounded-xl border-2 border-sky-400 bg-sky-50/85 px-2.5 sm:min-h-[52px] sm:rounded-2xl sm:gap-2 sm:px-3.5">
              <span className="text-[11px] font-extrabold text-sky-800 sm:text-xs">
                العدد:
              </span>
              <span className="text-2xl font-black leading-none tracking-wide text-sky-950 tabular-nums sm:text-4xl lg:text-5xl">
                {assembledNumber !== null ? assembledNumber : '—'}
              </span>
            </div>
            <button
              type="button"
              disabled={assembledNumber === null}
              onClick={() => {
                if (assembledNumber !== null) {
                  onSubmitNumber(assembledNumber);
                }
              }}
              className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-sky-700 px-3 text-xs font-extrabold text-white shadow-xs transition hover:bg-sky-800 active:scale-[0.98] disabled:opacity-50 sm:min-h-[52px] sm:rounded-2xl sm:flex-initial sm:px-4 sm:text-base whitespace-nowrap"
            >
              {submitIcon}
              <span>{submitLabel}</span>
            </button>
            <button
              type="button"
              onClick={handleClear}
              title="مسح الخانات"
              aria-label="مسح الخانات"
              className="inline-flex min-h-[42px] w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50 hover:text-slate-900 sm:min-h-[52px] sm:w-11 sm:rounded-2xl"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
            {extraAction}
          </div>
        </div>

        {errorText && (
          <p className="text-xs font-bold text-rose-700">{errorText}</p>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-extrabold text-slate-700 sm:text-sm">
          أدخل أرقام العدد داخل الخانات (خانة الآحاد ← خانة العشرات ← خانة المئات ← خانة الآلاف):
        </p>
        <button
          type="button"
          onClick={handleClear}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-600 transition hover:bg-slate-50 hover:text-slate-900"
        >
          <RotateCcw className="h-3 w-3" />
          <span>مسح الخانات</span>
        </button>
      </div>

      {/* 4 Giant Place-Value Boxes Grid (RTL: Ones on Right -> Tens -> Hundreds -> Thousands on Left) */}
      <div className="grid grid-cols-4 gap-2 sm:gap-3">
        {PLACE_COLUMNS.map((col) => {
          const val = digits[col.key];
          const numericVal = val !== '' ? Number(val) : null;
          const placeContribution =
            numericVal !== null ? numericVal * col.multiplier : null;
          const isOnesFocus = highlightOnes && col.key === 'ones';
          const isSumFocus = highlightAllDigits && val !== '';

          return (
            <div
              key={col.key}
              className={`flex flex-col overflow-hidden rounded-2xl border-2 bg-white shadow-xs transition ${
                isOnesFocus
                  ? 'border-sky-600 ring-4 ring-sky-500/25'
                  : isSumFocus
                    ? 'border-amber-500 ring-2 ring-amber-400/35'
                    : `${col.borderColor} ${col.ringColor}`
              }`}
            >
              {/* Place-Value Column Header */}
              <div
                className={`flex flex-col items-center justify-center px-1 py-1.5 text-center sm:px-1.5 ${col.headerBg}`}
              >
                <span className="text-[11px] font-extrabold whitespace-nowrap sm:text-sm">
                  {col.label}
                </span>
                <span className="text-[10px] font-bold opacity-90 tabular-nums">
                  {col.subLabel}
                </span>
              </div>

              {/* Extra-Large Digit Input + Up/Down Steppers */}
              <div className="flex flex-col items-center justify-center p-1.5 sm:p-2">
                <button
                  type="button"
                  onClick={() => handleStepDigit(col.key, 1)}
                  aria-label={`زيادة ${col.label}`}
                  className="flex h-8 w-full items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 active:scale-95"
                >
                  <ChevronUp className="h-5 w-5" />
                </button>

                <label htmlFor={`place-box-${col.key}`} className="sr-only">
                  {col.label}
                </label>
                <input
                  ref={(el) => {
                    inputRefs.current[col.key] = el;
                  }}
                  id={`place-box-${col.key}`}
                  type="text"
                  inputMode="numeric"
                  autoComplete="off"
                  value={val}
                  placeholder="0"
                  onFocus={(e) => e.target.select()}
                  onChange={(e) => handleDigitInput(col.key, e.target.value)}
                  onKeyDown={(e) => handleKeyDown(e, col.key)}
                  className={`h-20 w-full rounded-xl bg-slate-50/70 text-center text-6xl font-black leading-none tabular-nums outline-none transition placeholder:text-slate-300 focus:bg-white sm:h-24 sm:text-7xl ${col.textColor}`}
                />

                <button
                  type="button"
                  onClick={() => handleStepDigit(col.key, -1)}
                  aria-label={`إنقاص ${col.label}`}
                  className="flex h-8 w-full items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 active:scale-95"
                >
                  <ChevronDown className="h-5 w-5" />
                </button>
              </div>

              {/* Place Value Contribution Chip */}
              <div className="border-t border-slate-100 bg-slate-50/75 px-1 py-1 text-center">
                <span
                  className={`inline-block rounded-md px-1.5 py-0.5 text-xs font-extrabold tabular-nums ${
                    placeContribution !== null && placeContribution > 0
                      ? col.activeBadge
                      : 'text-slate-400'
                  }`}
                >
                  {placeContribution !== null ? placeContribution : 0}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Extra-Large Composed Number Summary + Action Buttons */}
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2.5 rounded-2xl border-2 border-sky-300 bg-sky-50/70 px-4 py-2.5">
          <span className="text-xs font-extrabold text-sky-800 sm:text-sm">
            العدد المكوّن:
          </span>
          <span className="text-4xl font-black leading-none tracking-wide text-sky-950 tabular-nums sm:text-5xl">
            {assembledNumber !== null ? assembledNumber : '—'}
          </span>
          {expandedParts.length > 1 && (
            <span className="text-xs font-bold text-slate-600 tabular-nums sm:text-sm">
              ({expandedParts.join(' + ')})
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={assembledNumber === null}
            onClick={() => {
              if (assembledNumber !== null) {
                onSubmitNumber(assembledNumber);
              }
            }}
            className="inline-flex min-h-[54px] flex-1 items-center justify-center gap-1.5 rounded-2xl bg-sky-700 px-6 py-2.5 text-base font-extrabold text-white shadow-xs transition hover:bg-sky-800 active:scale-[0.98] disabled:opacity-50 sm:flex-initial whitespace-nowrap"
          >
            {submitIcon}
            <span>{submitLabel}</span>
          </button>
          {extraAction}
        </div>
      </div>

      {errorText && (
        <p className="text-xs font-bold text-rose-700">{errorText}</p>
      )}
    </div>
  );
};

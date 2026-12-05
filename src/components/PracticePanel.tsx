import { useState } from 'react';
import { ChevronDown, ChevronUp, Target, BookOpen, CheckCircle2 } from 'lucide-react';

export const PRACTICE_ARRAY = [3, 8, 12, 17, 23, 31, 38, 42, 56];
export const PRACTICE_TARGET = 31;

const REQUIRED_ITEMS = [
  'The initial values of low and high.',
  'The mid index and corresponding array element in every iteration.',
  'How low or high changes after each comparison.',
  'The final index at which the target is found.',
  'The number of middle elements inspected.',
];

const CONCEPT_NOTES = [
  'Initialise low to 0 (first index) and high to n - 1 (last index).',
  'Calculate middle index: mid = floor((low + high) / 2).',
  'If array[mid] == target: target is found.',
  'If array[mid] < target: search right half with low = mid + 1.',
  'If array[mid] > target: search left half with high = mid - 1.',
  'Repeat while low <= high. If low > high, target is absent.',
  'Sorted ascending input, 0-based indexing, O(log n) time, O(1) space.',
];

export function PracticePanel() {
  const [notesOpen, setNotesOpen] = useState(false);

  return (
    <aside className="space-y-4">
      <section
        aria-label="Practice Problem"
        className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-indigo-700">
              <Target className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Practice Problem
              </h2>
              <p className="text-xs text-slate-500">
                Always visible throughout your run
              </p>
            </div>
          </div>
          <span className="inline-flex items-center rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-800">
            Target: <span className="ml-1 font-mono">{PRACTICE_TARGET}</span>
          </span>
        </div>

        <div className="mt-4">
          <div className="mb-1.5 flex items-center justify-between text-xs font-medium text-slate-600">
            <span>Sorted Array (0-based indices)</span>
            <span className="font-mono text-slate-500">length = 9</span>
          </div>
          <div className="overflow-x-auto pb-1">
            <div className="grid min-w-[300px] grid-cols-9 gap-1.5">
              {PRACTICE_ARRAY.map((val, idx) => (
                <div
                  key={idx}
                  className="flex flex-col items-center rounded-lg border border-slate-200 bg-slate-50 py-2"
                >
                  <span className="font-mono text-xs font-bold text-slate-900 sm:text-sm">
                    {val}
                  </span>
                  <span className="mt-0.5 font-mono text-[10px] text-slate-500">
                    [{idx}]
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-4 rounded-xl border border-slate-100 bg-slate-50/80 p-3.5">
          <p className="text-xs font-semibold tracking-wide text-slate-700 uppercase">
            Your explanation should include
          </p>
          <ul className="mt-2 space-y-1.5">
            {REQUIRED_ITEMS.map((item, i) => (
              <li
                key={i}
                className="flex items-start gap-2 text-xs leading-relaxed text-slate-700"
              >
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-indigo-600" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section
        aria-label="Concept Card Reference"
        className="rounded-2xl border border-slate-200 bg-white shadow-xs"
      >
        <button
          type="button"
          onClick={() => setNotesOpen((v) => !v)}
          aria-expanded={notesOpen}
          className="flex w-full items-center justify-between px-5 py-3.5 text-left transition hover:bg-slate-50"
        >
          <span className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <BookOpen className="h-4 w-4 text-slate-600" />
            Concept Card — Binary Search Notes
          </span>
          {notesOpen ? (
            <ChevronUp className="h-4 w-4 text-slate-500" />
          ) : (
            <ChevronDown className="h-4 w-4 text-slate-500" />
          )}
        </button>

        {notesOpen && (
          <div className="border-t border-slate-100 px-5 py-4 text-xs leading-relaxed text-slate-700">
            <p className="mb-2 font-medium text-slate-800">
              Learning objective: Explain how Binary Search works on a sorted
              array, trace boundary changes, and identify the target&apos;s
              position.
            </p>
            <p className="mb-2.5 text-slate-600">
              Binary Search finds an element in a sorted array by repeatedly
              dividing the search range into two halves instead of checking
              elements one by one.
            </p>
            <ol className="list-decimal space-y-1.5 pl-4">
              {CONCEPT_NOTES.map((note, idx) => (
                <li key={idx}>{note}</li>
              ))}
            </ol>
          </div>
        )}
      </section>
    </aside>
  );
}

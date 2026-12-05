import { useState } from 'react';
import { ChevronLeft, ChevronRight, Eye } from 'lucide-react';
import { PRACTICE_ARRAY, PRACTICE_TARGET } from './PracticePanel';
import type { TraceStep } from '../types';

interface TraceVisualizerProps {
  trace: TraceStep[];
}

/**
 * Post-run interactive step-by-step Binary Search visualizer.
 * Rendered ONLY after a run completes so it never spoils hints during active tutoring.
 */
export function TraceVisualizer({ trace }: TraceVisualizerProps) {
  const [stepIdx, setStepIdx] = useState(0);
  const current = trace[stepIdx];

  if (!current) return null;

  return (
    <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Eye className="h-4 w-4 text-indigo-600" />
          <h4 className="text-xs font-semibold tracking-wide text-slate-800 uppercase">
            Worked Trace Stepper — Iteration {current.iteration} of {trace.length}
          </h4>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
            disabled={stepIdx === 0}
            aria-label="Previous iteration"
            className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-slate-300 bg-white text-slate-700 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="px-2 font-mono text-xs text-slate-700">
            {stepIdx + 1}/{trace.length}
          </span>
          <button
            type="button"
            onClick={() => setStepIdx((i) => Math.min(trace.length - 1, i + 1))}
            disabled={stepIdx === trace.length - 1}
            aria-label="Next iteration"
            className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-slate-300 bg-white text-slate-700 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="mt-3 overflow-x-auto pb-1">
        <div className="grid min-w-[300px] grid-cols-9 gap-1.5">
          {PRACTICE_ARRAY.map((val, idx) => {
            const inRange = idx >= current.low && idx <= current.high;
            const isMid = idx === current.mid;
            const isFound = isMid && val === PRACTICE_TARGET;

            const pointers: string[] = [];
            if (idx === current.low) pointers.push('L');
            if (idx === current.mid) pointers.push('M');
            if (idx === current.high) pointers.push('H');

            return (
              <div key={idx} className="flex flex-col items-center">
                <div
                  className={`flex w-full flex-col items-center rounded-lg border py-2 transition ${
                    isFound
                      ? 'border-emerald-500 bg-emerald-50 text-emerald-900 ring-2 ring-emerald-200'
                      : isMid
                        ? 'border-indigo-500 bg-indigo-50 text-indigo-900 ring-2 ring-indigo-200'
                        : inRange
                          ? 'border-slate-300 bg-white text-slate-900'
                          : 'border-slate-200 bg-slate-100 text-slate-400 opacity-50'
                  }`}
                >
                  <span className="font-mono text-xs font-bold">{val}</span>
                  <span className="font-mono text-[10px]">[{idx}]</span>
                </div>
                <span className="mt-1 h-4 font-mono text-[10px] font-semibold text-indigo-700">
                  {pointers.join(',')}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700">
        <span className="font-mono">
          low={current.low}, high={current.high}, mid={current.mid}, array[
          {current.mid}]={current.arrayMid}
        </span>
        <span className="font-semibold text-indigo-700">{current.decision}</span>
      </div>

      <div className="mt-3 overflow-x-auto rounded-lg border border-slate-200 bg-white">
        <table className="w-full text-left text-[11px]">
          <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
            <tr>
              <th className="px-2.5 py-1.5 font-semibold">Iter</th>
              <th className="px-2.5 py-1.5 font-semibold">Low</th>
              <th className="px-2.5 py-1.5 font-semibold">High</th>
              <th className="px-2.5 py-1.5 font-semibold">Mid</th>
              <th className="px-2.5 py-1.5 font-semibold">Array[Mid]</th>
              <th className="px-2.5 py-1.5 font-semibold">Decision</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 font-mono text-slate-800">
            {trace.map((row, idx) => (
              <tr
                key={row.iteration}
                onClick={() => setStepIdx(idx)}
                className={`cursor-pointer transition hover:bg-indigo-50/40 ${
                  idx === stepIdx ? 'bg-indigo-50/80 font-semibold' : ''
                }`}
              >
                <td className="px-2.5 py-1.5">{row.iteration}</td>
                <td className="px-2.5 py-1.5">{row.low}</td>
                <td className="px-2.5 py-1.5">{row.high}</td>
                <td className="px-2.5 py-1.5">{row.mid}</td>
                <td className="px-2.5 py-1.5">{row.arrayMid}</td>
                <td className="px-2.5 py-1.5 font-sans">{row.decision}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

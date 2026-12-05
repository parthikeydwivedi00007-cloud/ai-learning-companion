import { useState } from 'react';
import { Play, CheckCircle2, XCircle, ShieldCheck } from 'lucide-react';

interface TestResult {
  testCase: number;
  array: number[];
  target: number;
  expected: number;
  actual: number | string | null;
  passed: boolean;
  error: string | null;
}

const STARTER_CODE = `function binarySearch(arr, target) {
  // Implement iterative Binary Search using the Concept Card rules.
  // Return the zero-based index of target, or -1 when absent.

  return -1;
}`;

export function CodeLab() {
  const [code, setCode] = useState(STARTER_CODE);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [summary, setSummary] = useState<{
    passedCount: number;
    totalCount: number;
    results: TestResult[];
  } | null>(null);

  async function runTests() {
    setRunning(true);
    setError(null);
    try {
      const res = await fetch('/api/sandbox', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code }),
      });
      const data = await res.json();
      if (!data.ok) {
        setError(data.error || 'Execution failed.');
        setSummary(null);
      } else {
        setSummary({
          passedCount: data.passedCount,
          totalCount: data.totalCount,
          results: data.results,
        });
      }
    } catch {
      setError('Could not reach sandbox endpoint.');
    } finally {
      setRunning(false);
    }
  }

  return (
    <section className="mx-auto max-w-4xl rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-indigo-600" />
            <h2 className="text-base font-semibold text-slate-900">
              Optional Coding Extension — Isolated Sandbox
            </h2>
          </div>
          <p className="mt-1 text-xs text-slate-600">
            Stretch feature: test a JavaScript <code>binarySearch(arr, target)</code>{' '}
            function against the 6 Concept Card test cases inside an isolated VM
            with a 250ms timeout and zero filesystem/network access.
          </p>
        </div>
        <button
          type="button"
          onClick={runTests}
          disabled={running}
          className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-50"
        >
          <Play className="h-3.5 w-3.5" />
          {running ? 'Running...' : 'Run 6 Test Cases'}
        </button>
      </div>

      <div className="mt-4">
        <label
          htmlFor="sandbox-code"
          className="mb-1.5 block text-xs font-medium text-slate-700"
        >
          JavaScript Implementation
        </label>
        <textarea
          id="sandbox-code"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          rows={14}
          spellCheck={false}
          className="w-full rounded-xl border border-slate-300 bg-slate-950 p-4 font-mono text-xs leading-relaxed text-slate-100 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 focus:outline-none"
        />
      </div>

      {error && (
        <div
          role="alert"
          className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800"
        >
          {error}
        </div>
      )}

      {summary && (
        <div className="mt-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold tracking-wide text-slate-700 uppercase">
              Test Results
            </h3>
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                summary.passedCount === summary.totalCount
                  ? 'bg-emerald-100 text-emerald-800'
                  : 'bg-amber-100 text-amber-800'
              }`}
            >
              {summary.passedCount} / {summary.totalCount} Passed
            </span>
          </div>

          <div className="grid gap-2 sm:grid-cols-2">
            {summary.results.map((r) => (
              <div
                key={r.testCase}
                className={`flex items-start justify-between gap-2 rounded-xl border p-3 text-xs ${
                  r.passed
                    ? 'border-emerald-200 bg-emerald-50/50'
                    : 'border-rose-200 bg-rose-50/50'
                }`}
              >
                <div className="space-y-0.5 font-mono">
                  <div className="font-semibold text-slate-800">
                    Case {r.testCase}: target={r.target}
                  </div>
                  <div className="text-[11px] text-slate-600">
                    arr={JSON.stringify(r.array)}
                  </div>
                  <div className="text-[11px] text-slate-700">
                    expected={r.expected} | actual=
                    {r.error ? `Error: ${r.error}` : String(r.actual)}
                  </div>
                </div>
                {r.passed ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                ) : (
                  <XCircle className="h-4 w-4 shrink-0 text-rose-600" />
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

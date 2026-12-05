import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bot,
  Code2,
  Compass,
  Eye,
  Lightbulb,
  MessageSquare,
  RotateCcw,
  Send,
  Sparkles,
  User,
} from 'lucide-react';
import { CodeLab } from './components/CodeLab';
import { PracticePanel } from './components/PracticePanel';
import { StudyBuddy, TaskLessonVideo } from './components/StudyAnimations';
import { StudyWorkspace } from './components/StudyWorkspace';
import { ThemePicker } from './components/ThemePicker';
import { TraceVisualizer } from './components/TraceVisualizer';
import type {
  ChatEntry,
  HealthInfo,
  RunState,
  SummaryPayload,
  TutorApiResponse,
  TutorMeta,
} from './types';

const ACTION_BADGE_MAP: Record<
  NonNullable<ChatEntry['action']>,
  { label: string; style: string }
> = {
  welcome: {
    label: 'Prompt',
    style: 'bg-slate-100 text-slate-700',
  },
  clarify: {
    label: 'Neutral Clarification (1/1)',
    style: 'bg-sky-100 text-sky-800',
  },
  hint_1: {
    label: 'Progressive Hint 1',
    style: 'bg-amber-100 text-amber-800',
  },
  hint_2: {
    label: 'Progressive Hint 2',
    style: 'bg-orange-100 text-orange-800',
  },
  redirect: {
    label: 'Redirect (No Hint Used)',
    style: 'bg-slate-200 text-slate-800',
  },
  summary: {
    label: 'Completed',
    style: 'bg-emerald-100 text-emerald-800',
  },
  reveal_solution: {
    label: 'Worked Solution',
    style: 'bg-indigo-100 text-indigo-800',
  },
};

const UNDERSTANDING_STYLES: Record<string, string> = {
  'Demonstrated Understanding':
    'border-emerald-300 bg-emerald-50 text-emerald-900',
  Developing: 'border-amber-300 bg-amber-50 text-amber-900',
  'Getting Started': 'border-indigo-300 bg-indigo-50 text-indigo-900',
};

export function App() {
  const [activeTab, setActiveTab] = useState<'study' | 'tutor' | 'codelab'>('study');
  const [token, setToken] = useState<string>('');
  const [runState, setRunState] = useState<RunState | null>(null);
  const [messages, setMessages] = useState<ChatEntry[]>([]);
  const [summary, setSummary] = useState<SummaryPayload | null>(null);
  const [meta, setMeta] = useState<TutorMeta | null>(null);
  const [health, setHealth] = useState<HealthInfo | null>(null);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const chatEndRef = useRef<HTMLDivElement | null>(null);

  async function initRun() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/tutor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'start' }),
      });
      const data: TutorApiResponse = await res.json();
      if (!data.ok) {
        throw new Error(data.error || 'Failed to start tutoring run.');
      }

      setToken(data.token);
      setRunState(data.runState);
      setSummary(null);
      setMeta(data.meta);
      setInput('');
      setMessages([
        {
          id: `welcome-${data.runState.runId}`,
          role: 'tutor',
          action: data.tutorResponse.action,
          text: data.tutorResponse.message,
        },
      ]);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to start tutoring session.'
      );
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    fetch('/api/health')
      .then((r) => r.json())
      .then((d: HealthInfo) => setHealth(d))
      .catch(() => null);
    initRun();
  }, []);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, summary]);

  async function sendAction(action: 'submit' | 'show_solution') {
    if (!token || !runState || runState.status !== 'active' || busy) return;

    const learnerDisplayText =
      action === 'show_solution'
        ? 'Show Solution'
        : input.trim() || '(empty response)';

    const nextTurnNum = runState.turnCount + 1;
    const optimisticId = `learner-${Date.now()}`;

    setMessages((prev) => [
      ...prev,
      {
        id: optimisticId,
        role: 'learner',
        text: learnerDisplayText,
        turnNumber: nextTurnNum,
      },
    ]);

    const submittedMessage = input;
    const lessonPrompt = action === 'show_solution'
      ? 'Find 31 in the sorted list with Binary Search.'
      : submittedMessage.trim() || 'Find 31 in the sorted list with Binary Search.';
    if (action === 'submit') {
      setInput('');
    }
    setBusy(true);
    setError(null);

    try {
      const res = await fetch('/api/tutor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action,
          token,
          message: action === 'submit' ? submittedMessage : '',
        }),
      });
      const data: TutorApiResponse = await res.json();
      if (!data.ok) {
        throw new Error(data.error || 'Failed to evaluate response.');
      }

      setToken(data.token);
      setRunState(data.runState);
      setMeta(data.meta);
      if (data.tutorResponse.summary) {
        setSummary(data.tutorResponse.summary);
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `tutor-${Date.now()}`,
          role: 'tutor',
          action: data.tutorResponse.action,
          misconception: data.tutorResponse.misconception,
          text: data.tutorResponse.message,
          turnNumber: data.runState.turnCount,
          aiMode: data.meta.aiMode,
          lessonPrompt,
        },
      ]);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Network error submitting turn.'
      );
    } finally {
      setBusy(false);
    }
  }

  function handleFormSubmit(e: React.FormEvent) {
    e.preventDefault();
    sendAction('submit');
  }

  const isCompleted = runState?.status === 'completed';
  const showFallbackBanner = meta?.aiMode === 'fallback';

  return (
    <div className="app-shell min-h-screen bg-slate-50 text-slate-900">
      <header className="app-header border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-xs">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base font-bold tracking-tight text-slate-900 sm:text-lg">
                Teach, Don&apos;t Tell
              </h1>
              <p className="text-xs text-slate-500">
                Socratic AI Learning Companion • Binary Search
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <nav
              aria-label="Workspace mode"
              className="workspace-nav inline-flex rounded-xl border border-slate-200 bg-slate-100 p-1 text-xs font-medium"
            >
              <button
                type="button"
                onClick={() => setActiveTab('study')}
                aria-pressed={activeTab === 'study'}
                className={activeTab === 'study' ? 'inline-flex items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-slate-900 shadow-xs transition' : 'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-slate-600 transition hover:text-slate-900'}
              >
                <Eye className="h-3.5 w-3.5" />
                Study Space
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('tutor')}
                aria-pressed={activeTab === 'tutor'}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 transition ${
                  activeTab === 'tutor'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <MessageSquare className="h-3.5 w-3.5" />
                Guided Tutor
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('codelab')}
                aria-pressed={activeTab === 'codelab'}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 transition ${
                  activeTab === 'codelab'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Code2 className="h-3.5 w-3.5" />
                Code Lab (Optional)
              </button>
            </nav>

            <ThemePicker />

            {health && (
              <span
                title={
                  health.providerConfigured
                    ? `Server-side AI configured: ${health.provider} (${health.model})`
                    : 'No server API key configured — fallback will run if submitted'
                }
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium ${
                  health.providerConfigured
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                    : 'border-amber-200 bg-amber-50 text-amber-800'
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    health.providerConfigured ? 'bg-emerald-500' : 'bg-amber-500'
                  }`}
                />
                {health.providerConfigured
                  ? `AI Ready (${health.model})`
                  : 'AI Key Unset (Fallback)'}
              </span>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
        {activeTab === 'study' ? (
          <StudyWorkspace onOpenTutor={() => setActiveTab('tutor')} />
        ) : activeTab === 'codelab' ? (
          <CodeLab />
        ) : (
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <PracticePanel />
            </div>

            <section
              aria-label="Tutoring Session"
              className="flex flex-col rounded-2xl border border-slate-200 bg-white shadow-xs lg:col-span-7"
            >
              {/* Server-enforced run guardrail status bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-3.5">
                <div className="flex flex-wrap items-center gap-2 text-xs font-medium">
                  <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-slate-800">
                    Turns: {runState?.turnCount ?? 0} / {runState?.maxTurns ?? 3}
                  </span>
                  <span className="rounded-lg bg-amber-50 px-2.5 py-1 text-amber-900">
                    Hints: {runState?.hintCount ?? 0} / {runState?.maxHints ?? 2}
                  </span>
                  <span className="rounded-lg bg-sky-50 px-2.5 py-1 text-sky-900">
                    Clarification: {runState?.clarificationUsed ? '1 / 1' : '0 / 1'}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={initRun}
                  disabled={busy}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Start New Run
                </button>
              </div>

              {showFallbackBanner && (
                <div
                  role="status"
                  className="flex items-start gap-2.5 border-b border-amber-200 bg-amber-50 px-5 py-2.5 text-xs text-amber-900"
                >
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                  <div>
                    <span className="font-semibold">
                      Rule-Based Fallback Mode Active:
                    </span>{' '}
                    {meta?.fallbackReason ||
                      'Generative AI provider is currently unavailable.'}
                  </div>
                </div>
              )}

              {/* Conversation timeline */}
              <div
                aria-live="polite"
                className="flex-1 space-y-4 overflow-y-auto px-5 py-4 max-h-[540px]"
              >
                {messages.map((m) => {
                  const isLearner = m.role === 'learner';
                  const badge = m.action ? ACTION_BADGE_MAP[m.action] : null;

                  return (
                    <div
                      key={m.id}
                      className={`flex gap-3 ${
                        isLearner ? 'flex-row-reverse' : 'flex-row'
                      }`}
                    >
                      <div
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                          isLearner
                            ? 'bg-slate-800 text-white'
                            : 'bg-indigo-100 text-indigo-700'
                        }`}
                      >
                        {isLearner ? (
                          <User className="h-4 w-4" />
                        ) : (
                          <Bot className="h-4 w-4" />
                        )}
                      </div>

                      <div
                        className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                          isLearner
                            ? 'bg-slate-900 text-white'
                            : 'border border-slate-200 bg-slate-50 text-slate-800'
                        }`}
                      >
                        <div className="mb-1 flex flex-wrap items-center gap-2 text-[11px]">
                          <span
                            className={`font-semibold ${
                              isLearner ? 'text-slate-300' : 'text-slate-600'
                            }`}
                          >
                            {isLearner
                              ? `You • Turn ${m.turnNumber}`
                              : 'AI Tutor'}
                          </span>
                          {!isLearner && badge && (
                            <span
                              className={`rounded-full px-2 py-0.5 font-medium ${badge.style}`}
                            >
                              {badge.label}
                            </span>
                          )}
                          {!isLearner &&
                            m.misconception &&
                            m.misconception !== 'none' && (
                              <span className="rounded-full bg-rose-50 px-2 py-0.5 font-medium text-rose-700">
                                Focus: {m.misconception.replaceAll('_', ' ')}
                              </span>
                            )}
                        </div>
                        <p className="whitespace-pre-line">{m.text}</p>
                        {!isLearner && m.lessonPrompt && (
                          <TaskLessonVideo task={m.lessonPrompt} explanation={m.text} />
                        )}
                        {!isLearner && !m.lessonPrompt && (
                          <StudyBuddy
                            mood={m.action === 'summary' ? 'yay' : 'calm'}
                            message={m.action === 'welcome' ? 'Ready when you are. Let’s make this easy.' : 'Small steps still count as progress.'}
                          />
                        )}
                      </div>
                    </div>
                  );
                })}

                {busy && messages.length > 0 && (
                  <div className="flex items-center gap-3">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-indigo-700">
                      <Bot className="h-4 w-4 animate-pulse" />
                    </div>
                    <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs text-slate-600">
                      Reviewing your attempt against the Concept Card...
                    </div>
                  </div>
                )}

                {summary && (
                  <div
                    aria-label="Understanding Summary"
                    className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-sm font-bold text-slate-900">
                        Understanding Summary
                      </h3>
                      <span
                        className={`rounded-full border px-3 py-1 text-xs font-bold ${
                          UNDERSTANDING_STYLES[summary.label] ||
                          'border-slate-300 bg-slate-100 text-slate-900'
                        }`}
                      >
                        {summary.label}
                      </span>
                    </div>

                    <p className="mt-3 text-xs leading-relaxed text-slate-700">
                      {summary.reason}
                    </p>

                    <div className="mt-3 flex items-start gap-2 rounded-xl border border-indigo-100 bg-indigo-50/70 p-3 text-xs text-indigo-950">
                      <Compass className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
                      <div>
                        <span className="font-semibold">
                          Recommended Next Step:{' '}
                        </span>
                        {summary.nextStep}
                      </div>
                    </div>

                    {summary.workedSolution && (
                      <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs leading-relaxed text-slate-800">
                        <pre className="whitespace-pre-wrap font-sans">
                          {summary.workedSolution}
                        </pre>
                      </div>
                    )}

                    {summary.referenceTrace && (
                      <TraceVisualizer trace={summary.referenceTrace} />
                    )}

                    <div className="mt-4 flex justify-end">
                      <button
                        type="button"
                        onClick={initRun}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-slate-800"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        Start New Run
                      </button>
                    </div>
                  </div>
                )}

                <div ref={chatEndRef} />
              </div>

              {error && (
                <div
                  role="alert"
                  className="mx-5 mb-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs text-rose-800"
                >
                  {error}
                </div>
              )}

              {/* Input & Show Solution Controls */}
              <form
                onSubmit={handleFormSubmit}
                className="border-t border-slate-100 p-4"
              >
                <label htmlFor="learner-response" className="sr-only">
                  Your Binary Search explanation
                </label>
                <textarea
                  id="learner-response"
                  rows={3}
                  disabled={isCompleted || busy}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      sendAction('submit');
                    }
                  }}
                  placeholder={
                    isCompleted
                      ? 'This run is complete. Click "Start New Run" above to try another scenario.'
                      : 'Explain how Binary Search locates 31 (initial low/high, mid checks, boundary updates, final index, inspected count)...'
                  }
                  className="w-full resize-none rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 focus:outline-none disabled:bg-slate-100 disabled:text-slate-500"
                />

                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => sendAction('show_solution')}
                    disabled={isCompleted || busy}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Lightbulb className="h-3.5 w-3.5 text-amber-600" />
                    Show Solution
                  </button>

                  <div className="flex items-center gap-2">
                    <span className="hidden text-[11px] text-slate-400 sm:inline">
                      Press Enter to submit • Shift+Enter for new line
                    </span>
                    <button
                      type="submit"
                      disabled={isCompleted || busy}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <Send className="h-3.5 w-3.5" />
                      {busy ? 'Evaluating...' : 'Submit Attempt'}
                    </button>
                  </div>
                </div>
              </form>
            </section>
          </div>
        )}
      </main>
    </div>
  );
}

export default App;

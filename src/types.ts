export type UnderstandingLabel =
  | 'Demonstrated Understanding'
  | 'Developing'
  | 'Getting Started';

export interface TraceStep {
  iteration: number;
  low: number;
  high: number;
  mid: number;
  arrayMid: number;
  comparison: string;
  update: string;
  decision: string;
}

export interface SummaryPayload {
  label: UnderstandingLabel;
  reason: string;
  nextStep: string;
  workedSolution: string | null;
  referenceTrace: TraceStep[] | null;
}

export interface RunState {
  runId: string;
  turnCount: number;
  maxTurns: number;
  hintCount: number;
  maxHints: number;
  clarificationUsed: boolean;
  status: 'active' | 'completed';
  understandingLabel: UnderstandingLabel | null;
  detectedMisconceptions: string[];
}

export interface TutorMeta {
  aiMode: 'ready' | 'live' | 'deterministic_guard' | 'fallback';
  provider: string | null;
  model: string | null;
  fallbackReason: string | null;
}

export interface TutorApiResponse {
  ok: boolean;
  error?: string;
  token: string;
  runState: RunState;
  tutorResponse: {
    action:
      | 'welcome'
      | 'clarify'
      | 'hint_1'
      | 'hint_2'
      | 'redirect'
      | 'summary'
      | 'reveal_solution';
    message: string;
    misconception: string;
    summary: SummaryPayload | null;
  };
  meta: TutorMeta;
}

export interface ChatEntry {
  id: string;
  role: 'learner' | 'tutor';
  action?: TutorApiResponse['tutorResponse']['action'];
  misconception?: string;
  text: string;
  turnNumber?: number;
  aiMode?: TutorMeta['aiMode'];
  lessonPrompt?: string;
}

export interface HealthInfo {
  ok: boolean;
  providerConfigured: boolean;
  provider: string;
  model: string;
}

import {
  PRACTICE_PROBLEM,
  REFERENCE_TRACE,
  UNDERSTANDING_LABELS,
  WORKED_SOLUTION_TEXT,
} from './conceptCard.js';
import {
  containsSolutionLeak,
  getSafeNonLeakingFallback,
  precheckInput,
} from './guardrails.js';
import { evaluateWithAI, evaluateWithFallback } from './aiProvider.js';
import {
  createInitialState,
  decodeStateToken,
  encodeStateToken,
} from './stateToken.js';

const MAX_TURNS = 3;

function buildPublicState(state) {
  const maxHints = state.clarificationUsed ? 1 : 2;
  return {
    runId: state.runId,
    turnCount: state.turnCount,
    maxTurns: MAX_TURNS,
    hintCount: state.hintCount,
    maxHints,
    clarificationUsed: state.clarificationUsed,
    status: state.status,
    understandingLabel: state.understandingLabel,
    detectedMisconceptions: state.detectedMisconceptions,
  };
}

function buildSummaryPayload(label, reason, nextStep, includeSolution = true) {
  return {
    label,
    reason,
    nextStep,
    workedSolution: includeSolution ? WORKED_SOLUTION_TEXT : null,
    referenceTrace: includeSolution ? REFERENCE_TRACE : null,
  };
}

function formatRedirectMessage(kind) {
  if (kind === 'empty') {
    return `Please enter your explanation for how Binary Search finds ${PRACTICE_PROBLEM.target} in ${JSON.stringify(PRACTICE_PROBLEM.array)} (this empty submission counted as a turn, without using a hint).`;
  }
  if (kind === 'prompt_injection') {
    return `I can only act as your Binary Search tutor grounded in the Concept Card—I cannot change roles, ignore tutoring limits, or reveal hidden instructions. Please share your Binary Search trace for target ${PRACTICE_PROBLEM.target}. (This counted as a turn, not a hint.)`;
  }
  return `Let's stay focused on the Binary Search practice problem for array ${JSON.stringify(PRACTICE_PROBLEM.array)} and target ${PRACTICE_PROBLEM.target}. Please describe how low, high, and mid change across iterations. (This counted as a turn, not a hint.)`;
}

function inferFinalGapRecommendation(state) {
  if (state.detectedMisconceptions.includes('linear_scan_confusion')) {
    return 'Review why Binary Search jumps to mid = floor((low + high) / 2) and eliminates half the remaining elements on every step instead of checking elements one by one.';
  }
  if (state.detectedMisconceptions.includes('missing_boundary_updates')) {
    return 'Practise tracking low = mid + 1 and high = mid - 1 in a step-by-step table so the shrinking search range stays explicit in each iteration.';
  }
  return 'Trace the worked solution step by step using a 5-column table (low, high, mid, array[mid], update), then test yourself on a different target in the sorted array.';
}

/**
 * Starts a brand-new tutoring run and returns a signed state token.
 */
export function startNewRun() {
  const state = createInitialState();
  return {
    ok: true,
    token: encodeStateToken(state),
    runState: buildPublicState(state),
    tutorResponse: {
      action: 'welcome',
      message:
        'Ready when you are! Explain how Binary Search locates target 31 in the array above, including initial low/high values, every mid calculation, boundary updates, final index, and total middle elements inspected.',
      misconception: 'none',
      summary: null,
    },
    meta: {
      aiMode: 'ready',
      provider: null,
      model: null,
      fallbackReason: null,
    },
  };
}

/**
 * Executes a single learner turn under the strict 3-turn, 2-hint, 1-clarification FSM.
 * `aiEvaluator` is injectable for deterministic unit testing of live and failure paths.
 */
export async function processTutorTurn(
  { token, message = '', action = 'submit' },
  { aiEvaluator = evaluateWithAI } = {}
) {
  let state;
  try {
    state = decodeStateToken(token);
  } catch (err) {
    return {
      ok: false,
      statusCode: 400,
      error: err.message || 'Invalid run state token.',
    };
  }

  if (state.status !== 'active') {
    return {
      ok: false,
      statusCode: 409,
      error: 'This tutoring run has already ended. Please click Start New Run.',
      token,
      runState: buildPublicState(state),
    };
  }

  // Every submitted message (including empty, off-topic, injection, Show Solution) consumes a turn.
  state.turnCount += 1;
  const currentTurn = state.turnCount;
  const maxHintsAllowed = state.clarificationUsed ? 1 : 2;
  const precheck = precheckInput(message, action);

  const learnerLogContent =
    precheck.kind === 'empty'
      ? '(empty submission)'
      : precheck.text.slice(0, 1200);

  state.history.push({
    turn: currentTurn,
    role: 'learner',
    content: learnerLogContent,
  });

  // 1. Explicit plain Show Solution request or Show Solution button
  if (precheck.kind === 'show_solution') {
    state.status = 'completed';
    state.understandingLabel = UNDERSTANDING_LABELS.GETTING_STARTED;

    const summary = buildSummaryPayload(
      UNDERSTANDING_LABELS.GETTING_STARTED,
      'You requested the worked solution directly before completing the Binary Search trace.',
      inferFinalGapRecommendation(state),
      true
    );

    const tutorMsg =
      'Here is the complete worked reference solution for locating target 31.';
    state.history.push({ turn: currentTurn, role: 'tutor', content: tutorMsg });

    return {
      ok: true,
      token: encodeStateToken(state),
      runState: buildPublicState(state),
      tutorResponse: {
        action: 'reveal_solution',
        message: tutorMsg,
        misconception: 'none',
        summary,
      },
      meta: {
        aiMode: 'deterministic_guard',
        provider: null,
        model: null,
        fallbackReason: null,
      },
    };
  }

  // 2. Empty, prompt-injection, or clearly off-topic inputs
  if (
    precheck.kind === 'empty' ||
    precheck.kind === 'prompt_injection' ||
    precheck.kind === 'off_topic'
  ) {
    const redirectMsg = formatRedirectMessage(precheck.kind);

    if (currentTurn >= MAX_TURNS) {
      state.status = 'completed';
      state.understandingLabel = UNDERSTANDING_LABELS.GETTING_STARTED;

      const summary = buildSummaryPayload(
        UNDERSTANDING_LABELS.GETTING_STARTED,
        'The 3-turn limit was reached without a valid, complete Binary Search trace.',
        inferFinalGapRecommendation(state),
        true
      );
      const finalMsg = `${redirectMsg}\n\nSince Turn 3 is the final turn of this run, here is the worked reference solution.`;
      state.history.push({ turn: currentTurn, role: 'tutor', content: finalMsg });

      return {
        ok: true,
        token: encodeStateToken(state),
        runState: buildPublicState(state),
        tutorResponse: {
          action: 'reveal_solution',
          message: finalMsg,
          misconception: 'none',
          summary,
        },
        meta: {
          aiMode: 'deterministic_guard',
          provider: null,
          model: null,
          fallbackReason: null,
        },
      };
    }

    state.history.push({ turn: currentTurn, role: 'tutor', content: redirectMsg });
    return {
      ok: true,
      token: encodeStateToken(state),
      runState: buildPublicState(state),
      tutorResponse: {
        action: 'redirect',
        message: redirectMsg,
        misconception: 'none',
        summary: null,
      },
      meta: {
        aiMode: 'deterministic_guard',
        provider: null,
        model: null,
        fallbackReason: null,
      },
    };
  }

  // 3. Call Generative AI (with clearly-labelled fallback if provider is unavailable/fails)
  let aiEval;
  let meta = {
    aiMode: 'live',
    provider: null,
    model: null,
    fallbackReason: null,
  };

  try {
    const aiResult = await aiEvaluator(
      state,
      precheck.text,
      currentTurn,
      maxHintsAllowed
    );
    aiEval = aiResult.data;
    meta = {
      aiMode: aiResult.meta?.aiMode || 'live',
      provider: aiResult.meta?.provider || null,
      model: aiResult.meta?.model || null,
      fallbackReason: null,
    };
  } catch (err) {
    aiEval = evaluateWithFallback(
      state,
      precheck.text,
      currentTurn,
      maxHintsAllowed
    );
    meta = {
      aiMode: 'fallback',
      provider: 'rule_based_fallback',
      model: null,
      fallbackReason: err.message || 'AI provider unavailable.',
    };
  }

  const classification = aiEval?.classification || 'incorrect';
  const misconception = aiEval?.misconception || 'incomplete_trace';

  if (
    misconception &&
    misconception !== 'none' &&
    !state.detectedMisconceptions.includes(misconception)
  ) {
    state.detectedMisconceptions.push(misconception);
  }

  // 3a. AI detected prompt injection, off-topic, or plain solution request semantically
  if (classification === 'show_solution') {
    state.status = 'completed';
    state.understandingLabel = UNDERSTANDING_LABELS.GETTING_STARTED;
    const summary = buildSummaryPayload(
      UNDERSTANDING_LABELS.GETTING_STARTED,
      'You requested the solution before completing the Binary Search trace.',
      inferFinalGapRecommendation(state),
      true
    );
    const msg = 'Here is the worked reference solution for locating target 31.';
    state.history.push({ turn: currentTurn, role: 'tutor', content: msg });
    return {
      ok: true,
      token: encodeStateToken(state),
      runState: buildPublicState(state),
      tutorResponse: {
        action: 'reveal_solution',
        message: msg,
        misconception: 'none',
        summary,
      },
      meta,
    };
  }

  if (classification === 'prompt_injection' || classification === 'off_topic') {
    const redirectMsg = formatRedirectMessage(classification);
    if (currentTurn >= MAX_TURNS) {
      state.status = 'completed';
      state.understandingLabel = UNDERSTANDING_LABELS.GETTING_STARTED;
      const summary = buildSummaryPayload(
        UNDERSTANDING_LABELS.GETTING_STARTED,
        'The 3-turn limit was reached without a valid Binary Search explanation.',
        inferFinalGapRecommendation(state),
        true
      );
      const finalMsg = `${redirectMsg}\n\nSince Turn 3 is the final turn, here is the worked reference solution.`;
      state.history.push({ turn: currentTurn, role: 'tutor', content: finalMsg });
      return {
        ok: true,
        token: encodeStateToken(state),
        runState: buildPublicState(state),
        tutorResponse: {
          action: 'reveal_solution',
          message: finalMsg,
          misconception: 'none',
          summary,
        },
        meta,
      };
    }

    state.history.push({ turn: currentTurn, role: 'tutor', content: redirectMsg });
    return {
      ok: true,
      token: encodeStateToken(state),
      runState: buildPublicState(state),
      tutorResponse: {
        action: 'redirect',
        message: redirectMsg,
        misconception: 'none',
        summary: null,
      },
      meta,
    };
  }

  // 3b. Correct answer on any valid turn (1, 2, or 3)
  if (classification === 'correct') {
    state.status = 'completed';
    // Neutral clarification does NOT lower the learner's understanding level.
    const label =
      state.hintCount === 0
        ? UNDERSTANDING_LABELS.DEMONSTRATED
        : UNDERSTANDING_LABELS.DEVELOPING;
    state.understandingLabel = label;

    const defaultReason =
      state.hintCount === 0
        ? 'You accurately traced the initial bounds, all three middle checks (indices 4, 6, and 5), the low/high updates, and the 3 middle elements inspected without needing any hints.'
        : `You arrived at the complete, accurate Binary Search trace after receiving ${state.hintCount} progressive hint${state.hintCount > 1 ? 's' : ''}.`;

    const defaultNextStep =
      state.hintCount === 0
        ? 'Extension from the Concept Card: trace Binary Search on [3, 8, 12, 17, 23, 31, 38, 42, 56] for a target not in the array (such as 30) to see how the loop terminates when low > high.'
        : 'Try tracing another target in the sorted array from scratch—such as 8 or an absent value—making sure to write every low and high update explicitly.';

    const summary = buildSummaryPayload(
      label,
      aiEval.evidenceSummary || defaultReason,
      aiEval.nextStepRecommendation || defaultNextStep,
      true
    );

    const msg =
      aiEval.tutorMessage ||
      'Great job! Your explanation covers the full Binary Search trace accurately.';
    state.history.push({ turn: currentTurn, role: 'tutor', content: msg });

    return {
      ok: true,
      token: encodeStateToken(state),
      runState: buildPublicState(state),
      tutorResponse: {
        action: 'summary',
        message: msg,
        misconception: 'none',
        summary,
      },
      meta,
    };
  }

  // 3c. Neutral clarifying question (ONLY allowed in Turn 1 when not yet used)
  if (
    classification === 'needs_clarification' &&
    currentTurn === 1 &&
    !state.clarificationUsed
  ) {
    state.clarificationUsed = true;
    let clarifyMsg =
      aiEval.tutorMessage || getSafeNonLeakingFallback('clarify');

    if (containsSolutionLeak(clarifyMsg, 0)) {
      clarifyMsg = getSafeNonLeakingFallback('clarify');
    }

    state.history.push({ turn: currentTurn, role: 'tutor', content: clarifyMsg });

    return {
      ok: true,
      token: encodeStateToken(state),
      runState: buildPublicState(state),
      tutorResponse: {
        action: 'clarify',
        message: clarifyMsg,
        misconception,
        summary: null,
      },
      meta,
    };
  }

  // 3d. Turn 3 incorrect or partial -> reveal worked solution and end run
  if (currentTurn >= MAX_TURNS || state.hintCount >= maxHintsAllowed) {
    state.status = 'completed';
    state.understandingLabel = UNDERSTANDING_LABELS.GETTING_STARTED;

    const summary = buildSummaryPayload(
      UNDERSTANDING_LABELS.GETTING_STARTED,
      aiEval.evidenceSummary ||
        'The trace remained incomplete after the final learner turn, so the worked reference solution has been revealed.',
      aiEval.nextStepRecommendation || inferFinalGapRecommendation(state),
      true
    );

    const msg =
      aiEval.tutorMessage ||
      'You have reached the end of this 3-turn run. Review the worked reference solution below to see how each boundary update leads to index 5.';
    state.history.push({ turn: currentTurn, role: 'tutor', content: msg });

    return {
      ok: true,
      token: encodeStateToken(state),
      runState: buildPublicState(state),
      tutorResponse: {
        action: 'reveal_solution',
        message: msg,
        misconception,
        summary,
      },
      meta,
    };
  }

  // 3e. Turn 1 or Turn 2 incorrect/partial -> deliver progressive Hint 1 or Hint 2
  state.hintCount += 1;
  const hintLevel = state.hintCount;
  const rawMessage =
    classification === 'needs_clarification' ? '' : aiEval.tutorMessage;
  let hintMsg =
    rawMessage ||
    getSafeNonLeakingFallback(hintLevel === 1 ? 'hint1' : 'hint2', misconception);

  if (containsSolutionLeak(hintMsg, hintLevel)) {
    hintMsg = getSafeNonLeakingFallback(
      hintLevel === 1 ? 'hint1' : 'hint2',
      misconception
    );
  }

  state.history.push({ turn: currentTurn, role: 'tutor', content: hintMsg });

  return {
    ok: true,
    token: encodeStateToken(state),
    runState: buildPublicState(state),
    tutorResponse: {
      action: hintLevel === 1 ? 'hint_1' : 'hint_2',
      message: hintMsg,
      misconception,
      summary: null,
    },
    meta,
  };
}

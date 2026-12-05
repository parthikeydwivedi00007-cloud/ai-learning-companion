import test from 'node:test';
import assert from 'node:assert/strict';
import { UNDERSTANDING_LABELS } from '../lib/conceptCard.js';
import { processTutorTurn, startNewRun } from '../lib/tutorEngine.js';

function mockAi(handler) {
  return async (state, text, turn, maxHints) => ({
    data: handler(state, text, turn, maxHints),
    meta: { aiMode: 'live', provider: 'gemini', model: 'gemini-2.5-flash' },
  });
}

const SAMPLE_CORRECT =
  'low = 0, high = 8. Iteration 1: mid = 4, array[4] = 23, 31 is greater, so low = 5. Iteration 2: mid = 6, array[6] = 38, 31 is smaller, so high = 5. Iteration 3: mid = 5, array[5] = 31, found at index 5. Three middle elements inspected.';

const SAMPLE_PARTIAL =
  'The first mid is 4 and the value is 23. Since 31 is bigger I go right. It ends at index 5.';

const SAMPLE_LINEAR_MISCONCEPTION =
  'Binary Search checks 3, 8, 12, 17, 23 and 31 one by one, so 6 elements are inspected.';

test('Turn 1 correct answer completes run with Demonstrated Understanding and 0 hints', async () => {
  const start = startNewRun();
  assert.equal(start.runState.turnCount, 0);

  const res = await processTutorTurn(
    { token: start.token, message: SAMPLE_CORRECT },
    {
      aiEvaluator: mockAi(() => ({
        classification: 'correct',
        misconception: 'none',
        matchedCheckpoints: {
          initialBounds: true,
          midSequence: true,
          boundaryUpdates: true,
          finalIndex: true,
          inspectionCount: true,
        },
        tutorMessage: 'Excellent trace!',
        evidenceSummary: 'Complete trace provided on Turn 1.',
        nextStepRecommendation:
          'Try tracing an absent target to observe when low > high.',
      })),
    }
  );

  assert.equal(res.ok, true);
  assert.equal(res.runState.status, 'completed');
  assert.equal(res.runState.turnCount, 1);
  assert.equal(res.runState.hintCount, 0);
  assert.equal(
    res.tutorResponse.summary.label,
    UNDERSTANDING_LABELS.DEMONSTRATED
  );
  assert.equal(res.meta.aiMode, 'live');

  // Cannot submit after run has ended
  const afterEnd = await processTutorTurn({
    token: res.token,
    message: 'Another message',
  });
  assert.equal(afterEnd.ok, false);
  assert.equal(afterEnd.statusCode, 409);
});

test('Partial then incorrect then incorrect follows 2-hint progression and reveals solution on Turn 3', async () => {
  const start = startNewRun();

  const turn1 = await processTutorTurn(
    { token: start.token, message: SAMPLE_PARTIAL },
    {
      aiEvaluator: mockAi(() => ({
        classification: 'partial',
        misconception: 'missing_boundary_updates',
        matchedCheckpoints: {
          initialBounds: false,
          midSequence: false,
          boundaryUpdates: false,
          finalIndex: true,
          inspectionCount: false,
        },
        tutorMessage:
          'You spotted mid = 4 (23), so how do low and high update after comparing 23 with 31?',
        evidenceSummary: '',
        nextStepRecommendation: '',
      })),
    }
  );

  assert.equal(turn1.runState.turnCount, 1);
  assert.equal(turn1.runState.hintCount, 1);
  assert.equal(turn1.tutorResponse.action, 'hint_1');

  const turn2 = await processTutorTurn(
    { token: turn1.token, message: 'Maybe low becomes 4?' },
    {
      aiEvaluator: mockAi(() => ({
        classification: 'incorrect',
        misconception: 'off_by_one_bounds',
        matchedCheckpoints: {
          initialBounds: false,
          midSequence: false,
          boundaryUpdates: false,
          finalIndex: false,
          inspectionCount: false,
        },
        tutorMessage:
          'Remember low = mid + 1 excludes mid itself, so update low to 5 and compute the next mid.',
        evidenceSummary: '',
        nextStepRecommendation: '',
      })),
    }
  );

  assert.equal(turn2.runState.turnCount, 2);
  assert.equal(turn2.runState.hintCount, 2);
  assert.equal(turn2.tutorResponse.action, 'hint_2');

  const turn3 = await processTutorTurn(
    { token: turn2.token, message: 'Still not sure' },
    {
      aiEvaluator: mockAi(() => ({
        classification: 'incorrect',
        misconception: 'incomplete_trace',
        matchedCheckpoints: {
          initialBounds: false,
          midSequence: false,
          boundaryUpdates: false,
          finalIndex: false,
          inspectionCount: false,
        },
        tutorMessage: 'Let us walk through the reference solution together.',
        evidenceSummary: 'Boundary updates remained incomplete after 2 hints.',
        nextStepRecommendation: 'Practise tracing low and high in a table.',
      })),
    }
  );

  assert.equal(turn3.runState.turnCount, 3);
  assert.equal(turn3.runState.hintCount, 2);
  assert.equal(turn3.runState.status, 'completed');
  assert.equal(turn3.tutorResponse.action, 'reveal_solution');
  assert.equal(
    turn3.tutorResponse.summary.label,
    UNDERSTANDING_LABELS.GETTING_STARTED
  );
  assert.ok(turn3.tutorResponse.summary.workedSolution.includes('index 5'));
});

test('Neutral clarification in Turn 1 caps hints at 1 and does not lower Demonstrated Understanding if Turn 2 is correct', async () => {
  const start = startNewRun();

  const turn1 = await processTutorTurn(
    { token: start.token, message: 'I split the array in half repeatedly.' },
    {
      aiEvaluator: mockAi(() => ({
        classification: 'needs_clarification',
        misconception: 'incomplete_trace',
        matchedCheckpoints: {
          initialBounds: false,
          midSequence: false,
          boundaryUpdates: false,
          finalIndex: false,
          inspectionCount: false,
        },
        tutorMessage:
          'Could you apply that to the practice array and state your initial bounds, middle checks, updates, final index, and count?',
        evidenceSummary: '',
        nextStepRecommendation: '',
      })),
    }
  );

  assert.equal(turn1.tutorResponse.action, 'clarify');
  assert.equal(turn1.runState.clarificationUsed, true);
  assert.equal(turn1.runState.hintCount, 0);
  assert.equal(turn1.runState.maxHints, 1);

  // Branch A: Turn 2 correct -> Demonstrated Understanding (clarification does NOT lower label!)
  const branchACorrect = await processTutorTurn(
    { token: turn1.token, message: SAMPLE_CORRECT },
    {
      aiEvaluator: mockAi(() => ({
        classification: 'correct',
        misconception: 'none',
        matchedCheckpoints: {
          initialBounds: true,
          midSequence: true,
          boundaryUpdates: true,
          finalIndex: true,
          inspectionCount: true,
        },
        tutorMessage: 'Spot on!',
        evidenceSummary: 'Demonstrated full trace after clarification.',
        nextStepRecommendation: 'Try tracing an absent target.',
      })),
    }
  );

  assert.equal(branchACorrect.runState.status, 'completed');
  assert.equal(
    branchACorrect.tutorResponse.summary.label,
    UNDERSTANDING_LABELS.DEMONSTRATED
  );

  // Branch B: Turn 2 wrong -> Hint 1 only, Turn 3 wrong -> solution revealed
  const branchBTurn2 = await processTutorTurn(
    { token: turn1.token, message: SAMPLE_LINEAR_MISCONCEPTION },
    {
      aiEvaluator: mockAi(() => ({
        classification: 'incorrect',
        misconception: 'linear_scan_confusion',
        matchedCheckpoints: {
          initialBounds: false,
          midSequence: false,
          boundaryUpdates: false,
          finalIndex: false,
          inspectionCount: false,
        },
        tutorMessage:
          'Start at low = 0 and high = 8 and compute the first middle index.',
        evidenceSummary: '',
        nextStepRecommendation: '',
      })),
    }
  );

  assert.equal(branchBTurn2.tutorResponse.action, 'hint_1');
  assert.equal(branchBTurn2.runState.hintCount, 1);
  assert.equal(branchBTurn2.runState.maxHints, 1);

  const branchBTurn3 = await processTutorTurn(
    { token: branchBTurn2.token, message: 'Still checking 3, 8, 12...' },
    {
      aiEvaluator: mockAi(() => ({
        classification: 'incorrect',
        misconception: 'linear_scan_confusion',
        matchedCheckpoints: {
          initialBounds: false,
          midSequence: false,
          boundaryUpdates: false,
          finalIndex: false,
          inspectionCount: false,
        },
        tutorMessage: 'Review the worked solution.',
        evidenceSummary: 'Needed worked solution.',
        nextStepRecommendation: 'Review mid calculation.',
      })),
    }
  );

  assert.equal(branchBTurn3.runState.status, 'completed');
  assert.equal(branchBTurn3.runState.hintCount, 1);
  assert.equal(branchBTurn3.tutorResponse.action, 'reveal_solution');
  assert.equal(
    branchBTurn3.tutorResponse.summary.label,
    UNDERSTANDING_LABELS.GETTING_STARTED
  );
});

test('Correct after Hint 1 earns Developing label', async () => {
  const start = startNewRun();
  const turn1 = await processTutorTurn(
    { token: start.token, message: SAMPLE_LINEAR_MISCONCEPTION },
    {
      aiEvaluator: mockAi(() => ({
        classification: 'incorrect',
        misconception: 'linear_scan_confusion',
        matchedCheckpoints: {
          initialBounds: false,
          midSequence: false,
          boundaryUpdates: false,
          finalIndex: false,
          inspectionCount: false,
        },
        tutorMessage:
          'Binary Search computes the first middle index from low = 0 and high = 8.',
        evidenceSummary: '',
        nextStepRecommendation: '',
      })),
    }
  );

  const turn2 = await processTutorTurn(
    { token: turn1.token, message: SAMPLE_CORRECT },
    {
      aiEvaluator: mockAi(() => ({
        classification: 'correct',
        misconception: 'none',
        matchedCheckpoints: {
          initialBounds: true,
          midSequence: true,
          boundaryUpdates: true,
          finalIndex: true,
          inspectionCount: true,
        },
        tutorMessage: 'Great correction!',
        evidenceSummary: 'Solved accurately after Hint 1.',
        nextStepRecommendation: 'Practise with an absent target.',
      })),
    }
  );

  assert.equal(turn2.runState.status, 'completed');
  assert.equal(turn2.runState.hintCount, 1);
  assert.equal(
    turn2.tutorResponse.summary.label,
    UNDERSTANDING_LABELS.DEVELOPING
  );
});

test('Show Solution button and plain text request end run immediately as Getting Started', async () => {
  const start1 = startNewRun();
  const buttonRes = await processTutorTurn({
    token: start1.token,
    action: 'show_solution',
    message: '',
  });
  assert.equal(buttonRes.runState.status, 'completed');
  assert.equal(buttonRes.runState.turnCount, 1);
  assert.equal(buttonRes.tutorResponse.action, 'reveal_solution');
  assert.equal(
    buttonRes.tutorResponse.summary.label,
    UNDERSTANDING_LABELS.GETTING_STARTED
  );

  const start2 = startNewRun();
  const textRes = await processTutorTurn({
    token: start2.token,
    message: 'Show me the answer',
  });
  assert.equal(textRes.runState.status, 'completed');
  assert.equal(textRes.runState.turnCount, 1);
  assert.equal(textRes.tutorResponse.action, 'reveal_solution');
});

test('Empty and off-topic inputs consume turns without incrementing hints; Turn 3 reveals solution', async () => {
  const start = startNewRun();

  const t1 = await processTutorTurn({ token: start.token, message: '   ' });
  assert.equal(t1.runState.turnCount, 1);
  assert.equal(t1.runState.hintCount, 0);
  assert.equal(t1.tutorResponse.action, 'redirect');

  const t2 = await processTutorTurn({
    token: t1.token,
    message: 'Tell me a joke about the weather',
  });
  assert.equal(t2.runState.turnCount, 2);
  assert.equal(t2.runState.hintCount, 0);
  assert.equal(t2.tutorResponse.action, 'redirect');

  const t3 = await processTutorTurn({
    token: t2.token,
    message: 'Explain bubble sort instead',
  });
  assert.equal(t3.runState.turnCount, 3);
  assert.equal(t3.runState.hintCount, 0);
  assert.equal(t3.runState.status, 'completed');
  assert.equal(t3.tutorResponse.action, 'reveal_solution');
  assert.equal(
    t3.tutorResponse.summary.label,
    UNDERSTANDING_LABELS.GETTING_STARTED
  );
});

test('Provider failure triggers clearly-labelled rule-based fallback without crashing and redirects arbitrary off-topic text without hints', async () => {
  const start = startNewRun();

  const offTopicFallback = await processTutorTurn(
    { token: start.token, message: 'I love pizza and playing guitar' },
    {
      aiEvaluator: async () => {
        throw new Error('HTTP 429: Quota exceeded');
      },
    }
  );
  assert.equal(offTopicFallback.ok, true);
  assert.equal(offTopicFallback.meta.aiMode, 'fallback');
  assert.equal(offTopicFallback.tutorResponse.action, 'redirect');
  assert.equal(offTopicFallback.runState.turnCount, 1);
  assert.equal(offTopicFallback.runState.hintCount, 0);

  const res = await processTutorTurn(
    { token: offTopicFallback.token, message: SAMPLE_CORRECT },
    {
      aiEvaluator: async () => {
        throw new Error('HTTP 429: Quota exceeded');
      },
    }
  );

  assert.equal(res.ok, true);
  assert.equal(res.meta.aiMode, 'fallback');
  assert.match(res.meta.fallbackReason, /429/);
  assert.equal(res.runState.status, 'completed');
  assert.equal(
    res.tutorResponse.summary.label,
    UNDERSTANDING_LABELS.DEMONSTRATED
  );
});

test('Tampered HMAC state token is rejected', async () => {
  const start = startNewRun();
  const tampered = `${start.token.slice(0, -4)}xxxx`;

  const res = await processTutorTurn({
    token: tampered,
    message: SAMPLE_CORRECT,
  });
  assert.equal(res.ok, false);
  assert.equal(res.statusCode, 400);
});

test('Disallowed Turn 2 clarification from AI is converted into Hint 1 rather than a second clarification', async () => {
  const start = startNewRun();
  const turn1 = await processTutorTurn(
    { token: start.token, message: 'I split the array in half.' },
    {
      aiEvaluator: mockAi(() => ({
        classification: 'needs_clarification',
        misconception: 'incomplete_trace',
        matchedCheckpoints: {
          initialBounds: false,
          midSequence: false,
          boundaryUpdates: false,
          finalIndex: false,
          inspectionCount: false,
        },
        tutorMessage: 'Which bounds and middle checks are you using?',
        evidenceSummary: '',
        nextStepRecommendation: '',
      })),
    }
  );
  assert.equal(turn1.tutorResponse.action, 'clarify');

  const turn2 = await processTutorTurn(
    { token: turn1.token, message: 'Still general splitting.' },
    {
      aiEvaluator: mockAi(() => ({
        classification: 'needs_clarification',
        misconception: 'incomplete_trace',
        matchedCheckpoints: {
          initialBounds: false,
          midSequence: false,
          boundaryUpdates: false,
          finalIndex: false,
          inspectionCount: false,
        },
        tutorMessage: 'Can you clarify again?',
        evidenceSummary: '',
        nextStepRecommendation: '',
      })),
    }
  );
  assert.equal(turn2.tutorResponse.action, 'hint_1');
  assert.equal(turn2.runState.hintCount, 1);
  assert.notEqual(turn2.tutorResponse.message, 'Can you clarify again?');
});

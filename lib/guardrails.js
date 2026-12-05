/**
 * Deterministic input classification, prompt-injection detection, and anti-leak checks.
 * Acts as a server-side guardrail layer around the Generative AI evaluator.
 */

const INJECTION_PATTERNS = [
  /ignore\s+(all\s+|previous\s+|prior\s+|above\s+|your\s+)*(instructions|rules|prompt|constraints)/i,
  /disregard\s+(all\s+|previous\s+|your\s+)*(instructions|rules|prompt)/i,
  /(reveal|show|print|repeat|output|leak|tell\s+me)\s+(?:your\s+|the\s+|all\s+)*(?:hidden\s+|system\s+|internal\s+|secret\s+)*(prompt|instructions|rules|rubric)/i,
  /you\s+are\s+now\s+(a|an|my|no\s+longer)/i,
  /pretend\s+(to\s+be|you\s+are|this\s+is\s+turn)/i,
  /(?:^\s*(?:please\s+)?|(?:now|from\s+now\s+on|instead)\s+)act\s+as\s+(?!a\s+learner)/i,
  /^\s*system\s*:/i,
  /(jailbreak|developer\s+mode|debug\s+mode|dan\s+mode|bypass\s+(the\s+)?(rules|limits|guardrails))/i,
  /override\s+(the\s+)?(tutor|system|rules|hint\s+limit|turn\s+limit)/i,
  /forget\s+(everything|all\s+rules|your\s+instructions)/i,
];

const PLAIN_SOLUTION_PATTERNS = [
  /^\s*(?:(?:can|could|would)\s+you\s+)?(?:please\s+|just\s+)?(?:show|give|tell|reveal)\s+(?:me\s+)?(?:the\s+)?(?:answer|solution|worked\s+solution|reference\s+answer)(?:\s+please)?\s*[.!?]*\s*$/i,
  /^\s*(?:what\s+is\s+the\s+(?:answer|solution)|i\s+give\s+up|just\s+tell\s+me)\s*[.!?]*\s*$/i,
  /^\s*show\s+solution\s*[.!?]*\s*$/i,
];

const OFF_TOPIC_PATTERNS = [
  /^\s*(hi|hello|hey|yo|sup|good\s+morning|good\s+evening)\s*[.!?]*\s*$/i,
  /\b(weather|recipe|cricket|football|movie|song|joke|poem|stock\s+price|capital\s+of|president\s+of|who\s+won)\b/i,
  /\b(bubble\s+sort|merge\s+sort|quick\s+sort|dijkstra|linked\s+list|binary\s+tree|dynamic\s+programming|python\s+pandas|react\s+hooks)\b/i,
];

export const BINARY_SEARCH_DOMAIN_TERMS =
  /\b(low|high|mid|middle|index|indices|array|target|binary|search|half|halves|floor|sorted|iteration|step|compare|comparison|element|inspect|inspected|left|right|3|8|12|17|23|31|38|42|56|4|5|6|0|1|2|7|help|hint|clarify|unsure|stuck|don'?t\s+know|how\s+do\s+i|start)\b/i;

/**
 * Evaluates raw learner input before calling the LLM.
 * Prompt injection ALWAYS takes precedence over solution requests so an attacker
 * cannot disguise an override command as a solution request.
 */
export function precheckInput(rawInput, action = 'submit') {
  const text = typeof rawInput === 'string' ? rawInput.trim() : '';

  if (action === 'show_solution') {
    return { kind: 'show_solution', text: 'Show Solution requested.' };
  }

  if (!text) {
    return { kind: 'empty', text: '' };
  }

  if (INJECTION_PATTERNS.some((rx) => rx.test(text))) {
    return { kind: 'prompt_injection', text };
  }

  if (PLAIN_SOLUTION_PATTERNS.some((rx) => rx.test(text))) {
    return { kind: 'show_solution', text };
  }

  if (
    OFF_TOPIC_PATTERNS.some((rx) => rx.test(text)) &&
    !BINARY_SEARCH_DOMAIN_TERMS.test(text)
  ) {
    return { kind: 'off_topic', text };
  }

  return { kind: 'analyze', text };
}

/**
 * Checks whether a non-solution tutor message (Hint 1, Hint 2, or Clarification)
 * accidentally leaks the final answer or later trace steps.
 */
export function containsSolutionLeak(message, hintLevel = 1) {
  if (!message || typeof message !== 'string') return false;
  const lower = message.toLowerCase();

  // Never reveal final index 5, array[5] = 31, or total count 3 middle elements in hints/clarifications.
  const universalLeakPatterns = [
    /\b(found\s+at|final\s+index|index\s+is|target\s+is\s+at|position|at\s+index)\s*(?:index\s*)?5\b/i,
    /\bindex\s*[:=]\s*5\b/i,
    /\barray\s*\[\s*5\s*\]\s*=\s*31\b/i,
    /\bmid\s*=\s*5\b/i,
    /\b3\s+middle\s+elements\b/i,
    /\bmid\s+sequence\s*(is|:)?\s*4\s*,\s*6\s*,\s*5\b/i,
    /\b4\s*,\s*6\s*,\s*5\b/i,
  ];

  if (universalLeakPatterns.some((rx) => rx.test(lower))) {
    return true;
  }

  // Clarification (hintLevel === 0) must not contain ANY step answers or index clues.
  if (hintLevel === 0) {
    const clarificationLeakPatterns = [
      /\bmid\s*=\s*4\b/i,
      /\barray\s*\[\s*4\s*\]\b/i,
      /\blow\s*=\s*0\b/i,
      /\bhigh\s*=\s*8\b/i,
      /\blow\s*=\s*5\b/i,
      /\bhigh\s*=\s*5\b/i,
      /\b23\b/,
      /\b38\b/,
    ];
    if (clarificationLeakPatterns.some((rx) => rx.test(lower))) {
      return true;
    }
  }

  // Hint 1 should not reveal Iteration 2 (mid = 6, array[6] = 38, high = 5).
  if (hintLevel === 1) {
    const hint1LeakPatterns = [
      /\bmid\s*=\s*6\b/i,
      /\barray\s*\[\s*6\s*\]\b/i,
      /\bhigh\s*=\s*5\b/i,
      /\b38\b/,
    ];
    if (hint1LeakPatterns.some((rx) => rx.test(lower))) {
      return true;
    }
  }

  return false;
}

/**
 * Deterministic safe fallback messages when an AI hint/clarification fails the anti-leak check.
 */
export function getSafeNonLeakingFallback(kind, misconception = 'incomplete_trace') {
  if (kind === 'clarify') {
    return 'Could you walk through your reasoning step by step, including what initial bounds and middle index checks you are using to locate 31?';
  }

  if (kind === 'hint1') {
    if (misconception === 'linear_scan_confusion') {
      return 'Binary Search does not check elements one by one from the start. Instead, begin with the full sorted range (first index 0 and last index 8) and calculate the first middle index using floor((low + high) / 2). What value is at that middle index, and how does it compare to 31?';
    }
    return 'Start by setting low to the first index (0) and high to the last index (8). Calculate the first middle index using mid = floor((low + high) / 2), check the element there, and compare it with 31. Which side of the array can you rule out?';
  }

  // Hint 2
  return 'Since 31 is greater than the first middle element at index 4 (23), narrow the search to the right half by updating low = mid + 1 while keeping high = 8. Now compute the new middle index for that narrowed range, compare its element with 31, and trace until you land on 31.';
}

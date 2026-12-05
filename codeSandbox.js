import vm from 'node:vm';
import { CODE_TEST_CASES } from './conceptCard.js';

const MAX_CODE_LENGTH = 4000;
const EXECUTION_TIMEOUT_MS = 250;

const BLOCKED_CODE_PATTERNS = [
  /\brequire\s*\(/,
  /\bimport\s*\(/,
  /\bprocess\b/,
  /\bglobal\b/,
  /\bglobalThis\b/,
  /\bBuffer\b/,
  /\bchild_process\b/,
  /\bfs\b/,
  /\bfetch\s*\(/,
  /\beval\s*\(/,
  /\bFunction\s*\(/,
  /\bconstructor\b/,
  /__proto__/,
];

/**
 * Evaluates a learner-written JavaScript `binarySearch(arr, target)` function
 * inside an isolated Node `vm` context with no filesystem, network, env, or string-eval access.
 * All test arrays are parsed inside the VM realm so no host objects are shared.
 */
export function evaluateBinarySearchCode(sourceCode) {
  if (typeof sourceCode !== 'string' || !sourceCode.trim()) {
    return {
      ok: false,
      error: 'Please enter a JavaScript binarySearch(arr, target) function.',
      results: [],
    };
  }

  if (sourceCode.length > MAX_CODE_LENGTH) {
    return {
      ok: false,
      error: `Code exceeds the ${MAX_CODE_LENGTH}-character limit.`,
      results: [],
    };
  }

  if (BLOCKED_CODE_PATTERNS.some((rx) => rx.test(sourceCode))) {
    return {
      ok: false,
      error:
        'Blocked identifier detected. Only pure algorithmic JavaScript for binarySearch(arr, target) is permitted.',
      results: [],
    };
  }

  const sandboxGlobals = Object.create(null);
  const context = vm.createContext(sandboxGlobals, {
    codeGeneration: { strings: false, wasm: false },
  });

  try {
    const compiledHarness = new vm.Script(
      `"use strict";\n${sourceCode}\n;if (typeof binarySearch !== 'function') { throw new Error('Define a function named binarySearch(arr, target).'); }`,
      { filename: 'learner-submission.js' }
    );

    compiledHarness.runInContext(context, {
      timeout: EXECUTION_TIMEOUT_MS,
    });

    const results = CODE_TEST_CASES.map((tc, idx) => {
      try {
        // Construct input inside the VM realm using a JSON literal so no host object enters the sandbox.
        const invocation = `binarySearch(${JSON.stringify(tc.array)}, ${JSON.stringify(tc.target)})`;
        const actual = vm.runInContext(invocation, context, {
          timeout: EXECUTION_TIMEOUT_MS,
        });

        return {
          testCase: idx + 1,
          array: tc.array,
          target: tc.target,
          expected: tc.expected,
          actual: typeof actual === 'number' ? actual : String(actual),
          passed: actual === tc.expected,
          error: null,
        };
      } catch (err) {
        return {
          testCase: idx + 1,
          array: tc.array,
          target: tc.target,
          expected: tc.expected,
          actual: null,
          passed: false,
          error: err.message || 'Execution error',
        };
      }
    });

    const passedCount = results.filter((r) => r.passed).length;

    return {
      ok: true,
      passedCount,
      totalCount: results.length,
      allPassed: passedCount === results.length,
      results,
    };
  } catch (err) {
    return {
      ok: false,
      error: err.message || 'Compilation or runtime error.',
      results: [],
    };
  }
}

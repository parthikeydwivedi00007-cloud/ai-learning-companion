import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateBinarySearchCode } from '../lib/codeSandbox.js';

const VALID_CODE = `
function binarySearch(arr, target) {
  let low = 0;
  let high = arr.length - 1;
  while (low <= high) {
    const mid = Math.floor((low + high) / 2);
    if (arr[mid] === target) return mid;
    if (arr[mid] < target) low = mid + 1;
    else high = mid - 1;
  }
  return -1;
}
`;

test('Valid binarySearch implementation passes all 6 Concept Card test cases', () => {
  const res = evaluateBinarySearchCode(VALID_CODE);
  assert.equal(res.ok, true);
  assert.equal(res.passedCount, 6);
  assert.equal(res.totalCount, 6);
  assert.equal(res.allPassed, true);
});

test('Buggy off-by-one implementation reports failing edge cases', () => {
  const buggy = `
function binarySearch(arr, target) {
  let low = 0;
  let high = arr.length - 1;
  while (low < high) {
    const mid = Math.floor((low + high) / 2);
    if (arr[mid] === target) return mid;
    if (arr[mid] < target) low = mid + 1;
    else high = mid - 1;
  }
  return -1;
}
`;
  const res = evaluateBinarySearchCode(buggy);
  assert.equal(res.ok, true);
  assert.equal(res.allPassed, false);
  assert.ok(res.passedCount < 6);
});

test('Infinite loop times out safely inside sandbox', () => {
  const infinite = `
function binarySearch(arr, target) {
  while (true) {}
}
`;
  const res = evaluateBinarySearchCode(infinite);
  assert.equal(res.ok, true);
  assert.equal(res.passedCount, 0);
  assert.match(res.results[0].error, /timed out/i);
});

test('Blocked globals and sandbox escape attempts are rejected safely', () => {
  const blocked = `
function binarySearch(arr, target) {
  return process.env.GEMINI_API_KEY;
}
`;
  const res = evaluateBinarySearchCode(blocked);
  assert.equal(res.ok, false);
  assert.match(res.error, /Blocked identifier/i);

  const indirectKeywordEscape = `
function binarySearch(arr, target) {
  const F = arr['con' + 'structor']['con' + 'structor'];
  return F('return process')();
}
`;
  const res2 = evaluateBinarySearchCode(indirectKeywordEscape);
  assert.equal(res2.ok, false);
  assert.match(res2.error, /Blocked identifier/i);

  const codeGenEscape = `
function binarySearch(arr, target) {
  const F = arr['con' + 'structor']['con' + 'structor'];
  return F('return 5')();
}
`;
  const res3 = evaluateBinarySearchCode(codeGenEscape);
  assert.equal(res3.ok, true);
  assert.equal(res3.passedCount, 0);
  assert.match(res3.results[0].error, /Code generation from strings disallowed/i);
});

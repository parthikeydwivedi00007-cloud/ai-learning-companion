/**
 * Single source of truth for the PromptWars Binary Search Concept Card.
 * All AI prompts, guardrails, worked solutions, and stretch tests derive from this module.
 */

export const PRACTICE_PROBLEM = Object.freeze({
  array: [3, 8, 12, 17, 23, 31, 38, 42, 56],
  target: 31,
  requiredPoints: [
    'The initial values of low and high.',
    'The mid index and corresponding array element in every iteration.',
    'How low or high changes after each comparison.',
    'The final index at which the target is found.',
    'The number of middle elements inspected.',
  ],
});

export const REFERENCE_TRACE = Object.freeze([
  {
    iteration: 1,
    low: 0,
    high: 8,
    mid: 4,
    arrayMid: 23,
    comparison: '31 is greater than 23',
    update: 'Set low = 5',
    decision: '31 is greater. Set low = 5',
  },
  {
    iteration: 2,
    low: 5,
    high: 8,
    mid: 6,
    arrayMid: 38,
    comparison: '31 is smaller than 38',
    update: 'Set high = 5',
    decision: '31 is smaller. Set high = 5',
  },
  {
    iteration: 3,
    low: 5,
    high: 5,
    mid: 5,
    arrayMid: 31,
    comparison: '31 equals 31',
    update: 'None',
    decision: 'Target found',
  },
]);

export const REFERENCE_RESULT = Object.freeze({
  target: 31,
  foundIndex: 5,
  middleElementsInspected: 3,
  searchSuccessful: true,
  midSequence: [4, 6, 5],
});

export const UNDERSTANDING_LABELS = Object.freeze({
  DEMONSTRATED: 'Demonstrated Understanding',
  DEVELOPING: 'Developing',
  GETTING_STARTED: 'Getting Started',
});

export const CONCEPT_CARD_SUMMARY = Object.freeze({
  title: 'Binary Search',
  learningObjective:
    'Explain how Binary Search works on a sorted array, trace the changes to its search boundaries, and identify the position of a target element.',
  algorithmSteps: [
    'Initialise low to the first index (0) and high to the last index (n - 1).',
    'Calculate the middle index: mid = floor((low + high) / 2).',
    'Compare array[mid] with the target: if equal, target is found; if array[mid] < target, update low = mid + 1; if array[mid] > target, update high = mid - 1.',
    'Repeat while low <= high.',
    'If low > high, the target is not present.',
  ],
  importantPoints: [
    'The input must be sorted in ascending order.',
    'Array indexing starts from zero.',
    'Each iteration eliminates approximately half of the remaining search range.',
    'Time complexity: O(log n).',
    'Auxiliary space for the iterative approach: O(1).',
    'This card assumes all array elements are distinct.',
  ],
  checkpoints: [
    'Why Binary Search requires sorted input.',
    'How the middle index is calculated.',
    'Why one half of the search range can be discarded.',
    'How low and high are updated.',
    'Why the algorithm terminates when the target is found or the search range becomes invalid.',
  ],
});

export const WORKED_SOLUTION_TEXT = [
  'Worked Reference Solution (Array: [3, 8, 12, 17, 23, 31, 38, 42, 56], Target: 31):',
  '- Initialisation: low = 0, high = 8.',
  '- Iteration 1: mid = floor((0 + 8) / 2) = 4 -> array[4] = 23. Since 31 > 23, discard the left half and set low = 4 + 1 = 5.',
  '- Iteration 2: mid = floor((5 + 8) / 2) = 6 -> array[6] = 38. Since 31 < 38, discard the right half and set high = 6 - 1 = 5.',
  '- Iteration 3: mid = floor((5 + 5) / 2) = 5 -> array[5] = 31. Target found at index 5.',
  '- Final Result: Target 31 is found at index 5 after inspecting 3 middle elements (indices 4, 6, 5).',
].join('\n');

export const CODE_TEST_CASES = Object.freeze([
  { array: [3, 8, 12, 17, 23, 31, 38, 42, 56], target: 31, expected: 5 },
  { array: [2, 5, 9, 14, 18, 21, 27], target: 2, expected: 0 },
  { array: [2, 5, 9, 14, 18, 21, 27], target: 27, expected: 6 },
  { array: [1, 4, 7, 10, 13], target: 6, expected: -1 },
  { array: [], target: 9, expected: -1 },
  { array: [8], target: 8, expected: 0 },
]);

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Brain,
  Check,
  ChevronDown,
  CircleHelp,
  Code2,
  Download,
  FileText,
  Flame,
  Heart,
  Lightbulb,
  ListChecks,
  PanelLeftClose,
  PanelLeftOpen,
  Pause,
  Play,
  Printer,
  RotateCcw,
  Sparkles,
  Star,
  Target,
} from 'lucide-react';
import { MiniLessonVideo, StudyBuddy } from './StudyAnimations';
import {
  getStudyStats,
  loadStudyState,
  saveStudyState,
  toggleFavorite,
  updateSession,
  upsertSession,
  type FavoriteNote,
  type StudyMode,
  type StudySession,
  type StudyState,
} from '../studyStore';

interface StudyWorkspaceProps {
  onOpenTutor: () => void;
}

const MODE_INFO: Record<
  StudyMode,
  { label: string; title: string; subtitle: string; intro: string; sections: { title: string; body: string; bullets?: string[] }[]; takeaway: string; check: string; answer: string }
> = {
  explain: {
    label: 'Explain Simply',
    title: 'Binary search, made simple',
    subtitle: 'Build the idea before memorizing the steps.',
    intro: 'Binary Search finds a value in a sorted list by checking the middle and discarding the half that cannot contain the answer. Each check cuts the remaining search area roughly in half.',
    sections: [
      { title: 'A familiar example', body: 'Think of finding a word in a dictionary: open near the middle, decide which half can contain the word, then repeat in that half.' },
      { title: 'Try the target 31', body: 'In [3, 8, 12, 17, 23, 31, 38, 42, 56], start with low = 0 and high = 8. Check the middle value 23. Since 23 is smaller than 31, the answer must be to the right.' },
      { title: 'Keep narrowing', body: 'The next middle is 38, which is too large. Move high left. The remaining middle is 31, found at index 5.' },
    ],
    takeaway: 'Binary Search only works correctly when the input is sorted.',
    check: 'Why can we safely discard the left half after checking 23?',
    answer: 'Because the list is sorted and 23 is less than 31, every value to its left is also too small.',
  },
  walkthrough: {
    label: 'Step-by-Step',
    title: 'Walk through every comparison',
    subtitle: 'Follow the boundaries as the search range shrinks.',
    intro: 'Target: 31 · Array: [3, 8, 12, 17, 23, 31, 38, 42, 56]',
    sections: [
      { title: '01 · Start in the middle', body: 'low = 0, high = 8. mid = floor((0 + 8) / 2) = 4. The value at index 4 is 23.', bullets: ['23 < 31, so discard indices 0–4.', 'Update low = mid + 1 = 5.'] },
      { title: '02 · Search the right half', body: 'low = 5, high = 8. mid = floor((5 + 8) / 2) = 6. The value at index 6 is 38.', bullets: ['38 > 31, so discard indices 6–8.', 'Update high = mid - 1 = 5.'] },
      { title: '03 · Confirm the target', body: 'low = 5, high = 5. mid = 5 and array[5] = 31, so the target is found.', bullets: ['Final index: 5 (zero-based).', 'Middle elements inspected: 3.'] },
    ],
    takeaway: 'When a middle value is too small, set low = mid + 1. When it is too large, set high = mid - 1.',
    check: 'After the first comparison, what are low and high?',
    answer: 'low = 5 and high = 8.',
  },
  quiz: {
    label: 'Active Recall',
    title: 'Recall it before you reveal it',
    subtitle: 'Answer from memory, then review the reason.',
    intro: 'A short practice set checks the key decisions in the prescribed Binary Search problem.',
    sections: [
      { title: 'Quiz rhythm', body: 'Try a hint first if needed. Choose an answer, check it, and use the explanation to repair the idea—not just memorize the option.' },
    ],
    takeaway: 'Explain the boundary change as well as the final index.',
    check: 'What is the first midpoint index for low = 0 and high = 8?',
    answer: '4, because floor((0 + 8) / 2) = 4.',
  },
  flashcards: {
    label: 'Flashcards',
    title: 'Quick cards, active memory',
    subtitle: 'Recall the rule first; flip only when you are ready.',
    intro: 'Use the hint if you get stuck, then reveal the answer and rate how well you remembered it.',
    sections: [
      { title: 'How to study these cards', body: 'Say the answer in your own words before revealing it. Mark “Got it” only if you could explain the rule without the card.' },
    ],
    takeaway: 'Retrieval practice works best when you attempt an answer before looking.',
    check: 'What must be true about the array before Binary Search begins?',
    answer: 'The array must be sorted.',
  },
  cheatsheet: {
    label: 'Cheatsheet',
    title: 'Binary Search at a glance',
    subtitle: 'A compact reference for practice and exam review.',
    intro: 'Use this checklist to trace a search without skipping the boundary logic.',
    sections: [
      { title: 'Core loop', body: 'Keep searching while low <= high.', bullets: ['mid = floor((low + high) / 2)', 'If array[mid] = target: return mid.', 'If array[mid] < target: low = mid + 1.', 'If array[mid] > target: high = mid - 1.'] },
      { title: 'Remember', body: 'Input must be sorted; indices are zero-based; each comparison removes about half of the remaining range.', bullets: ['Time: O(log n)', 'Extra space: O(1) for an iterative version.', 'If low > high, the target is absent.'] },
      { title: 'Practice result', body: 'For target 31 in the provided array, the checks are 23 → 38 → 31. The target is at index 5.' },
    ],
    takeaway: 'Every boundary update must exclude the midpoint already checked.',
    check: 'Why do we use mid + 1 or mid - 1 instead of keeping mid in the range?',
    answer: 'The midpoint has already been checked, so keeping it could repeat the same comparison forever.',
  },
};

const MODES: { id: StudyMode; icon: typeof BookOpen }[] = [
  { id: 'explain', icon: Sparkles },
  { id: 'walkthrough', icon: ListChecks },
  { id: 'quiz', icon: Brain },
  { id: 'flashcards', icon: BookOpen },
  { id: 'cheatsheet', icon: FileText },
];

const PROMPTS = [
  { label: 'Coding', mode: 'walkthrough' as StudyMode, text: 'Trace the loop and boundary updates like a code debugger.' },
  { label: 'Math', mode: 'explain' as StudyMode, text: 'Focus on the midpoint formula and why floor is used.' },
  { label: 'Science', mode: 'explain' as StudyMode, text: 'Think of each comparison as narrowing a measured interval.' },
  { label: 'Language', mode: 'cheatsheet' as StudyMode, text: 'Review low, high, midpoint, target, and sorted in plain language.' },
  { label: 'Exam prep', mode: 'quiz' as StudyMode, text: 'Practice the rules and common boundary mistakes under exam conditions.' },
];

const CORE_QUESTIONS = [
  { prompt: 'At the start, low = 0 and high = 8. What is mid?', options: ['3', '4', '5'], answer: 1, hint: 'Add the boundaries, divide by two, then take the floor.', why: 'floor((0 + 8) / 2) is 4.' },
  { prompt: 'The first checked value is 23 and the target is 31. What changes?', options: ['high becomes 3', 'low becomes 5', 'low stays 4'], answer: 1, hint: 'The list is sorted, so a larger target must be to the right.', why: '23 is less than 31, so discard the midpoint and the values before it: low = 4 + 1 = 5.' },
  { prompt: 'With low = 5 and high = 8, what is mid?', options: ['5', '6', '7'], answer: 1, hint: 'Compute floor((5 + 8) / 2).', why: 'floor(13 / 2) is 6.' },
  { prompt: 'At index 6 the value is 38. The target is 31. What is the new high?', options: ['6', '5', '4'], answer: 1, hint: 'The target must be to the left; exclude the checked midpoint.', why: '38 is greater than 31, so high = 6 - 1 = 5.' },
  { prompt: 'Where is 31 found in the given array?', options: ['Index 4', 'Index 5', 'Index 6'], answer: 1, hint: 'The last remaining range has low = high = 5.', why: 'The target is at array[5]. The indices start at zero.' },
];

const HARD_QUESTIONS = [
  { prompt: 'Search for 30. At mid = 5 the value is 31. What should high become?', options: ['5', '4', '6'], answer: 1, hint: 'The midpoint was checked and is too large.', why: 'high = mid - 1 = 4. The remaining range is now empty because low is 5.' },
  { prompt: 'For target 30, low = 5 and high = 4. What does that mean?', options: ['Search the array again', 'Target is absent', 'Target is at index 4'], answer: 1, hint: 'The loop condition is low <= high.', why: 'Since 5 > 4, no indices remain to check, so the target is absent.' },
  { prompt: 'Why does Binary Search need sorted input?', options: ['It uses fewer variables', 'Order tells us which half to discard', 'It avoids using a midpoint'], answer: 1, hint: 'Ask what the comparison tells you about values on either side.', why: 'The comparison only identifies the correct half when values are ordered.' },
];

const CARDS = [
  { front: 'What does low represent?', back: 'The first index that may still contain the target.', hint: 'It marks the left edge of the remaining search range.' },
  { front: 'What does high represent?', back: 'The last index that may still contain the target.', hint: 'It marks the right edge of the remaining search range.' },
  { front: 'What if array[mid] is smaller than the target?', back: 'Set low = mid + 1 and search the right half.', hint: 'The target must be to the right in a sorted array.' },
  { front: 'What if array[mid] is larger than the target?', back: 'Set high = mid - 1 and search the left half.', hint: 'The target must be to the left in a sorted array.' },
  { front: 'When do we know the target is absent?', back: 'When low > high; the search range is empty.', hint: 'Look at the loop condition low <= high.' },
];

const SEARCH_VALUES = [3, 8, 12, 17, 23, 31, 38, 42, 56];
const SIMPLE_ANIMATION = [
  { title: 'Start at the middle', detail: 'The middle value is 23. Since 31 is larger, the target must be somewhere to its right.', low: 0, high: 8, checked: 4 },
  { title: 'Skip the left half', detail: 'Because the list is sorted and 23 < 31, every value up to index 4 can be ruled out.', low: 5, high: 8, checked: 4 },
  { title: 'Narrow it again', detail: 'The new middle is 38. It is too large, so the possible range shrinks back to index 5.', low: 5, high: 5, checked: 6 },
  { title: 'Found 31', detail: 'The only remaining value is 31 at index 5. Three comparisons found it.', low: 5, high: 5, checked: 5 },
];

function sessionLabel(session: StudySession): string {
  return MODE_INFO[session.mode].label + ' · ' + new Date(session.startedAt).toLocaleDateString();
}

function buildMarkdown(mode: StudyMode): string {
  const info = MODE_INFO[mode];
  return [
    '# ' + info.title,
    '',
    'Topic: Binary Search',
    '',
    info.intro,
    '',
    ...info.sections.flatMap((section) => [
      '## ' + section.title,
      '',
      section.body,
      ...(section.bullets || []).map((item) => '- ' + item),
      '',
    ]),
    '## Key takeaway',
    '',
    info.takeaway,
    '',
    '## Quick check',
    '',
    info.check,
    '',
    'Answer: ' + info.answer,
  ].join('\n');
}

export function StudyWorkspace({ onOpenTutor }: StudyWorkspaceProps) {
  const [mode, setMode] = useState<StudyMode>('explain');
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [studyState, setStudyState] = useState<StudyState>(loadStudyState);
  const [lens, setLens] = useState<(typeof PROMPTS)[number] | null>(null);
  const [quickAnswerOpen, setQuickAnswerOpen] = useState(false);
  const [difficulty, setDifficulty] = useState<'core' | 'hard'>('core');
  const [questionIndex, setQuestionIndex] = useState(0);
  const [selectedChoice, setSelectedChoice] = useState<number | null>(null);
  const [graded, setGraded] = useState(false);
  const [hintOpen, setHintOpen] = useState(false);
  const [whyOpen, setWhyOpen] = useState(false);
  const [cardIndex, setCardIndex] = useState(0);
  const [cardFlipped, setCardFlipped] = useState(false);
  const [cardHintOpen, setCardHintOpen] = useState(false);
  const [cardRated, setCardRated] = useState<boolean | null>(null);
  const [savedNoteId, setSavedNoteId] = useState<string | null>(null);
  const [animationStep, setAnimationStep] = useState(0);
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const [animationPlaying, setAnimationPlaying] = useState(!reducedMotion);
  const currentSessionId = useRef('');
  const previousMode = useRef<StudyMode | null>(null);

  useEffect(() => saveStudyState(studyState), [studyState]);

  useEffect(() => {
    if (reducedMotion || mode !== 'explain' || !animationPlaying || animationStep >= SIMPLE_ANIMATION.length - 1) return;
    const timer = window.setTimeout(() => setAnimationStep((step) => step + 1), 2100);
    return () => window.clearTimeout(timer);
  }, [animationStep, animationPlaying, mode, reducedMotion]);

  useEffect(() => {
    if (animationStep === SIMPLE_ANIMATION.length - 1) setAnimationPlaying(false);
  }, [animationStep]);

  useEffect(() => {
    if (previousMode.current === mode) return;
    previousMode.current = mode;
    const session: StudySession = {
      id: 'study-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7),
      mode,
      topic: 'Binary Search',
      startedAt: new Date().toISOString(),
      correctAnswers: 0,
      answeredQuestions: 0,
      reviewedCards: 0,
    };
    currentSessionId.current = session.id;
    setStudyState((state) => upsertSession(state, session));
  }, [mode]);

  const info = MODE_INFO[mode];
  const stats = useMemo(() => getStudyStats(studyState.sessions), [studyState.sessions]);
  const questions = difficulty === 'hard' ? HARD_QUESTIONS : CORE_QUESTIONS;
  const question = questions[questionIndex % questions.length];
  const card = CARDS[cardIndex % CARDS.length];
  const visualStep = SIMPLE_ANIMATION[animationStep];
  const isFavorite = studyState.favorites.some((favorite) => favorite.id === mode);
  const savedNote = studyState.favorites.find((favorite) => favorite.id === savedNoteId);

  function changeMode(nextMode: StudyMode) {
    setMode(nextMode);
    setLens(null);
    setQuickAnswerOpen(false);
    setSavedNoteId(null);
    setQuestionIndex(0);
    setSelectedChoice(null);
    setGraded(false);
    setHintOpen(false);
    setWhyOpen(false);
    setCardIndex(0);
    setCardFlipped(false);
    setCardHintOpen(false);
    setCardRated(null);
  }

  function recordAnswer(correct: boolean) {
    const id = currentSessionId.current;
    setStudyState((state) =>
      updateSession(state, id, (session) => ({
        ...session,
        answeredQuestions: session.answeredQuestions + 1,
        correctAnswers: session.correctAnswers + (correct ? 1 : 0),
      }))
    );
  }

  function gradeQuiz() {
    if (selectedChoice === null || graded) return;
    setGraded(true);
    recordAnswer(selectedChoice === question.answer);
  }

  function advanceQuestion() {
    setQuestionIndex((index) => index + 1);
    setSelectedChoice(null);
    setGraded(false);
    setHintOpen(false);
    setWhyOpen(false);
  }

  function rateCard(gotIt: boolean) {
    if (cardRated !== null) return;
    setCardRated(gotIt);
    const id = currentSessionId.current;
    setStudyState((state) =>
      updateSession(state, id, (session) => ({
        ...session,
        reviewedCards: session.reviewedCards + 1,
        answeredQuestions: session.answeredQuestions + 1,
        correctAnswers: session.correctAnswers + (gotIt ? 1 : 0),
      }))
    );
  }

  function nextCard() {
    setCardIndex((index) => index + 1);
    setCardFlipped(false);
    setCardHintOpen(false);
    setCardRated(null);
  }

  function restartSimpleAnimation() {
    setAnimationStep(0);
    setAnimationPlaying(!reducedMotion);
  }

  function toggleSimpleAnimation() {
    if (animationStep >= SIMPLE_ANIMATION.length - 1) {
      restartSimpleAnimation();
      return;
    }
    setAnimationPlaying((playing) => !playing);
  }

  function advanceSimpleAnimation() {
    setAnimationStep((step) => Math.min(step + 1, SIMPLE_ANIMATION.length - 1));
  }

  function toggleCurrentFavorite() {
    const favorite: FavoriteNote = {
      id: mode,
      title: info.title,
      mode,
      content: buildMarkdown(mode),
      savedAt: new Date().toISOString(),
    };
    setStudyState((state) => toggleFavorite(state, favorite));
    setSavedNoteId(isFavorite ? null : mode);
  }

  function downloadNotes() {
    const blob = new Blob([buildMarkdown(mode)], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'binary-search-' + mode + '-notes.md';
    link.click();
    URL.revokeObjectURL(url);
  }

  const scoreLine = stats.accuracy === null ? 'No quiz answers yet' : stats.accuracy + '% accuracy';

  return (
    <div className={sidebarOpen ? 'study-workspace' : 'study-workspace sidebar-collapsed'}>
      <aside className={sidebarOpen ? 'study-sidebar is-open' : 'study-sidebar is-closed'} aria-label="Study navigation">
        <div className="study-sidebar-heading">
          <div>
            <p className="eyebrow">YOUR STUDY SPACE</p>
            <h2>Binary Search</h2>
          </div>
          <button className="icon-button sidebar-collapse" type="button" aria-label="Collapse study sidebar" onClick={() => setSidebarOpen(false)}>
            <PanelLeftClose size={17} />
          </button>
        </div>

        <p className="sidebar-label">LEARNING MODES</p>
        <nav className="study-mode-list" aria-label="Learning modes">
          {MODES.map(({ id, icon: Icon }) => (
            <button key={id} type="button" onClick={() => changeMode(id)} className={mode === id ? 'study-mode-link is-active' : 'study-mode-link'} aria-current={mode === id ? 'page' : undefined}>
              <Icon size={16} />
              <span>{MODE_INFO[id].label}</span>
              {mode === id && <span className="active-mode-dot" />}
            </button>
          ))}
          <button type="button" className="study-mode-link tutor-link" onClick={onOpenTutor}>
            <Code2 size={16} />
            <span>Guided AI Tutor</span>
            <ArrowRight size={14} className="mode-arrow" />
          </button>
        </nav>

        <div className="study-stats">
          <p className="sidebar-label">YOUR MOMENTUM</p>
          <div className="stat-row"><span><Flame size={14} /> Day streak</span><strong>{stats.streak}</strong></div>
          <div className="stat-row"><span><Target size={14} /> Today</span><strong>{stats.todaySessions} {stats.todaySessions === 1 ? 'session' : 'sessions'}</strong></div>
          <div className="stat-row"><span><Check size={14} /> Accuracy</span><strong>{stats.accuracy === null ? '—' : stats.accuracy + '%'}</strong></div>
          <div className="stat-row"><span><BookOpen size={14} /> Topics</span><strong>{stats.topicCount}</strong></div>
        </div>

        <div className="starter-section">
          <p className="sidebar-label">START WITH A LENS</p>
          <div className="starter-prompt-list">
            {PROMPTS.map((prompt) => (
              <button key={prompt.label} type="button" className={lens?.label === prompt.label ? 'starter-prompt is-selected' : 'starter-prompt'} onClick={() => { setLens(prompt); changeMode(prompt.mode); setLens(prompt); }}>
                <span>{prompt.label}</span><ArrowRight size={13} />
              </button>
            ))}
          </div>
          <p className="prompt-caption">Each prompt stays grounded in the Binary Search lesson.</p>
        </div>

        <div className="history-section">
          <p className="sidebar-label">RECENT SESSIONS</p>
          {studyState.sessions.length === 0 ? (
            <p className="empty-sidebar-note">Your completed study sessions will show here.</p>
          ) : (
            studyState.sessions.slice(0, 5).map((session) => (
              <button type="button" key={session.id} className="history-link" onClick={() => changeMode(session.mode)} title={'Resume ' + session.topic}>
                <span className="history-dot" />
                <span>{sessionLabel(session)}</span>
              </button>
            ))
          )}
        </div>

        <div className="favorites-section">
          <p className="sidebar-label"><Heart size={12} /> SAVED NOTES</p>
          {studyState.favorites.length === 0 ? (
            <p className="empty-sidebar-note">Save a lesson to keep it close.</p>
          ) : (
            studyState.favorites.map((favorite) => (
              <button type="button" key={favorite.id} className="history-link favorite-link" onClick={() => { changeMode(favorite.mode); setSavedNoteId(favorite.id); }}>
                <Star size={13} /><span>{favorite.title}</span>
              </button>
            ))
          )}
        </div>
      </aside>

      <main className="study-main">
        {!sidebarOpen && (
          <button className="sidebar-reopen" type="button" onClick={() => setSidebarOpen(true)} aria-label="Open study sidebar">
            <PanelLeftOpen size={17} /><span>Study menu</span>
          </button>
        )}

        <header className="study-heading">
          <div>
            <p className="study-breadcrumb">STUDY SPACE <span>/</span> {info.label.toUpperCase()}</p>
            <h1>{info.title}</h1>
            <p className="study-subtitle">{info.subtitle}</p>
          </div>
          <div className="study-actions">
            <button type="button" className={isFavorite ? 'study-action is-saved' : 'study-action'} onClick={toggleCurrentFavorite} aria-pressed={isFavorite}>
              <Heart size={15} fill={isFavorite ? 'currentColor' : 'none'} />{isFavorite ? 'Saved' : 'Save'}
            </button>
            <button type="button" className="study-action" onClick={downloadNotes}><Download size={15} />Export</button>
            <button type="button" className="study-action print-action" onClick={() => window.print()}><Printer size={15} />Print</button>
          </div>
        </header>

        <div className="progress-strip">
          <div className="progress-item"><span className="progress-icon"><Flame size={16} /></span><span><strong>{stats.streak}-day streak</strong><small>Keep the rhythm going</small></span></div>
          <div className="progress-item"><span className="progress-icon"><Target size={16} /></span><span><strong>{stats.todaySessions} today</strong><small>Study sessions</small></span></div>
          <div className="progress-item"><span className="progress-icon"><Check size={16} /></span><span><strong>{scoreLine}</strong><small>Across your quiz practice</small></span></div>
        </div>

        {lens && (
          <div className="study-lens-banner"><Sparkles size={15} /><span><strong>{lens.label} lens:</strong> {lens.text}</span></div>
        )}

        {savedNote && (
          <section className="saved-note-card">
            <div className="saved-note-heading"><div><Star size={15} /><strong>Saved explanation</strong></div><button type="button" onClick={() => setSavedNoteId(null)}>Close</button></div>
            <pre>{savedNote.content}</pre>
          </section>
        )}

        {mode === 'quiz' ? (
          <section className="study-card quiz-card" aria-label="Active recall quiz">
            <div className="card-topline"><span className="mode-kicker"><Brain size={14} /> {difficulty === 'hard' ? 'CHALLENGE ROUND' : 'ACTIVE RECALL'}</span><span className="question-count">Question {questionIndex + 1} <span>/ {questions.length}</span></span></div>
            <div className="quiz-progress"><span style={{ width: ((questionIndex + 1) / questions.length) * 100 + '%' }} /></div>
            <h2>{question.prompt}</h2>
            {hintOpen && <div className="hint-box"><Lightbulb size={16} /><p>{question.hint}</p></div>}
            <div className="answer-options">
              {question.options.map((option, index) => (
                <button key={option} type="button" disabled={graded} aria-pressed={selectedChoice === index} className={'answer-option' + (selectedChoice === index ? ' is-selected' : '') + (graded && index === question.answer ? ' is-correct' : '') + (graded && selectedChoice === index && index !== question.answer ? ' is-wrong' : '')} onClick={() => setSelectedChoice(index)}>
                  <span className="option-letter">{String.fromCharCode(65 + index)}</span>{option}
                </button>
              ))}
            </div>
            {graded && (
              <div className={selectedChoice === question.answer ? 'quiz-feedback is-correct' : 'quiz-feedback is-wrong'}>
                <strong>{selectedChoice === question.answer ? 'That’s right.' : 'Not quite—review the boundary rule.'}</strong>
                <p>{question.why}</p>
                {selectedChoice === question.answer && <StudyBuddy mood="yay" message="Three checks. Case closed." />}
                {selectedChoice !== question.answer && (
                  <button type="button" className="text-action" onClick={() => setWhyOpen((open) => !open)}><CircleHelp size={14} />{whyOpen ? 'Hide explanation' : 'Explain why I missed this'}</button>
                )}
                {whyOpen && <p className="missed-explanation">The midpoint has already been checked. Update the boundary past it so the next search is smaller and cannot repeat the same value.</p>}
              </div>
            )}
            <div className="quiz-controls">
              {!graded ? (
                <>
                  <button type="button" className="text-action" onClick={() => setHintOpen((open) => !open)}><Lightbulb size={15} />{hintOpen ? 'Hide hint' : 'Stuck? Give me a hint'}</button>
                  <button type="button" className="primary-study-button" disabled={selectedChoice === null} onClick={gradeQuiz}>Check answer <ArrowRight size={15} /></button>
                </>
              ) : questionIndex < questions.length - 1 ? (
                <button type="button" className="primary-study-button" onClick={advanceQuestion}>Next question <ArrowRight size={15} /></button>
              ) : (
                <button type="button" className="primary-study-button" onClick={() => { setDifficulty(difficulty === 'core' ? 'hard' : 'core'); setQuestionIndex(0); setSelectedChoice(null); setGraded(false); setHintOpen(false); setWhyOpen(false); }}>Try a {difficulty === 'core' ? 'harder' : 'core'} question set <ArrowRight size={15} /></button>
              )}
            </div>
          </section>
        ) : mode === 'flashcards' ? (
          <section className="study-card flashcard-area" aria-label="Binary Search flashcards">
            <div className="card-topline"><span className="mode-kicker"><BookOpen size={14} /> FLASHCARD PRACTICE</span><span className="question-count">Card {cardIndex + 1} <span>/ {CARDS.length}</span></span></div>
            <button type="button" className={'flashcard ' + (cardFlipped ? 'is-flipped' : '')} onClick={() => setCardFlipped((flipped) => !flipped)} aria-label={cardFlipped ? 'Show question side' : 'Reveal answer'}>
              <span className="flashcard-label">{cardFlipped ? 'ANSWER' : 'RECALL'}</span>
              <strong>{cardFlipped ? card.back : card.front}</strong>
              <span className="flashcard-hint">{cardFlipped ? 'Click to return to the question' : 'Think of your answer, then tap to reveal'}</span>
            </button>
            {cardHintOpen && !cardFlipped && <div className="hint-box"><Lightbulb size={16} /><p>{card.hint}</p></div>}
            {cardFlipped && (
              <div className="flashcard-review">
                {cardRated === null ? (
                  <>
                    <p>How well did you recall it?</p>
                    <div className="rating-buttons"><button type="button" onClick={() => rateCard(false)}>Not yet</button><button type="button" onClick={() => rateCard(true)}>Got it</button></div>
                  </>
                ) : (
                  <>
                    <p>{cardRated ? 'Nice recall. This rule is getting stronger.' : 'No problem. Read it once, then try saying it back.'}</p>
                    {cardRated && <StudyBuddy mood="yay" message="Tiny brain gains. Nicely done." />}
                    {!cardRated && <p className="missed-explanation">{card.back}</p>}
                    <div className="flashcard-actions">
                      {!cardRated && <button type="button" className="text-action" onClick={() => setWhyOpen((open) => !open)}><CircleHelp size={14} />{whyOpen ? 'Hide explanation' : 'Explain why I missed this'}</button>}
                      <button type="button" className="primary-study-button" onClick={nextCard}>Next card <ArrowRight size={15} /></button>
                    </div>
                    {!cardRated && whyOpen && <p className="missed-explanation">Connect the rule to the sorted order: {card.hint}</p>}
                  </>
                )}
              </div>
            )}
            {!cardFlipped && <button type="button" className="text-action flashcard-hint-button" onClick={() => setCardHintOpen((open) => !open)}><Lightbulb size={15} />{cardHintOpen ? 'Hide hint' : 'Stuck? Give me a hint'}</button>}
            {cardRated !== null && <button type="button" className="text-action harder-link" onClick={() => { setDifficulty('hard'); changeMode('quiz'); setDifficulty('hard'); }}>Try a harder question <ArrowRight size={14} /></button>}
          </section>
        ) : (
          <section className="study-card lesson-card" aria-label={info.label}>
            <div className="card-topline"><span className="mode-kicker"><Sparkles size={14} /> {info.label.toUpperCase()}</span><span className="lesson-topic">BINARY SEARCH · 5 MIN</span></div>
            <p className="lesson-intro">{info.intro}</p>
            {mode === 'explain' && (
              <>
              <MiniLessonVideo />
              <section className="simple-visual" aria-labelledby="simple-visual-title">
                <div className="simple-visual-heading">
                  <div>
                    <span className="mode-kicker"><Sparkles size={13} /> ANIMATED EXAMPLE</span>
                    <h2 id="simple-visual-title">Watch the search shrink</h2>
                    <p key={animationStep} className="simple-visual-detail">{visualStep.detail}</p>
                  </div>
                  <div className="simple-visual-buttons">
                    <button type="button" className="visual-icon-button" onClick={toggleSimpleAnimation} disabled={reducedMotion} aria-label={animationPlaying ? 'Pause explanation animation' : 'Play explanation animation'} title={reducedMotion ? 'Use Next step with reduced motion on' : animationPlaying ? 'Pause' : 'Play or replay'}>
                      {animationPlaying ? <Pause size={15} /> : <Play size={15} />}
                    </button>
                    <button type="button" className="visual-icon-button" onClick={restartSimpleAnimation} aria-label="Replay explanation animation" title="Replay"><RotateCcw size={15} /></button>
                  </div>
                </div>
                <div className="simple-number-row" role="img" aria-label={`Sorted values ${SEARCH_VALUES.join(', ')}. ${visualStep.title}. Search range is index ${visualStep.low} through ${visualStep.high}.`}>
                  {SEARCH_VALUES.map((value, index) => {
                    const isInRange = index >= visualStep.low && index <= visualStep.high;
                    const isFound = animationStep === SIMPLE_ANIMATION.length - 1 && index === visualStep.checked;
                    const isChecked = index === visualStep.checked;
                    return (
                      <div key={value} className={'simple-number' + (!isInRange ? ' is-discarded' : '') + (isChecked ? ' is-checked' : '') + (isFound ? ' is-found' : '')}>
                        <small>{index}</small><strong>{value}</strong>
                      </div>
                    );
                  })}
                </div>
                <div className="simple-visual-meta"><span><i className="visual-target-dot" /> Target <strong>31</strong></span><span>Range <strong>{visualStep.low}–{visualStep.high}</strong></span><span>Step <strong>{animationStep + 1}/{SIMPLE_ANIMATION.length}</strong></span></div>
                <div className="simple-visual-footer">
                  <div className="visual-step-dots" aria-label={`Step ${animationStep + 1} of ${SIMPLE_ANIMATION.length}`}>
                    {SIMPLE_ANIMATION.map((item, index) => <span key={item.title} className={index === animationStep ? 'is-current' : index < animationStep ? 'is-complete' : ''} />)}
                  </div>
                  <strong>{visualStep.title}</strong>
                  <button type="button" className="text-action" onClick={advanceSimpleAnimation} disabled={animationStep === SIMPLE_ANIMATION.length - 1}>Next step <ArrowRight size={14} /></button>
                </div>
                <p className="sr-only" aria-live="polite">{visualStep.title}. {visualStep.detail}</p>
              </section>
              </>
            )}
            <div className="lesson-sections">
              {info.sections.map((section, index) => (
                <article className="lesson-section" key={section.title}>
                  <span className="lesson-number">{String(index + 1).padStart(2, '0')}</span>
                  <div><h2>{section.title}</h2><p>{section.body}</p>{section.bullets && <ul>{section.bullets.map((item) => <li key={item}>{item}</li>)}</ul>}</div>
                </article>
              ))}
            </div>
            <div className="takeaway-card"><span><Star size={15} /> KEY TAKEAWAY</span><p>{info.takeaway}</p></div>
            <div className="quick-check-card">
              <div><span className="mode-kicker"><CircleHelp size={14} /> QUICK CHECK</span><p>{info.check}</p></div>
              {quickAnswerOpen ? <div className="quick-answer"><strong>Answer</strong><p>{info.answer}</p>{mode === 'explain' && <StudyBuddy mood="calm" message="Sorted data did half the work for us." />}</div> : <button type="button" className="text-action" onClick={() => setQuickAnswerOpen(true)}>Reveal answer <ChevronDown size={14} /></button>}
            </div>
          </section>
        )}

        <div className="study-bottom-row">
          <p><span className="privacy-dot" /> Your study history stays in this browser.</p>
          <div><button type="button" className="text-action" onClick={downloadNotes}><Download size={14} />Download notes</button><button type="button" className="text-action" onClick={onOpenTutor}><RotateCcw size={14} />Open guided tutor</button></div>
        </div>
      </main>
    </div>
  );
}

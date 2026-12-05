export type StudyMode =
  | 'explain'
  | 'walkthrough'
  | 'quiz'
  | 'flashcards'
  | 'cheatsheet';

export interface StudySession {
  id: string;
  mode: StudyMode;
  topic: string;
  startedAt: string;
  correctAnswers: number;
  answeredQuestions: number;
  reviewedCards: number;
}

export interface FavoriteNote {
  id: string;
  title: string;
  mode: StudyMode;
  content: string;
  savedAt: string;
}

export interface StudyState {
  version: 1;
  sessions: StudySession[];
  favorites: FavoriteNote[];
}

const STORAGE_KEY = 'ai-learning-companion.study.v1';

export const EMPTY_STUDY_STATE: StudyState = {
  version: 1,
  sessions: [],
  favorites: [],
};

export function loadStudyState(): StudyState {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (!saved) return EMPTY_STUDY_STATE;
    const parsed = JSON.parse(saved) as Partial<StudyState>;
    if (
      parsed.version !== 1 ||
      !Array.isArray(parsed.sessions) ||
      !Array.isArray(parsed.favorites)
    ) {
      return EMPTY_STUDY_STATE;
    }
    return {
      version: 1,
      sessions: parsed.sessions.slice(0, 80) as StudySession[],
      favorites: parsed.favorites.slice(0, 80) as FavoriteNote[],
    };
  } catch {
    return EMPTY_STUDY_STATE;
  }
}

export function saveStudyState(state: StudyState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // The workspace remains usable when browser storage is unavailable.
  }
}

export function upsertSession(
  state: StudyState,
  session: StudySession
): StudyState {
  return {
    ...state,
    sessions: [
      session,
      ...state.sessions.filter((item) => item.id !== session.id),
    ].slice(0, 80),
  };
}

export function updateSession(
  state: StudyState,
  id: string,
  update: (session: StudySession) => StudySession
): StudyState {
  return {
    ...state,
    sessions: state.sessions.map((session) =>
      session.id === id ? update(session) : session
    ),
  };
}

export function toggleFavorite(
  state: StudyState,
  favorite: FavoriteNote
): StudyState {
  const exists = state.favorites.some((item) => item.id === favorite.id);
  return {
    ...state,
    favorites: exists
      ? state.favorites.filter((item) => item.id !== favorite.id)
      : [favorite, ...state.favorites].slice(0, 80),
  };
}

function localDayKey(value: string | Date): string {
  const date = typeof value === 'string' ? new Date(value) : value;
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-');
}

export function getStudyStats(sessions: StudySession[]) {
  const answeredQuestions = sessions.reduce(
    (total, session) => total + session.answeredQuestions,
    0
  );
  const correctAnswers = sessions.reduce(
    (total, session) => total + session.correctAnswers,
    0
  );
  const activeDays = new Set(sessions.map((session) => localDayKey(session.startedAt)));
  const today = new Date();
  const todayKey = localDayKey(today);
  const todaySessions = sessions.filter(
    (session) => localDayKey(session.startedAt) === todayKey
  ).length;

  const cursor = new Date(today);
  cursor.setHours(0, 0, 0, 0);
  if (!activeDays.has(localDayKey(cursor))) {
    cursor.setDate(cursor.getDate() - 1);
  }
  let streak = 0;
  while (activeDays.has(localDayKey(cursor))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }

  return {
    sessionCount: sessions.length,
    topicCount: new Set(sessions.map((session) => session.topic)).size,
    todaySessions,
    streak,
    accuracy: answeredQuestions
      ? Math.round((correctAnswers / answeredQuestions) * 100)
      : null,
  };
}

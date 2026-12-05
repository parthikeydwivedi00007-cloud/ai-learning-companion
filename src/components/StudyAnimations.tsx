import { useEffect, useState } from 'react';
import { ArrowRight, Pause, Play, RotateCcw } from 'lucide-react';

type BuddyMood = 'thinking' | 'yay' | 'calm';

interface StudyBuddyProps {
  mood?: BuddyMood;
  message: string;
}

export function StudyBuddy({ mood = 'calm', message }: StudyBuddyProps) {
  return (
    <div className={'study-buddy study-buddy-' + mood}>
      <svg className="buddy-character" viewBox="0 0 72 70" aria-hidden="true">
        <path className="buddy-antenna" d="M36 13V7" />
        <circle className="buddy-tip" cx="36" cy="6" r="3" />
        <path className="buddy-arm buddy-arm-left" d="M17 37 9 42" />
        <path className="buddy-arm buddy-arm-right" d="m55 37 8 5" />
        <rect className="buddy-shell" x="14" y="13" width="44" height="44" rx="16" />
        <rect className="buddy-face" x="21" y="21" width="30" height="23" rx="9" />
        <circle className="buddy-eye" cx="30" cy="31" r="2.4" />
        <circle className="buddy-eye" cx="42" cy="31" r="2.4" />
        <path className="buddy-mouth" d="M31 37q5 5 10 0" />
        <path className="buddy-foot" d="m25 56-2 5m24-5 2 5" />
        <circle className="buddy-cheek" cx="24" cy="37" r="2" />
        <circle className="buddy-cheek" cx="48" cy="37" r="2" />
        <path className="buddy-spark" d="m61 15 1.5 3.5L66 20l-3.5 1.5L61 25l-1.5-3.5L56 20l3.5-1.5z" />
      </svg>
      <span className="buddy-message">{message}</span>
    </div>
  );
}

const MICRO_SCENES = [
  { caption: 'Find 31 in this sorted list. Start in the middle.', joke: 'Fewer checks. More snack breaks.', low: 0, high: 8, checked: 4, mood: 'thinking' as const },
  { caption: '23 is too small, so skip the left half.', joke: 'Goodbye, five numbers. No hard feelings.', low: 5, high: 8, checked: 4, mood: 'thinking' as const },
  { caption: '38 is too big. Keep the one value before it.', joke: '38, you are a little too much.', low: 5, high: 5, checked: 6, mood: 'calm' as const },
  { caption: 'Found 31 at index 5 in just three checks!', joke: 'Case closed. Tiny victory dance.', low: 5, high: 5, checked: 5, mood: 'yay' as const },
];

const MICRO_VALUES = [3, 8, 12, 17, 23, 31, 38, 42, 56];

export function MiniLessonVideo() {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const [sceneIndex, setSceneIndex] = useState(0);
  const [playing, setPlaying] = useState(!reducedMotion);
  const scene = MICRO_SCENES[sceneIndex];

  useEffect(() => {
    if (reducedMotion || !playing || sceneIndex >= MICRO_SCENES.length - 1) return;
    const timer = window.setTimeout(() => setSceneIndex((current) => current + 1), 1650);
    return () => window.clearTimeout(timer);
  }, [playing, reducedMotion, sceneIndex]);

  useEffect(() => {
    if (sceneIndex === MICRO_SCENES.length - 1) setPlaying(false);
  }, [sceneIndex]);

  function replay() {
    setSceneIndex(0);
    setPlaying(!reducedMotion);
  }

  function togglePlayback() {
    if (sceneIndex >= MICRO_SCENES.length - 1) {
      replay();
      return;
    }
    setPlaying((value) => !value);
  }

  function nextScene() {
    setSceneIndex((current) => Math.min(current + 1, MICRO_SCENES.length - 1));
  }

  return (
    <section className="micro-lesson-video" aria-label="Short animated Binary Search lesson">
      <div className="micro-video-heading">
        <div>
          <span className="micro-video-kicker">A TINY VIDEO LESSON <span>·</span> 7 SEC</span>
          <h2>Find it without checking every number</h2>
        </div>
        <div className="micro-video-controls">
          <button type="button" className="visual-icon-button" onClick={togglePlayback} disabled={reducedMotion} aria-label={playing ? 'Pause mini lesson' : 'Play mini lesson'} title={reducedMotion ? 'Use Next scene with reduced motion on' : playing ? 'Pause' : 'Play or replay'}>
            {playing ? <Pause size={14} /> : <Play size={14} />}
          </button>
          <button type="button" className="visual-icon-button" onClick={replay} aria-label="Replay mini lesson" title="Replay"><RotateCcw size={14} /></button>
        </div>
      </div>
      <div className={'micro-video-stage scene-' + sceneIndex}>
        <div className="micro-video-stars" aria-hidden="true"><i>✦</i><i>·</i><i>✧</i></div>
        <div className="micro-video-array" role="img" aria-label={`Scene ${sceneIndex + 1} of 4. ${scene.caption}`}>
          {MICRO_VALUES.map((value, index) => {
            const inRange = index >= scene.low && index <= scene.high;
            const found = sceneIndex === MICRO_SCENES.length - 1 && value === 31;
            return <span key={value} className={'micro-video-cell' + (!inRange ? ' is-pruned' : '') + (index === scene.checked ? ' is-checked' : '') + (found ? ' is-found' : '')}>{value}</span>;
          })}
        </div>
        <StudyBuddy mood={scene.mood} message={scene.joke} />
        {sceneIndex === MICRO_SCENES.length - 1 && <span className="micro-video-confetti" aria-hidden="true">✦　✧　✦</span>}
      </div>
      <div className="micro-video-caption" aria-live="polite"><span>{String(sceneIndex + 1).padStart(2, '0')}</span><p>{scene.caption}</p></div>
      <div className="micro-video-progress" aria-label={`Scene ${sceneIndex + 1} of ${MICRO_SCENES.length}`}>
        {MICRO_SCENES.map((item, index) => <span key={item.caption} className={index === sceneIndex ? 'is-current' : index < sceneIndex ? 'is-done' : ''} />)}
        <button type="button" className="micro-video-next" onClick={nextScene} disabled={sceneIndex === MICRO_SCENES.length - 1}>Next scene <ArrowRight size={13} /></button>
      </div>
      <p className="sr-only" aria-live="polite">{scene.caption}</p>
    </section>
  );
}

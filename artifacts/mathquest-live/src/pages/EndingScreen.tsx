import { useEffect, useRef, type ReactNode } from "react";
import { BookOpen, RefreshCw, UserRoundPlus } from "lucide-react";
import type { GameState } from "../types";
import { playFanfare } from "../lib/sounds";
import { SceneImage } from "../components/SceneImage";
import { ReadStory } from "../components/ReadStory";
import { getQuestLengthByTurns } from "../questLengths";
import { getDifficultyBand } from "../math/floridaBestMath";
import { resetScrollForTransition } from "../lib/scroll";
import "./game.css";

interface EndingScreenProps {
  state: GameState;
  onPlayAgain: () => void;
  onNewHero: () => void;
  topControls?: ReactNode;
}

export function EndingScreen({ state, onPlayAgain, onNewHero, topControls }: EndingScreenProps) {
  const { endingTitle, endingText, badge, mathSolved, hero, illustration,
    difficulty, maxTurns, practicedSkills } = state;
  const title = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    title.current?.focus({preventScroll: true});
    resetScrollForTransition();
    const timer = window.setTimeout(playFanfare, 400);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <main className="quest-shell ending-screen">
      <header className="quest-toolbar">
        <div className="quest-brand"><BookOpen aria-hidden="true" /> MathQuest</div>
        <div className="quest-tools">{topControls}</div>
      </header>
      <article className="quest-panel ending-page page-arrive">
        <div className="ending-header">
          <img alt="" src="/images/reward.webp" />
          <div>
            <span className="chapter-label">Quest complete</span>
            <h1 ref={title} tabIndex={-1}>{endingTitle}</h1>
            <p className="ending-reward">{hero.name} earned the {badge}!</p>
          </div>
        </div>
        <div className="ending-story">
          <SceneImage image={illustration} />
          <p className="quest-prose">{endingText}</p>
        </div>
        <section aria-label="Quest Summary">
          <div className="summary-line">
            <span>{mathSolved} / {maxTurns} challenges solved</span>
            <span>{getQuestLengthByTurns(maxTurns).label} · {getDifficultyBand(difficulty).displayName}</span>
            <ReadStory text={endingText} />
          </div>
          {practicedSkills.length > 0 && (
            <details className="skill-details">
              <summary className="mq-focus">Skills Practiced ({practicedSkills.length})</summary>
              <ul className="skill-list">{practicedSkills.map(skill => <li key={skill}>{skill}</li>)}</ul>
            </details>
          )}
        </section>
        <div className="ending-actions">
          <button className="mq-focus quest-action quest-action-gold" data-testid="button-play-again" onClick={onPlayAgain}>
            <RefreshCw aria-hidden="true" />Quest Again
          </button>
          <button className="mq-focus quest-action quest-action-blue" data-testid="button-new-hero" onClick={onNewHero}>
            <UserRoundPlus aria-hidden="true" />New Hero
          </button>
        </div>
      </article>
    </main>
  );
}

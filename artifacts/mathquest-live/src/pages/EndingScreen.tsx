import { useEffect, useRef, useState, type ReactNode } from "react";
import { Award, BookOpen, RefreshCw, UserRoundPlus } from "lucide-react";
import type { GameState } from "../types";
import { playFanfare } from "../lib/sounds";
import { isSeasonalGenre } from "../adventureOptions";
import { sceneArt, worldArt } from "../sceneArt";
import { SceneImage } from "../components/SceneImage";
import { Storybook } from "../components/Storybook";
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
    difficulty, maxTurns, practicedSkills, adventureSeed } = state;
  const title = useRef<HTMLHeadingElement>(null);
  const [missingBadge, setMissingBadge] = useState(false);

  useEffect(() => {
    title.current?.focus({preventScroll: true});
    resetScrollForTransition();
    const timer = window.setTimeout(() => playFanfare(adventureSeed), 400);
    return () => window.clearTimeout(timer);
  }, [adventureSeed]);

  return (
    <main className="quest-shell ending-screen" data-world={adventureSeed}>
      <header className="quest-toolbar">
        <div className="quest-brand"><BookOpen aria-hidden="true" /> MathQuest</div>
        <div className="quest-tools">{topControls}</div>
      </header>
      <article className="quest-panel ending-page page-arrive">
        <div className="ending-header">
          {missingBadge ? <Award className="reward-emblem" aria-hidden="true" /> :
            <img className="reward-emblem" alt="" width="380" height="380" onError={() => setMissingBadge(true)}
              src={isSeasonalGenre(adventureSeed) ? worldArt(adventureSeed, "badge") : "/images/reward.webp"} />}
          <div>
            <span className="chapter-label">Quest complete</span>
            <h1 ref={title} tabIndex={-1}>{endingTitle}</h1>
            <p className="ending-reward">{hero.name} earned the {badge}{/\bbadge$/i.test(badge) ? "" : " badge"}!</p>
          </div>
        </div>
        <div className="ending-story">
          <SceneImage image={illustration} fallback={sceneArt(adventureSeed, state.turn, maxTurns, true)} />
          <div className="quest-prose">{endingText.split(/\n\s*\n/).map((paragraph, i) => <p key={i}>{paragraph}</p>)}</div>
        </div>
        <section aria-label="Quest Summary">
          <div className="summary-line">
            <span>{mathSolved} / {maxTurns} challenges solved</span>
            <span>{getQuestLengthByTurns(maxTurns).label} · {getDifficultyBand(difficulty).displayName}</span>
            <Storybook state={state} />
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

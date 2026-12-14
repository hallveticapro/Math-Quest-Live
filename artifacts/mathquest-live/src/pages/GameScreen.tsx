import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import {
  ArrowRight, BookOpen, Check, CheckCircle2, ChevronRight, DoorOpen, Lightbulb,
  Sparkles, X,
} from "lucide-react";
import type { GameState } from "../types";
import type { MathProblem } from "../mathEngine";
import { playClick, playCorrect } from "../lib/sounds";
import { sceneArt } from "../sceneArt";
import { SceneImage } from "../components/SceneImage";
import { ReadAloud } from "../components/ReadAloud";
import { HeroPortrait } from "../components/QuestArt";
import { mathNarration, speakMath } from "../lib/mathNarration";
import { MathVisualHint } from "../components/MathVisualHint";
import { MathInlineText, MathRichDisplay } from "../components/MathRichDisplay";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "../components/ui/dialog";
import { getQuestLengthByTurns } from "../questLengths";
import { resetScrollForTransition } from "../lib/scroll";
import { getDifficultyBand } from "../math/floridaBestMath";
import "./game.css";

interface GameScreenProps {
  state: GameState;
  onChoiceSelect: (choiceId: string, choiceLabel: string) => void;
  onMathAnswer: (answer: string) => void;
  onExitToTitle: () => void;
  onUseBook: () => void;
  topControls?: ReactNode;
}

const LOADING_MESSAGE_INTERVAL_MS = 4500;
const INTRO_LOADING_MESSAGES = [
  "The Chronicler is choosing the perfect opening line...",
  "The Illustrator is sketching the first spark of adventure...",
  "The map is unfolding at the edge of the page...",
  "A bookmark is sliding into place...",
  "The first clue is glowing softly...",
  "The cover lanterns are warming their light...",
  "The quill is testing its brightest ink...",
  "The first chapter is finding its shape...",
  "A secret path is appearing between the lines...",
  "The hero's portrait is gathering storybook color...",
  "The title page is dusting off a little sparkle...",
  "The Chronicle is listening for the first brave step...",
];
const STORY_LOADING_MESSAGES = [
  "The path opens.",
  "The Chronicler is writing the next page...",
  "The next chapter is unfolding...",
];
const ENDING_LOADING_MESSAGES = [
  "The Chronicler is polishing the final sentence...",
  "The Illustrator is adding a shine to your reward...",
  "The last page is settling into the book...",
  "Your quest badge is getting its final sparkle...",
  "The story is tying its ribbon around the ending...",
  "A final burst of starlight is lighting the page...",
  "The reward scene is getting its brightest colors...",
  "The Chronicle is saving a place for your victory...",
  "The ending lanterns are glowing one by one...",
  "The final bookmark is sliding into place...",
  "The hero's celebration is taking shape...",
  "The last page is waiting for its perfect picture...",
];

type LoadingKind = "intro" | "story" | "ending";

function shuffledMessages(messages: string[], previous?: string) {
  const pool = [...messages];
  for (let index = pool.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [pool[index], pool[swapIndex]] = [pool[swapIndex], pool[index]];
  }

  if (previous && pool.length > 1 && pool[0] === previous) {
    [pool[0], pool[1]] = [pool[1], pool[0]];
  }

  return pool;
}

function LoadingPage({ kind, onUseBook }: { kind: LoadingKind; onUseBook: () => void }) {
  const [canContinue, setCanContinue] = useState(false);
  const source = kind === "ending" ? ENDING_LOADING_MESSAGES : kind === "intro" ? INTRO_LOADING_MESSAGES : STORY_LOADING_MESSAGES;
  const [messages, setMessages] = useState(() => shuffledMessages(source));
  useEffect(() => {
    const timer = window.setInterval(() => {
      setMessages(queue => queue.length > 1 ? queue.slice(1) : shuffledMessages(source, queue[0]));
    }, LOADING_MESSAGE_INTERVAL_MS);
    const book = window.setTimeout(() => setCanContinue(true), 2 * LOADING_MESSAGE_INTERVAL_MS);
    return () => {
      window.clearInterval(timer);
      window.clearTimeout(book);
    };
  }, [source]);

  return (
    <section className="quest-panel load-page page-arrive">
      <img src="/images/chronicle.webp" width="720" height="720" alt="" onError={event => { event.currentTarget.hidden = true; }} />
      <h1 tabIndex={-1}>{kind === "intro" ? "Opening your quest" : kind === "ending" ? "Your quest is complete!" : "Correct!"}</h1>
      <p role="status">{messages[0]}</p>
      <div className="loading-bar" aria-hidden="true" />
      {canContinue && <div className="continue-local">
        <button type="button" className="mq-focus quiet-action" aria-describedby="continue-detail" onClick={onUseBook}>
          <BookOpen aria-hidden="true" /> Use built-in story
        </button>
        <span id="continue-detail">{kind === "ending" ? "See your ending now." : "Play the rest of this quest without waiting."}</span>
      </div>}
    </section>
  );
}

function ExitQuest({ onExit }: { onExit: () => void }) {
  return <Dialog>
    <DialogTrigger asChild>
      <button className="mq-focus quiet-action exit-quest" data-testid="button-exit-quest" onClick={playClick} aria-label="Exit Quest">
        <DoorOpen aria-hidden="true" /><span>Exit</span>
      </button>
    </DialogTrigger>
    <DialogContent className="exit-dialog">
      <DialogHeader>
        <DialogTitle>Leave this quest?</DialogTitle>
        <DialogDescription>Your progress will be lost when you return to the title screen.</DialogDescription>
      </DialogHeader>
      <div className="exit-actions">
        <DialogClose asChild>
          <button className="mq-focus quiet-action" data-testid="button-exit-cancel" onClick={playClick}>Keep playing</button>
        </DialogClose>
        <button className="mq-focus quiet-action confirm-exit" data-testid="button-exit-confirm" onClick={onExit}>Exit Quest</button>
      </div>
    </DialogContent>
  </Dialog>;
}

function QuestHeader({ state, topControls, onExitToTitle }: Pick<GameScreenProps, "state" | "topControls" | "onExitToTitle">) {
  const { hero, mathSolved, maxTurns, difficulty } = state;
  return <header className="quest-toolbar game-hud">
    <div className="hero-identity">
      <HeroPortrait ancestry={hero.ancestry} />
      <div><strong>{hero.name}</strong><span>{hero.ancestry} {hero.className}</span></div>
    </div>
    <div className="quest-progress">
      <div className="progress-label">
        <span>Math Challenges <strong>{mathSolved} / {maxTurns}</strong></span>
        <span>{getQuestLengthByTurns(maxTurns).label} · {getDifficultyBand(difficulty).displayName}</span>
      </div>
      <div className="progress-track" role="progressbar" aria-label="Math challenge progress" aria-valuemin={0} aria-valuemax={maxTurns} aria-valuenow={mathSolved}>
        {Array.from({length: maxTurns}, (_, i) => <i key={i} data-solved={i < mathSolved} />)}
      </div>
    </div>
    <div className="quest-tools">{topControls}<ExitQuest onExit={onExitToTitle} /></div>
  </header>;
}

function StoryPage({ state, onChoiceSelect }: Pick<GameScreenProps, "state" | "onChoiceSelect">) {
  return <article className="quest-panel story-page page-arrive">
    <div className="story-spread">
      <SceneImage image={state.illustration} fallback={sceneArt(state.adventureSeed, state.turn, state.maxTurns)} />
      <div className="story-copy">
        <div className="story-tools">
          <span className="chapter-label">
            <BookOpen aria-hidden="true" /> Chapter {state.turn}
          </span>
          <ReadAloud text={state.storyText} />
        </div>
        {state.bookStartedAt === state.turn && <p className="book-notice" role="status">Playing the built-in story</p>}
        <h1 className="story-title" tabIndex={-1}>{state.sceneTitle}</h1>
        <div className="quest-prose">{state.storyText.split(/\n\s*\n/).map((paragraph, i) => <p key={i}>{paragraph}</p>)}</div>
      </div>
    </div>
    <section aria-labelledby="path-title" className="path-section">
      <h2 id="path-title">What will you do?</h2>
      <div className="story-actions">
        {state.choices.map(choice => <button
          key={choice.id} className="mq-focus story-choice"
          data-testid={`button-choice-${choice.id}`}
          onClick={() => onChoiceSelect(choice.id, choice.label)}>
          <span className="option-letter" aria-hidden="true">{choice.id}</span>
          <span>{choice.label}</span>
          <ChevronRight className="path-arrow" aria-hidden="true" />
        </button>)}
      </div>
    </section>
  </article>;
}

function Challenge({ state, problem, onMathAnswer }: Pick<GameScreenProps, "state" | "onMathAnswer"> & { problem: MathProblem }) {
  const [hintRequested, setHintRequested] = useState(false);
  const [tried, setTried] = useState<string[]>([]);
  const [solved, setSolved] = useState(false);
  const successTimer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(successTimer.current), []);
  const feedback = useRef<HTMLDivElement>(null);
  const automaticHint = state.wrongAttempts > 0 || state.showHint;
  const hintVisible = hintRequested || automaticHint;
  const support = state.recoveryMode;
  const hint = support ? problem.secondHint || problem.hint : problem.hint;

  useLayoutEffect(() => {
    if (hintVisible && !support && !solved) {
      feedback.current?.scrollIntoView({ block: "nearest" });
    }
  }, [hintVisible, support, solved, state.wrongAttempts]);

  function choose(answer: string) {
    if (solved || tried.includes(answer) || successTimer.current !== undefined) return;
    if (answer === problem.correctAnswer) {
      playCorrect();
      setSolved(true);
      successTimer.current = window.setTimeout(() => onMathAnswer(answer), 380);
      return;
    }
    setTried(previous => [...previous, answer]);
    onMathAnswer(answer);
  }

  return (
    <section className="quest-panel challenge-page page-arrive">
      <div className="challenge-tools">
        <h1 tabIndex={-1} className="chapter-label"><Sparkles aria-hidden="true" /> Math Challenge</h1>
        <ReadAloud text={mathNarration(problem)} label="Read Math" />
        <Dialog>
          <DialogTrigger asChild>
            <button className="mq-focus quiet-action" onClick={playClick}><BookOpen aria-hidden="true" /> Story</button>
          </DialogTrigger>
          <DialogContent className="story-dialog">
            <DialogHeader>
              <DialogTitle>{state.sceneTitle}</DialogTitle>
              <DialogDescription>{state.storyText}</DialogDescription>
            </DialogHeader>
            <p className="chosen-action"><ArrowRight aria-hidden="true" /> {state.chosenAction}</p>
          </DialogContent>
        </Dialog>
      </div>
      {support && <p className="support-note">Try this stepping stone to keep your quest moving.</p>}
      <h2 className="challenge-question" id="challenge-prompt"><MathInlineText text={problem.prompt} /></h2>
      <MathRichDisplay items={problem.richDisplay} />
      <div className="answer-grid" role="group" aria-labelledby="challenge-prompt">
        {problem.choices.map((answer, i) => {
          const missed = tried.includes(answer);
          const correct = solved && answer === problem.correctAnswer;
          return (
            <button key={answer}
              className={`mq-focus math-option${answer.length > 20 ? " long-answer" : ""}`}
              data-testid={`button-math-answer-${i}`}
              data-missed={missed}
              data-correct={correct}
              aria-disabled={missed || solved}
              onClick={() => choose(answer)}>
              <span className="option-letter" aria-hidden="true">{correct ? <Check /> : missed ? <X /> : "ABCD"[i]}</span>
              <span>
                <span className="sr-only">{"ABCD"[i]} </span>
                <MathInlineText text={answer} />
                {missed && <span className="sr-only">, already tried</span>}
                {correct && <span className="sr-only">, correct</span>}
              </span>
            </button>
          );
        })}
      </div>
      <div ref={feedback} className="challenge-feedback">
        {!solved && <div className="hint-actions">
          {!automaticHint && (
            <button className="mq-focus quiet-action" data-testid="button-hint"
              aria-expanded={hintRequested} aria-controls="math-feedback"
              onClick={() => { playClick(); setHintRequested(open => !open); }}>
              <Lightbulb aria-hidden="true" /> {hintRequested ? "Hide hint" : "Show a hint"}
            </button>
          )}
          {hintVisible && <ReadAloud label="Read Hint" text={speakMath(hint)} />}
        </div>}
        <div role="status" id="math-feedback">
          {solved ? (
            <p className="correct-feedback"><CheckCircle2 aria-hidden="true" /> Correct! You unlocked the next page.</p>
          ) : hintVisible ? (
            <div className="hint-tip">
              <Lightbulb aria-hidden="true" />
              <div>
                <strong>{state.wrongAttempts ? "Try another answer" : support ? "Support Hint" : "Hint"}</strong>
                <p><MathInlineText text={hint} /></p>
              </div>
              <MathVisualHint items={problem.richDisplay} />
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}

export function GameScreen({ state, onChoiceSelect, onMathAnswer, onExitToTitle, onUseBook, topControls }: GameScreenProps) {
  const currentPage = useRef<HTMLDivElement>(null);
  const problem = state.currentMathProblem;
  const kind = state.mathSolved >= state.maxTurns ? "ending" : state.mathSolved > 0 ? "story" : "intro";
  useLayoutEffect(() => {
    if (!document.querySelector('[role="dialog"]')) currentPage.current?.querySelector("h1")?.focus({preventScroll: true});
    resetScrollForTransition();
  }, [state.isLoading, state.turn, problem]);
  return (
    <main className="quest-shell game-screen" data-world={state.adventureSeed}>
      <QuestHeader state={state} topControls={topControls} onExitToTitle={onExitToTitle} />
      <div className="game-stage" ref={currentPage}>
        {state.isLoading ? <LoadingPage kind={kind} onUseBook={onUseBook} /> :
          problem ? <Challenge key={problem.signature} state={state} problem={problem} onMathAnswer={onMathAnswer} /> :
          <StoryPage state={state} onChoiceSelect={onChoiceSelect} />}
      </div>
    </main>
  );
}

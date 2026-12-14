import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import {
  ArrowLeft, ArrowRight, BookOpen, Check, Compass, Dices, Feather, FlaskConical,
  Footprints, HeartPulse, Leaf, Map, PawPrint, Puzzle, Shield,
  Sparkles, Star, Telescope, WandSparkles, Wrench,
} from "lucide-react";
import type { Hero } from "../types";
import { DIFFICULTY_OPTIONS } from "../math/floridaBestMath";
import { applyColorScheme, DEFAULT_COLOR_SCHEME_ID, type ColorSchemeId } from "../colorSchemes";
import { DEFAULT_QUEST_LENGTH, QUEST_LENGTH_OPTIONS } from "../questLengths";
import { resetScrollForTransition } from "../lib/scroll";
import { playClick } from "../lib/sounds";
import { ColorChoices } from "../components/ColorChoices";
import { genreSlug } from "../sceneArt";
import { HeroPortrait, WorldThumbnail } from "../components/QuestArt";
import {
  HERO_ANCESTRIES, HERO_ANCESTRY_DESCRIPTIONS, HERO_CLASS_DESCRIPTIONS, HERO_CLASSES,
  HERO_NAMES, HERO_PRONOUNS, QUEST_GENRES, SURPRISE_GENRE, pickConcreteGenre,
} from "../adventureOptions";
import "./setup.css";

type SetupScreenProps = {
  onStart: (hero: Hero, difficulty: string, seed: string, maxTurns: number, colors: ColorSchemeId) => void;
  onPrepareStart: (hero: Hero, difficulty: string, seed: string, maxTurns: number) => void;
  onCancel: () => void;
  topControls?: ReactNode;
};

const steps = ["intro", "name", "pronouns", "ancestry", "class", "difficulty", "length", "seed", "colors"] as const;
const classIcons: Record<string, typeof WandSparkles> = {
  Wizard: WandSparkles, Warrior: Shield, Explorer: Compass, Rogue: Footprints,
  Inventor: Wrench, Healer: HeartPulse, "Beast Tamer": PawPrint, Elementalist: Leaf,
  Guardian: Star, Cartographer: Map, Stargazer: Telescope, Alchemist: FlaskConical, "Puzzle Mage": Puzzle,
};

function Option({ id, selected, onPick, children }: {
  id: string;
  selected: boolean;
  onPick: () => void;
  children: ReactNode;
}) {
  return <button
    className="mq-focus pick-option"
    onClick={() => { playClick(); onPick(); }}
    aria-pressed={selected}
    data-testid={`button-${id}`}>
    {children}
    {selected && <Check className="pick-check" aria-hidden="true" />}
  </button>;
}

export function SetupScreen({ onStart, onPrepareStart, onCancel, topControls }: SetupScreenProps) {
  const [index, setIndex] = useState(0);
  const [name, setName] = useState("");
  const [pronouns, setPronouns] = useState("");
  const [ancestry, setAncestry] = useState(HERO_ANCESTRIES[0]);
  const [className, setClassName] = useState(HERO_CLASSES[0]);
  const [difficulty, setDifficulty] = useState("");
  const [maxTurns, setMaxTurns] = useState(DEFAULT_QUEST_LENGTH.maxTurns);
  const [genre, setGenre] = useState("");
  const [colors, setColors] = useState<ColorSchemeId>(DEFAULT_COLOR_SCHEME_ID);
  const [world, setWorld] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);
  const step = steps[index];
  const hero = { name, pronouns, ancestry, className };
  const level = DIFFICULTY_OPTIONS.find(option => option.value === difficulty);
  const pages = {
    intro: { title: "Open the Chronicle", value: true },
    name: { title: "Choose your hero’s name", value: name },
    pronouns: { title: `How should the story refer to ${name}?`, value: pronouns },
    ancestry: { title: `What kind of hero is ${name}?`, value: ancestry },
    class: { title: `Choose a role for ${name}`, value: className },
    difficulty: { title: "Choose your challenge level", value: difficulty },
    length: { title: "How long is your quest?", value: maxTurns },
    seed: { title: "Where will your adventure begin?", value: genre },
    colors: { title: "Pick your Chronicle’s colors", value: colors },
  };

  useLayoutEffect(() => {
    heading.current?.focus({ preventScroll: true });
    resetScrollForTransition();
  }, [step]);

  function goBack() {
    playClick();
    if (step === "intro") {
      applyColorScheme(DEFAULT_COLOR_SCHEME_ID);
      onCancel();
      return;
    }
    if (step === "colors") applyColorScheme(DEFAULT_COLOR_SCHEME_ID);
    setIndex(index - 1);
  }

  function advance() {
    if (step === "colors") {
      resetScrollForTransition();
      onStart(hero, difficulty, world, maxTurns, colors);
      return;
    }
    playClick();
    if (step === "seed") {
      const selectedWorld = world || pickConcreteGenre(genre);
      setWorld(selectedWorld);
      onPrepareStart(hero, difficulty, selectedWorld, maxTurns);
      applyColorScheme(colors);
    }
    setIndex(index + 1);
  }

  return (
    <main className="quest-shell setup-screen">
      <header className="quest-toolbar">
        <div className="quest-brand"><BookOpen aria-hidden="true" /> The Chronicler</div>
        <div className="quest-tools">{topControls}</div>
      </header>
      <div className={`setup-book quest-panel step-${step}`}>
        {step !== "intro" && (
          <div className="step-strip">
            <span>Step {index} of {steps.length - 1}</span>
            <div className="step-trail" aria-hidden="true">
              {steps.slice(1).map((key, i) => <i key={key} className={i < index ? "lit" : ""} />)}
            </div>
          </div>
        )}
        <section className="setup-page page-arrive" key={step} aria-labelledby="setup-title">
          {step === "intro" && <img className="intro-art" src="/images/chronicle.webp" alt="A teal owl and a golden quill float above the open Chronicle." />}
          <div className="setup-heading">
            <h1 id="setup-title" tabIndex={-1} ref={heading}>{pages[step].title}</h1>
            {step === "intro" && <>
              <p>A golden quill hovers above a blank page. It’s waiting for a hero.</p>
              <p>Choose your hero and a world to explore. At each fork in the story, pick a path and solve a math challenge to turn the page.</p>
              <p className="accent-line"><Sparkles aria-hidden="true" /> Hints are here whenever you need them.</p>
            </>}
            {step === "name" && <p>The quill will write this name on the first page.</p>}
            {step === "pronouns" && <p>Choose the words the Chronicler will use for your hero.</p>}
            {step === "difficulty" && <p>You can change this in Quest Settings as you play.</p>}
            {step === "length" && <p>Each chapter has one math challenge. Take as many tries as you need.</p>}
            {step === "colors" && <p>Try a color scheme to see it on this page.</p>}
          </div>

          {step === "name" && <div className="pick-grid">
            {HERO_NAMES.map(option => <Option key={option} id={`name-${option}`} selected={name === option} onPick={() => setName(option)}>{option}</Option>)}
          </div>}

          {step === "pronouns" && <div className="pick-grid">
            {HERO_PRONOUNS.map(option => <Option key={option} id={`pronouns-${option}`} selected={pronouns === option} onPick={() => setPronouns(option)}>
              <Feather aria-hidden="true" /><strong>{option}</strong>
              <small>{option === "she/her" ? "She" : "He"} opens the book.</small>
            </Option>)}
          </div>}

          {step === "ancestry" && <>
            <div className="pick-grid">
              {HERO_ANCESTRIES.map(option => <Option key={option} id={`ancestry-${option}`} selected={ancestry === option} onPick={() => setAncestry(option)}>
                <HeroPortrait ancestry={option} /><span>{option}</span>
              </Option>)}
            </div>
            <p className="pick-description" role="status"><strong>{ancestry}</strong> {HERO_ANCESTRY_DESCRIPTIONS[ancestry]}</p>
          </>}

          {step === "class" && <>
            <div className="pick-grid">
              {HERO_CLASSES.map(option => {
                const Icon = classIcons[option] ?? Sparkles;
                return <Option key={option} id={`class-${option}`} selected={className === option} onPick={() => setClassName(option)}>
                  <Icon aria-hidden="true" /><span>{option}</span>
                </Option>;
              })}
            </div>
            <p className="pick-description" role="status"><strong>{className}</strong> {HERO_CLASS_DESCRIPTIONS[className]}</p>
          </>}

          {step === "difficulty" && <div className="pick-grid">
            {DIFFICULTY_OPTIONS.map((option, i) => <Option key={option.key} id={`difficulty-${option.key}`} selected={difficulty === option.value} onPick={() => setDifficulty(option.value)}>
              <span className="level-stars" aria-hidden="true">{Array.from({ length: i + 1 }, (_, n) => <Star key={n} />)}</span>
              <strong>{option.label}</strong>
              <span>{option.key === "extreme" ? "Advanced " : ""}Grade {option.gradeBand}</span>
              <small>{option.studentSummary}</small>
            </Option>)}
          </div>}

          {step === "length" && <div className="pick-grid">
            {QUEST_LENGTH_OPTIONS.map(option => <Option key={option.id} id={`quest-length-${option.id}`} selected={maxTurns === option.maxTurns} onPick={() => setMaxTurns(option.maxTurns)}>
              <BookOpen aria-hidden="true" /><strong>{option.label}</strong>
              <span>{option.maxTurns} challenges</span>
            </Option>)}
          </div>}

          {step === "seed" && <div className="pick-grid">
            {QUEST_GENRES.map(option => <Option key={option} id={`genre-${genreSlug(option)}`} selected={genre === option} onPick={() => {
              if (option !== genre) setWorld("");
              setGenre(option);
            }}>
              {option === SURPRISE_GENRE ? <span className="world-tile mystery-tile"><Dices aria-hidden="true" /></span> : <WorldThumbnail genre={option} />}
              <span>{option === "Spooky Mystery / Friendly Ghosts" ? "Friendly Ghosts" : option}</span>
            </Option>)}
          </div>}

          {step === "colors" && <>
            <ColorChoices selected={colors} onSelect={setColors} preview />
            <div className="hero-check">
              <HeroPortrait ancestry={ancestry} />
              <div><strong>{name} the {ancestry} {className}</strong>
                <span>{genre} · {level?.label} · {maxTurns} challenges</span>
              </div>
            </div>
          </>}
        </section>
        <footer className="setup-actions">
          <button className="mq-focus quiet-action" onClick={goBack} data-testid="button-setup-back">
            <ArrowLeft aria-hidden="true" /> {step === "intro" ? "Title" : "Back"}
          </button>
          <button className="mq-focus quest-action quest-action-gold" onClick={advance}
            disabled={!pages[step].value} data-testid="button-setup-next">
            {step === "intro" ? "Create Hero" : step === "colors" ? "Start Quest" : "Continue"} <ArrowRight aria-hidden="true" />
          </button>
        </footer>
      </div>
    </main>
  );
}

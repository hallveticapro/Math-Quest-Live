import { useRef, useState } from "react";
import { BookOpen, Check, Compass, Dices, Feather, Snowflake, Sparkles, Volume2, VolumeX, Zap } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { DIFFICULTY_OPTIONS } from "../math/floridaBestMath";
import { playClick } from "../lib/sounds";
import { DEFAULT_QUEST_LENGTH, QUEST_LENGTH_OPTIONS } from "../questLengths";
import { ChallengeChoices } from "../components/ChallengeChoices";
import { QUICK_WORLDS, SURPRISE_GENRE, type QuickWorld } from "../adventureOptions";
import { genreSlug, worldArt } from "../sceneArt";
import "./title.css";

type TitleScreenProps = {
  onBegin: () => void;
  onQuickStart: (difficulty: string, maxTurns: number, world: QuickWorld) => void;
  muted: boolean;
  onMuteChange: (muted: boolean) => void;
};

export function TitleScreen({ onBegin, onQuickStart, muted, onMuteChange }: TitleScreenProps) {
  const [quickOpen, setQuickOpen] = useState(false);
  const [world, setWorld] = useState<QuickWorld>(SURPRISE_GENRE);
  const shortcut = useRef<HTMLButtonElement>(null);
  const openedFromShortcut = useRef(false);
  const month = new Date().getMonth();
  const [level, setLevel] = useState(DIFFICULTY_OPTIONS[1].value);
  const [length, setLength] = useState(DEFAULT_QUEST_LENGTH.maxTurns);

  return (
    <main className="home-screen">
      <picture className="home-landscape" aria-hidden="true">
        <source type="image/avif" media="(max-aspect-ratio: 4/5)" srcSet="/images/moonrise-portrait.avif" />
        <source media="(max-aspect-ratio: 4/5)" srcSet="/images/moonrise-portrait.webp" />
        <source type="image/avif" srcSet="/images/moonrise.avif" />
        <img src="/images/moonrise.webp" alt="" fetchPriority="high" />
      </picture>
      <div className="fireflies" aria-hidden="true">
        <i /><i /><i /><i /><i /><i /><i /><i />
      </div>
      {(month >= 10 || month <= 1) && (
        <button className="mq-focus winter-stories" ref={shortcut} aria-haspopup="dialog"
          data-testid="button-winter-stories" onClick={() => {
            playClick();
            openedFromShortcut.current = true;
            setWorld("Winter Lights");
            setQuickOpen(true);
          }}>
          <Snowflake aria-hidden="true" /> Winter Stories
        </button>
      )}
      <button
        className="mq-focus home-audio"
        aria-label="Mute music and sound effects"
        aria-pressed={muted}
        onClick={() => onMuteChange(!muted)}
        data-testid="button-mute"
      >
        {muted ? <VolumeX aria-hidden="true" /> : <Volume2 aria-hidden="true" />}
      </button>

      <section className="home-menu" aria-labelledby="game-title">
        <h1 id="game-title">
          <picture>
            <source type="image/avif" sizes="(max-width: 480px) 94vw, 752px"
              srcSet="/images/wordmark-small.avif 760w, /images/wordmark.avif 1280w" />
            <img className="home-wordmark" src="/images/wordmark.webp" width="1280" height="524"
              alt="MathQuest Live" fetchPriority="high" />
          </picture>
        </h1>
        <p className="home-tagline">Where math practice becomes an adventure.</p>
        <div className="home-actions">
          <button className="mq-focus quest-action quest-action-gold" onClick={onBegin} data-testid="button-begin-quest">
            <Feather aria-hidden="true" />
            Begin Quest
          </button>
          <Dialog open={quickOpen} onOpenChange={setQuickOpen}>
            <DialogTrigger asChild>
              <button className="mq-focus quest-action quest-action-blue" onClick={() => {
                playClick();
                openedFromShortcut.current = false;
                setWorld(SURPRISE_GENRE);
              }} data-testid="button-quick-start">
                <Zap aria-hidden="true" />
                Quick Start
              </button>
            </DialogTrigger>
            <DialogContent className="quick-dialog" onCloseAutoFocus={event => {
              if (openedFromShortcut.current && shortcut.current) {
                event.preventDefault();
                shortcut.current.focus();
              }
            }}>
              <DialogHeader>
                <DialogTitle>
                  <Zap aria-hidden="true" /> Quick Start
                </DialogTitle>
                <DialogDescription>
                  Choose a story, level and length.
                </DialogDescription>
              </DialogHeader>
              <div className="dialog-scroll">
                <fieldset>
                  <legend><Compass aria-hidden="true" /> Story World</legend>
                  <div className="quick-options quick-worlds">
                    {QUICK_WORLDS.map(option => (
                      <button key={option} className="mq-focus quick-option quick-world"
                        aria-pressed={world === option}
                        data-testid={`button-quick-world-${genreSlug(option)}`}
                        onClick={() => { playClick(); setWorld(option); }}>
                        <img alt="" src={option === SURPRISE_GENRE ? "/images/worlds/surprise.webp" : worldArt(option, "small")} />
                        <strong>{option}</strong>
                        {world === option && <Check aria-hidden="true" />}
                      </button>
                    ))}
                  </div>
                </fieldset>
                <fieldset>
                  <legend><Sparkles aria-hidden="true" /> Challenge Level</legend>
                  <ChallengeChoices level={level} onSelect={setLevel} prefix="quick-start" />
                </fieldset>
                <fieldset>
                  <legend><BookOpen aria-hidden="true" /> Quest Length</legend>
                  <div className="quick-options quick-length">
                    {QUEST_LENGTH_OPTIONS.map(option => (
                      <button key={option.id} className="mq-focus quick-option"
                        aria-pressed={length === option.maxTurns}
                        onClick={() => { playClick(); setLength(option.maxTurns); }}
                        data-testid={`button-quick-start-length-${option.id}`}>
                        <strong>{option.label.replace(" Quest", "")}</strong>
                        <span>{option.maxTurns} challenges</span>
                      </button>
                    ))}
                  </div>
                </fieldset>
                <button className="mq-focus quest-action quest-action-gold"
                  onClick={() => onQuickStart(level, length, world)}
                  data-testid="button-randomize-hero-begin">
                  <Dices aria-hidden="true" /> Randomize Hero and Begin
                </button>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </section>
    </main>
  );
}

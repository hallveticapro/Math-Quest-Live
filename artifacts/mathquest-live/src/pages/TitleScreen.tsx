import { useState } from "react";
import { BookOpen, Check, Dices, Feather, Sparkles, Volume2, VolumeX, Zap } from "lucide-react";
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
import "./title.css";

type TitleScreenProps = {
  onBegin: () => void;
  onQuickStart: (difficulty: string, maxTurns: number) => void;
  muted: boolean;
  onMuteChange: (muted: boolean) => void;
};

export function TitleScreen({ onBegin, onQuickStart, muted, onMuteChange }: TitleScreenProps) {
  const [level, setLevel] = useState(DIFFICULTY_OPTIONS[1].value);
  const [length, setLength] = useState(DEFAULT_QUEST_LENGTH.maxTurns);

  return (
    <main className="home-screen">
      <picture className="home-landscape" aria-hidden="true">
        <source media="(max-aspect-ratio: 4/5)" srcSet="/images/moonrise-portrait.webp" />
        <img src="/images/moonrise.webp" alt="" fetchPriority="high" />
      </picture>
      <div className="fireflies" aria-hidden="true">
        <i /><i /><i /><i /><i /><i /><i /><i />
      </div>
      <button
        className="mq-focus home-audio"
        aria-label={muted ? "Turn on sound" : "Mute all sound"}
        aria-pressed={muted}
        onClick={() => onMuteChange(!muted)}
        data-testid="button-mute"
      >
        {muted ? <VolumeX aria-hidden="true" /> : <Volume2 aria-hidden="true" />}
      </button>

      <section className="home-menu" aria-labelledby="game-title">
        <h1 id="game-title">
          <img className="home-wordmark" src="/images/wordmark.webp" alt="MathQuest Live" fetchPriority="high" />
        </h1>
        <p className="home-tagline">Where math practice becomes an adventure.</p>
        <div className="home-actions">
          <button className="mq-focus quest-action quest-action-gold" onClick={onBegin} data-testid="button-begin-quest">
            <Feather aria-hidden="true" />
            Begin Quest
          </button>
          <Dialog>
            <DialogTrigger asChild>
              <button className="mq-focus quest-action quest-action-blue" onClick={playClick} data-testid="button-quick-start">
                <Zap aria-hidden="true" />
                Quick Start
              </button>
            </DialogTrigger>
            <DialogContent className="quick-dialog">
              <DialogHeader>
                <DialogTitle className="rs-title flex items-center gap-2 text-3xl">
                  <Zap aria-hidden="true" /> Quick Start
                </DialogTitle>
                <DialogDescription>
                  Choose your math and quest length. We'll surprise you with a hero and a world.
                </DialogDescription>
              </DialogHeader>
              <fieldset>
                <legend><Sparkles aria-hidden="true" /> Challenge Level</legend>
                <div className="quick-options">
                  {DIFFICULTY_OPTIONS.map(option => (
                    <button key={option.key} className="mq-focus quick-option"
                      aria-pressed={level === option.value}
                      onClick={() => { playClick(); setLevel(option.value); }}
                      data-testid={`button-quick-start-${option.key}`}>
                      <strong>{option.label}</strong>
                      <span>{option.key === "extreme" ? "Advanced " : ""}Grade {option.gradeBand}</span>
                      {level === option.value && <Check aria-hidden="true" />}
                    </button>
                  ))}
                </div>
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
                onClick={() => onQuickStart(level, length)}
                data-testid="button-randomize-hero-begin">
                <Dices aria-hidden="true" /> Randomize Hero and Begin
              </button>
            </DialogContent>
          </Dialog>
        </div>
      </section>
    </main>
  );
}

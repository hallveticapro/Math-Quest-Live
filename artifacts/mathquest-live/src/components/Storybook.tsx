import { useRef, useState } from "react";
import { ArrowLeft, ArrowRight, BookOpen, Bookmark, Check, Sparkles } from "lucide-react";
import type { GameState } from "../types";
import { playClick, playTransition } from "../lib/sounds";
import { epilogueArt, sceneArt } from "../sceneArt";
import { ReadAloud } from "./ReadAloud";
import { SceneImage } from "./SceneImage";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "./ui/dialog";
import "./storybook.css";

export function Storybook({ state }: { state: GameState }) {
  const [open, setOpen] = useState(false);
  const [index, setIndex] = useState(0);
  const spread = useRef<HTMLDivElement>(null);
  const { completedChapters, hero, adventureSeed, maxTurns } = state;
  const last = completedChapters.length;
  const ending = index === last;
  const page = completedChapters[index] ?? {
    title: state.endingTitle, text: state.endingText, choice: "", illustration: state.illustration,
  };
  const fallback = ending ? epilogueArt(adventureSeed) ?? sceneArt(adventureSeed, maxTurns, maxTurns, true)
    : sceneArt(adventureSeed, index + 1, maxTurns);
  const spoken = [`${page.title}.`, page.text, page.choice && `You chose: ${page.choice}`].filter(Boolean).join("\n\n");

  function turnTo(next: number) {
    if (next < 0 || next > last || next === index) return;
    playTransition();
    const reader = spread.current;
    if (reader) {
      if (reader.contains(document.activeElement)) reader.focus({ preventScroll: true });
      reader.scrollTop = 0;
    }
    setIndex(next);
  }

  return <>
    <ReadAloud text={open ? "" : state.endingText} />
    <Dialog open={open} onOpenChange={show => {
      if (show) setIndex(0);
      setOpen(show);
      playClick();
    }}>
      <DialogTrigger asChild>
        <button type="button" className="mq-focus quiet-action open-book">
          <BookOpen aria-hidden="true" /> My Storybook
        </button>
      </DialogTrigger>
      <DialogContent className="storybook" onKeyDown={event => {
        if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || !event.currentTarget.contains(event.target as Node)) return;
        const destination = { ArrowLeft: index - 1, ArrowRight: index + 1, Home: 0, End: last }[event.key];
        if (typeof destination === "number") {
          event.preventDefault();
          turnTo(destination);
        }
      }}>
        <div className="book-heading">
          <DialogTitle><BookOpen aria-hidden="true" />{hero.name}’s Storybook</DialogTitle>
          <DialogDescription className="sr-only">
            {adventureSeed}. Reread your quest with the choices you made. Use the arrow keys or page buttons.
          </DialogDescription>
          <ReadAloud text={spoken} label="Read Page" />
        </div>
        <div className="book-spread" ref={spread} tabIndex={0} role="region" aria-label="Story page">
          <article key={index} className="book-paper">
            <div className="book-picture">
              <SceneImage image={page.illustration} fallback={fallback} />
              <div className="book-caption" aria-hidden="true"><Sparkles />{adventureSeed}<Sparkles /></div>
            </div>
            <div className="book-words">
              <p className="book-number">{ending ? "The end" : `Chapter ${index + 1}`}</p>
              <h3>{page.title}</h3>
              <div className="quest-prose">{page.text.split(/\n\s*\n/).map((p, i) => <p key={i}>{p}</p>)}</div>
              {page.choice && <p className="book-choice">
                <Bookmark aria-hidden="true" />
                <span><strong>You chose</strong><span>{page.choice}</span></span>
              </p>}
            </div>
          </article>
        </div>
        <div className="book-nav">
          <button className="mq-focus quiet-action" aria-disabled={!index} onClick={() => turnTo(index - 1)}>
            <ArrowLeft aria-hidden="true" />Previous
          </button>
          <span role="status" aria-atomic="true">
            <span>Page {index + 1} of {last + 1}</span>
            <span className="sr-only">. {page.title}</span>
          </span>
          <button className="mq-focus quiet-action" onClick={() => {
            if (ending) { playClick(); setOpen(false); }
            else turnTo(index + 1);
          }}>
            {ending ? <>Done<Check aria-hidden="true" /></> : <>Next<ArrowRight aria-hidden="true" /></>}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  </>;
}

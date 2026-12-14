import { ExternalLink, Info } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { playClick } from "../lib/sounds";
import "./settings.css";

const links = [
  ["GitHub", "https://github.com/hallveticapro/math-quest-live"],
  ["Threads", "https://www.threads.net/@hallveticapro"],
  ["Instagram", "https://www.instagram.com/hallveticapro"],
  ["TikTok", "https://www.tiktok.com/@hallveticapro"],
  ["Buy Me a Coffee", "https://buymeacoffee.com/hallveticapro"],
];

export function AppInfoDialog({ variant = "floating" }: { variant?: "floating" | "inline" }) {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <button aria-label="Open information" onClick={playClick} data-testid="button-app-info"
          className={variant === "floating" ? "mq-focus fixed right-[max(1rem,env(safe-area-inset-right))] top-[max(1rem,env(safe-area-inset-top))] z-40" : "mq-focus"}>
          <Info aria-hidden="true" />
        </button>
      </DialogTrigger>
      <DialogContent className="about-panel">
        <DialogHeader>
          <DialogTitle className="rs-title text-3xl">About MathQuest Live</DialogTitle>
          <DialogDescription>A storybook adventure for grades 3–5.</DialogDescription>
        </DialogHeader>
        <section>
          <h3>How to play</h3>
          <ol>
            <li>Choose your hero and world, or try Quick Start for a surprise.</li>
            <li>Read the chapter or listen with Read Story, then pick a path.</li>
            <li>Solve the challenge to turn the page. Ask for a hint anytime. You can try again as often as you need.</li>
          </ol>
        </section>
        <section>
          <h3>For families and teachers</h3>
          <p>The game creates and checks the math using Florida B.E.S.T. skills. Stories can use AI or built-in adventures. Students choose from preset options. There are no student accounts, ads or analytics. Refreshing clears progress.</p>
        </section>
        <details>
          <summary className="mq-focus">About the creator and external links</summary>
          <p>Andrew Hall created MathQuest Live to help students practice math and reading. These links open other sites in a new tab.</p>
          <div className="about-links">
            {links.map(([name, url]) => <a key={url} className="mq-focus" href={url} target="_blank" rel="noopener noreferrer">{name}<ExternalLink aria-hidden="true" /></a>)}
          </div>
        </details>
        <p className="text-sm text-[var(--mq-text-muted)]">© 2026 MathQuest Live · Andrew Hall</p>
      </DialogContent>
    </Dialog>
  );
}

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
          className={variant === "floating" ? "mq-focus info-floating" : "mq-focus"}>
          <Info aria-hidden="true" />
        </button>
      </DialogTrigger>
      <DialogContent className="about-panel">
        <DialogHeader>
          <DialogTitle>About MathQuest Live</DialogTitle>
          <DialogDescription>A storybook adventure for grades 3–5.</DialogDescription>
        </DialogHeader>
        <div className="dialog-scroll mq-focus" tabIndex={0} role="region" aria-label="Game guide">
          <section>
            <h3>How to play</h3>
            <ol>
              <li>Choose a hero and a world, or use Quick Start to jump in.</li>
              <li>Read the chapter or listen with Read Story, then pick a path.</li>
              <li>Solve the challenge to turn the page. You can listen to the math, ask for hints and try again.</li>
              <li>Earn your badge and open My Storybook to read the adventure you made.</li>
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
          <p className="about-credit">© 2026 MathQuest Live · Andrew Hall</p>
        </div>
      </DialogContent>
    </Dialog>
  );
}

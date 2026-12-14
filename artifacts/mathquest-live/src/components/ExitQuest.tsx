import { DoorOpen } from "lucide-react";
import { playClick } from "../lib/sounds";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "./ui/dialog";

export function ExitQuest({ onExit, setup = false }: { onExit: () => void; setup?: boolean }) {
  const label = setup ? "Exit setup" : "Exit Quest";
  return <Dialog>
    <DialogTrigger asChild>
      <button className="mq-focus quiet-action exit-quest" data-testid={setup ? "button-exit-setup" : "button-exit-quest"} onClick={playClick} aria-label={label}>
        <DoorOpen aria-hidden="true" /><span>Exit</span>
      </button>
    </DialogTrigger>
    <DialogContent className="exit-dialog">
      <DialogHeader>
        <DialogTitle>{setup ? "Leave setup?" : "Leave this quest?"}</DialogTitle>
        <DialogDescription>
          {setup ? "You’ll return to the title screen and lose your hero choices." : "Your progress will be lost when you return to the title screen."}
        </DialogDescription>
      </DialogHeader>
      <div className="exit-actions">
        <DialogClose asChild>
          <button className="mq-focus quiet-action" data-testid="button-exit-cancel" onClick={playClick}>{setup ? "Keep choosing" : "Keep playing"}</button>
        </DialogClose>
        <button className="mq-focus quiet-action confirm-exit" data-testid="button-exit-confirm" onClick={onExit}>{label}</button>
      </div>
    </DialogContent>
  </Dialog>;
}

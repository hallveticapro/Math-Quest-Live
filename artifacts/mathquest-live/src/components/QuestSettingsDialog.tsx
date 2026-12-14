import { Music, Settings, Volume2 } from "lucide-react";
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import type { ColorSchemeId } from "../colorSchemes";
import { playClick } from "../lib/sounds";
import { MUSIC_LIBRARY } from "../lib/musicLibrary";
import { ColorChoices } from "./ColorChoices";
import { ChallengeChoices } from "./ChallengeChoices";
import "./settings.css";

type QuestSettingsDialogProps = {
  colorSchemeId: ColorSchemeId;
  difficulty: string;
  isMathActive: boolean;
  onColorSchemeChange: (schemeId: ColorSchemeId) => void;
  onDifficultyChange: (difficulty: string) => void;
  backgroundMusicEnabled: boolean;
  backgroundMusicVolume: number;
  soundEffectsEnabled: boolean;
  soundEffectsVolume: number;
  onBackgroundMusicEnabledChange: (enabled: boolean) => void;
  onBackgroundMusicVolumeChange: (volume: number) => void;
  onSoundEffectsEnabledChange: (enabled: boolean) => void;
  onSoundEffectsVolumeChange: (volume: number) => void;
  audioOnly: boolean;
};

export function QuestSettingsDialog({
  colorSchemeId, difficulty, isMathActive, onColorSchemeChange, onDifficultyChange,
  backgroundMusicEnabled, backgroundMusicVolume, soundEffectsEnabled, soundEffectsVolume,
  onBackgroundMusicEnabledChange, onBackgroundMusicVolumeChange,
  onSoundEffectsEnabledChange, onSoundEffectsVolumeChange, audioOnly,
}: QuestSettingsDialogProps) {
  const hasMusic = MUSIC_LIBRARY.length > 0;
  return (
    <Dialog>
      <DialogTrigger asChild>
        <button aria-label="Open settings" className="mq-focus" data-testid="button-quest-settings" onClick={playClick}>
          <Settings aria-hidden="true" />
        </button>
      </DialogTrigger>
      <DialogContent className="settings-panel">
        <DialogHeader>
          <DialogTitle>Quest Settings</DialogTitle>
          <DialogDescription>These settings reset when you refresh the page.</DialogDescription>
        </DialogHeader>
        <div className="dialog-scroll">
          <div className="audio-controls">
            <AudioControl icon={Music} name="Background Music" volumeLabel="Background music volume"
              enabled={backgroundMusicEnabled && hasMusic} volume={backgroundMusicVolume} disabled={!hasMusic}
              onToggle={onBackgroundMusicEnabledChange} onVolume={onBackgroundMusicVolumeChange} />
            <AudioControl icon={Volume2} name="Navigation Sound Effects" volumeLabel="Sound effects volume"
              enabled={soundEffectsEnabled} volume={soundEffectsVolume}
              onToggle={onSoundEffectsEnabledChange} onVolume={onSoundEffectsVolumeChange} />
          </div>
          {!audioOnly && <>
            <fieldset>
              <legend>Challenge Level</legend>
              {isMathActive && <p className="settings-note">Changes apply after this question.</p>}
              <ChallengeChoices level={difficulty} onSelect={onDifficultyChange} prefix="settings-difficulty" />
            </fieldset>
            <fieldset>
              <legend>Color Scheme</legend>
              <ColorChoices selected={colorSchemeId} onSelect={onColorSchemeChange} />
            </fieldset>
          </>}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function AudioControl({ icon: Icon, name, volumeLabel, enabled, volume, disabled, onToggle, onVolume }: {
  icon: typeof Music;
  name: string;
  volumeLabel: string;
  enabled: boolean;
  volume: number;
  disabled?: boolean;
  onToggle: (enabled: boolean) => void;
  onVolume: (volume: number) => void;
}) {
  const percent = Math.round(volume * 100);
  return (
    <div className="audio-channel">
      <button type="button" className="mq-focus audio-toggle" aria-pressed={enabled}
        disabled={disabled} onClick={() => { playClick(); onToggle(!enabled); }}>
        <Icon aria-hidden="true" />
        <span>{name}</span>
        <span className="switch-value">{disabled ? "Unavailable" : enabled ? "On" : "Off"}</span>
      </button>
      <label className="channel-level">
        <input type="range" min="0" max="100" step="5" value={percent}
          className="mq-focus" disabled={disabled}
          aria-label={volumeLabel} aria-valuetext={`${percent}%`}
          onChange={event => onVolume(Number(event.target.value) / 100)} />
        <span>{percent}%</span>
      </label>
    </div>
  );
}

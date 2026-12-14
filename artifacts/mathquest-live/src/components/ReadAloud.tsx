import { useCallback, useEffect, useRef, useState } from "react";
import { Square, Volume2 } from "lucide-react";
import { backgroundMusicManager } from "../lib/musicManager";
import { playClick } from "../lib/sounds";

const PREFERRED_READ_ALOUD_VOICE_TERMS = [
  "aria",
  "jenny",
  "samantha",
  "alex",
  "google us english",
  "google uk english",
  "microsoft",
  "natural",
  "enhanced",
  "neural",
  "premium",
  "zira",
  "david",
  "mark",
  "serena",
  "daniel",
  "karen",
  "moira",
  "tessa",
];

function selectReadAloudVoice() {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    return null;
  }

  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return null;

  const scoredVoices = voices
    .map((voice) => {
      const name = voice.name.toLowerCase();
      const lang = voice.lang.toLowerCase();
      let score = -1;

      if (lang === "en-us") score = 70;
      else if (lang === "en-gb" || lang === "en-au" || lang === "en-ca") {
        score = 62;
      } else if (lang.startsWith("en")) score = 55;
      else if (name.includes("english")) score = 40;

      if (score < 0) return { voice, score };
      if (voice.localService) score += 4;
      PREFERRED_READ_ALOUD_VOICE_TERMS.forEach((term, index) => {
        if (name.includes(term)) score += 30 - index;
      });
      if (name.includes("compact")) score -= 12;

      return { voice, score };
    })
    .filter(({ score }) => score >= 0)
    .sort((a, b) => b.score - a.score);

  return scoredVoices[0]?.voice ?? null;
}

let stopCurrentReader: (() => void) | undefined;

export function ReadAloud({ text, label = "Read Story" }: { text: string; label?: string }) {
  const active = useRef<SpeechSynthesisUtterance | null>(null);
  const [reading, setReading] = useState(false);
  const [error, setError] = useState(false);

  const finish = useCallback((failed: boolean) => {
    active.current = null;
    stopCurrentReader = undefined;
    backgroundMusicManager.setSpeechMuted(false);
    setReading(false);
    setError(failed);
  }, []);

  const stop = useCallback(() => {
    if (!active.current) return;
    finish(false);
    try {
      window.speechSynthesis.cancel();
    } catch {
      setError(true);
    }
  }, [finish]);

  useEffect(() => {
    setReading(false);
    setError(false);
    return stop;
  }, [text, stop]);

  if (!window.speechSynthesis || !window.SpeechSynthesisUtterance || !text.trim()) return null;

  function toggle() {
    playClick();
    setError(false);
    if (active.current) {
      stop();
      return;
    }

    stopCurrentReader?.();
    try {
      const utterance = new SpeechSynthesisUtterance(text.trim());
      utterance.lang = "en-US";
      utterance.voice = selectReadAloudVoice();
      utterance.rate = 0.95;
      utterance.onend = () => { if (active.current === utterance) finish(false); };
      utterance.onerror = () => { if (active.current === utterance) finish(true); };
      stopCurrentReader = stop;
      active.current = utterance;
      setReading(true);
      backgroundMusicManager.setSpeechMuted(true);
      window.speechSynthesis.speak(utterance);
    } catch {
      finish(true);
    }
  }

  return <>
    <button className="mq-focus quiet-action read-story" onClick={toggle} aria-pressed={reading}>
      {reading ? <Square aria-hidden="true" /> : <Volume2 aria-hidden="true" />}
      <span>{reading ? "Stop Reading" : label}</span>
    </button>
    {error && <span role="status" className="reading-error">Your browser couldn’t read this page aloud.</span>}
  </>;
}

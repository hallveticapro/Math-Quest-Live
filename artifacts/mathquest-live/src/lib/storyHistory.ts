import type { GameState, PlayedChapter } from "../types";

export function currentChapter(state: GameState, choice = state.chosenAction): PlayedChapter {
  return {
    title: state.sceneTitle,
    text: state.storyText,
    choice: choice ?? "",
    illustration: state.illustration,
  };
}

function chapterText(chapter: PlayedChapter, index: number) {
  const heading = index === 0 ? "Intro" : `Chapter ${index + 1}`;
  return `${heading}: ${chapter.title}\n${chapter.text.trim()}\n\nChosen action: ${chapter.choice}`;
}

const MAX_HISTORY = 9000;
const TRIMMED = "Earlier adventure notes were trimmed for length.\n";

export function storyHistory(state: GameState, choice = state.chosenAction) {
  const chapters = [...state.completedChapters, currentChapter(state, choice)].map(chapterText);
  const history = chapters.join("\n\n");
  if (history.length <= MAX_HISTORY) return history;

  const limit = MAX_HISTORY - TRIMMED.length;
  let latest = chapters.pop()!;
  if (latest.length > limit) return TRIMMED + latest.slice(-limit).replace(/^[\uDC00-\uDFFF]/, "");
  while (chapters.length) {
    const preceding = chapters.pop()!;
    if (preceding.length + 2 + latest.length > limit) break;
    latest = preceding + "\n\n" + latest;
  }
  return TRIMMED + latest;
}

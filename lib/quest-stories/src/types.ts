import type { QuestGenre } from "./genres.js";

export type StoryOpening = {
  genre: QuestGenre;
  setting: string;
  objective: string;
  helpers: string;
  detail: string;
};

export type StoryPlan = { opening: StoryOpening };

export const SURPRISE_GENRE = "Surprise Me!";

export const CLASSIC_QUEST_GENRES = [
  "Fantasy",
  "Space Adventure",
  "Mystery",
  "Pirate Adventure",
  "Jungle Adventure",
  "Underwater Adventure",
  "Sky Islands",
  "Clockwork / Invention",
  "Ancient Ruins",
  "Spooky Mystery / Friendly Ghosts",
  "Tiny World",
  "Magical School",
  "Snack Escape",
  "Crystal Caverns",
  "Clockwork City",
  "Jungle Ruins",
  "Undersea Kingdom",
  "Moon Base Mystery",
  "Enchanted Library",
  "Candy Kingdom",
  "Dinosaur Valley",
  "Miniature Backyard Quest",
  "Rainbow Railway",
  "Pop Band Quest",
] as const;

export const SEASONAL_QUEST_GENRES = [
  "Winter Lights",
  "Christmas Express",
] as const;
export type ClassicQuestGenre = (typeof CLASSIC_QUEST_GENRES)[number];
export type QuestGenre = ClassicQuestGenre | SeasonalGenre;
export const QUEST_GENRES = [
  ...CLASSIC_QUEST_GENRES,
  ...SEASONAL_QUEST_GENRES,
] as const;

export type SeasonalGenre = (typeof SEASONAL_QUEST_GENRES)[number];

export function isClassicGenre(genre: string): genre is ClassicQuestGenre {
  return CLASSIC_QUEST_GENRES.some((option) => option === genre);
}

export function isSeasonalGenre(genre: string): genre is SeasonalGenre {
  return SEASONAL_QUEST_GENRES.some((option) => option === genre);
}

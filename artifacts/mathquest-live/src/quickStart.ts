import {
  CLASSIC_QUEST_GENRES,
  HERO_ANCESTRIES,
  HERO_CLASSES,
  HERO_NAMES,
  HERO_PRONOUNS,
  SURPRISE_GENRE,
  type QuickWorld,
  type SeasonalGenre,
} from "./adventureOptions";
import {
  COLOR_SCHEMES,
  type ColorSchemeId,
} from "./colorSchemes";
import { QUEST_LENGTH_OPTIONS } from "./questLengths";
import type { Hero } from "./types";

const seasonalPalette: Record<SeasonalGenre, ColorSchemeId> = {
  "Winter Lights": "oceanDepths",
  "Christmas Express": "emeraldForest",
};

export type QuickStartSession = {
  hero: Hero;
  difficulty: string;
  adventureSeed: string;
  maxTurns: number;
  colorSchemeId: ColorSchemeId;
};

function pickRandom<T>(items: readonly T[], avoid?: (item: T) => boolean): T {
  const pool = avoid ? items.filter((item) => !avoid(item)) : [...items];
  const source = pool.length > 0 ? pool : items;
  return source[Math.floor(Math.random() * source.length)];
}

export function buildQuickStartSession(
  difficulty: string,
  maxTurns: number,
  previous?: QuickStartSession | null,
  world: QuickWorld = SURPRISE_GENRE,
): QuickStartSession {
  const previousPair = previous
    ? `${previous.hero.ancestry}|${previous.hero.className}`
    : "";

  const ancestry = pickRandom(HERO_ANCESTRIES);
  const className = pickRandom(
    HERO_CLASSES,
    (option) => `${ancestry}|${option}` === previousPair,
  );
  const questLength =
    QUEST_LENGTH_OPTIONS.find((option) => option.maxTurns === maxTurns) ??
    QUEST_LENGTH_OPTIONS[1];
  const adventureSeed = world === SURPRISE_GENRE ? pickRandom(
    CLASSIC_QUEST_GENRES,
    (option) => option === previous?.adventureSeed,
  ) : world;
  const colorSchemeId = world === SURPRISE_GENRE
    ? pickRandom(COLOR_SCHEMES, option => option.id === previous?.colorSchemeId).id
    : seasonalPalette[world];

  return {
    hero: {
      name: pickRandom(HERO_NAMES, (option) => option === previous?.hero.name),
      pronouns: pickRandom(HERO_PRONOUNS),
      ancestry,
      className,
    },
    difficulty,
    adventureSeed,
    maxTurns: questLength.maxTurns,
    colorSchemeId,
  };
}

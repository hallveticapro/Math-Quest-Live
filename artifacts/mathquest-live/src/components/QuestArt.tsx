import { CLASSIC_QUEST_GENRES, HERO_ANCESTRIES, isSeasonalGenre } from "../adventureOptions";
import { worldArt } from "../sceneArt";

function tilePosition(index: number, columns: number, rows: number) {
  return `${((index % columns) * 100) / (columns - 1)}% ${(Math.floor(index / columns) * 100) / (rows - 1)}%`;
}

export function HeroPortrait({ ancestry }: { ancestry: string }) {
  const index = Math.max(0, HERO_ANCESTRIES.indexOf(ancestry));
  return <span className="hero-portrait" aria-hidden="true" style={{ backgroundPosition: tilePosition(index, 7, 3) }} />;
}

export function WorldThumbnail({ genre }: { genre: string }) {
  if (isSeasonalGenre(genre)) {
    return <img src={worldArt(genre, "small")} alt="" className="world-tile seasonal-tile" />;
  }
  const index = CLASSIC_QUEST_GENRES.indexOf(genre);
  return <span className="world-tile" aria-hidden="true" style={{ backgroundPosition: tilePosition(index, 4, 6) }} />;
}

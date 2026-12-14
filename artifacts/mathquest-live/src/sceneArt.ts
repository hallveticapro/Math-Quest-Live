import { isSeasonalGenre, type SeasonalGenre } from "./adventureOptions";

export type SceneArt = { url: string; alt: string };

export function genreSlug(genre: string) {
  return genre.replace(/\W+/g, "-").toLowerCase();
}

export function worldArt(genre: string, scene = "") {
  return `/images/worlds/${genreSlug(genre)}${scene ? "-" + scene : ""}.webp`;
}

const descriptions = {
  "Winter Lights": {
    cover: "A white fox in a teal scarf looks up at ice chimes under a blue ribbon of northern lights.",
    departure: "The fox finds a green glow at the mouth of a crystal cave.",
    middle: "A green spark weaves around ice chimes inside the cave.",
    treasure: "The green echo glows inside one glassy chime.",
    journey: "Lanterns lead up a snowy hill to a tower with a golden dome.",
    friends: "A snow mouse in a plum hat plays a whisker tune for the fox.",
    arrival: "A snowy owl and the fox sing beside a brass telescope.",
    gathering: "At the tower window the fox calls down to the village through a brass horn.",
    finale: "Forest friends gather under the ice chimes for the concert.",
    ending: "The fox sings while green, pink, blue and gold lights dance across the sky.",
  },
  "Christmas Express": {
    cover: "A robin in a green conductor’s cap welcomes passengers to the red Christmas Express.",
    departure: "The robin and a tiny pine cone sit by an empty box in a warm train carriage.",
    middle: "The robin inspects a workshop table covered in ribbon, wooden hearts and paper stars.",
    treasure: "A gold-edged paper star fills a red window seat on the train.",
    journey: "The Christmas Express curves over a stone bridge in the snowy hills.",
    friends: "Three rabbits offer the conductor a delicate lace snowflake.",
    arrival: "The robin spots a giant bare evergreen rising above the station clock.",
    gathering: "A mouse carries a golden bell in a parade of neighbors bringing ornaments.",
    finale: "The robin holds a ribbon ready to lift a paper star to the top of the tree.",
    ending: "A star shines above the brightly lit Christmas tree as snow falls on the square.",
  },
} satisfies Record<SeasonalGenre, Record<string, string>>;

type Scene = keyof (typeof descriptions)[SeasonalGenre];

const chapterScenes: Record<number, Scene[]> = {
  8: ["cover", "departure", "middle", "treasure", "journey", "arrival", "gathering", "finale"],
  12: ["cover", "cover", "departure", "middle", "middle", "treasure", "journey", "friends", "arrival", "gathering", "gathering", "finale"],
  16: ["cover", "cover", "cover", "departure", "middle", "middle", "middle", "treasure", "journey", "friends", "friends", "arrival", "gathering", "gathering", "gathering", "finale"],
};

export function sceneArt(genre: string, turn: number, maxTurns: number, ending = false): SceneArt | undefined {
  if (!isSeasonalGenre(genre)) {
    if (ending) return undefined;
    return { url: worldArt(genre), alt: `The story world of ${genre}.` };
  }
  let scene: Scene = ending ? "ending" : chapterScenes[maxTurns]?.[turn - 1] ?? "cover";
  if (genre === "Christmas Express" && scene === "cover" && turn > 1) scene = "departure";
  return {
    url: worldArt(genre, scene === "cover" ? "" : scene),
    alt: descriptions[genre][scene],
  };
}

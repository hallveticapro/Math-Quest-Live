import {
  classicChapterArt, isClassicGenre, isSeasonalGenre, seasonalChapterIndex, type SeasonalGenre,
} from "@workspace/quest-stories";
import { classicArt } from "./classicArt";

export type SceneArt = { url: string; alt: string; focusY?: number };

export function genreSlug(genre: string) {
  return genre.replace(/\W+/g, "-").toLowerCase();
}

export function worldArt(genre: string, scene = "") {
  return `/images/worlds/${genreSlug(genre)}${scene ? "-" + scene : ""}.webp`;
}

type PageArt = readonly [file: string, alt: string, focusY?: number];

const chapters = {
  "Winter Lights": [
    ["", "A white fox in a teal scarf looks up at ice chimes under a blue ribbon of northern lights."],
    ["notes", "The fox studies a golden curl and a line of dots in the snow.", 73],
    ["scarf", "The fox wraps a teal scarf around a chime with snow inside it."],
    ["departure", "The fox finds a green glow at the mouth of a crystal cave."],
    ["middle", "A green spark weaves around ice chimes inside the cave."],
    ["dance", "The fox dances on shining ice between blue and green crystals.", 21],
    ["bell", "A lantern lights up a green bell hidden in a crystal."],
    ["treasure", "The green echo glows inside one glassy chime."],
    ["journey", "Lanterns lead up a snowy hill to a tower with a golden dome.", 68],
    ["friends", "A snow mouse in a plum hat plays a whisker tune for the fox."],
    ["drum", "The fox taps a snow drum while the mouse sings under the northern lights.", 25],
    ["arrival", "A snowy owl and the fox sing beside a brass telescope."],
    ["gathering", "At the tower window the fox calls down to the village through a brass horn."],
    ["owl", "The owl listens at a brass tube as a curl of pink light rises over the village."],
    ["star", "A bright golden star shines in the blue lens of the tower telescope.", 26],
    ["finale", "Forest friends gather under the ice chimes for the concert."],
  ],
  "Christmas Express": [
    ["", "A robin in a green conductor’s cap welcomes passengers to the red Christmas Express."],
    ["squirrel", "A red squirrel hands a tiny pine cone to the robin at the station."],
    ["ticket", "The robin sneezes and a golden ticket marked with a pine cone floats away.", 22],
    ["departure", "The robin and a tiny pine cone sit by an empty box in a warm train carriage."],
    ["middle", "The robin inspects a workshop table covered in ribbon, wooden hearts and paper stars."],
    ["heart", "A bear in a green apron holds up a wooden heart painted with a sunny meadow.", 28],
    ["bows", "The robin wears colorful bows on both wings and a big red one on its cap.", 22],
    ["treasure", "A gold-edged paper star fills a red window seat on the train."],
    ["journey", "The Christmas Express curves over a stone bridge in the snowy hills."],
    ["friends", "Three rabbits offer the conductor a delicate lace snowflake."],
    ["choir", "Three rabbits sing on a red velvet seat with the robin conducting from the luggage rack.", 20],
    ["arrival", "The robin spots a giant bare evergreen rising above the station clock."],
    ["gathering", "A mouse carries a golden bell in a parade of neighbors bringing ornaments."],
    ["duckling", "A duckling reaches for a low branch beside a box with paper and red ribbon."],
    ["reflection", "The red train appears inside a shiny Christmas ornament."],
    ["finale", "The robin holds a ribbon ready to lift a paper star to the top of the tree.", 66],
  ],
} satisfies Record<SeasonalGenre, PageArt[]>;

const endings = {
  "Winter Lights": "The fox sings while green, pink, blue and gold lights dance across the sky.",
  "Christmas Express": "A star shines above the brightly lit Christmas tree as snow falls on the square.",
};

const epilogues = {
  "Winter Lights": "The little fox in a teal scarf smiles at the colorful sky above the snowy valley.",
  "Christmas Express": "The robin welcomes a line of pine cones to a tiny train on the lowest branch.",
};

export function epilogueArt(genre: string): SceneArt | undefined {
  if (!isSeasonalGenre(genre)) return undefined;
  return { url: worldArt(genre, "epilogue"), alt: epilogues[genre], focusY: genre === "Winter Lights" ? 10 : 42 };
}

export function sceneArt(genre: string, turn: number, maxTurns: number, ending = false): SceneArt | undefined {
  if (isClassicGenre(genre)) {
    const page = ending ? "finale" : classicChapterArt(genre, turn, maxTurns);
    const [alt, focusY] = classicArt[genre][page];
    return { url: worldArt(genre, page === "cover" ? "" : page), alt, focusY: page === "map" ? 73 : focusY };
  }
  if (!isSeasonalGenre(genre)) return undefined;
  if (ending) return { url: worldArt(genre, "ending"), alt: endings[genre], focusY: genre === "Winter Lights" ? 18 : 3 };
  const [file, alt, focusY] = chapters[genre][seasonalChapterIndex(genre, turn, maxTurns)];
  return { url: worldArt(genre, file), alt, focusY };
}

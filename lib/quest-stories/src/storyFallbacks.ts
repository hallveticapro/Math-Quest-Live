import { CROSSINGS } from "./crossings.js";
import type { StoryPlan } from "./types.js";
import { isSeasonalGenre, type ClassicQuestGenre } from "./genres.js";
import { seasonalEnding, seasonalScene } from "./seasonalStories.js";

export const FALLBACK_SCENE = {
  sceneTitle: "The First Page",
  storyText: "A little expedition map unfolds beside the path. A friendly guide points to a missing piece at its center.\n\nA notebook, a path marker, and a folded ribbon wait on the table. Which one will the hero examine first?",
  choices: [
    { id: "A", label: "Examine the expedition map" },
    { id: "B", label: "Ask the guide about the path marker" },
    { id: "C", label: "Unfold the ribbon" },
  ],
  storySummary: "The hero begins an expedition to recover a missing piece.",
  safetyRating: "kid_safe" as const,
};

export const FALLBACK_ENDING = {
  endingTitle: "A Place on the Map",
  endingText: "The missing piece settles into the expedition map. Every winding path now joins up.\n\nThe guide ties a bright ribbon around the hero's notebook. The journey is complete, and its discoveries belong to everyone who helped.",
  badge: "Bright Pathfinder",
  safetyRating: "kid_safe" as const,
};

type WorldDetails = {
  tool: string;
  marker: string;
  crossing: string;
  destination: string;
  celebration: string;
  badge: string;
};

const WORLDS: Record<ClassicQuestGenre, WorldDetails> = {
  Fantasy: {
    tool: "a pocket atlas", marker: "a silver leaf", crossing: "a bridge of moonstones", destination: "the lantern pavilion",
    celebration: "Paper dragons spiral above the pavilion as lanterns fill the evening with gold.", badge: "Moonstone Pathfinder",
  },
  "Space Adventure": {
    tool: "a folding star chart", marker: "a comet badge", crossing: "a rainbow docking tunnel", destination: "the observation deck",
    celebration: "The observation dome fills with tiny projected constellations, each one shaped like a friend.", badge: "Comet Navigator",
  },
  Mystery: {
    tool: "a detective notebook", marker: "a brass bookmark", crossing: "a hallway of changing portraits", destination: "the clue room",
    celebration: "The detective notebook flips to a new page stamped CASE COMPLETE in purple ink.", badge: "Brilliant Sleuth",
  },
  "Pirate Adventure": {
    tool: "a rolled harbor chart", marker: "a striped pennant", crossing: "a boardwalk over tide pools", destination: "the captain's lookout",
    celebration: "The crew hoists a patchwork flag, and the harbor boats answer with cheerful bells.", badge: "Harbor Pathfinder",
  },
  "Jungle Adventure": {
    tool: "a leaf-bound trail book", marker: "a feather flag", crossing: "a sturdy vine walkway", destination: "the canopy meeting place",
    celebration: "Toucans sweep over the canopy while flowers open along the trail.", badge: "Canopy Trailblazer",
  },
  "Underwater Adventure": {
    tool: "a waterproof shell chart", marker: "a spiral shell", crossing: "a tunnel through swaying kelp", destination: "the coral gathering place",
    celebration: "A parade of lantern fish curls through the water like a living ribbon.", badge: "Reef Navigator",
  },
  "Sky Islands": {
    tool: "a windproof map", marker: "a blue kite ribbon", crossing: "a broad cloud bridge", destination: "the rainbow landing",
    celebration: "Kites rise from every island, carrying bright ribbons across the sky.", badge: "Cloudbridge Explorer",
  },
  "Clockwork / Invention": {
    tool: "a brass blueprint case", marker: "a star-shaped cog", crossing: "a moving workshop walkway", destination: "the grand workbench",
    celebration: "The workshop's little inventions roll into a parade, chiming a tune together.", badge: "Ingenious Inventor",
  },
  "Ancient Ruins": {
    tool: "a mural sketchbook", marker: "a sun-shaped tile", crossing: "a path between talking statues", destination: "the sunlit courtyard",
    celebration: "Sunlight travels across the courtyard mural, revealing a picture of all the helpers.", badge: "Sunstone Seeker",
  },
  "Spooky Mystery / Friendly Ghosts": {
    tool: "a moonlit clue book", marker: "a tiny silver bell", crossing: "a corridor of waving shadows", destination: "the lantern balcony",
    celebration: "The friendly ghosts hang up paper moons and invite everyone to a lantern picnic.", badge: "Moonlight Mystery Keeper",
  },
  "Tiny World": {
    tool: "a petal map", marker: "a painted button", crossing: "a pencil bridge", destination: "the acorn meeting hall",
    celebration: "Beetle musicians tap on seed-shell drums while petals drift over the village.", badge: "Petal Pathfinder",
  },
  "Magical School": {
    tool: "a lesson scrapbook", marker: "a golden chalk star", crossing: "a staircase that shuffles its steps", destination: "the celebration classroom",
    celebration: "The classroom ceiling becomes a sky of paper stars, with a place for every helper.", badge: "Wonder Scholar",
  },
  "Snack Escape": {
    tool: "a napkin map", marker: "a paper umbrella", crossing: "a spoon-sled track", destination: "the picnic clubhouse",
    celebration: "The snack-sized crew unfurls a napkin banner and parks its spoon sleds in a proud row.", badge: "Picnic Trailblazer",
  },
  "Crystal Caverns": {
    tool: "a crystal compass", marker: "a violet prism", crossing: "a broad gem bridge", destination: "the echo chamber",
    celebration: "The cavern answers with a gentle chord as prisms scatter rainbows across the stone.", badge: "Prism Pathfinder",
  },
  "Clockwork City": {
    tool: "a clock-face street map", marker: "a brass gear ticket", crossing: "a bridge of turning platforms", destination: "the city clock square",
    celebration: "Every clock in the square chimes together, and the robot bakers bring star-shaped biscuits.", badge: "Clockwork Champion",
  },
  "Jungle Ruins": {
    tool: "a fern-covered sketchbook", marker: "a carved leaf tile", crossing: "a mossy stepping-stone path", destination: "the garden courtyard",
    celebration: "The courtyard fountain sends little arches of water over newly opened flowers.", badge: "Garden Ruin Explorer",
  },
  "Undersea Kingdom": {
    tool: "a pearl map case", marker: "a coral medallion", crossing: "a pearl-lit garden passage", destination: "the palace gathering hall",
    celebration: "Shell bells announce a reef parade, and the palace windows shine in every color.", badge: "Pearl Kingdom Pathfinder",
  },
  "Moon Base Mystery": {
    tool: "a rover route tablet", marker: "a crescent keycard", crossing: "a glass-roofed moon tunnel", destination: "the base observatory",
    celebration: "The observatory projects the finished route over the moon garden, and rover pups beep with delight.", badge: "Lunar Clue Keeper",
  },
  "Enchanted Library": {
    tool: "a living library index", marker: "a tasselled bookmark", crossing: "a staircase of sturdy books", destination: "the story lantern room",
    celebration: "Books flutter their pages in applause while bookmarks bow from every shelf.", badge: "Chapter Keeper",
  },
  "Candy Kingdom": {
    tool: "a candy-striped recipe book", marker: "a sugar-glass star", crossing: "a peppermint boardwalk", destination: "the festival pavilion",
    celebration: "Gumdrop bells ring above the pavilion as frosting flowers unfold along the road.", badge: "Sugar Star Pathfinder",
  },
  "Dinosaur Valley": {
    tool: "a fossil field journal", marker: "a fern-shaped stone", crossing: "a wide fern bridge", destination: "the valley meeting meadow",
    celebration: "Gentle dinosaurs tap a rolling rhythm with their feet, and fern flags wave above the meadow.", badge: "Fossil Trailblazer",
  },
  "Miniature Backyard Quest": {
    tool: "a clover-leaf map", marker: "a sunflower seed flag", crossing: "a toy-shovel bridge", destination: "the flowerpot village square",
    celebration: "Ladybugs decorate the flowerpot square with petal bunting, and a cricket starts the music.", badge: "Backyard Trailblazer",
  },
  "Rainbow Railway": {
    tool: "a conductor's route book", marker: "a prism ticket", crossing: "a color-switch railway platform", destination: "the festival station",
    celebration: "The train whistles a cheerful tune as every platform light joins a rainbow wave.", badge: "Rainbow Conductor",
  },
  "Pop Band Quest": {
    tool: "a rehearsal cue book", marker: "a star-shaped stage pass", crossing: "a backstage prop tunnel", destination: "the encore platform",
    celebration: "The crew strikes its final pose together beneath a sky of star-shaped lanterns.", badge: "Harmony Hero",
  },
};

type StoryContext = {
  hero: string;
  setting: string;
  objective: string;
  helper: string;
  world: WorldDetails;
};

export type ChapterArt = "cover" | "map" | "crossing" | "arrival";

export type StoryBeat = {
  art: ChapterArt;
  title: string;
  text: (context: StoryContext) => string;
  choices: (context: StoryContext) => [string, string, string];
  outcomes: (context: StoryContext) => [string, string, string];
};

const BEATS: (StoryBeat | Record<ClassicQuestGenre, StoryBeat>)[] = [
  {
    art: "cover",
    title: "The Map Needs a Hero",
    text: ({ hero, setting, objective, helper, world: w }) => `${hero} arrives at ${setting}. "Let's ${objective}," says the ${helper}, opening ${w.tool}.\n\n${capitalize(w.marker)} marks a folded corner. What will ${hero} check first?`,
    choices: () => ["Lift the folded corner", "Ask the guide", "Inspect the marker"],
    outcomes: ({ hero, helper }) => [
      `Under the folded corner, ${hero} finds the first trail mark.`,
      `The ${helper} shows ${hero} the first trail mark.`,
      `${hero} spots a trail mark shaped just like the marker.`,
    ],
  },
  {
    art: "map",
    title: "A Mark in the Margin",
    text: ({ hero, world: w }) => `A drawing on the map points toward ${w.crossing}. One trail mark is partly covered. A narrow side path curls around it.\n\nHow should ${hero} check the way?`,
    choices: () => ["Copy the drawing", "Uncover the mark", "Explore the side path"],
    outcomes: ({ hero }) => [
      `${hero}'s copy makes the trail much easier to follow.`,
      `The uncovered mark points ${hero} toward a rest stop.`,
      `${hero}'s side path leads to a useful rest stop.`,
    ],
  },
  {
    art: "map",
    title: "The Helpful Detour",
    text: ({ hero, helper, world: w }) => `At a rest stop, the ${helper} unrolls a springy route sketch. It shows a shortcut to ${w.crossing}, but its corners keep curling up.\n\nA pencil is just out of reach. How will ${hero} help?`,
    choices: () => ["Hold the sketch flat", "Pass the pencil", "Check the shortcut"],
    outcomes: ({ hero, helper }) => [
      `${hero} holds the sketch flat, revealing a useful shortcut.`,
      `With ${hero}'s pencil, the ${helper} marks a useful shortcut.`,
      `${hero} checks the shortcut and finds a matching trail sign.`,
    ],
  },
  {
    art: "map",
    title: "Something Does Not Match",
    text: ({ hero, world: w }) => `A dusty sign points both ways. Both arrows look like ${w.marker}, but one is upside down. A notch on the route sketch could settle the question.\n\nWhat should ${hero} compare?`,
    choices: () => ["Brush off the sign", "Turn the sketch", "Inspect the trail marks"],
    outcomes: ({ hero }) => [
      `${hero} brushes away the dust and uncovers the matching notch.`,
      `${hero} turns the sketch until its notch matches the sign.`,
      `The trail marks lead ${hero} to the sign's matching notch.`,
    ],
  },
  CROSSINGS,
  {
    art: "crossing",
    title: "A Picture in a Pocket",
    text: ({ hero, world: w }) => `Across the way, ${hero} finds a tiny picture tucked in a pocket of the map. It shows a doorway, a trail marker, and a meeting spot near ${w.destination}.\n\nWhich detail is worth copying?`,
    choices: () => ["Sketch the doorway", "Trace the trail marker", "Circle the meeting spot"],
    outcomes: ({ hero }) => [
      `${hero}'s doorway sketch gives the team a landmark to recognize.`,
      `${hero}'s tracing keeps the trail marker clear in everyone's mind.`,
      `${hero}'s circle gives the team a place to meet again.`,
    ],
  },
  {
    art: "crossing",
    title: "The Route Turns Around",
    text: ({ hero }) => `The route sketch tumbles out of its pocket. ${hero} catches it upside down. A new trail appears along the edge!\n\nA ribbon, a stone, and a fresh sheet could help. What should ${hero} use?`,
    choices: () => ["Anchor it with the stone", "Fasten the ribbon", "Copy the route"],
    outcomes: ({ hero }) => [
      `${hero} anchors the sketch, keeping the new trail in view.`,
      `${hero} fastens the ribbon to keep the sketch in place.`,
      `${hero} copies the route onto a fresh, easy-to-carry sheet.`,
    ],
  },
  {
    art: "crossing",
    title: "A Friend Has the Other Half",
    text: ({ hero, helper, world: w }) => `The ${helper} brings another route sketch. It overlaps ${hero}'s map and reaches all the way to ${w.destination}.\n\nA flag marks a meeting spot. One corner is folded. Where do the two drawings join?`,
    choices: () => ["Line up the edges", "Lift the folded corner", "Ask about the flag"],
    outcomes: ({ hero }) => [
      `${hero} lines up the edges, joining the two routes.`,
      `Beneath the fold, ${hero} finds where the routes join.`,
      `The guide shows ${hero} how the flags join the routes.`,
    ],
  },
  {
    art: "map",
    title: "The Unexpected Loop",
    text: ({ hero, world: w }) => `The trail circles back to a familiar sign. ${hero} laughs. "We've been here!" A dotted arrow on the sketch leads toward ${w.destination} instead.\n\nA flap covers its end. How should ${hero} check it?`,
    choices: () => ["Trace the dotted arrow", "Lift the flap", "Compare the arrow with the sign"],
    outcomes: ({ hero }) => [
      `${hero} traces the dotted arrow and finds the way out.`,
      `${hero} lifts the flap, uncovering a path beyond the loop.`,
      `${hero} compares the arrow and sign, spotting the way forward.`,
    ],
  },
  {
    art: "map",
    title: "The Clever Connection",
    text: ({ hero, helper, world: w }) => `A dotted arrow on the route sketch matches ${w.marker}. ${hero} places them side by side. The ${helper} remembers a landmark beyond the arrow.\n\nHow can they add that missing stretch?`,
    choices: () => ["Compare the map and sketch", "Trace the marker", "Ask about the landmark"],
    outcomes: ({ hero }) => [
      `${hero} connects the two drawings to complete the route.`,
      `${hero}'s tracing shows exactly where the route should turn.`,
      `The guide describes the landmark while ${hero} adds it.`,
    ],
  },
  {
    art: "map",
    title: "Every Helper Has a Part",
    text: ({ hero, helper, world: w }) => `The route to ${w.destination} is clear. Now the sketches, ribbon, and marker need carrying. The ${helper} holds out a bag.\n\nWhich job will ${hero} take?`,
    choices: () => ["Roll the sketches", "Tie the pages together", "Pack the marker"],
    outcomes: ({ hero }) => [
      `${hero} rolls the sketches so their edges stay neat.`,
      `${hero} ties the pages together, keeping the route in order.`,
      `${hero} tucks the marker into the guide's bag.`,
    ],
  },
  {
    art: "arrival",
    title: "The Last Bend",
    text: ({ hero, helper, world: w }) => `${capitalize(w.destination)} appears beyond the bend. ${hero} and the ${helper} hurry to a stand beside its entrance.\n\nThe stand has a map shelf, a ribbon clip, and a hollow for the marker. What goes first?`,
    choices: () => ["Place the map", "Clip the ribbon", "Check the marker's hollow"],
    outcomes: ({ hero }) => [
      `${hero} places the map where the whole team can see it.`,
      `${hero} clips the ribbon, keeping the final page open.`,
      `${hero} checks the hollow and finds its matching outline.`,
    ],
  },
  {
    art: "arrival",
    title: "The Pieces Belong Together",
    text: ({ hero, world: w }) => `At the entrance stand, ${hero} finds an outline matching ${w.marker}. A folded instruction page shows a line from the outline to ${w.destination}.\n\nHow should ${hero} read the page?`,
    choices: () => ["Unfold the page", "Turn it toward the entrance", "Compare it with the marker"],
    outcomes: ({ hero }) => [
      `${hero} unfolds the page, revealing the final step.`,
      `${hero} turns the page until its drawing matches the entrance.`,
      `${hero} matches the page's outline with the marker.`,
    ],
  },
  {
    art: "arrival",
    title: "A Plan Worth Trying",
    text: ({ hero, objective, helper, world: w }) => `The instructions show how ${hero} can ${objective}. The ${helper} lays the route sketch beside ${w.marker}.\n\nThey have reached ${w.destination}. What should they double-check before beginning?`,
    choices: () => ["Check the route", "Compare the sketches", "Test the marker's fit"],
    outcomes: ({ hero }) => [
      `${hero} checks each turn and confirms the team is ready.`,
      `${hero} compares the sketches and spots one tiny difference.`,
      `${hero} tests the marker's fit and discovers a small notch.`,
    ],
  },
  {
    art: "arrival",
    title: "The Final Detail",
    text: ({ hero, helper, world: w }) => `${hero} spots a notch in ${w.marker}. The entrance drawing has the same notch! The ${helper} steadies the map.\n\nOne careful turn will make them match. What will ${hero} do?`,
    choices: () => ["Turn the marker", "Help steady the map", "Check the drawing"],
    outcomes: ({ hero }) => [
      `${hero} turns the marker until the notches line up.`,
      `${hero} steadies the map while the guide lines up the notches.`,
      `${hero} checks the drawing and shows the guide the matching notches.`,
    ],
  },
  {
    art: "arrival",
    title: "One Brave Step from Home",
    text: ({ hero, objective, helper, world: w }) => `${hero} reaches ${w.destination}. Here is the chance to ${objective}. A matching notch waits for the marker, and the ${helper} holds the final instruction page.\n\nHow will ${hero} start the last step?`,
    choices: () => ["Fit the marker", "Give the guide the signal", "Follow the final instruction"],
    outcomes: ({ hero }) => [
      `${hero} fits the marker into place.`,
      `${hero} signals the guide to begin.`,
      `${hero} follows the final instruction.`,
    ],
  },
];

export type FallbackProgress = {
  turn: number;
  maxTurns: number;
  heroName: string;
  chosenAction?: string;
};

function capitalize(value: string) {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function classicChapterIndex(turn: number, maxTurns: number) {
  if (!Number.isInteger(turn) || !Number.isInteger(maxTurns) || maxTurns < 2 || turn < 1 || turn > maxTurns) {
    throw new RangeError("The chapter is outside this quest");
  }
  return Math.round(((turn - 1) / (maxTurns - 1)) * (BEATS.length - 1));
}

function beatAt(genre: ClassicQuestGenre, turn: number, maxTurns: number) {
  const beat = BEATS[classicChapterIndex(turn, maxTurns)];
  return "title" in beat ? beat : beat[genre];
}

export function classicChapterArt(genre: ClassicQuestGenre, turn: number, maxTurns: number) {
  return beatAt(genre, turn, maxTurns).art;
}

function storyContext(plan: StoryPlan, heroName: string, genre: ClassicQuestGenre): StoryContext {
  const opening = plan.opening;
  return {
    hero: heroName,
    setting: opening.setting,
    objective: opening.objective,
    helper: opening.helpers,
    world: WORLDS[genre],
  };
}

export function buildGenreFallbackScene(
  plan?: StoryPlan,
  progress: FallbackProgress = { turn: 1, maxTurns: 8, heroName: "The hero" },
): typeof FALLBACK_SCENE {
  if (!plan?.opening) return FALLBACK_SCENE;
  const { genre } = plan.opening;
  if (isSeasonalGenre(genre)) return seasonalScene(genre, plan.opening, progress);
  const context = storyContext(plan, progress.heroName, genre);
  const beat = beatAt(genre, progress.turn, progress.maxTurns);
  let result = "";
  if (progress.turn > 1 && progress.chosenAction) {
    const previous = beatAt(genre, progress.turn - 1, progress.maxTurns);
    const action = previous.choices(context).indexOf(progress.chosenAction);
    if (action !== -1) {
      result = previous.outcomes(context)[action] + "\n\n";
    }
  }
  const text = beat.text(context);
  return {
    sceneTitle: beat.title,
    storyText: result + text,
    choices: beat.choices(context).map((label, index) => ({ id: ["A", "B", "C"][index], label })),
    storySummary: `${context.hero} is working to ${context.objective} in ${context.setting}. The expedition has reached ${beat.title.toLowerCase()}.`,
    safetyRating: "kid_safe" as const,
  };
}

export function buildGenreFallbackEnding(
  plan?: StoryPlan,
  heroName = "The hero",
  chosenAction?: string,
): typeof FALLBACK_ENDING {
  if (!plan?.opening) return FALLBACK_ENDING;
  const { genre } = plan.opening;
  if (isSeasonalGenre(genre)) return seasonalEnding(genre, plan.opening, heroName, chosenAction);
  const context = storyContext(plan, heroName, genre);
  const { setting, objective, helper, world } = context;
  const final = beatAt(genre, BEATS.length, BEATS.length);
  const choice = final.choices(context).indexOf(chosenAction ?? "");
  const firstLine = choice < 0 ? `${heroName} and the team take the last step.` : final.outcomes(context)[choice];
  return {
    endingTitle: "A Place on the Map",
    endingText: `${firstLine} The ${helper} opens the map to its last page. Together, they ${objective} in ${setting}.\n\n${world.celebration} The ${helper} ties a ribbon around ${heroName}’s map. “We did it together!”\n\nThe next blank page can wait. Today belongs to everyone who helped.`,
    badge: world.badge,
    safetyRating: "kid_safe" as const,
  };
}

export type FallbackScene = typeof FALLBACK_SCENE;
export type FallbackEnding = typeof FALLBACK_ENDING;

import type { EpisodePlan } from "./storyPrompt.js";
import type { QuestGenre } from "./storyData.js";

export const FALLBACK_SCENE = {
  sceneTitle: "The First Page",
  storyText: "A little expedition map unfolds beside the path. A friendly guide points to a missing piece at its center.\n\nA notebook, a path marker, and a folded ribbon wait on the table. Which one will the hero examine first?",
  choices: [
    { id: "A", label: "Examine the expedition map" },
    { id: "B", label: "Ask the guide about the path marker" },
    { id: "C", label: "Unfold the ribbon" },
  ],
  storySummary: "The hero begins an expedition to recover a missing piece.",
  safetyRating: "kid_safe",
};

export const FALLBACK_ENDING = {
  endingTitle: "A Place on the Map",
  endingText: "The missing piece settles into the expedition map. Every winding path now joins up.\n\nThe guide ties a bright ribbon around the hero's notebook. The journey is complete, and its discoveries belong to everyone who helped.",
  badge: "Bright Pathfinder",
  safetyRating: "kid_safe",
};

type WorldDetails = {
  tool: string;
  marker: string;
  crossing: string;
  destination: string;
  celebration: string;
  badge: string;
};

const WORLDS: Record<QuestGenre, WorldDetails> = {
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
  detail: string;
  world: WorldDetails;
};

type StoryBeat = {
  title: string;
  text: (context: StoryContext) => string;
  choices: (context: StoryContext) => [string, string, string];
};

const BEATS: StoryBeat[] = [
  {
    title: "The Map Needs a Hero",
    text: ({ hero, objective, helper, detail, world: w }) => `${hero} arrives to find ${w.tool} spread open beside ${w.marker}. The ${helper} taps a blank space on the page. Their mission is to ${objective}.\n\nNearby, ${detail}. The guide has marked a route toward ${w.destination}, but the first mark is hidden under a folded corner. Where should ${hero} begin?`,
    choices: ({ helper }) => ["Unfold the corner of the map", `Ask the ${helper} about the first mark`, "Examine the marker beside the map"],
  },
  {
    title: "A Mark in the Margin",
    text: ({ hero, helper, world: w }) => `A tiny drawing appears in the margin of ${w.tool}. It matches ${w.marker} exactly. ${hero} turns the page and finds a trail of matching marks leading toward ${w.crossing}.\n\nThe ${helper} has a pencil ready. One mark is partly covered, and a small side path curves around it. How will ${hero} check the route?`,
    choices: () => ["Copy the mark into the margin", "Uncover the partly hidden mark", "Inspect the small side path"],
  },
  {
    title: "The Helpful Detour",
    text: ({ hero, helper, world: w }) => `The trail bends to a little rest stop. The ${helper} is trying to fold a large route sketch that keeps springing open. ${hero} notices the same symbol as ${w.marker} on its back.\n\nThe sketch shows a shortcut to ${w.crossing}. Its corners need holding down, and a pencil lies just out of reach. What will ${hero} help with first?`,
    choices: () => ["Hold the sketch flat", "Pass over the pencil", "Compare the shortcut with the map"],
  },
  {
    title: "Something Does Not Match",
    text: ({ hero, world: w }) => `${hero} reaches a sign pointing both ways. One arrow has the shape of ${w.marker}; the other has its shape upside down. The route sketch shows a tiny notch beside the correct trail.\n\nA patch of dust covers the bottom of the sign. Two sets of marks continue beyond it. How can ${hero} find the notch?`,
    choices: () => ["Brush dust from the sign", "Turn the route sketch around", "Follow the marks a little farther"],
  },
  {
    title: "The Crossing Keeps a Secret",
    text: ({ hero, helper, world: w }) => `At ${w.crossing}, ${hero} discovers a little box built into a post. Inside is a rolled sketch of ${w.destination}. A corner has torn off, leaving a gap in the route.\n\nThe ${helper} finds a matching scrap caught beside the post. A ribbon and a flat stone could hold the pieces together. Which idea should ${hero} try?`,
    choices: () => ["Fit the torn scrap to the sketch", "Tie the sketch together with the ribbon", "Use the flat stone to hold the pieces"],
  },
  {
    title: "A Pocket Full of Clues",
    text: ({ hero, helper, world: w }) => `The repaired sketch reveals a pocket behind its cover. ${hero} finds a little model of ${w.marker} inside. It fits a space in ${w.tool}, turning the next page into a clear picture.\n\nThe ${helper} points out three useful details in that picture. There is a doorway, a trail marker, and a meeting spot. Which detail deserves a closer look?`,
    choices: () => ["Study the doorway in the picture", "Trace the trail marker", "Circle the meeting spot"],
  },
  {
    title: "The Route Turns Around",
    text: ({ hero, world: w }) => `A breeze flips the route picture upside down. For a moment, ${hero} thinks the trail has vanished. Then ${hero} spots ${w.marker} near the opposite corner. The whole picture has turned, but the route is still there.\n\nA ribbon can hold the page, a stone can anchor the corner, and the marks can be traced onto a fresh sheet. What is the best next step?`,
    choices: () => ["Anchor the page with the stone", "Fasten the ribbon around the cover", "Trace the route onto a fresh sheet"],
  },
  {
    title: "A Friend Has the Other Half",
    text: ({ hero, helper, world: w }) => `Beyond the crossing, the ${helper} waves a familiar scrap. It is the other half of the route picture. ${hero} lines up the edges, and a path to ${w.destination} stretches across both pages.\n\nThe helper has marked a meeting spot with a flag. Another mark is hidden beneath the fold. How should ${hero} join the discoveries?`,
    choices: () => ["Line up the two edges", "Unfold the hidden mark", "Ask about the meeting flag"],
  },
  {
    title: "The Unexpected Loop",
    text: ({ hero, world: w }) => `The joined route leads back to a familiar marker. ${hero} has walked in a loop! A closer look reveals two similar lines on the sketch. One returns to the crossing; the other heads toward ${w.destination}.\n\nA dotted arrow, a folded flap, and a note in the margin may explain the difference. Which one should ${hero} check?`,
    choices: () => ["Follow the dotted arrow on the sketch", "Lift the folded flap", "Read the note in the margin"],
  },
  {
    title: "The Clever Connection",
    text: ({ hero, helper, world: w }) => `${hero} places ${w.marker} over the dotted arrow. It fits! The arrow connects the first map to the newest sketch, making one complete route. The ${helper} gives a delighted nod.\n\nOnly the last section remains blank. The earlier sketch, the marker, and the helper's memory could fill it in. How should ${hero} finish the route?`,
    choices: () => ["Compare the first and newest sketches", "Trace around the marker", "Ask the helper to recall the last section"],
  },
  {
    title: "Every Helper Has a Part",
    text: ({ hero, helper, world: w }) => `The complete route is ready, but it needs carrying carefully. ${hero} gathers the loose sketches, the ribbon, and ${w.marker}. The ${helper} offers to carry one piece while they head toward ${w.destination}.\n\nOne sketch needs rolling, another needs fastening, and the marker needs a pocket. What will ${hero} take care of?`,
    choices: () => ["Roll the large sketch for the journey", "Fasten the smaller pages with ribbon", "Put the marker in a secure pocket"],
  },
  {
    title: "The Last Bend",
    text: ({ hero, helper, world: w }) => `${w.destination.charAt(0).toUpperCase() + w.destination.slice(1)} comes into view beyond the last bend. ${hero} recognizes its shape from the first sketch. The ${helper} finds a little stand waiting beside the entrance.\n\nThe stand has a place for the map, a clip for the ribbon, and a hollow shaped like ${w.marker}. What should ${hero} set down first?`,
    choices: () => ["Lay the map on the stand", "Attach the ribbon to the clip", "Check the hollow for the marker"],
  },
  {
    title: "The Pieces Belong Together",
    text: ({ hero, world: w }) => `${hero} arranges the discoveries on the stand. The outline of ${w.marker} matches a missing space on the map. The sketches show how to use it, but one page is still folded shut.\n\nA line on that page links the entrance to ${w.destination}. There is room to unfold it, turn it around, or compare it with the marker. Which idea will ${hero} follow?`,
    choices: () => ["Unfold the last page on the stand", "Turn the page toward the entrance", "Compare the outline with the marker"],
  },
  {
    title: "A Plan Worth Trying",
    text: ({ hero, objective, helper, world: w }) => `The last page opens. ${hero} can see how the whole journey fits together. Each discovery has helped the team get ready to ${objective}.\n\nThe ${helper} checks the map while ${hero} places ${w.marker} beside the final outline. The map, the sketches, and the marker are all ready. How should the team check its plan?`,
    choices: () => ["Check the route from beginning to end", "Ask the helper to compare the sketches", "Test the marker against the final outline"],
  },
  {
    title: "The Final Detail",
    text: ({ hero, helper, world: w }) => `Everything fits except one small corner. ${hero} notices a detail copied from the very first page. That detail points to a notch in ${w.marker}. The ${helper} smiles as the last connection becomes clear.\n\nThe marker needs turning, the map needs steadying, and the final outline needs checking. Which task will ${hero} choose?`,
    choices: () => ["Turn the marker toward the notch", "Steady the map for the helper", "Check the final outline once more"],
  },
  {
    title: "One Brave Step from Home",
    text: ({ hero, objective, helper, world: w }) => `${hero} stands at ${w.destination} with every discovery in place. The team is ready to ${objective}. The ${helper} holds the map steady, waiting for the final signal.\n\nThe marker rests beside its notch. The ribbon marks the final page. All that remains is to put the plan into action together. How will ${hero} begin the final step?`,
    choices: () => ["Set the marker into its matching notch", "Give the helper the signal to begin", "Follow the final page of the plan"],
  },
];

export type FallbackProgress = {
  turn: number;
  maxTurns: number;
  heroName: string;
  chosenAction?: string;
};

function beatAt(turn: number, maxTurns: number) {
  return BEATS[Math.round(((turn - 1) / (maxTurns - 1)) * (BEATS.length - 1))];
}

function storyContext(plan: EpisodePlan, heroName: string): StoryContext {
  const opening = plan.opening;
  return {
    hero: heroName,
    setting: opening.setting,
    objective: opening.objective,
    helper: opening.helpers,
    detail: opening.detail,
    world: WORLDS[opening.genre],
  };
}

export function buildGenreFallbackScene(
  plan?: EpisodePlan,
  progress: FallbackProgress = { turn: 1, maxTurns: 8, heroName: "The hero" },
): typeof FALLBACK_SCENE {
  if (!plan?.opening) return FALLBACK_SCENE;
  const context = storyContext(plan, progress.heroName);
  const beat = beatAt(progress.turn, progress.maxTurns);
  let result = "";
  if (progress.turn > 1 && progress.chosenAction) {
    const previous = beatAt(progress.turn - 1, progress.maxTurns).choices(context);
    const action = previous.indexOf(progress.chosenAction);
    if (action !== -1) {
      const choice = previous[action];
      result = `${context.hero} chooses to ${choice.charAt(0).toLowerCase()}${choice.slice(1)}. ` + [
        `${context.hero}'s careful work reveals a detail the team had missed. `,
        `${context.hero} brings the team together, and a new idea takes shape. `,
        `${context.hero} tries a different approach and finds a useful connection. `,
      ][action];
    }
  }
  const text = beat.text(context);
  const opening = text.startsWith(context.hero) ? text : text.charAt(0).toLowerCase() + text.slice(1);
  return {
    sceneTitle: beat.title,
    storyText: `${result}In ${context.setting}, ${opening}`,
    choices: beat.choices(context).map((label, index) => ({ id: ["A", "B", "C"][index], label })),
    storySummary: `${context.hero} is working to ${context.objective} in ${context.setting}. The expedition has reached ${beat.title.toLowerCase()}.`,
    safetyRating: "kid_safe",
  };
}

export function buildGenreFallbackEnding(plan?: EpisodePlan, heroName = "The hero"): typeof FALLBACK_ENDING {
  if (!plan?.opening) return FALLBACK_ENDING;
  const { setting, objective, helper, world } = storyContext(plan, heroName);
  return {
    endingTitle: "A Place on the Map",
    endingText: `At ${world.destination}, ${heroName} puts the final discovery into place. The ${helper} gives the signal. Together, they complete their mission to ${objective} in ${setting}.\n\n${world.celebration} The expedition map now carries every turn of the journey, including the detour that led to a new friend.\n\nThe ${helper} ties a ribbon around ${heroName}'s map. "You kept looking, and you let us help," the guide says. ${heroName} takes one last look at the finished work. The next blank page can wait. Today, there is a journey to celebrate.`,
    badge: world.badge,
    safetyRating: "kid_safe",
  };
}

export type FallbackScene = typeof FALLBACK_SCENE;
export type FallbackEnding = typeof FALLBACK_ENDING;

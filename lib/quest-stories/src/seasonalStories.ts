import type { StoryOpening } from "./types.js";
import type { SeasonalGenre } from "./genres.js";
import type { FallbackEnding, FallbackProgress, FallbackScene } from "./storyFallbacks.js";

type StoryCast = {
  hero: string;
  helper: string;
  setting: string;
  detail: string;
};

type Path = [label: string, outcome: string];

function chapter(
  minimumLength: 8 | 12 | 16,
  title: string,
  text: (cast: StoryCast) => string,
  ...paths: [Path, Path, Path]
) {
  return { minimumLength, title, text, paths };
}

const winterLights = [
  chapter(8, "The Last Blue Ribbon",
    ({ hero, helper, setting, detail }) =>
      `As ${hero} arrives at ${setting}, ${detail}. Only one blue ribbon of northern lights curls overhead.\n\n“Where did the other colors go?” asks ${helper}, a white fox in a teal scarf. A row of ice chimes sways under a wooden arch. What will ${hero} try?`,
    ["Ring the longest chime", "A low blue note ripples across the snow."],
    ["Listen with the fox", "Together the new friends hear a faraway hum."],
    ["Watch the sky", "The blue ribbon bends each time a chime swings."],
  ),
  chapter(12, "A Song in the Snow",
    ({ hero, helper }) =>
      `Every note leaves a little mark in the snow. ${helper} sneezes. A whole line of dots appears!\n\n${hero} sees a long curl beside the dots. What sound might make a curl?`,
    ["Hum a long note", "A silver curl winds all the way around the arch."],
    ["Whistle a tune", "The whistle leaves a curly tail of silver dots."],
    ["Ask the fox to howl", "A tiny howl makes a curl the size of a sled."],
  ),
  chapter(16, "The Fox’s Warmest Idea",
    ({ hero, helper }) =>
      `${helper} offers a scarf to a silent chime. “Maybe it’s chilly.”\n\nThe scarf slips down. ${hero} spots a tuft of soft snow tucked inside the chime. How could the team clear it?`,
    ["Brush it with the scarf", "A light brush frees a bright, high note."],
    ["Blow a puff of air", "Out floats a tiny snow cloud, followed by a squeak."],
    ["Wiggle the string", "A snowball plops onto the fox’s fluffy tail."],
  ),
  chapter(8, "An Answer from the Hill",
    ({ hero, helper }) =>
      `Ding! A green flash answers the chimes from a cave in the hill. ${hero} can see its wide, sparkling entrance.\n\n“I know that echo,” says ${helper}. “It loves a good tune.” How should they greet it?`,
    ["Clap a rhythm", "The cave claps back, one soft beat at a time."],
    ["Call a friendly hello", "A dozen little hellos giggle out of the cave."],
    ["Ring a pocket chime", "A green spark bobs in time with the pocket chime."],
  ),
  chapter(8, "A Pocketful of Green",
    ({ hero, helper }) =>
      `Inside the crystal cave, a green echo hops between ice chimes. ${helper} tries to catch it in a mitten. It slips right through!\n\n${hero} notices the echo pauses for music. How can they invite it closer?`,
    ["Sing a soft note", "The echo settles into the soft note like a bird in a nest."],
    ["Tap the shortest chime", "A high ping brings the echo dancing down."],
    ["Match the echo’s beat", "For the first time, the two beats land together."],
  ),
  chapter(12, "The Cave Plays Along",
    ({ hero, helper }) =>
      `The crystals copy every sound, even the squeak of ${helper}’s paws. The fox does a little dance.\n\n${hero} hears a new sound between squeaks. What will make it easier to hear?`,
    ["Pause the dance", "A little bell sings from deep inside the wall."],
    ["Step on soft snow", "With the squeaks gone, a hidden bell rings out."],
    ["Cup an ear", "A faint ringing grows clear as a bell."],
  ),
  chapter(16, "A Bell with No String",
    ({ hero }) =>
      `${hero} finds a bell made of light inside a crystal. How do you ring a bell like that?\n\nA lantern stands nearby. The bell wiggles when its shadow moves. What should ${hero} do?`,
    ["Wave at the light", "The waving shadow sets the bell swinging."],
    ["Turn the lantern", "The moving light sweeps the bell into a joyful spin."],
    ["Make a fox shadow", "The shadow fox gives the bell a gentle nose bump."],
  ),
  chapter(8, "Green Takes Flight",
    ({ hero, helper }) =>
      `The green echo rests inside a clear chime. ${hero} carries it out of the cave. A green ribbon unfurls beside the blue one!\n\n${helper} points up a lantern path to the hilltop sky tower. How should they carry the tune there?`,
    ["Nestle the chime in wool", "Snug in a wool pocket, the chime keeps humming."],
    ["Take turns carrying it", "The chime sings a different tune with each new partner."],
    ["Tie it to the scarf", "The scarf swishes and the chime sings with every step."],
  ),
  chapter(8, "Lanterns on the Hill",
    ({ hero, helper }) =>
      `One by one, the snow lanterns light up as ${hero} passes. From the gold dome of the sky tower comes a lonely pink blink.\n\n“Someone’s waving!” calls ${helper}. How can the friends wave back?`,
    ["Swing the scarf", "The tower blinks in time with the fluttering scarf."],
    ["Flash a lantern", "A pink circle of light answers the warm yellow glow."],
    ["Lift the green chime", "The pale pink light dances across the green glass."],
  ),
  chapter(12, "The Smallest Lantern",
    ({ hero }) =>
      `Halfway up, ${hero} discovers a lantern no bigger than a plum. A snow mouse peeks out. “Is the concert starting? I play the whiskers.”\n\nThe mouse twitches a whisker. What could ${hero} use to hear it better?`,
    ["A curled leaf", "The leaf makes a tiny trumpet for a very proud mouse."],
    ["A hollow reed", "A little whisker tune travels straight through the reed."],
    ["A paper cup", "The cup fills with a sound like a dozen tiny harps."],
  ),
  chapter(16, "The Snow Drum",
    ({ hero, helper }) =>
      `The mouse would like a beat to play along with. ${hero} finds a round, flat patch of snow. ${helper} taps a paw on it. Thump!\n\nWhat sort of music would suit a whisker solo?`,
    ["A gentle march", "The mouse marches all the way up a pine cone."],
    ["A bouncing beat", "Even the fox’s ears bounce along with the music."],
    ["A slow sway", "Fox, mouse and shadows sway together under the lanterns."],
  ),
  chapter(8, "The Sky Tower",
    ({ hero, helper }) =>
      `At the top of the hill, a snowy owl opens the tower dome. “I found the pink light,” she tells ${hero}. “It only comes out when friends sing together.”\n\n${helper} takes a deep breath. How will ${hero} join in?`,
    ["Hum beneath the high notes", "The low hum gives the high notes a place to land."],
    ["Echo the fox’s tune", "One tune chases the other around the golden dome."],
    ["Ring the green chime", "A clear green note joins the fox’s little song."],
  ),
  chapter(8, "A Sky Full of Listeners",
    ({ hero, helper }) =>
      `Pink light fills the dome. Through the tower window, ${hero} sees neighbors waiting by the chime arch below.\n\n“Let’s invite the whole village!” says ${helper}. The owl opens a brass speaking tube. What message should ${hero} send?`,
    ["Sing the first note", "The village answers with the very next note."],
    ["Ask everyone to join", "Little voices, deep voices and squeaky voices call back."],
    ["Send a clapping pattern", "A wave of claps travels between the snowy rooftops."],
  ),
  chapter(12, "A Place for Quiet Notes",
    ({ hero }) =>
      `The owl listens at the tube. “The big voices are lovely,” she says. “I wonder what the little ones sound like.”\n\n${hero} wants every sound to reach the tower. How could the singers help?`,
    ["Leave a pause", "A tiny trill fills the gap like a shooting star."],
    ["Try a quieter verse", "A soft, sweet chirp floats above the quiet verse."],
    ["Trade musical turns", "A new voice takes the lead on every turn."],
  ),
  chapter(16, "A Star in the Lens",
    ({ hero, helper }) =>
      `A speck of gold peeps through the tower telescope. ${hero} looks closer. The speck blinks whenever the village sings.\n\n“Even the stars want a turn,” whispers ${helper}. How could the friends give one a turn?`,
    ["Count the blinks", "The blinks settle into a bright, steady rhythm."],
    ["Follow its rhythm", "The speck grows into a golden swirl with every beat."],
    ["Hold a moment of quiet", "The speck gives a tiny golden wink."],
  ),
  chapter(8, "The Color of a Chorus",
    ({ hero, helper }) =>
      `The friends hurry back down the lantern path. Under the arch, the village waits for ${hero} to lead the song. Above them, the sky is as still as a pond.\n\n${helper} gives a tiny nod. How will the concert begin?`,
    ["Ring the ice chimes", "One clear chime sets the whole arch singing."],
    ["Give the fox the first solo", "The fox sends a silver note all the way to the stars."],
    ["Invite everyone to hum", "A low hum grows until even the snow seems to sing."],
  ),
];

const christmasExpress = [
  chapter(8, "The Robin in the Green Cap",
    ({ hero, helper, setting, detail }) =>
      `When ${hero} reaches ${setting}, ${detail}. A robin in a green cap pops out of the red train. “I’m Conductor ${helper}! The Christmas tree in town is still bare.”\n\nThe robin has a ribbon, a ticket and an empty box. Where should ${hero} start?`,
    ["Unroll the ribbon", "A little wooden heart rolls out of the ribbon."],
    ["Read the ticket", "The ticket promises a seat by the best window on the train."],
    ["Peek inside the box", "A star-shaped patch of glitter shines on the bottom."],
  ),
  chapter(12, "Room for Something Small",
    ({ hero, helper }) =>
      `A squirrel offers ${hero} a tiny pine cone. “Is there room on the Christmas Express?”\n\n“Of course,” says ${helper}. “First class for pine cones!” How can they give the little passenger a cozy seat?`,
    ["Fold a paper chair", "The cone sits proudly in its paper chair."],
    ["Make a nest of yarn", "The pine cone settles into a nest as soft as a cloud."],
    ["Offer a little teacup", "The cone fits perfectly and gets a saucer, too."],
  ),
  chapter(16, "The Ticket That Tickles",
    ({ hero, helper }) =>
      `${helper} hands ${hero} a pine cone ticket. A fluffy bit of ribbon tickles the robin’s nose. Achoo! The ticket flutters away inside the carriage.\n\nWhere might it have landed?`,
    ["Look in the luggage rack", "The rack is empty, but the ticket waves from a suitcase handle."],
    ["Check the window ledge", "The ticket rests beside a perfect little snowflake on the glass."],
    ["Peek under the green cap", "The robin lifts the cap. A ticket for a pine cone falls out!"],
  ),
  chapter(8, "A Box for Every Bright Idea",
    ({ hero, helper }) =>
      `“What if everyone made something for the tree?” ${hero} asks. ${helper} hops onto the bell cord. “Next stop, the Christmas workshop!”\n\nThe train rolls past snowy pines. How should they get the empty box ready?`,
    ["Line it with soft felt", "The soft lining will keep even a glass ornament snug."],
    ["Tie on a big bow", "The box has a splendid bow as wide as the robin’s wings."],
    ["Make little compartments", "Each little space can hold a different treasure."],
  ),
  chapter(8, "The Star That Wouldn’t Open",
    ({ hero, helper }) =>
      `Inside the workshop, a bear shows ${hero} a table of wooden hearts and folded paper stars. “Every star opens like a flower. Well, almost every star.”\n\n${helper} nudges a flat gold star. How could ${hero} help it open?`,
    ["Ease the folds apart", "One careful tug and the star springs open."],
    ["Ask the bear to show how", "The bear pinches two corners. The star blooms!"],
    ["Untangle its ribbon", "Free of the loop, the gold star opens wide."],
  ),
  chapter(12, "A Heart with Two Sides",
    ({ hero }) =>
      `“Would you paint this one?” the bear asks ${hero}. One side of a wooden heart shows the workshop in summer. The other side is blank.\n\nWhat would look good on the winter side?`,
    ["Add snowy windows", "Tiny dots of gold make the painted windows glow."],
    ["Paint the red train", "A trail of white paint curls from the little engine."],
    ["Draw the robin in a scarf", "The bear adds a speck of green for the cap."],
  ),
  chapter(16, "A Terrible Case of the Bows",
    ({ hero, helper }) =>
      `The bear admires the painted heart. ${helper} tries to tie a ribbon on it. Suddenly the robin is wearing six bows and the heart has none.\n\nWhere should ${hero} begin?`,
    ["Find the loose end", "The bows unwind in one long red curl."],
    ["Ask the bear for a paw", "A very gentle paw lifts each bow away."],
    ["Show how to make one loop", "At last the robin ties one neat bow on the heart."],
  ),
  chapter(8, "An Extra Seat for a Star",
    ({ hero, helper }) =>
      `${hero} packs the ornaments. The last gold-edged star is too wide for the box. “It’s for the very top of the tree,” says the bear.\n\n${helper} opens the warm carriage door. Where can the star ride?`,
    ["Offer it the window seat", "The star gets a fine view of the snowy hills."],
    ["Hang it from the luggage rack", "A strong ribbon holds the star above the seats."],
    ["Share a seat with it", "A soft cushion makes a cozy spot for two."],
  ),
  chapter(8, "The Bridge of Little Lights",
    ({ hero, helper }) =>
      `The Christmas Express curves over a stone bridge. ${hero} spots lights winking from cottages across the valley. A paper heart appears in one window. Another shows a star!\n\n“They made ornaments too,” chirps ${helper}. How could the train answer?`,
    ["Wave a wooden heart", "A whole row of hearts waves back."],
    ["Blink the carriage lights", "The windows across the valley sparkle in reply."],
    ["Ask for a train whistle", "The driver plays a cheerful two-note hello."],
  ),
  chapter(12, "The Snowflake Stop",
    ({ hero, helper }) =>
      `At the next platform, a family of rabbits hands ${hero} a snowflake made from lace. It’s so light that one sneeze could send it sailing.\n\n${helper} rubs a tickly beak. Where can they keep the snowflake safe?`,
    ["Slip it into an envelope", "The lace snowflake becomes a very special letter."],
    ["Wrap it around a heart", "A little white pattern peeks out against the wood."],
    ["Press it between postcards", "Safe between two pictures, the lace lies flat."],
  ),
  chapter(16, "Carriage Choir",
    ({ hero }) =>
      `The rabbits climb aboard. They know a tune that sounds just like a train. Chugga, chugga, cheep!\n\n${hero} hears a gap at the end of each verse. What would fill it nicely?`,
    ["Tap a seat cushion", "A pair of soft thumps keeps all the rabbits together."],
    ["Jingle a bell", "The bright jingle makes every long ear stand up straight."],
    ["Join in with a cheep", "The rabbits cheep right back in perfect harmony."],
  ),
  chapter(8, "A Tree in Every Window",
    ({ hero, helper }) =>
      `At each stop, the box fills with treasures. Now the town Christmas tree is just ahead. Its top is taller than the station clock!\n\n${hero} and ${helper} need a way to lift the gold star. What can they take from the train?`,
    ["A long spool of ribbon", "The ribbon unrolls from one end of the carriage to the other."],
    ["The flagpole cord", "The conductor finds a spare cord for raising flags."],
    ["The bear’s basket", "The star fits inside the wide basket with room to spare."],
  ),
  chapter(8, "The Ornament Parade",
    ({ hero, helper }) =>
      `The train rolls into town. A line of neighbors stretches from the station to the Christmas tree. Each one is ready to help.\n\n${helper} opens the box for ${hero}. How should the parade begin?`,
    ["Pass the stars down the line", "Star after star travels through the crowd like a little comet."],
    ["Give each helper a heart", "The helpers hang the hearts where everyone can reach them."],
    ["Let the youngest go first", "A little mouse proudly carries a bell twice her size."],
  ),
  chapter(12, "The Bare Branch",
    ({ hero }) =>
      `The tree fills with color. A duckling near ${hero} studies one small branch. “I didn’t bring anything,” he says.\n\nThere’s still a bit of ribbon and a scrap of paper in the box. What could they make together?`,
    ["Fold a paper boat", "The duckling sails his little boat onto the branch."],
    ["Tie a curly bow", "The curly bow bounces as the duckling pats it into place."],
    ["Weave a tiny paper chain", "The duckling wraps the chain around the very tip of the branch."],
  ),
  chapter(16, "A Trick of the Light",
    ({ hero, helper }) =>
      `The duckling points to the tree. “Look! Another train!” A shiny red ball holds a tiny picture of the Christmas Express.\n\n${hero} sees ${helper}’s round reflection too. How might they fit the whole crowd in the picture?`,
    ["Gather in a circle", "A ring of smiling faces fills the red ball."],
    ["Try a bigger ornament", "A silver ball holds the whole crowd, even the bear."],
    ["Take a few steps back", "Everyone gets smaller until the tiniest duckling waves them closer."],
  ),
  chapter(8, "One Star to Go",
    ({ hero, helper }) =>
      `A little wheel at the top of the tree carries a ribbon all the way down. The gold star is ready to ride up.\n\n${helper} holds one end in a beak. Everyone looks to ${hero}. How will they send the star up together?`,
    ["Count down for the big pull", "On the last count, the whole line pulls together."],
    ["Let the robin give the signal", "The robin tips that little green cap, and everyone pulls."],
    ["Lead a gentle pulling song", "With each verse the neighbors lift the star a little higher."],
  ),
];

const stories = {
  "Winter Lights": winterLights,
  "Christmas Express": christmasExpress,
} satisfies Record<SeasonalGenre, ReturnType<typeof chapter>[]>;

function consequence(beat: ReturnType<typeof chapter> | undefined, choice?: string) {
  return beat?.paths.find(([label]) => label === choice)?.[1];
}

export function seasonalChapterIndex(genre: SeasonalGenre, turn: number, maxTurns: number): number {
  let visible = 0;
  for (const [index, beat] of stories[genre].entries()) {
    if (beat.minimumLength <= maxTurns && ++visible === turn) return index;
  }
  throw new RangeError("The chapter is outside this quest");
}

export function seasonalScene(
  genre: SeasonalGenre,
  opening: StoryOpening,
  { heroName, maxTurns, turn, chosenAction }: FallbackProgress,
): FallbackScene {
  const current = stories[genre][seasonalChapterIndex(genre, turn, maxTurns)];
  const previous = turn > 1 ? consequence(stories[genre][seasonalChapterIndex(genre, turn - 1, maxTurns)], chosenAction) : undefined;
  const text = current.text({
    hero: heroName, helper: opening.helpers, setting: opening.setting,
    detail: opening.detail,
  });
  return {
    sceneTitle: current.title,
    storyText: previous ? `${previous}\n\n${text}` : text,
    choices: current.paths.map(([label], index) => ({ id: "ABC"[index], label })),
    storySummary: `${heroName} and ${opening.helpers} set out from ${opening.setting} to ${opening.objective}. Their latest chapter is “${current.title}”.`,
    safetyRating: "kid_safe",
  };
}

export function seasonalEnding(
  genre: SeasonalGenre,
  { helpers: helper, objective }: StoryOpening,
  hero: string,
  chosenAction?: string,
): FallbackEnding {
  const previous = consequence(stories[genre].at(-1), chosenAction);
  if (genre === "Winter Lights") {
    return {
      endingTitle: "A Song the Sky Can See",
      endingText: `${previous ?? "The first notes rise from the snowy village."} Blue, green, pink and gold sweep over the rooftops. Together, ${hero} and the village ${objective}.\n\n${helper} gives one last little howl. A ribbon of light curls into the shape of a fox’s tail.\n\n“Look,” whispers ${hero}. “The sky learned our song.”`,
      badge: "Aurora Conductor",
      safetyRating: "kid_safe",
    };
  }
  return {
    endingTitle: "The Brightest Stop of All",
    endingText: `${previous ?? "The neighbors lift the star together."} The gold star opens like a flower at the very top. Every branch lights up!\n\n${hero} and the neighbors ${objective}. There’s one last ornament on the lowest branch. It’s a tiny red train.\n\n“Tickets, please!” chirps ${helper}. A line of pine cones is waiting to board.`,
    badge: "Christmas Star Keeper",
    safetyRating: "kid_safe",
  };
}

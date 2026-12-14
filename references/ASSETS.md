# MathQuest Live asset notes

## Illustration and type

The new title landscapes, book emblem, owl, reward, portraits, worlds and seasonal sequences were created for MathQuest Live with OpenAI image generation. The packaged AVIF and WebP files live in [public/images](../artifacts/mathquest-live/public/images). No image service or API key is needed to display them. The two portrait sheets use fixed tile positions. Keep the hero and world ordering in sync with their maps if replacing a sheet. Seasonal illustrations have separate full scenes, thumbnails, panoramas and rewards. Text, math and controls are drawn by the app.

The 24 classic worlds each have five illustrations for the setting, map, encounter, arrival and ending. [Classic art](../artifacts/mathquest-live/src/classicArt.ts) supplies descriptions and crop positions. [Scene selection](../artifacts/mathquest-live/src/sceneArt.ts) also maps the seasonal chapters. Each seasonal world has 16 chapter illustrations, an ending and a storybook epilogue, plus a small cover, background and badge. Shorter quests use a subset of the same sequence. Keep image descriptions and page order in sync when changing the stories.

The local Fraunces and Nunito fonts are distributed under the SIL Open Font License, version 1.1. Keep the [Fraunces notice](../artifacts/mathquest-live/public/fonts/fraunces-LICENSE.txt) and [Nunito notice](../artifacts/mathquest-live/public/fonts/nunito-LICENSE.txt) with the fonts.

## Music and feedback

The [seasonal scores](../artifacts/mathquest-live/src/assets/music/seasonal) are original instrumental pieces composed for this game. “The Chimes of Snowbell Valley” answers a glockenspiel call with flute and clarinet over harp and strings. “The Little Train to Cinnamon Station” uses swinging pizzicato, bassoon, woodwinds and sleigh bells for the train ride.

| World | Length | Integrated loudness | True peak |
| --- | ---: | ---: | ---: |
| Winter Lights | 1 min 47 s | −14.11 LUFS | −1.60 dBTP |
| Christmas Express | 1 min 45 s | −14.11 LUFS | −1.58 dBTP |

The measurements are from FFmpeg’s loudness analysis of the decoded stereo MP3s at full level. In-game music starts at 50%. The arrangements use orchestral recordings from [Versilian Studios Chamber Orchestra 2, Community Edition](https://versilian-studios.com/vsco-community/), under [CC0 1.0](https://github.com/sgossner/VSCO-2-CE/blob/440300901dfe9275fd84e0b7763af1f8443ae62e/LICENSE). Only the finished mixes ship in the game. These credits apply to the two new pieces.

[Music discovery](../artifacts/mathquest-live/src/lib/musicLibrary.ts) matches each seasonal filename to the exact world name. General playlist tracks go directly in `src/assets/music/`. The seasonal piece plays first for the selected world, then the general shuffled playlist continues. Rebuild after changing files. [Interaction cues](../artifacts/mathquest-live/src/lib/sounds.ts) use Web Audio, including synthesized plucks and filtered noise for paper sounds.

The Winter Lights finale answers the score with chimes. Christmas Express finishes with a swinging bell phrase. Narration reduces music and effects while the reader speaks. The effects bus uses 18% of the selected level during speech, then restores the most recent setting. The student's mute and volume choices stay in memory for that session.

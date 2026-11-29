# Temasek: New Horizons

A pixel-art sailing adventure set in the 14th-century Strait of Melaka. Choose one of four
captains, sail out of Temasek, the Sea Town that later became Singapura, trade between ports,
chart discoveries, fight pirates and follow the story across three seas.

This is my first Reddit game experiment.

## Playing

Open a Temasek: New Horizons post and tap **Set sail**.

|                      | Desktop                                                | Touch                                              |
| -------------------- | ------------------------------------------------------ | -------------------------------------------------- |
| Sail                 | WASD or arrow keys, or click the sea                   | Drag the sea                                       |
| Fight                | Space for a broadside volley, G to toggle auto-gunners | Tap an enemy to circle it, VOLLEY and AUTO buttons |
| Dock or inspect      | E                                                      | The action button that appears nearby              |
| Logbook              | L                                                      | LOG                                                |
| Pause and save       | P or Esc, then Save Voyage                             | PAUSE, then Save Voyage                            |
| Music, sound effects | B, M                                                   | ♫, ♪                                               |

## For moderators

Installing the app adds a game post to your community. Moderators can add more from the
subreddit menu with **New Temasek: New Horizons post**.

## Data and privacy

- **Saves:** when a player chooses Save Voyage, the game stores their progress in this app's
  storage on Reddit, keyed by their Reddit user ID. Players can only read and write their own
  save. Logged-out players' saves stay in their browser.
- **No outside requests:** the game, fonts and music are all bundled with the app. It contacts no
  other website and has no analytics or tracking.

## Credits

- Music by [Seon Zhu](https://soundcloud.com/seon-zhu/albums).
- Pixel effects: [pixelfx](https://github.com/patch-gg/pixelfx) by Patch and Hugo Duprez, MIT
  License, bundled in `src/client/vendor/pixelfx` with its licence.
- Fonts: Silkscreen (The Silkscreen Project Authors) and VT323 (The VT323 Project Authors), via
  [Fontsource](https://fontsource.org), SIL Open Font License 1.1.

## Development

Requires Node.js 24 or later. The music isn't in this repository: put the track at
`public/audio/bgm-main.mp3` before building, or the game plays without it.

- `npm install`: install dependencies.
- `npm run playtest [r/sub]`: build on every change and install on a test subreddit.
- `npm test`: type checks, lint, server tests and a production build.
- `npm run publish`: clean, build and submit a new version for review.

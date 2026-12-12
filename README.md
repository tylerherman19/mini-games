# Mini Games

[Play the daily sports arcade](https://tylerherman19.github.io/mini-games/)

Six games, five rounds each. Every player gets the same set for a given date. New games arrive at midnight in Chicago. No accounts, analytics, third-party requests or server are required.

| Game | How to play | Scoring |
| --- | --- | --- |
| [Spot the Ball](https://tylerherman19.github.io/mini-games/#spot) | Switch cameras, scrub the tackle and mark forward progress | Lowest total error in inches |
| [Wrong Hole](https://tylerherman19.github.io/mini-games/#hole) | Cut into a gap as the blocks develop | Total rushing yards, including losses |
| [Take the Two?](https://tylerherman19.github.io/mini-games/#two) | Pick a shot and release in green | Endgames won, with green releases tracked |
| [Freeze Frame](https://tylerherman19.github.io/mini-games/#freeze) | Read the defense and tap a receiver | Clean shot 2, safe reset 1, turnover or forced shot 0 |
| [Tunnel Vision](https://tylerherman19.github.io/mini-games/#tunnel) | Swing or take after a pitch disappears | Correct decisions out of 5 |
| [The Last 38](https://tylerherman19.github.io/mini-games/#clock) | Manage downs, time and coverage | Touchdowns out of 5, including scores at zero |

## Development

Run `python3 -m http.server 8080` in this directory and open `http://localhost:8080/`. Run `node --test tests/*.test.js` with Node 20 or later. The browser loads plain JavaScript modules from the repository root.

Daily results, progress, sound settings and streaks stay in local storage. Practice creates an independent set after a daily run. A score link includes the game, date and target in the URL fragment. Targets are self-reported and cannot change the recipient’s stored results.

## Hosting

GitHub Pages serves the root of the publishing branch. Keep the publishing branch in sync with main when releasing. If you fork the game, update the share URL in src/main.js and the scorecard footer in src/scorecard.js.

## Credits

The scenes, players and game icons use custom pixel art. Archivo, Barlow Condensed and Press Start 2P are bundled with their respective Open Font Licenses in assets.

# Wrong Hole

[Play the daily challenge](https://tylerherman19.github.io/mini-games/)

You have five drives from the opponent’s 20. You get four downs to reach the gold line at the 10. A four-yard gain on first down gives you 2nd & 6 at the 16. If the next run goes eight yards, you have 1st & Goal at the 8. Score or miss on fourth down and the next drive starts at the 20.

The blue line marks the new spot. The down box moves with it, while the chains stay put until you earn a first down. The ball stays on the side you ran to, up to the nearest hash. A loss can push you back beyond the 20. A tackle just short of the line to gain stays short.

## What changes on each play

The five opening calls stay in the same order each day. The date sets the direction of pressure, defender alignments, block timing and the order of later calls. Players starting the same daily challenge get the same setup. Practice generates a fresh setup each game. Orange arrows mark the main threats. After a run, look for the safety with the orange ring. He shifts toward the gap you attacked on the last snap. A cut away from him can open up the field.

| Drive | Opening call | What to watch |
| --- | --- | --- |
| 1 | 4–3 Over · Slant | The tackles crash to one side. Look for daylight behind them. |
| 2 | 3–4 Odd · Edge contain | The outside linebackers widen. Try a crease inside. |
| 3 | 4–2–5 Nickel · Blitz | #24 attacks the backfield while #31 rolls down. |
| 4 | 4–3 Under · Tackle twist | #99 loops inside as the tackle crosses him. Watch the backside linebacker. |
| 5 | 5–2 Bear · Pinch | Three rushers squeeze the middle. Get outside the guards. |

The pressure meter increases each drive. Blocks last less time and defenders react faster. On fourth down and with two or fewer yards to go, the defense crowds the line. **Read D** labels defenders and shows the push of the defensive line at the handoff.

## Up to three reads on each carry

The swipe demonstration appears at the first handoff of the day. Choose **Continue** to draw your own route. It appears once per browser across daily games, practice and archived challenges, resetting at midnight Central time. You can always replay it in **How to play**.

1. **Defensive line** — Snap the ball. At the handoff, tap a gap or drag from #26 to plan your whole run. Tap again for each extra bend. White dashes show the sprint after the last cut.
2. **Linebackers** — Get through the line and the play pauses. Orange arrows show how unblocked defenders just moved. Choose **Keep route** to follow the white dashes, or tap open grass or drag from #26 to redraw the remaining path. Choose **Run new route** to commit.
3. **Secondary** — Reach open field for one last chance to change direction as the safeties close in. A tackle at any point ends the carry.

Short fields skip reads that would fall too close to the end zone. Each pause preserves every player's position and momentum. A sharp cut costs speed. Move white points to edit bends, drag the lime line to insert a cut, or reset to the plan you arrived with. A replay button lets you review the previous section before deciding. Your first scored carry is locked, and you can then test a different route against that same defense.

On a keyboard, focus the field after the snap. Aim with the arrows, hold Shift for smaller adjustments, and press Enter to place each cut. Z undoes the previous action and Escape clears the path.

## Scores and sharing

The fewer snaps you take to score, the more points you earn. Points post at the end of each drive. Five one-snap touchdowns earn a perfect **250**. A turnover earns one point per net yard gained on the drive, with a minimum of zero.

Every square represents one drive. The scoreboard, shared message and downloadable card use the number of snaps across the entire drive, including snaps after a first down.

| Result | Color | Points |
| --- | --- | --- |
| Touchdown on snap 1 | 🟩 Green | 50 |
| Touchdown on snap 2 | 🟨 Yellow | 45 |
| Touchdown on snap 3 | 🟧 Orange | 40 |
| Touchdown on snap 4 | 🟪 Purple | 36 |
| Touchdown on snap 5 | 🟪 Purple | 33 |
| Touchdown on snap 6 | 🟪 Purple | 30 |
| Touchdown on snap 7 | 🟪 Purple | 28 |
| Touchdown on snap 8 | 🟪 Purple | 26 |
| Turnover on downs or fumble | 🟥 Red | 0–19 |

**Protect the ball.** Running head-on into two or more defenders at once gives the defense a 1 in 20 chance to force and recover a fumble. The drive ends immediately, even if you crossed the first-down line. Crossing the goal line first wins the touchdown. Each snap has a single roll based on the game, drive and snap number. Replays and reloads always show the same result.

Games saved with at least one completed snap before this update keep their original scoring and tackle results. New daily and practice games use the table above.

The daily game resets at midnight in America/Chicago. Older yardage-based records stay separate. Older challenge links still select their date without importing a yardage target.

Share a link to the same daily challenge, copy your result or download a scorecard. Practice generates new looks and stays out of daily stats. Saved routes and streaks are local to this browser. Challenge scores are friendly targets supplied by the sender. No account, online leaderboard or server-side verification is required.

## Development

The site uses static HTML, CSS, JavaScript modules and canvas. The artwork and animations are drawn in code. Fonts are hosted locally with their licenses in the assets folder.

Run `python3 -m http.server 8000` at the repository root and visit [localhost](http://localhost:8000/). Run `npm test` with Node 22 or later. No build or dependency installation is needed.

The field and editor use yard coordinates. The same smoothed path feeds the preview and the fixed 60 Hz simulation. The game saves the first path, each committed decision, and any unfinished drawing. A reload reconstructs the most recent pause or the full replay. Tests cover the field projection, defensive assignments, route changes, tackle and first-down spots, drive progression, difficulty and score sharing.

GitHub Pages serves the root of the gh-pages branch. Keep it synchronized with main for releases.

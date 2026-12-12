# Wrong Hole

[Play the daily challenge](https://tylerherman19.github.io/mini-games/)

You get five carries, each starting at the opponent’s 20. The total is net rushing yards, with a maximum of 100. Everyone gets the same five defensive looks each day. The game resets at midnight in America/Chicago.

## Three reads on each carry

1. **Defensive line** — Snap the ball. At the handoff, tap a gap or drag from #26 to plan your whole run. Tap again for each extra bend. White dashes show the sprint after the last cut.
2. **Linebackers** — Get through the line and the play pauses. Orange arrows show how unblocked defenders just moved. Choose **Keep route** to follow the white dashes, or tap open grass or drag from #26 to redraw the remaining path. Choose **Run new route** to commit.
3. **Secondary** — Reach open field for one last chance to change direction as the safeties close in. A tackle at any point ends the carry.

Each pause preserves every player's position and momentum. A sharp cut costs speed. Move white points to edit bends, drag the lime line to insert a cut, or reset to the plan you arrived with. A replay button lets you review the previous section before deciding. Your first scored carry is locked, and you can then test a different route against that same defense.

On a keyboard, focus the field after the snap. Aim with the arrows, hold Shift for smaller adjustments, and press Enter to place each cut. Z undoes the previous action and Escape clears the path.

The five fronts are 4–3 Over, 3–4 Odd, 4–2–5 Nickel, 4–3 Under and 5–2 Bear. **Read D** labels defenders and shows the push of the defensive line at the handoff. Blue is the line of scrimmage. Gold is 10 yards.

## Scores and sharing

Share a link to the same daily challenge, copy your result or download a scorecard. Practice generates new looks and stays out of daily stats. Saved routes and streaks are local to this browser. Challenge scores are friendly targets supplied by the sender. No account, online leaderboard or server-side verification is required.

## Development

The site uses static HTML, CSS, JavaScript modules and canvas. The artwork and animations are drawn in code. Fonts are hosted locally with their licenses in the assets folder.

Run `python3 -m http.server 8000` at the repository root and visit [localhost](http://localhost:8000/). Run `npm test` with Node 22 or later. No build or dependency installation is needed.

The field and editor use yard coordinates. The same smoothed path feeds the preview and the fixed 60 Hz simulation. The game saves the first path, each committed decision, and any unfinished drawing. A reload reconstructs the most recent pause or the full replay. Existing single-route scores replay unchanged. The five-front tests check assignments, route editing, deterministic contact and scoring, progression over a sample of seeded looks and multiple touchdown paths on the final front.

GitHub Pages serves the root of the gh-pages branch. Keep it synchronized with main for releases.

# Wrong Hole

[Play the daily challenge](https://tylerherman19.github.io/mini-games/)

You get five carries, each starting at the opponent’s 20. The total is net rushing yards, with a maximum of 100. Everyone gets the same five defensive looks each day. The game resets at midnight in America/Chicago.

## Draw a run

1. Snap the ball. The action pauses when #26 takes the handoff.
2. Tap the gap you want and tap again for each cut. You can also drag from #26 to draw the whole route with one stroke.
3. Drag a white point to move a bend or pull the solid line to insert one. The dotted line shows the automatic sprint after your last cut. On touchscreens a magnifier shows the gap under your finger.
4. Select **Run it**. Once the runner takes off, the score is locked. Watch a slow replay or test another route without changing the official result.

On a keyboard, focus the field after the snap. Aim with the arrows, hold Shift for smaller adjustments, and press Enter to place each cut. Z undoes the previous action and Escape clears the path.

The five fronts are 4–3 Over, 3–4 Odd, 4–2–5 Nickel, 4–3 Under and 5–2 Bear. **Read D** labels defenders and shows the push of the defensive line at the handoff. Blue is the line of scrimmage. Gold is 10 yards.

## Scores and sharing

Share a link to the same daily challenge, copy your result or download a scorecard. Practice generates new looks and stays out of daily stats. Saved routes and streaks are local to this browser. Challenge scores are friendly targets supplied by the sender. No account, online leaderboard or server-side verification is required.

## Development

The site uses static HTML, CSS, JavaScript modules and canvas. The artwork and animations are drawn in code. Fonts are hosted locally with their licenses in the assets folder.

Run `python3 -m http.server 8000` at the repository root and visit [localhost](http://localhost:8000/). Run `npm test` with Node 22 or later. No build or dependency installation is needed.

The field and editor use yard coordinates. The same smoothed path feeds the preview and the fixed 60 Hz simulation. The drive stores input routes so a reload reconstructs each play including its replay. The five-front tests check assignments, route editing, deterministic contact and scoring, progression over a sample of seeded looks and multiple touchdown paths on the final front.

GitHub Pages serves the root of the gh-pages branch. Keep it synchronized with main for releases.

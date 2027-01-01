# The Boys archive

Every season ESPN has for our fantasy football league, from 2022 to 2026.

See it at https://theoh32.github.io/the-boys-archive/, or open `index.html` in a browser. There is nothing to install.

Pick your name under Highlight to mark everything about you in yellow. Nothing gets hidden, and the site remembers your pick.

## What is in here

- `index.html`, `style.css`, `app.js`: the site.
- `stories.js`: the written storylines, the 2026 week notes, and the hand-picked moments on the Hall of fame page. Edit these by hand.
- `data.js`: scores, lineups, drafts, trades and pickups. Made by the script below, so don't edit it.
- `tools/raw.json`: the data from ESPN. First names only.
- `tools/build.py`: turns `raw.json` into `data.js`. It stops if a lineup does not add up to ESPN's score or a record is wrong.

```
python3 tools/build.py
```

## Still to do

The 2026 final (Week 17) was not played when the data was pulled on Dec 31, 2026. After it ends, pull the data again, run the script, and update the 2026 part of `stories.js`.

## Good to know

- ESPN has nothing for this league before 2022.
- Trades for 2022 to 2025 are worked out from roster changes, because ESPN's old trade records are incomplete.

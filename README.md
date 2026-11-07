# edublazq.github.io

My portfolio, set as a Unix manual page: **[edublazq.github.io](https://edublazq.github.io)**

The site keeps itself up to date. Every day a GitHub Actions workflow reads my public repositories through the GitHub API, merges them with the descriptions I write by hand, and redeploys the site to GitHub Pages. A new repository shows up on the page the next morning.

```
cron 05:17 UTC
  └─ GitHub API  /users/edublazq/repos
       └─ scripts/sync_projects.py + data/curated.json
            └─ data/projects.js
                 └─ GitHub Pages
```

## How it works

| File | What it does |
| :-- | :-- |
| [`.github/workflows/sync.yml`](.github/workflows/sync.yml) | Runs daily, on every push to `main` and on demand. Builds the data, deploys to Pages, and keeps the schedule from being disabled after 60 idle days. |
| [`scripts/sync_projects.py`](scripts/sync_projects.py) | Fetches my repos and writes `data/projects.js`. Python standard library only, no dependencies. |
| [`data/curated.json`](data/curated.json) | The part I edit: English and Spanish descriptions, filter tags, and which projects are featured. Repos not listed here still appear, using their GitHub description. |
| `index.html`, `styles.css`, `main.js` | The page itself. Plain HTML, CSS and JavaScript, no build step. |

`data/projects.js` is generated. Edit `curated.json` instead.

## Run it locally

```sh
python scripts/sync_projects.py   # refresh data/projects.js from GitHub
```

Then open `index.html` in a browser. It works straight from disk, no server needed.

## Features

- English and Spanish, picked from the browser language, with a switch.
- The `SYNOPSIS` flags (`--c`, `--cpp`, `--docker`...) filter the project list.
- Dark by default, light when the system is in light mode.
- Shows the last commit of each project and the date of the last sync.

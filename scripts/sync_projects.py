#!/usr/bin/env python3
"""Build data/projects.js from live GitHub data plus data/curated.json.

Runs in GitHub Actions (see .github/workflows/sync.yml) and locally:

    python scripts/sync_projects.py

Uses only the standard library. If GITHUB_TOKEN is set, requests are
authenticated (higher rate limit). Output is a plain <script> file so the
site also works when opened straight from disk (file://), where fetch()
of a JSON file would be blocked.
"""

import json
import os
import sys
import urllib.error
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CURATED = ROOT / "data" / "curated.json"
OUTPUT = ROOT / "data" / "projects.js"

# GitHub language -> SYNOPSIS flag, for repos not described in curated.json.
LANGUAGE_TAGS = {
    "C": "c",
    "C++": "cpp",
    "Python": "python",
    "Dockerfile": "docker",
    "HTML": "web",
    "CSS": "web",
    "JavaScript": "web",
    "TypeScript": "web",
}


def fetch_repos(user, token):
    """Return every public repo of `user` (handles pagination)."""
    repos, page = [], 1
    while True:
        url = f"https://api.github.com/users/{user}/repos?per_page=100&type=owner&page={page}"
        req = urllib.request.Request(url, headers={
            "Accept": "application/vnd.github+json",
            "User-Agent": f"{user}-portfolio-sync",
            "X-GitHub-Api-Version": "2022-11-28",
        })
        if token:
            req.add_header("Authorization", f"Bearer {token}")
        try:
            with urllib.request.urlopen(req, timeout=30) as resp:
                batch = json.load(resp)
        except urllib.error.HTTPError as err:
            sys.exit(f"GitHub API error {err.code} for {url}: {err.read().decode(errors='replace')[:300]}")
        except urllib.error.URLError as err:
            sys.exit(f"Could not reach GitHub API: {err.reason}")
        if not isinstance(batch, list):
            sys.exit(f"Unexpected GitHub API response: {str(batch)[:300]}")
        repos.extend(batch)
        if len(batch) < 100:
            return repos
        page += 1


def normalize_url(value):
    """GitHub stores the Website field as typed; make it a safe absolute URL."""
    value = (value or "").strip()
    if not value:
        return None
    if value.startswith(("https://", "http://")):
        return value
    if "://" in value or ":" in value.split("/")[0] or "." not in value.split("/")[0]:
        return None  # other schemes (javascript:, mailto:...) or not a host
    return "https://" + value


def build_entry(repo, curated):
    """Merge one GitHub repo with its curated.json entry. Any curated key may
    be left out; it falls back to what GitHub knows about the repo."""
    curated = curated or {}
    lang = repo.get("language")
    description = (repo.get("description") or "").strip() or None
    tag = LANGUAGE_TAGS.get(lang)
    meta = curated.get("meta")
    if not (isinstance(meta, dict) and meta.get("en") and meta.get("es")):
        meta = {"en": lang or "Repository", "es": lang or "Repositorio"}
    return {
        "repo": repo["name"],
        "url": repo["html_url"],
        "live": normalize_url(curated.get("live") or repo.get("homepage")),
        "language": lang,
        "pushedAt": repo.get("pushed_at"),
        "stars": repo.get("stargazers_count", 0),
        "featured": bool(curated.get("featured")),
        "curated": bool(curated),
        "tags": curated.get("tags") or ([tag] if tag else []),
        "meta": meta,
        # Without curated text, show the GitHub description (or nothing).
        "en": curated.get("en") or description,
        "es": curated.get("es") or description,
    }


def main():
    config = json.loads(CURATED.read_text(encoding="utf-8"))
    user = config["user"]
    exclude = {name.lower() for name in config.get("exclude", [])}
    curated = {p["repo"].lower(): p for p in config["projects"]}
    order = {p["repo"].lower(): i for i, p in enumerate(config["projects"])}

    token = os.environ.get("GITHUB_TOKEN")
    repos = fetch_repos(user, token)

    projects = []
    for repo in repos:
        key = repo["name"].lower()
        if key in exclude or repo.get("private") or repo.get("archived"):
            continue
        # Forks only appear if you chose to describe them (e.g. a pair project).
        if repo.get("fork") and key not in curated:
            continue
        projects.append(build_entry(repo, curated.get(key)))

    # Featured first in curated order; then the rest, most recently pushed first.
    featured = sorted((p for p in projects if p["featured"]), key=lambda p: order[p["repo"].lower()])
    rest = sorted((p for p in projects if not p["featured"]), key=lambda p: p["pushedAt"] or "", reverse=True)

    missing = sorted(set(curated) - {p["repo"].lower() for p in projects})
    for name in missing:
        print(f"warning: '{name}' is in curated.json but not among the public repos", file=sys.stderr)

    data = {
        "user": user,
        "generatedAt": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "generatedBy": "github-actions" if os.environ.get("GITHUB_ACTIONS") == "true" else "local",
        "runUrl": run_url(),
        "projects": featured + rest,
    }

    OUTPUT.write_text(
        "// Generated by scripts/sync_projects.py. Do not edit by hand;\n"
        "// change data/curated.json instead.\n"
        "window.PORTFOLIO = " + json.dumps(data, ensure_ascii=False, indent=2) + ";\n",
        encoding="utf-8",
    )
    new = [p["repo"] for p in projects if not p["curated"]]
    print(f"Wrote {OUTPUT.relative_to(ROOT)}: {len(projects)} projects"
          + (f", {len(new)} without curated text: {', '.join(new)}" if new else ""))


def run_url():
    server, repo, run = (os.environ.get(k) for k in ("GITHUB_SERVER_URL", "GITHUB_REPOSITORY", "GITHUB_RUN_ID"))
    return f"{server}/{repo}/actions/runs/{run}" if server and repo and run else None


if __name__ == "__main__":
    main()

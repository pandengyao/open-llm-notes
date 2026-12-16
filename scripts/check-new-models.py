"""Discover candidates for human review, not a ranking or an automatic featured list.

Usage (from the repo root):
    python3 -I scripts/check-new-models.py            # last 45 days
    python3 -I scripts/check-new-models.py --days 90
    python3 -I scripts/check-new-models.py --json     # for CI

Standard library only. The script only reads Hugging Face's public API and modifies no files.

Reports three categories:
  1. New repos for models already on the site (new versions or new sizes in the same series)
  2. New models from known orgs that the site doesn't have yet
  3. Newcomers on the trending lists that don't belong to a known org and have many likes (possibly a new org)

Benchmark scores such as the Intelligence Index aren't available from the API; a person has to check the
open-weights tier at https://artificialanalysis.ai/leaderboards/models before deciding whether a model goes on
the featured list (measurement basis at the end of src/data/models.ts).
"""
import argparse
import datetime as dt
import json
import pathlib
import re
import sys
import urllib.error
import urllib.parse
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parent.parent
MODELS_TS = ROOT / "src" / "data" / "models.ts"

API = "https://huggingface.co/api/models"
# Orgs not yet on the site that publish base models; orgs already on the site are taken from configUrl in models.ts
EXTRA_ORGS = [
    "meta-llama", "microsoft", "allenai", "ibm-granite", "LiquidAI", "openbmb",
    "inclusionAI", "CohereLabs", "upstage", "LGAI-EXAONE", "Amazon-FMR", "rednote-hilab",
]
# Repos that are not language models: excluded by pipeline_tag
SKIP_TAGS = {
    "text-to-image", "image-to-image", "text-to-video", "image-to-video", "image-text-to-video",
    "text-to-speech", "text-to-audio", "automatic-speech-recognition", "audio-classification",
    "sentence-similarity", "feature-extraction", "text-ranking", "fill-mask", "token-classification",
    "text-classification", "object-detection", "image-classification", "image-segmentation",
    "depth-estimation", "time-series-forecasting", "robotics", "any-to-any", "video-classification",
    "zero-shot-classification", "zero-shot-image-classification", "mask-generation", "image-feature-extraction",
}
# Third-party derivative repos: names containing these words are not reported
DERIVED = re.compile(
    r"(?i)(gguf|mlx|awq|gptq|int4|int8|w4a16|w8a8|fp8|fp4|nvfp4|mxfp4|bnb|4bit|8bit|"
    r"abliterat|uncensored|heretic|distill|lora|merge|unsloth|-exl|onnx|openvino|ggml)"
)


def get(path: str, **params) -> list[dict]:
    url = path + "?" + urllib.parse.urlencode(params)
    req = urllib.request.Request(url, headers={"Accept": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            return json.load(r)
    except (urllib.error.URLError, TimeoutError, json.JSONDecodeError) as e:
        print(f"  failed to fetch {url}: {e}", file=sys.stderr)
        return []


def site_models() -> tuple[dict[str, str], set[str]]:
    """Return {lowercased repo: model id} and the set of orgs already on the site. Repos come from configUrl."""
    src = MODELS_TS.read_text(encoding="utf-8")
    ids = re.findall(r"\n    id: '([^']+)',", src)
    # configUrl is written as hf('org/repo'), and sometimes as a full URL
    repos = re.findall(r"configUrl: hf\('([^']+)'\)", src) + re.findall(r"huggingface\.co/([^/'\s]+/[^/'\s]+)/blob", src)
    if len(ids) != len(repos):
        print(f"note: models.ts has {len(ids)} ids and {len(repos)} configUrls; comparing by repo", file=sys.stderr)
    known = {r.lower(): r for r in repos}
    # A dated release may have the same architecture but a distinct checkpoint and evaluation.
    return known, {r.split("/")[0] for r in repos}


def stem(repo: str) -> str:
    """Series name from a repo name: Qwen/Qwen3.8-27B -> qwen3.8. Used to recognize "a new version in the same series"."""
    name = repo.split("/")[-1].lower()
    name = re.sub(r"[-_](?:instruct|base|chat|it|preview|thinking|rl|exp|hf|\d{3,4})$", "", name)
    m = re.match(r"([a-z]+[-.]?[a-z]*\d+(?:\.\d+)?)", name)
    return m.group(1) if m else name


def interesting(m: dict) -> bool:
    repo = m.get("id", "")
    return (
        m.get("pipeline_tag") not in SKIP_TAGS
        and not DERIVED.search(repo.split("/")[-1])
        and not m.get("private")
    )


def row(m: dict) -> dict:
    return {
        "repo": m.get("id", ""),
        "created": (m.get("createdAt") or "")[:10],
        "downloads": m.get("downloads"),
        "likes": m.get("likes"),
        "trending": m.get("trendingScore"),
        "task": m.get("pipeline_tag") or "",
    }


def table(title: str, rows: list[dict], note: str = "") -> None:
    print(f"\n## {title} ({len(rows)})")
    if note:
        print(f"   {note}")
    if not rows:
        print("   none")
        return
    print(f"   {'Repo':52} {'Created':>10} {'DL/30d':>11} {'Likes':>7} {'Trend':>7}  Task")
    for r in rows:
        dl, likes, trend = ("—" if r[k] is None else f"{r[k]:,}" for k in ("downloads", "likes", "trending"))
        print(f"   {r['repo']:52} {r['created']:>10} {dl:>11} {likes:>7} {trend:>7}  {r['task']}")


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--days", type=int, default=45, help="only consider repos created within this many days (default 45)")
    ap.add_argument("--likes", type=int, default=300, help="like threshold for new orgs (default 300)")
    ap.add_argument("--known-likes", type=int, default=50, help="like threshold for new models from known orgs (default 50)")
    ap.add_argument("--top", type=int, default=15, help="report sample per category, not a selection quota (default 15)")
    ap.add_argument("--json", action="store_true", help="output JSON, for CI")
    args = ap.parse_args()

    known, site_orgs = site_models()
    orgs = sorted(site_orgs | set(EXTRA_ORGS))
    cutoff = (dt.datetime.now(dt.UTC) - dt.timedelta(days=args.days)).strftime("%Y-%m-%d")
    stems = {(r.split("/")[0], stem(r)) for r in known.values()}

    seen: dict[str, dict] = {}
    for org in orgs:
        for m in get(API, author=org, sort="createdAt", direction="-1", limit=20):
            seen.setdefault(m["id"], m)
    # trendingScore is only returned when sorting by trending; if a repo is fetched both ways, keep the trending copy
    for task in ("text-generation", "image-text-to-text"):
        for m in get(API, pipeline_tag=task, sort="trendingScore", direction="-1", limit=60):
            seen[m["id"]] = m

    fresh = [m for m in seen.values() if interesting(m) and (m.get("createdAt") or "")[:10] >= cutoff]
    new_version, new_model, newcomer = [], [], []
    for m in fresh:
        repo = m["id"]
        if repo.lower() in known:
            continue
        org = repo.split("/")[0]
        if (org, stem(repo)) in stems or any(repo.lower().startswith(k + "-") for k in known):
            new_version.append(row(m))
        elif org in orgs:
            if m.get("likes") is not None and m["likes"] >= args.known_likes:
                new_model.append(row(m))
        elif any(k.split("/")[1] in repo.lower() for k in known):
            continue  # third-party derivatives of models already on the site (e.g. Qwen4-35B-A3B-Strata)
        elif m.get("likes") is not None and m["likes"] >= args.likes:
            newcomer.append(row(m))

    # Missing values sort after real zeros and remain null in the CI report.
    key = lambda r: tuple((r[k] is None, -r[k] if r[k] is not None else None) for k in ("likes", "downloads"))
    new_version = sorted(new_version, key=key)[: args.top]
    new_model = sorted(new_model, key=key)[: args.top]
    newcomer = sorted(newcomer, key=key)[: args.top]

    if args.json:
        print(json.dumps({
            "checked": dt.datetime.now(dt.UTC).strftime("%Y-%m-%d"),
            "days": args.days,
            "new_version": new_version, "new_model": new_model, "newcomer": newcomer,
        }, ensure_ascii=False, indent=1))
        return

    print(f"Checked {dt.datetime.now(dt.UTC).strftime('%Y-%m-%d')}   {len(known)} repos on the site   "
          f"queried {len(orgs)} orgs + 2 trending lists; {len(fresh)} created in the last {args.days} days")
    table("New versions of models on the site", new_version, "Same series published another repo: first check whether the architecture is new, then decide which entry to update")
    table("New models from known orgs", new_model, f"Models not on the site, likes >= {args.known_likes}: worth checking config.json for new mechanisms")
    table("Possible new orgs", newcomer, f"Not a known org, likes >= {args.likes}")
    print("\nBenchmark scores need a manual check: https://artificialanalysis.ai/leaderboards/models (open-weights tier only)")
    print("Before editing featured positions, record version, downloads, likes, trending, evaluation mode, date and editorial evidence in src/data/models.ts. Missing metrics are unknown, not zero.")


if __name__ == "__main__":
    main()

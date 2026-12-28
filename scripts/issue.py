"""Preview or close a named repository's open 'build success' issues."""
import argparse
import json
import os
import re
import sys
from urllib import error, request


class NoRedirect(request.HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


def github(api_path, token, patch=None):
    data = None if patch is None else json.dumps(patch).encode()
    headers = {"Accept": "application/vnd.github+json", "User-Agent": "PakePlus-issue-helper"}
    if token:
        headers["Authorization"] = "Bearer " + token
    if data is not None:
        headers["Content-Type"] = "application/json"
    operation = request.Request(
        "https://api.github.com" + api_path, data=data, headers=headers,
        method="GET" if data is None else "PATCH",
    )
    with request.build_opener(NoRedirect).open(operation, timeout=20) as response:
        return json.load(response)


def matches(item):
    return (isinstance(item, dict) and "pull_request" not in item
            and item.get("title") == "build success" and item.get("state") == "open"
            and type(item.get("number")) is int and item["number"] > 0)


def process(repo, *, apply=False, token=None, api=github):
    if not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9-]*/[A-Za-z0-9_.-]+", repo) or repo.split("/")[1] in (".", ".."):
        raise ValueError("Use OWNER/REPOSITORY")
    if apply and not token:
        raise ValueError("Set GITHUB_TOKEN to apply changes")
    prefix = "/repos/" + repo + "/issues"
    ids = set()
    # Enumerate before updating to avoid skipping items on the next page.
    page = 1
    while True:
        batch = api(f"{prefix}?state=open&per_page=100&page={page}", token)
        if not isinstance(batch, list):
            raise ValueError("Unexpected GitHub response")
        ids.update(item["number"] for item in batch if matches(item))
        if len(batch) < 100:
            break
        page += 1
    for number in sorted(ids):
        if not apply:
            print(f"Would close {repo}#{number}")
            continue
        path = f"{prefix}/{number}"
        item = api(path, token)
        if not matches(item) or item["number"] != number:
            print(f"Skipped changed issue {repo}#{number}")
            continue
        labels = [label["name"] for label in item["labels"]]
        if "success" not in labels:
            labels.append("success")
        result = api(path, token, {"state": "closed", "labels": labels})
        if result.get("state") != "closed" or result.get("number") != number:
            raise ValueError(f"Close not confirmed for issue {number}")
        print(f"Closed {repo}#{number}")
    return sorted(ids)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--repo", required=True, metavar="OWNER/NAME")
    parser.add_argument("--apply", action="store_true", help="Close listed issues and add the success label")
    args = parser.parse_args()
    try:
        process(args.repo, apply=args.apply, token=os.environ.get("GITHUB_TOKEN"))
    except (ValueError, KeyError, TypeError, OSError, error.URLError) as exc:
        print("Issue check failed:", str(exc), file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())

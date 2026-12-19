"""Import an authenticated GitHub connector export in a disposable checkout."""
import json
import re
import sys
from pathlib import Path
from datetime import datetime

import ingest
import status


def sync(snapshot):
    if snapshot.get("repository") != ingest.REPO or snapshot.get("complete") is not True:
        raise ValueError("Need a complete open issue snapshot for this repository")
    issues = snapshot["issues"]
    if not isinstance(issues, list):
        raise ValueError("Invalid issues")
    if not status.load("web/lessons/index.json", {}).get("lessons"):
        raise ValueError("Missing lesson index")
    previous = status.load("learner/profile.json", None)
    if not previous:
        raise ValueError("Missing existing profile")
    results = [json.loads(p.read_text()) for p in sorted(ingest.RESULTS.glob("*.json"))]
    profile = ingest.build_profile(results)
    profile["struggle"] = ingest.struggle(results)
    if profile != previous:
        raise ValueError("Saved results do not reproduce the current profile")
    pending = {}
    for issue in issues:
        body = issue["body"] or ""
        if "<!-- vietwars-result -->" not in body:
            continue
        if issue["user"]["login"].lower() != "eman2xr":
            raise ValueError("Unverified result author")
        result = json.loads(ingest.MARKER.search(body).group(1))
        datetime.fromisoformat(result["finishedAt"].replace("Z", "+00:00"))
        for key in ("kind", "lessonId", "resultId", "finishedAt"):
            if not re.fullmatch(r"[a-zA-Z0-9_.:+-]+", result[key]):
                raise ValueError("Invalid result field")
        rid = result["resultId"]
        if rid in pending and pending[rid][0] != result:
            raise ValueError("Conflicting results")
        pending[rid] = result, int(issue["issue_number"])
    for result, number in pending.values():
        ingest.save(result, issue=number)
    ingest.rebuild()
    report = status.state(issues)
    report["decision"] = status.decide(report)
    return report


if __name__ == "__main__":
    print(json.dumps(sync(json.loads(Path(sys.argv[1]).read_text())), indent=2))

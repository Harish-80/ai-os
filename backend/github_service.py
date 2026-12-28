import os
import httpx

GITHUB_USERNAME = os.getenv("GITHUB_USERNAME", "Harish-80")
GITHUB_TOKEN = os.getenv("GITHUB_TOKEN", "")
GITHUB_API = "https://api.github.com"


def _headers() -> dict:
    headers = {
        "Accept": "application/vnd.github+json",
        "User-Agent": "AI-OS-Agent",
    }
    token = GITHUB_TOKEN or os.getenv("GITHUB_TOKEN", "")
    if token:
        headers["Authorization"] = f"Bearer {token}"
    return headers


def fetch_github_repos(limit: int = 10) -> dict:
    url = f"{GITHUB_API}/users/{GITHUB_USERNAME}/repos"
    params = {"sort": "updated", "per_page": limit}
    try:
        with httpx.Client(timeout=10.0) as client:
            res = client.get(url, headers=_headers(), params=params)
            res.raise_for_status()
            data = res.json()
            repos = [
                {
                    "id": r["id"],
                    "name": r["name"],
                    "description": r.get("description") or "No description",
                    "language": r.get("language") or "N/A",
                    "stars": r.get("stargazers_count", 0),
                    "open_issues": r.get("open_issues_count", 0),
                    "url": r["html_url"],
                    "updated_at": r.get("updated_at", "")[:10],
                }
                for r in data
            ]
            return {"username": GITHUB_USERNAME, "connected": True, "repos": repos}
    except Exception as e:
        return {"username": GITHUB_USERNAME, "connected": False, "repos": [], "error": str(e)}


def fetch_repo_issues(repo_name: str, limit: int = 10) -> dict:
    url = f"{GITHUB_API}/repos/{GITHUB_USERNAME}/{repo_name}/issues"
    params = {"state": "open", "per_page": limit}
    try:
        with httpx.Client(timeout=10.0) as client:
            res = client.get(url, headers=_headers(), params=params)
            res.raise_for_status()
            data = res.json()
            issues = [
                {
                    "number": i["number"],
                    "title": i["title"],
                    "state": i["state"],
                    "url": i["html_url"],
                    "created_at": i.get("created_at", "")[:10],
                }
                for i in data
                if "pull_request" not in i
            ]
            return {"repo": repo_name, "issues": issues}
    except Exception as e:
        return {"repo": repo_name, "issues": [], "error": str(e)}


def create_github_issue(repo_name: str, title: str, body: str = "") -> dict:
    token = GITHUB_TOKEN or os.getenv("GITHUB_TOKEN", "")
    if not token:
        return {"ok": False, "error": "GITHUB_TOKEN missing in environment"}

    url = f"{GITHUB_API}/repos/{GITHUB_USERNAME}/{repo_name}/issues"
    payload = {"title": title, "body": body}
    try:
        with httpx.Client(timeout=15.0) as client:
            res = client.post(url, headers=_headers(), json=payload)
            res.raise_for_status()
            data = res.json()
            return {
                "ok": True,
                "number": data.get("number"),
                "title": data.get("title"),
                "url": data.get("html_url"),
            }
    except Exception as e:
        return {"ok": False, "error": str(e)}
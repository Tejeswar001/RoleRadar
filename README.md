# Role Radar

Role Radar finds people with ten or more years of experience in a field. You enter a domain (and optional keywords), it searches public LinkedIn and GitHub profiles, keeps the veterans, and ranks them by how closely their profile matches.

## How a search works

1. **Search.** LinkedIn profiles are found through Google search via the [Serper](https://serper.dev) API. GitHub users are found by searching bios for the domain.
2. **Filter.** LinkedIn results need ten or more years in the profile snippet. GitHub accounts need a long, active history (`github_api.estimate_experience`).
3. **Score and rank.** Each profile is scored 0–100 against the domain and keywords (`nlp_scoring.py`), combining keyword matches with a relevance rating from Google Gemini. Results are sorted by score. If Gemini is unavailable, its part of the score is 0.

Google Scholar and ORCID lookups (`scholar_api.py`, `orcid.py`) exist but are not wired into search yet.

## Setup

Requires Python 3 (tested with 3.14).

```bash
git clone https://github.com/Tejeswar001/RoleRadar.git
cd RoleRadar
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env   # then add your keys
```

| Variable | Used for | Where to get it |
| --- | --- | --- |
| `GITHUB_TOKEN` | GitHub user search | GitHub → Settings → Developer settings → Personal access tokens |
| `SERPER_API_KEY` | LinkedIn search through Google | [serper.dev](https://serper.dev) |
| `GEMINI_API_KEY` | Profile scoring | [Google AI Studio](https://aistudio.google.com/app/apikey) |

The app will not start without `GITHUB_TOKEN` and `SERPER_API_KEY`.

## Run

```bash
flask --app app run --debug
```

Open http://127.0.0.1:5000. On macOS, port 5000 may be taken by AirPlay Receiver; use `--port 5050` instead.

For production, use gunicorn:

```bash
gunicorn app:app
```

## Project layout

```
app.py              Flask routes: home, finder, results, opt-out
config.py           Loads API keys from .env
github_api.py       GitHub user search and experience estimate
serper_api.py       LinkedIn search through Serper
nlp_scoring.py      Match scoring
scholar_api.py      Google Scholar lookup (not used yet)
orcid.py            ORCID lookup (not used yet)
templates/          Jinja templates (base, home, finder, results, auth)
static/css/app.css  All styles
static/js/app.js    Radar sweep, drag row, search loader, result animations
```

## Front end

No build step. Styles are plain CSS in `static/css/app.css`, with colors, type sizes and spacing defined as custom properties at the top. Animations use [GSAP](https://gsap.com) and its SplitText plugin from a CDN. If GSAP fails to load, or the visitor has reduced motion turned on, the pages still work without animation.

## Opting out

Anyone listed in results can be hidden with **Hide**, which calls `POST /opt-out/<profile url>`. Opt-outs are kept in memory and are cleared when the server restarts.

## Contributing

Issues and pull requests are welcome at https://github.com/Tejeswar001/RoleRadar.

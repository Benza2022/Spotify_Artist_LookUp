# Dreamfest
A festival lineup and schedule builder using Spotify monthly listener counts from StreamClout.

## Configuration
Set the server-only `STREAMCLOUT_API_KEY` in Vercel's Production environment variables and redeploy. Do not commit the API key.

## Festival rules
- The initial budget is 100 million monthly listeners per festival day (1, 2, or 3 days).
- Each artist's booking cost is their monthly listener count when selected.
- The planner prevents duplicate bookings and bookings above the remaining budget.
- Sets start at 45 minutes, can be moved to any festival day, and cannot overlap on the single-stage schedule.
- Plans are saved in the user's browser, not on a server.
- Genres use StreamClout where present and MusicBrainz when a unique exact Spotify artist URL match exists.

The daily budget can be adjusted via DAILY_BUDGET in app/page.tsx.

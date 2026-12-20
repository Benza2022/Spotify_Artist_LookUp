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


## Mobile and sharing
- Choose Lineup, Schedule or Poster. The poster is a visual share preview.
- Book missing artists manually with a chosen nonnegative whole listener cost; the usual budget rules apply.
- Set starts and durations (5–180 minutes in 5-minute increments) are editable, and up/down controls swap adjacent acts while maintaining their durations and spacing.
- The active festival is automatically saved in local browser storage. The Save on device action confirms a local save.
- Share links contain a compressed, validated snapshot in the URL fragment. Recipients see a read-only poster and do not need an account or API key. A new link must be generated after changes.
- On supported phones, Share festival opens the native share sheet; otherwise Copy link is available. No festival data is stored on an external database.

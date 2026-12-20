# ConcertLe

ConcertLe is a mobile-friendly festival builder. Choose one to three days, give the festival a name, set a monthly listener budget (up to one billion), and optionally lock a genre. Book artists using StreamClout artist listener data, adjust their exact start/end times and move them between days and stages.

Each day has a complete midnight-to-midnight timeline, initially scrolled to 8 AM, with up to three independent stages. Automatic booking starts at 8 AM and falls back to earlier free time when necessary. Same-stage overlaps are rejected. Click an empty timeline time to book there, drag a set to move it or resize its bottom edge, or click it to edit precisely. The mobile interface shows one day at a time, with horizontally scrollable parallel stages. The default budgets are 100 million listeners per day. Default set lengths are 90 minutes for at least 15% of the budget, 45 minutes for at least 3%, and 30 minutes otherwise. Duration changes never affect artist cost.

Artist suggestions are debounced and cached. A genre-locked festival only accepts verified artist genre tags, apart from the free King Chainz aliases. Unverified/manual artists are allowed in unrestricted festivals. Genre classifications are based on available StreamClout or MusicBrainz tags, not guarantees of a single genre.

Drafts are saved locally. Finished concerts share a compressed snapshot in the URL hash, including exact stage/time placements and rules. Ordinary v2 drafts migrate into the new timeline; old lineups exceeding the new schedule capacity cannot fit. The finished and shared festival overview lists every day, including exact set times, stages, durations, genres and listener costs. The timeline view remains available for understanding gaps and overlaps. Friends may start with the same budget, duration and genre lock, or start from scratch.

The Next.js server-side API routes use the `STREAMCLOUT_API_KEY` environment variable. Never expose it to browser code. Run `npm install` and `npm run dev` locally. The pregame tracklist uses available music API track metadata, but automatic Spotify playlist creation requires a registered Spotify app and user authorization.

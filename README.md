# ConcertLe

ConcertLe is a mobile-friendly festival lineup builder. Choose one to three days, give the concert a name, set a monthly listener budget (up to 1 billion), and optionally lock a genre. Book artists using StreamClout Spotify listener data, then adjust set lengths or move acts without changing their listener cost.

The application uses Next.js App Router, React and server-side API routes. Set `STREAMCLOUT_API_KEY` as a Vercel environment variable (never expose it to browser code). Run `npm install` then `npm run dev` locally.

Default budgets: 100 million listeners per day; set lengths default to 90 minutes for acts consuming at least 15% of the budget, 45 minutes for at least 3%, and 30 minutes otherwise. Sets can be adjusted in five-minute increments from 15 to 240 minutes. Schedules begin at noon and recalculate after edits. The special King Chainz aliases book a free gold block, including in a genre challenge. Manually added artists' genres are self-reported.

Drafts are saved locally. Finished concerts share a compressed snapshot in the URL hash, with the same rules available as a new challenge. A pregame tracklist uses available music API track metadata; manual and unavailable songs can be entered by the user. Actual Spotify playlist creation requires a separately authorized Spotify application. No Spotify account credentials are collected.

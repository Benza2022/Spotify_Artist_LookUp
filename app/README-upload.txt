Spotify Artist Lookup — files to add

These files supplement the two files already committed:
- package.json
- app/layout.tsx

Upload the contents of this folder into the root of your GitHub repository, preserving the app/ folder structure.

Then in Vercel, open Project Settings → Environment Variables and add:
Name: STREAMCLOUT_API_KEY
Value: (your StreamClout API key)

Do not put the API key in GitHub or in any source file.

The site uses StreamClout's REST API from server-side Next.js route handlers so the key stays on the server.

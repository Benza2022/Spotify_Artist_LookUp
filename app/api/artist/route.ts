import { NextRequest, NextResponse } from "next/server";

const BASE = "https://apiv2.streamclout.io/api/v1";
const MB_BASE = "https://musicbrainz.org/ws/2";
const MB_HEADERS = {
  "User-Agent": "ConcertLe/2.0 (https://spotify-artist-look-up.vercel.app/)",
  Accept: "application/json",
};

// Keep requests spaced apart within each running server instance. The
// MusicBrainz response cache prevents repeat profile views using more requests.
let nextMbRequest = 0;
async function mbGet(url: string) {
  const now = Date.now();
  const start = Math.max(now, nextMbRequest);
  if (start - now > 3000) return null;
  nextMbRequest = start + 1100;
  if (start > now) await new Promise((resolve) => setTimeout(resolve, start - now));
  const response = await fetch(url, {
    headers: MB_HEADERS,
    next: { revalidate: 604800 },
    signal: AbortSignal.timeout(4000),
  });
  return response.ok ? response.json() : null;
}

type MusicBrainzRelation = { artist?: { id?: string } };
type MusicBrainzGenre = { name?: string; count?: number };

// Match the exact Spotify profile URL, not the artist name, to avoid
// assigning a genre from a different artist with the same name.
async function musicBrainzGenres(spotifyId: string): Promise<string[]> {
  try {
    const resource = encodeURIComponent(`https://open.spotify.com/artist/${spotifyId}`);
    const urlData = await mbGet(`${MB_BASE}/url?resource=${resource}&inc=artist-rels&fmt=json`);
    const relations: MusicBrainzRelation[] = Array.isArray(urlData?.relations) ? urlData.relations : [];
    const ids = [...new Set(relations.map((relation) => relation.artist?.id)
      .filter((id): id is string => typeof id === "string" && /^[a-f0-9-]{36}$/i.test(id)))];
    if (ids.length !== 1) return [];
    const artist = await mbGet(`${MB_BASE}/artist/${ids[0]}?inc=genres&fmt=json`);
    const genres: MusicBrainzGenre[] = Array.isArray(artist?.genres) ? artist.genres : [];
    return [...new Set(genres
      .filter((genre) => typeof genre.name === "string" && (genre.count ?? 1) > 0)
      .sort((a, b) => (b.count ?? 0) - (a.count ?? 0))
      .map((genre) => genre.name!.trim())
      .filter(Boolean))].slice(0, 6);
  } catch {
    // Genre enrichment is optional; never fail the listener statistics
    // if the public metadata service is unavailable.
    return [];
  }
}

export async function GET(request: NextRequest) {
  const key = process.env.STREAMCLOUT_API_KEY;
  const id = request.nextUrl.searchParams.get("id")?.trim();
  if (!key) return NextResponse.json({ error: "The StreamClout API key is not configured in Vercel." }, { status: 500 });
  if (!id || !/^[A-Za-z0-9]{22}$/.test(id)) return NextResponse.json({ error: "A valid Spotify artist ID is required." }, { status: 400 });

  try {
    const upstream = await fetch(`${BASE}/artists/${encodeURIComponent(id)}`, {
      headers: { Authorization: `Bearer ${key}` },
      next: { revalidate: 1800 },
    });
    const data = await upstream.json();
    if (!upstream.ok) return NextResponse.json({ error: data?.detail || data?.error || `StreamClout returned ${upstream.status}.` }, { status: upstream.status });
    const suppliedGenres: string[] = Array.isArray(data.genres)
      ? data.genres.filter((genre: unknown): genre is string => typeof genre === "string" && genre.trim().length > 0)
      : [];
    const genres = suppliedGenres.length ? suppliedGenres : await musicBrainzGenres(id);
    const genre_source = genres.length ? (suppliedGenres.length ? "StreamClout" : "MusicBrainz") : undefined;
    return NextResponse.json({ ...data, genres, genre_source }, {headers:{"Cache-Control":genres.length?"public, max-age=60, s-maxage=300, stale-while-revalidate=60":"no-store"}});
  } catch {
    return NextResponse.json({ error: "Could not reach StreamClout. Please try again." }, { status: 502 });
  }
}


import { NextRequest, NextResponse } from "next/server";

const BASE = "https://apiv2.streamclout.io/api/v1";

export async function GET(request: NextRequest) {
  const key = process.env.STREAMCLOUT_API_KEY;
  const q = request.nextUrl.searchParams.get("q")?.trim().slice(0, 100).toLowerCase();
  if (!key) return NextResponse.json({ error: "The StreamClout API key is not configured in Vercel." }, { status: 500 });
  if (!q) return NextResponse.json({ error: "Enter an artist name." }, { status: 400 });

  try {
    const upstream = await fetch(`${BASE}/search?q=${encodeURIComponent(q)}&limit=10`, {
      headers: { Authorization: `Bearer ${key}` },
      next: { revalidate: 3600 },
    });
    const data = await upstream.json();
    if (!upstream.ok) return NextResponse.json({ error: data?.detail || data?.error || `StreamClout returned ${upstream.status}.` }, { status: upstream.status });
    return NextResponse.json({ artists: Array.isArray(data.artists) ? data.artists : [] }, {headers:{"Cache-Control":"public, max-age=60, s-maxage=300, stale-while-revalidate=60"}});
  } catch {
    return NextResponse.json({ error: "Could not reach StreamClout. Please try again." }, { status: 502 });
  }
}


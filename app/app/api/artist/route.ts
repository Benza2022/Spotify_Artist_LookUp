import { NextRequest, NextResponse } from "next/server";

const BASE = "https://apiv2.streamclout.io/api/v1";

export async function GET(request: NextRequest) {
  const key = process.env.STREAMCLOUT_API_KEY;
  const id = request.nextUrl.searchParams.get("id")?.trim();
  if (!key) return NextResponse.json({ error: "The StreamClout API key is not configured in Vercel." }, { status: 500 });
  if (!id || !/^[A-Za-z0-9]+$/.test(id)) return NextResponse.json({ error: "A valid artist ID is required." }, { status: 400 });

  try {
    const upstream = await fetch(`${BASE}/artists/${encodeURIComponent(id)}`, {
      headers: { Authorization: `Bearer ${key}` },
      cache: "no-store",
    });
    const data = await upstream.json();
    if (!upstream.ok) return NextResponse.json({ error: data?.detail || data?.error || `StreamClout returned ${upstream.status}.` }, { status: upstream.status });
    return NextResponse.json(data);
  } catch {
    return NextResponse.json({ error: "Could not reach StreamClout. Please try again." }, { status: 502 });
  }
}

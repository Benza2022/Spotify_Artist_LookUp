"use client";

import { useEffect, useRef, useState } from "react";
import type { FormEvent, DragEvent } from "react";
import { ArrowRight, ArrowLeft, CalendarDays, Clock3, Music2, Plus, Search, X, Check, GripVertical, ChevronRight, RotateCcw, Copy, Headphones, ListMusic, Ticket, CircleAlert, ArrowUp, ArrowDown, Share2, Save, Image as ImageIcon, PencilLine } from "lucide-react";

type Days = 1 | 2 | 3;
type Artist = { id: string; name: string; image?: string; listeners: number | null; genres: string[]; genreSource?: string; manual?: boolean };
type BookedArtist = Artist & { listeners: number };
type Slot = { artistId: string; day: number; start: number; duration: number };
type Plan = { days: Days; name: string; artists: BookedArtist[]; slots: Slot[]; stage: "lineup" | "schedule" | "poster" };

const DAILY_BUDGET = 100_000_000;
const SAVE_KEY = "dream-festival-plan-v1";
const OPEN = 9 * 60;
const CLOSE = 24 * 60;
const DEFAULT_START = 12 * 60;
const options: { days: Days; label: string; sub: string; style: string }[] = [
  { days: 1, label: "One Day", sub: "One unforgettable day", style: "one" },
  { days: 2, label: "Two Day", sub: "Double the lineup", style: "two" },
  { days: 3, label: "Full Weekend", sub: "Three days of music", style: "weekend" }
];
const lengths = Array.from({ length: 36 }, (_, i) => (i + 1) * 5);
const times = Array.from({ length: (CLOSE - OPEN) / 5 }, (_, i) => OPEN + i * 5);
const num = (n: number) => new Intl.NumberFormat("en-US").format(n);
const compact = (n: number) => new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(n);
const normalizedName = (s: string) => s.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
const spent = (p: Plan) => p.artists.reduce((sum, a) => sum + a.listeners, 0);
const budget = (p: Plan) => p.days * DAILY_BUDGET;
const remaining = (p: Plan) => budget(p) - spent(p);
const durationLabel = (d: Days) => options.find((x) => x.days === d)!.label;
const time = (minutes: number) => {
  const hour = Math.floor(minutes / 60) % 24;
  return String(hour % 12 || 12) + ":" + String(minutes % 60).padStart(2, "0") + (hour >= 12 ? " PM" : " AM");
};

function parseArtist(value: unknown): Artist | null {
  if (!value || typeof value !== "object") return null;
  const a = value as Record<string, unknown>;
  const id = typeof a.artist_id === "string" ? a.artist_id : typeof a.id === "string" ? a.id : "";
  if (!id || typeof a.name !== "string") return null;
  const raw = a.monthly_listeners;
  const n = typeof raw === "number" ? raw : typeof raw === "string" && raw.trim() ? Number(raw.replace(/,/g, "")) : NaN;
  const image = [a.avatar_url, a.image_url, a.image].find((x): x is string => typeof x === "string" && /^https:\/\//i.test(x));
  return {
    id, name: a.name, image, listeners: Number.isFinite(n) && n >= 0 ? Math.trunc(n) : null,
    genres: Array.isArray(a.genres) ? a.genres.filter((x): x is string => typeof x === "string") : [],
    genreSource: typeof a.genre_source === "string" ? a.genre_source : undefined
  };
}

function fits(slots: Slot[], candidate: Slot) {
  return candidate.start >= OPEN && candidate.start + candidate.duration <= CLOSE &&
    !slots.some((s) => s.artistId !== candidate.artistId && s.day === candidate.day &&
      s.start < candidate.start + candidate.duration && candidate.start < s.start + s.duration);
}

function freeTime(slots: Slot[], artistId: string, day: number, duration: number) {
  for (const start of times.filter((t) => t >= DEFAULT_START).concat(times.filter((t) => t < DEFAULT_START))) {
    if (fits(slots, { artistId, day, start, duration })) return start;
  }
  return null;
}

function Avatar({ artist, small = false }: { artist: Artist; small?: boolean }) {
  const [failed, setFailed] = useState(false);
  return <div className={"avatar" + (small ? " avatar-small" : "")}>
    {artist.image && !failed ? <img src={artist.image} alt="" onError={() => setFailed(true)} /> : <Music2 size={small ? 17 : 22} />}
  </div>;
}

function BudgetBar({ plan }: { plan: Plan }) {
  const used = spent(plan), total = budget(plan), left = remaining(plan);
  const pct = Math.min(100, Math.round(used / total * 100));
  return <section className="budget-card" aria-label="Festival budget">
    <div className="budget-head">
      <div><div className="budget-label"><Headphones size={16} /> MONTHLY LISTENER BUDGET</div>
        <strong className="budget-amount">{num(left)}</strong><span className="budget-caption"> listeners remaining</span></div>
      <div className="budget-meta"><span>{num(used)} booked</span><span>{num(total)} total</span></div>
    </div>
    <div className="budget-track" role="progressbar" aria-label="Budget spent" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}><div style={{ width: pct + "%" }} /></div>
    <div className="budget-foot"><span>{pct}% of budget used</span><span>{plan.artists.length} {plan.artists.length === 1 ? "artist" : "artists"} booked</span></div>
  </section>;
}


function shareImage(url?: string) {
  return url && /^https:\/\/(?:i|mosaic)\.scdn\.co\/[a-z0-9/_-]+$/i.test(url) && url.length < 250 ? url : undefined;
}

function encodeBytes(bytes: Uint8Array) {
  let text = "";
  for (const byte of bytes) text += String.fromCharCode(byte);
  return btoa(text).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function decodeBytes(value: string) {
  const base64 = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = base64 + "=".repeat((4 - base64.length % 4) % 4);
  return Uint8Array.from(atob(padded), (c) => c.charCodeAt(0));
}
async function makeShareLink(plan: Plan) {
  const payload = JSON.stringify({
    v: 1, days: plan.days, name: plan.name.trim() || "My dream festival",
    artists: plan.artists.map((a) => ({ id: a.id, name: a.name, listeners: a.listeners, image: shareImage(a.image), manual: !!a.manual })),
    slots: plan.slots
  });
  let token = "u." + encodeBytes(new TextEncoder().encode(payload));
  if (typeof CompressionStream !== "undefined") {
    try {
      const stream = new Blob([payload]).stream().pipeThrough(new CompressionStream("gzip"));
      const compressed = new Uint8Array(await new Response(stream).arrayBuffer());
      const zipped = "z." + encodeBytes(compressed);
      if (zipped.length < token.length) token = zipped;
    } catch { /* Older browsers can use a plain encoded link. */ }
  }
  if (token.length > 100000) throw new Error("Your lineup is too large to share as one link.");
  return window.location.origin + window.location.pathname + "#festival=" + token;
}
async function parseShare(token: string): Promise<Plan> {
  if (token.length > 100000 || !/^[uz]\.[a-zA-Z0-9_-]+$/.test(token)) throw new Error("Invalid link.");
  let bytes = decodeBytes(token.slice(2));
  if (token.startsWith("z.")) {
    if (typeof DecompressionStream === "undefined") throw new Error("This browser cannot open compressed festival links. Try a current mobile browser.");
    const reader = new Blob([bytes as BlobPart]).stream().pipeThrough(new DecompressionStream("gzip")).getReader();
    const parts: Uint8Array[] = [];
    let total = 0;
    while (true) {
      const item = await reader.read();
      if (item.done) break;
      total += item.value.byteLength;
      if (total > 200000) { await reader.cancel(); throw new Error("Festival link is too large."); }
      parts.push(item.value);
    }
    bytes = new Uint8Array(total);
    let offset = 0;
    for (const part of parts) { bytes.set(part, offset); offset += part.length; }
  }
  if (bytes.length > 200000) throw new Error("Festival link is too large.");
  const data = JSON.parse(new TextDecoder().decode(bytes));
  if (data.v !== 1 || ![1,2,3].includes(data.days) || typeof data.name !== "string" ||
      !Array.isArray(data.artists) || !Array.isArray(data.slots) || data.artists.length > 300) throw new Error("Invalid festival.");
  const artists: BookedArtist[] = [];
  const ids = new Set<string>();
  for (const a of data.artists) {
    if (typeof a.id !== "string" || a.id.length > 100 || ids.has(a.id) || typeof a.name !== "string" || !a.name.trim() ||
        !Number.isSafeInteger(a.listeners) || a.listeners < 0) throw new Error("Invalid artist.");
    ids.add(a.id);
    artists.push({ id:a.id, name:a.name.slice(0,100), listeners:a.listeners, image:shareImage(typeof a.image === "string" ? a.image : undefined), genres:[], manual:!!a.manual });
  }
  const plan: Plan = { name:data.name.slice(0,55), days:data.days, artists, slots:[], stage:"poster" };
  if (spent(plan) > budget(plan)) throw new Error("Invalid budget.");
  for (const s of data.slots) {
    if (!ids.has(s.artistId) || !Number.isInteger(s.day) || s.day < 0 || s.day >= plan.days || !times.includes(s.start) ||
        !lengths.includes(s.duration) || plan.slots.some((slot) => slot.artistId === s.artistId) || !fits(plan.slots,s)) throw new Error("Invalid set.");
    plan.slots.push({ artistId:s.artistId,day:s.day,start:s.start,duration:s.duration });
  }
  return plan;
}

function FestivalPoster({ plan }: { plan: Plan }) {
  const unplaced = plan.artists.filter((a) => !plan.slots.some((s) => s.artistId === a.id));
  return <article className="poster">
    <div className="poster-top"><div className="poster-brand"><Ticket size={18}/> dreamfest.</div><span>{durationLabel(plan.days)} · {plan.artists.length} {plan.artists.length === 1 ? "artist" : "artists"}</span></div>
    <h1>{plan.name.trim() || "My dream festival"}</h1>
    <div className="poster-metrics"><span><Headphones size={15}/> {compact(spent(plan))} listeners booked</span><span><CalendarDays size={15}/> {plan.slots.length} scheduled {plan.slots.length === 1 ? "set" : "sets"}</span></div>
    {plan.slots.length > 0 && <div className={"poster-days poster-days-" + plan.days}>{Array.from({length:plan.days},(_,day) => {
      const sets = plan.slots.filter((s) => s.day === day).sort((a,b) => a.start - b.start);
      return <section className="poster-day" key={day}><h2>Day {day+1}</h2>
        {sets.length ? sets.map((s) => {
          const a = plan.artists.find((artist) => artist.id === s.artistId);
          return a ? <div className="poster-act" key={a.id}><Avatar artist={a} small/><div><strong>{a.name}</strong><span>{time(s.start)} – {time(s.start + s.duration)} · {s.duration} min</span></div></div> : null;
        }) : <p className="poster-empty">Sets to be announced.</p>}
      </section>;
    })}</div>}
    {unplaced.length > 0 && <section className="poster-unplaced"><h2>{plan.slots.length ? "Also on the lineup" : "The lineup"}</h2><div className="poster-grid">{unplaced.map((a) => <div key={a.id} className="poster-artist"><Avatar artist={a}/><strong>{a.name}</strong>{a.manual && <span>Custom artist</span>}</div>)}</div></section>}
    <div className="poster-footer"><span>{plan.slots.length < plan.artists.length ? "Set times are still being arranged." : "Your dream lineup, made real."}</span><span>{num(spent(plan))} / {num(budget(plan))}</span></div>
  </article>;
}

export default function Home() {
  const [plan, setPlan] = useState<Plan | null>(null);
  const [ready, setReady] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Artist[]>([]);
  const [detail, setDetail] = useState<Artist | null>(null);
  const [loading, setLoading] = useState(false);
  const [detailLoading, setDetailLoading] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [selectedDay, setSelectedDay] = useState(0);
  const [resetOpen, setResetOpen] = useState(false);
  const [searched, setSearched] = useState(false);
  const [searchedQuery, setSearchedQuery] = useState("");
  const [manualOpen, setManualOpen] = useState(false);
  const [manualName, setManualName] = useState("");
  const [manualCost, setManualCost] = useState("");
  const [manualError, setManualError] = useState("");
  const [shareLink, setShareLink] = useState("");
  const [shareError, setShareError] = useState("");
  const [sharedPlan, setSharedPlan] = useState<Plan | null>(null);
  const [shareLoading, setShareLoading] = useState(false);
  const [invalidShare, setInvalidShare] = useState("");
  const lineupRef = useRef<HTMLElement | null>(null);
  const shareInput = useRef<HTMLInputElement | null>(null);
  const cache = useRef(new Map<string, Artist>());
  const requestId = useRef(0);
  const detailId = useRef(0);

  useEffect(() => {
    try {
      const text = localStorage.getItem(SAVE_KEY);
      if (text) {
        const p = JSON.parse(text) as Plan;
        if ([1, 2, 3].includes(p.days) && Array.isArray(p.artists) && Array.isArray(p.slots) &&
            p.artists.every((a) => typeof a.id === "string" && typeof a.name === "string" && Number.isFinite(a.listeners) && a.listeners >= 0) &&
            spent(p) <= budget(p) && typeof p.name === "string") {
          setPlan({ ...p, stage: p.stage === "schedule" || p.stage === "poster" ? p.stage : "lineup" });
        }
      }
    } catch { /* Storage is optional. */ }
    async function readSharedLink() {
      const fragment = window.location.hash;
      if (!fragment.startsWith("#festival=")) { setSharedPlan(null); setInvalidShare(""); setShareLoading(false); return; }
      setShareLoading(true); setInvalidShare("");
      try { setSharedPlan(await parseShare(fragment.slice(10))); }
      catch (e) { setSharedPlan(null); setInvalidShare(e instanceof Error ? e.message : "This link could not be opened."); }
      finally { setShareLoading(false); }
    }
    void readSharedLink();
    window.addEventListener("hashchange", readSharedLink);
    setReady(true);
    return () => window.removeEventListener("hashchange", readSharedLink);
  }, []);
  useEffect(() => {
    if (!ready) return;
    try {
      if (plan) localStorage.setItem(SAVE_KEY, JSON.stringify(plan));
      else localStorage.removeItem(SAVE_KEY);
    } catch { /* The current session still works. */ }
  }, [plan, ready]);

  useEffect(() => {
    let cancelled = false;
    setShareLink(""); setShareError("");
    if (plan?.stage === "poster" && plan.artists.length) {
      makeShareLink(plan).then((link) => { if (!cancelled) setShareLink(link); })
        .catch((e) => { if (!cancelled) setShareError(e instanceof Error ? e.message : "Could not generate a link."); });
    }
    return () => { cancelled = true; };
  }, [plan]);

  function openOwnFestival() {
    window.history.replaceState(null, "", window.location.pathname + window.location.search);
    setSharedPlan(null); setInvalidShare(""); setShareLoading(false);
  }
  function saveFestival() {
    if (!plan) return;
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(plan)); setNotice("Festival saved on this device."); }
    catch { setNotice("Your browser could not save the festival. Copy a share link to keep it."); }
  }
  async function copyLink() {
    if (!shareLink) return;
    try { await navigator.clipboard.writeText(shareLink); setNotice("Festival link copied. Paste it into a text to share with friends."); }
    catch { shareInput.current?.focus(); shareInput.current?.select(); setNotice("Select and copy the festival link below."); }
  }
  async function shareFestival() {
    if (!shareLink || !plan) return;
    if (typeof navigator.share === "function") {
      try { await navigator.share({ title:plan.name.trim() || "Dreamfest", text:"Check out my dream festival!", url:shareLink }); return; }
      catch (e) { if (e instanceof Error && e.name === "AbortError") return; }
    }
    await copyLink();
  }
  function openManual(name = query.trim()) {
    setManualName(name); setManualCost(""); setManualError(""); setManualOpen(true);
  }
  function addManual(e: FormEvent) {
    e.preventDefault();
    if (!plan) return;
    const name = manualName.trim();
    const raw = manualCost.trim().replace(/,/g,"");
    const cost = /^\d+$/.test(raw) ? Number(raw) : NaN;
    if (!name) { setManualError("Enter the artist's name."); return; }
    if (!Number.isSafeInteger(cost) || cost < 0) { setManualError("Enter a whole, nonnegative listener allocation."); return; }
    if (remaining(plan) <= 0 || cost > remaining(plan)) { setManualError("That allocation exceeds your remaining listener budget."); return; }
    if (plan.artists.some((a) => a.name.trim().toLowerCase() === name.toLowerCase())) { setManualError("That artist is already in your lineup."); return; }
    const id = "manual-" + (typeof crypto.randomUUID === "function" ? crypto.randomUUID() : Date.now() + "-" + Math.random().toString(36).slice(2));
    bookArtist({id,name,listeners:cost,genres:[],manual:true});
    setManualOpen(false); setManualError("");
  }
  function chooseDays(days: Days) {
    setPlan({ days, name: "My dream festival", artists: [], slots: [], stage: "lineup" });
    setSelectedDay(0);
    setNotice("");
  }
  function startOver() {
    requestId.current++;
    detailId.current++;
    setPlan(null); setQuery(""); setResults([]); setDetail(null); setLoading(false);
    setDetailLoading(null); setError(""); setSearched(false); setNotice(""); setResetOpen(false); setSelectedDay(0); setManualOpen(false); setManualError(""); setSearchedQuery("");
  }
  function changeStage(stage: Plan["stage"]) {
    setNotice("");
    setPlan((p) => p ? { ...p, stage } : p);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function searchArtists(e: FormEvent) {
    e.preventDefault();
    const q = query.trim();
    if (!q) return;
    const current = ++requestId.current;
    detailId.current++;
    setLoading(true); setDetailLoading(null); setError(""); setNotice(""); setResults([]); setDetail(null); setSearched(false); setSearchedQuery(q);
    try {
      const response = await fetch("/api/search?q=" + encodeURIComponent(q));
      const data = await response.json();
      if (!response.ok) throw new Error(typeof data.error === "string" ? data.error : "Artist search failed.");
      const list = (Array.isArray(data.artists) ? data.artists : []).map(parseArtist).filter((a: Artist | null): a is Artist => !!a);
      if (current === requestId.current) { setResults(list); setSearched(true); }
    } catch (e) {
      if (current === requestId.current) setError(e instanceof Error ? e.message : "Could not search artists.");
    } finally {
      if (current === requestId.current) setLoading(false);
    }
  }

  async function viewArtist(artist: Artist) {
    setError(""); setNotice("");
    const current = ++detailId.current;
    const cached = cache.current.get(artist.id);
    if (cached) { setDetail(cached); setDetailLoading(null); return; }
    setDetail(null); setDetailLoading(artist.id);
    try {
      const response = await fetch("/api/artist?id=" + encodeURIComponent(artist.id));
      const data = await response.json();
      if (!response.ok) throw new Error(typeof data.error === "string" ? data.error : "Could not retrieve this artist.");
      const parsed = parseArtist(data);
      if (!parsed) throw new Error("No artist details were returned.");
      const merged: Artist = { ...parsed, image: parsed.image ?? artist.image, listeners: parsed.listeners ?? artist.listeners };
      cache.current.set(artist.id, merged);
      if (current === detailId.current) setDetail(merged);
    } catch (e) {
      if (current === detailId.current) setError(e instanceof Error ? e.message : "Could not retrieve this artist.");
    } finally {
      if (current === detailId.current) setDetailLoading(null);
    }
  }

  function bookArtist(artist: Artist) {
    if (!plan || artist.listeners === null || plan.artists.some((a) => a.id === artist.id) || remaining(plan) <= 0 || artist.listeners > remaining(plan)) return;
    const booked: BookedArtist = { ...artist, listeners: artist.listeners };
    setPlan((p) => {
      if (!p || p.artists.some((a) => a.id === booked.id) || remaining(p) <= 0 || booked.listeners > remaining(p)) return p;
      return { ...p, artists: [...p.artists, booked] };
    });
    setNotice(artist.name + " added to your lineup.");
  }
  function removeArtist(id: string) {
    setPlan((p) => p ? { ...p, artists: p.artists.filter((a) => a.id !== id), slots: p.slots.filter((s) => s.artistId !== id) } : p);
    setNotice("Artist removed. Their listener cost has been returned to your budget.");
  }

  function scheduleArtist(id: string, day = selectedDay) {
    if (!plan || !plan.artists.some((a) => a.id === id) || plan.slots.some((s) => s.artistId === id)) return;
    const start = freeTime(plan.slots, id, day, 45);
    if (start === null) { setNotice("There is no open 45-minute slot on this day. Try a different day or shorten another set."); return; }
    setPlan((p) => {
      if (!p || p.slots.some((s) => s.artistId === id) || !p.artists.some((a) => a.id === id)) return p;
      const available = freeTime(p.slots, id, day, 45);
      return available === null ? p : { ...p, slots: [...p.slots, { artistId: id, day, start: available, duration: 45 }] };
    });
    setNotice("");
  }
  function editSlot(slot: Slot, changes: Partial<Pick<Slot, "day" | "start" | "duration">>) {
    if (!plan) return;
    let candidate = { ...slot, ...changes };
    if (typeof changes.day === "number" && changes.day !== slot.day && !fits(plan.slots, candidate)) {
      const start = freeTime(plan.slots, slot.artistId, changes.day, candidate.duration);
      if (start === null) { setNotice("That day has no room for this set."); return; }
      candidate = { ...candidate, start };
    }
    if (!fits(plan.slots, candidate)) { setNotice("That set overlaps another artist or ends after midnight. Choose an available time or shorter set."); return; }
    setPlan((p) => p ? { ...p, slots: p.slots.map((s) => s.artistId === slot.artistId ? candidate : s) } : p);
    setNotice("");
  }
  function moveSlot(id: string, direction: -1 | 1) {
    if (!plan) return;
    const current = plan.slots.find((s) => s.artistId === id);
    if (!current) return;
    const list = plan.slots.filter((s) => s.day === current.day).sort((a,b) => a.start-b.start);
    const index = list.findIndex((s) => s.artistId === id);
    const adjacent = list[index + direction];
    if (!adjacent) return;
    const first = direction === 1 ? current : adjacent;
    const second = direction === 1 ? adjacent : current;
    const gap = second.start - first.start - first.duration;
    const shiftedSecond = { ...second,start:first.start };
    const shiftedFirst = { ...first,start:first.start + second.duration + gap };
    setPlan((p) => p ? { ...p, slots:p.slots.map((s) => s.artistId === first.artistId ? shiftedFirst : s.artistId === second.artistId ? shiftedSecond : s) } : p);
    setNotice("");
  }
  function unschedule(id: string) { setPlan((p) => p ? { ...p, slots: p.slots.filter((s) => s.artistId !== id) } : p); setNotice(""); }
  function onDrop(e: DragEvent) { e.preventDefault(); scheduleArtist(e.dataTransfer.getData("text/plain")); }

  async function copySchedule() {
    if (!plan) return;
    const lines = [plan.name.trim() || "My dream festival", durationLabel(plan.days), num(spent(plan)) + " of " + num(budget(plan)) + " listeners booked", ""];
    for (let d = 0; d < plan.days; d++) {
      lines.push("DAY " + (d + 1));
      const list = plan.slots.filter((x) => x.day === d).sort((a, b) => a.start - b.start);
      if (!list.length) lines.push("No sets scheduled.");
      for (const s of list) lines.push(time(s.start) + " – " + time(s.start + s.duration) + "  " + (plan.artists.find((a) => a.id === s.artistId)?.name || "Artist"));
      lines.push("");
    }
    const pool = plan.artists.filter((a) => !plan.slots.some((s) => s.artistId === a.id));
    if (pool.length) lines.push("UNSCHEDULED", ...pool.map((a) => a.name));
    try { await navigator.clipboard.writeText(lines.join("\n")); setNotice("Festival schedule copied to your clipboard."); }
    catch { setNotice("Could not copy the schedule. You can print the schedule from your browser."); }
  }

  const bookedIds = new Set(plan?.artists.map((a) => a.id) ?? []);
  const normalizedQuery = normalizedName(searchedQuery);
  const hasNameMatch = !!normalizedQuery && results.some((a) => normalizedName(a.name).includes(normalizedQuery));
  const canBook = !!plan && !!detail && detail.listeners !== null && !bookedIds.has(detail.id) && remaining(plan) > 0 && detail.listeners <= remaining(plan);
  const unscheduled = plan?.artists.filter((a) => !plan.slots.some((s) => s.artistId === a.id)) ?? [];
  const daySlots = plan?.slots.filter((s) => s.day === selectedDay).sort((a, b) => a.start - b.start) ?? [];

  return <div className="site">
    <header className="topbar">
      <div className="header-inner">
        <div className="brand"><div className="brand-icon"><Ticket size={23} strokeWidth={2.5}/></div><span>dream<span className="brand-accent">fest.</span></span></div>
        {(sharedPlan || invalidShare || shareLoading) ? <button className="text-button" onClick={openOwnFestival}>Build your own <ArrowRight size={17}/></button> : plan && <button className="text-button reset-button" onClick={() => setResetOpen(true)}><RotateCcw size={16}/> New festival</button>}
        {!plan && !sharedPlan && !shareLoading && !invalidShare && <span className="header-note">FESTIVAL PLANNER</span>}
      </div>
    </header>

    {shareLoading ? <main className="share-view"><p>Opening festival…</p></main> : invalidShare ? <main className="share-view"><div className="error-box"><CircleAlert size={19}/> This festival link couldn't be opened. {invalidShare}</div><button className="primary-btn" onClick={openOwnFestival}>Build your own festival</button></main> : sharedPlan ? <main className="share-view"><FestivalPoster plan={sharedPlan}/><div className="share-view-bottom"><button className="primary-btn" onClick={openOwnFestival}>Build your own festival <ArrowRight size={18}/></button></div></main> : !plan ? <main className="intro-main">
      <div className="intro-content">
        <span className="intro-kicker"><Music2 size={15}/> THE FESTIVAL BUILDER</span>
        <h1>Your dream lineup.<br/><em>Your rules.</em></h1>
        <p className="hero-copy">Book your favorite artists using a budget based on their Spotify monthly listeners, then create the perfect festival schedule.</p>
        <h2>How long is your festival?</h2>
        <div className="duration-grid">
          {options.map((option) => <button key={option.days} className={"duration-card " + option.style} onClick={() => chooseDays(option.days)}>
            <div className="duration-top"><CalendarDays size={22}/><span>{option.days} {option.days === 1 ? "DAY" : "DAYS"}</span></div>
            <div><h3>{option.label}</h3></div>
            <div className="duration-budget"><strong>{compact(option.days * DAILY_BUDGET)}</strong><span>monthly listener budget</span></div>
            <div className="duration-action">Choose festival <ArrowRight size={20}/></div>
          </button>)}
        </div>
        <div className="how-it-works"><div><span>01</span><strong>Choose your duration</strong></div><ChevronRight size={19}/><div><span>02</span><strong>Book your artists</strong></div><ChevronRight size={19}/><div><span>03</span><strong>Arrange your sets</strong></div></div>
      </div>
    </main> : <main className="planner-main">
      <div className="planner-heading">
        <div className="heading-left"><div className="festival-chip"><CalendarDays size={15}/>{durationLabel(plan.days)} · {plan.days} {plan.days === 1 ? "day" : "days"}</div>
          <label className="name-label" htmlFor="festival-name">Festival name <PencilLine size={12}/></label><input id="festival-name" aria-label="Festival name" className="festival-name" value={plan.name} placeholder="Name your festival" maxLength={55} onChange={(e) => setPlan((p) => p ? { ...p, name: e.target.value } : p)}/>
          <p>{plan.stage === "lineup" ? "Pick your performers within your listener budget." : plan.stage === "schedule" ? "Place your booked artists into sets and shape each day." : "See the festival poster and share it with friends."}</p>
        </div>
        <div className="stage-switch" aria-label="Planner stages">
          <button className={plan.stage === "lineup" ? "active" : ""} onClick={() => changeStage("lineup")}><ListMusic size={18}/> Lineup</button>
          <button className={plan.stage === "schedule" ? "active" : ""} onClick={() => changeStage("schedule")} disabled={!plan.artists.length}><CalendarDays size={18}/> Schedule</button><button className={plan.stage === "poster" ? "active" : ""} onClick={() => changeStage("poster")} disabled={!plan.artists.length}><ImageIcon size={18}/> Poster</button>
        </div>
      </div>
      <BudgetBar plan={plan}/>
      {notice && <div className="notice" role="status">{notice}<button className="icon-button" aria-label="Dismiss message" onClick={() => setNotice("")}><X size={18}/></button></div>}
      {plan.stage === "lineup" ? <div className="workspace">
        <section className="search-panel">
          <div className="section-heading"><h2>Discover artists</h2><p>Search Spotify artists to see how much of your budget they'll use.</p></div>
          <form className="search-form" onSubmit={searchArtists}><Search size={20}/><input aria-label="Search for an artist" placeholder="Try Fred again.., Radiohead, Beyoncé" value={query} onChange={(e) => setQuery(e.target.value)}/><button className="primary-btn" type="submit" disabled={loading || !query.trim()}>{loading ? "Searching..." : "Search"}</button></form>
          {error && <div className="error-box" role="alert"><CircleAlert size={19}/><div>{error}<button className="inline-link" onClick={() => openManual()}>Add this artist manually instead</button></div></div>}
          <div className="manual-prompt"><span>Can't find an artist in the Spotify results?</span><button className="text-link" onClick={() => openManual()}><Plus size={17}/> Add manually</button></div>
          {manualOpen && <form className="manual-card" onSubmit={addManual}>
            <div className="manual-heading"><div><h3>Add a custom artist</h3><p>Choose the listener cost you'd like to allocate.</p></div><button type="button" className="icon-button" aria-label="Close manual artist form" onClick={() => setManualOpen(false)}><X size={20}/></button></div>
            <label>Artist name<input aria-label="Custom artist name" value={manualName} onChange={(e) => setManualName(e.target.value)} placeholder="Artist or band name" maxLength={80} required/></label>
            <label>Listener allocation<input aria-label="Custom listener allocation" value={manualCost} onChange={(e) => setManualCost(e.target.value)} inputMode="numeric" placeholder="e.g. 1,000,000" required/></label>
            <span className="allocation-note">{num(remaining(plan))} listeners available</span>
            {manualError && <p className="warning-text" role="alert">{manualError}</p>}
            <button className="primary-btn full" disabled={remaining(plan) <= 0} type="submit"><Plus size={18}/> Add custom artist</button>
          </form>}
          {detail && <div className="detail-card">
            <div className="detail-top"><Avatar artist={detail}/><div className="detail-name"><h3>{detail.name}</h3><a href={"https://open.spotify.com/artist/" + detail.id} target="_blank" rel="noreferrer">View on Spotify ↗</a></div><button className="icon-button" aria-label="Close artist details" onClick={() => setDetail(null)}><X size={19}/></button></div>
            <div className="detail-metrics"><span>BOOKING COST</span><strong>{detail.listeners === null ? "Unavailable" : num(detail.listeners)}</strong><span>monthly listeners</span></div>
            <div className="genres"><span>Genre{detail.genreSource ? " · " + detail.genreSource : ""}</span><div>{detail.genres.length ? detail.genres.slice(0, 6).map((g) => <span key={g} className="tag">{g}</span>) : <span className="muted">Not available</span>}</div></div>
            {bookedIds.has(detail.id) ? <button className="secondary-btn full" disabled><Check size={18}/> Already in your lineup</button> :
              <button className="primary-btn full" disabled={!canBook} onClick={() => bookArtist(detail)}><Plus size={19}/>{detail.listeners === null ? "Listener count unavailable" : remaining(plan) <= 0 || detail.listeners > remaining(plan) ? "Over budget" : "Add to lineup"}</button>}
            {detail.listeners === null && <button className="inline-link" onClick={() => openManual(detail.name)}>Allocate a listener cost manually</button>}{detail.listeners !== null && !bookedIds.has(detail.id) && (detail.listeners > remaining(plan) || remaining(plan) <= 0) && <p className="warning-text">Not enough budget. Remove another artist to free up listeners.</p>}
          </div>}
          {results.length > 0 ? <div className="results">{searched && !hasNameMatch && <div className="manual-card mismatch-message" role="status"><strong>No artist name matches “{searchedQuery}”</strong><span>These results are suggestions. If your artist is missing, add them manually and choose their listener cost.</span><button className="secondary-btn" onClick={() => openManual(searchedQuery)}><Plus size={16}/> Add “{searchedQuery}” manually</button></div>}<div className="results-heading"><h3>{hasNameMatch ? "Search results" : "Possible matches"}</h3><span>{results.length} found</span></div>{results.map((artist) => <button key={artist.id} className={"result-row" + (detail?.id === artist.id ? " selected-result" : "")} onClick={() => viewArtist(artist)} disabled={detailLoading === artist.id}>
            <Avatar artist={artist} small/><div className="result-name"><strong>{artist.name}</strong>{artist.listeners !== null && <span>{num(artist.listeners)} monthly listeners</span>}</div>
            {bookedIds.has(artist.id) ? <span className="added"><Check size={16}/> Added</span> : <span className="result-action">{detailLoading === artist.id ? "Loading..." : "View"}<ChevronRight size={17}/></span>}
          </button>)}</div> : searched && !loading && <div className="empty-search"><Search size={26}/><strong>No matching artists found</strong><span>This artist may not be listed in our Spotify data. Try another name or add them manually.</span><button className="secondary-btn" onClick={() => openManual()}><Plus size={17}/> Add artist manually</button></div>}
          {!results.length && !searched && !loading && !error && <div className="empty-search"><div className="empty-icon"><Headphones size={34}/></div><strong>Find your first headliner</strong><span>Every artist costs their Spotify monthly listeners.</span></div>}
        </section>
        <aside className="lineup-panel" ref={lineupRef}>
          <div className="lineup-title"><div><h2>Your lineup</h2><p>{plan.artists.length} {plan.artists.length === 1 ? "artist" : "artists"} booked</p></div><span className="count-bubble">{plan.artists.length}</span></div>
          {plan.artists.length ? <div className="booked-list">{plan.artists.map((artist) => <div className="booked-row" key={artist.id}><Avatar artist={artist} small/><div className="booked-info"><strong>{artist.name}</strong><span>{num(artist.listeners)} {artist.manual ? "allocated" : "listeners"}{artist.manual ? " · Custom artist" : ""}</span></div><button className="icon-button remove-button" aria-label={"Remove " + artist.name} title="Remove and refund listeners" onClick={() => removeArtist(artist.id)}><X size={17}/></button></div>)}</div> : <div className="empty-lineup"><div className="empty-icon"><ListMusic size={30}/></div><strong>Your lineup is empty</strong><p>Artists you book will show up here.</p></div>}
          <div className="lineup-bottom"><div className="lineup-total"><span>Total listener cost</span><strong>{num(spent(plan))}</strong></div><div className="lineup-total lineup-remaining"><span>Remaining budget</span><strong>{num(remaining(plan))}</strong></div><button className="primary-btn full" disabled={!plan.artists.length} onClick={() => changeStage("schedule")}>Arrange your schedule <ArrowRight size={19}/></button></div>
        </aside>
      </div> : plan.stage === "schedule" ? <div className="workspace schedule-workspace">
        <section className="schedule-panel">
          <div className="section-heading schedule-heading"><div><h2>Festival schedule</h2><p>Set the time, length and day for each performance.</p></div><button className="secondary-btn" onClick={copySchedule} disabled={!plan.slots.length}><Copy size={16}/> Copy schedule</button></div>
          <div className="day-tabs" aria-label="Festival day">{Array.from({ length: plan.days }, (_, day) => <button key={day} className={selectedDay === day ? "active" : ""} onClick={() => setSelectedDay(day)}><span>Day {day + 1}</span><span className="day-count">{plan.slots.filter((s) => s.day === day).length} {plan.slots.filter((s) => s.day === day).length === 1 ? "set" : "sets"}</span></button>)}</div>
          <div className="day-summary"><span><Clock3 size={16}/> {daySlots.length ? time(daySlots[0].start) + " – " + time(Math.max(...daySlots.map((s) => s.start + s.duration))) : "No sets scheduled"}</span><span>{daySlots.length} {daySlots.length === 1 ? "set" : "sets"}</span></div>
          <div className="schedule-board" onDragOver={(e) => e.preventDefault()} onDrop={onDrop}>
            {daySlots.length ? daySlots.map((slot) => {
              const artist = plan.artists.find((a) => a.id === slot.artistId);
              if (!artist) return null;
              return <div className="slot" key={slot.artistId}>
                <div className="slot-time"><strong>{time(slot.start)}</strong><span>{time(slot.start + slot.duration)}</span></div>
                <div className="slot-card"><div className="slot-artist"><Avatar artist={artist} small/><div><strong>{artist.name}</strong><span>{slot.duration} min set{artist.manual ? " · Custom artist" : ""}</span></div><div className="slot-arrows"><button className="icon-button" aria-label={"Move " + artist.name + " earlier"} title="Move earlier" disabled={daySlots[0]?.artistId === slot.artistId} onClick={() => moveSlot(artist.id,-1)}><ArrowUp size={16}/></button><button className="icon-button" aria-label={"Move " + artist.name + " later"} title="Move later" disabled={daySlots[daySlots.length-1]?.artistId === slot.artistId} onClick={() => moveSlot(artist.id,1)}><ArrowDown size={16}/></button></div><button className="icon-button" title="Return artist to unscheduled pool" aria-label={"Unschedule " + artist.name} onClick={() => unschedule(artist.id)}><X size={17}/></button></div>
                  <div className="slot-controls">
                    <label>Day<select aria-label={artist.name + " festival day"} value={slot.day} onChange={(e) => editSlot(slot, { day: Number(e.target.value) })}>{Array.from({ length: plan.days }, (_, day) => <option key={day} value={day}>Day {day + 1}</option>)}</select></label>
                    <label>Start<select aria-label={artist.name + " start time"} value={slot.start} onChange={(e) => editSlot(slot, { start: Number(e.target.value) })}>{times.map((t) => <option key={t} value={t} disabled={!fits(plan.slots, { ...slot, start: t })}>{time(t)}</option>)}</select></label>
                    <label>Set length<select aria-label={artist.name + " set length"} value={slot.duration} onChange={(e) => editSlot(slot, { duration: Number(e.target.value) })}>{lengths.map((l) => <option key={l} value={l} disabled={!fits(plan.slots, { ...slot, duration: l })}>{l} min</option>)}</select></label>
                  </div>
                </div>
              </div>;
            }) : <div className="empty-schedule"><div className="empty-icon"><CalendarDays size={34}/></div><strong>Make Day {selectedDay + 1} yours</strong><p>Drag a performer here or add a set from your artist pool.</p></div>}
            {daySlots.length > 0 && unscheduled.length > 0 && <div className="drop-zone"><Plus size={17}/> Drop another artist here</div>}
          </div>
        </section>
        <aside className="lineup-panel pool-panel">
          <div className="lineup-title"><div><h2>Artist pool</h2><p>{unscheduled.length} unscheduled · {plan.slots.length} scheduled</p></div><span className="count-bubble">{unscheduled.length}</span></div>
          {unscheduled.length ? <div className="booked-list">{unscheduled.map((artist) => <div className="booked-row pool-row" key={artist.id} draggable onDragStart={(e) => { e.dataTransfer.setData("text/plain", artist.id); e.dataTransfer.effectAllowed = "move"; }}><GripVertical className="grip" size={15}/><Avatar artist={artist} small/><div className="booked-info"><strong>{artist.name}</strong><span>{compact(artist.listeners)} {artist.manual ? "allocated listeners" : "monthly listeners"}</span></div><button className="add-set" onClick={() => scheduleArtist(artist.id)} title={"Schedule " + artist.name + " on Day " + (selectedDay + 1)} aria-label={"Schedule " + artist.name + " on Day " + (selectedDay + 1)}><Plus size={19}/></button></div>)}</div> :
            <div className="empty-lineup"><div className="empty-icon"><Check size={32}/></div><strong>All artists scheduled!</strong><p>Your festival lineup is ready.</p></div>}
          <div className="lineup-bottom"><p className="pool-tip">Add artists to Day {selectedDay + 1}. Sets start at 45 minutes and can be edited.</p><button className="primary-btn full" onClick={() => changeStage("poster")}>Preview & share <ArrowRight size={17}/></button><button className="secondary-btn full" style={{marginTop:8}} onClick={() => changeStage("lineup")}><ArrowLeft size={17}/> Back to lineup</button></div>
        </aside>
      </div> : <div className="poster-workspace">
        <FestivalPoster plan={plan}/>
        <section className="share-panel"><h2>Save and share your festival</h2><p>Your friends can open the link on their phone and see this lineup and schedule. No account needed. The link is a snapshot of your current festival.</p>
          <div className="share-actions"><button className="primary-btn" onClick={shareFestival} disabled={!shareLink}><Share2 size={18}/> Share festival</button><button className="secondary-btn" onClick={copyLink} disabled={!shareLink}><Copy size={17}/> Copy link</button><button className="secondary-btn" onClick={saveFestival}><Save size={17}/> Save on device</button></div>
          {shareError && <p className="warning-text" role="alert">{shareError}</p>}
          {shareLink && <label className="share-link-label">Shareable link<input readOnly ref={shareInput} aria-label="Festival share link" value={shareLink} onFocus={(e) => e.target.select()}/></label>}
          <button className="text-link" onClick={() => changeStage("schedule")}><ArrowLeft size={17}/> Edit set times</button>
        </section>
      </div>}
      {plan.stage === "lineup" && <div className="mobile-dock"><div><strong>{compact(remaining(plan))} remaining</strong><span>{plan.artists.length} {plan.artists.length === 1 ? "artist" : "artists"}</span></div><button className="secondary-btn" onClick={() => lineupRef.current?.scrollIntoView({behavior:"smooth",block:"start"})}>Lineup</button><button className="primary-btn" disabled={!plan.artists.length} onClick={() => changeStage("schedule")}>Schedule <ArrowRight size={15}/></button></div>}
      {plan.stage === "schedule" && <div className="mobile-dock"><div><strong>{plan.slots.length}/{plan.artists.length} scheduled</strong><span>{durationLabel(plan.days)}</span></div><button className="secondary-btn" onClick={() => changeStage("lineup")}>Lineup</button><button className="primary-btn" onClick={() => changeStage("poster")}>Poster <ArrowRight size={15}/></button></div>}
    </main>}
    <footer>Listener statistics by StreamClout · Additional genre data by MusicBrainz · Not affiliated with Spotify</footer>
    {resetOpen && <div className="modal-backdrop" role="presentation" onClick={() => setResetOpen(false)}><div className="modal" role="dialog" aria-modal="true" aria-labelledby="reset-title" onClick={(e) => e.stopPropagation()}><h2 id="reset-title">Start a new festival?</h2><p>Your current lineup and schedule will be cleared.</p><div className="modal-buttons"><button className="secondary-btn" onClick={() => setResetOpen(false)}>Keep festival</button><button className="primary-btn" onClick={startOver}>Start over</button></div></div></div>}
  </div>;
}

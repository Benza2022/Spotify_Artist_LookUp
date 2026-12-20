"use client";

import { useEffect, useRef, useState } from "react";
import type { FormEvent, DragEvent } from "react";
import { ArrowRight, ArrowLeft, CalendarDays, Clock3, Music2, Plus, Search, X, Check, GripVertical, ChevronRight, RotateCcw, Copy, Headphones, ListMusic, Ticket, CircleAlert } from "lucide-react";

type Days = 1 | 2 | 3;
type Artist = { id: string; name: string; image?: string; listeners: number | null; genres: string[]; genreSource?: string };
type BookedArtist = Artist & { listeners: number };
type Slot = { artistId: string; day: number; start: number; duration: number };
type Plan = { days: Days; name: string; artists: BookedArtist[]; slots: Slot[]; stage: "lineup" | "schedule" };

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
const lengths = [30, 45, 60, 75, 90, 120];
const times = Array.from({ length: (CLOSE - OPEN) / 15 }, (_, i) => OPEN + i * 15);
const num = (n: number) => new Intl.NumberFormat("en-US").format(n);
const compact = (n: number) => new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(n);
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
          setPlan({ ...p, stage: p.stage === "schedule" ? "schedule" : "lineup" });
        }
      }
    } catch { /* Storage is optional. */ }
    setReady(true);
  }, []);
  useEffect(() => {
    if (!ready) return;
    try {
      if (plan) localStorage.setItem(SAVE_KEY, JSON.stringify(plan));
      else localStorage.removeItem(SAVE_KEY);
    } catch { /* The current session still works. */ }
  }, [plan, ready]);

  function chooseDays(days: Days) {
    setPlan({ days, name: "My dream festival", artists: [], slots: [], stage: "lineup" });
    setSelectedDay(0);
    setNotice("");
  }
  function startOver() {
    requestId.current++;
    detailId.current++;
    setPlan(null); setQuery(""); setResults([]); setDetail(null); setLoading(false);
    setDetailLoading(null); setError(""); setSearched(false); setNotice(""); setResetOpen(false); setSelectedDay(0);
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
    setLoading(true); setDetailLoading(null); setError(""); setNotice(""); setResults([]); setDetail(null); setSearched(false);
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
  const canBook = !!plan && !!detail && detail.listeners !== null && !bookedIds.has(detail.id) && remaining(plan) > 0 && detail.listeners <= remaining(plan);
  const unscheduled = plan?.artists.filter((a) => !plan.slots.some((s) => s.artistId === a.id)) ?? [];
  const daySlots = plan?.slots.filter((s) => s.day === selectedDay).sort((a, b) => a.start - b.start) ?? [];

  return <div className="site">
    <header className="topbar">
      <div className="header-inner">
        <div className="brand"><div className="brand-icon"><Ticket size={23} strokeWidth={2.5}/></div><span>dream<span className="brand-accent">fest.</span></span></div>
        {plan && <button className="text-button reset-button" onClick={() => setResetOpen(true)}><RotateCcw size={16}/> New festival</button>}
        {!plan && <span className="header-note">FESTIVAL PLANNER</span>}
      </div>
    </header>

    {!plan ? <main className="intro-main">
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
          <input aria-label="Festival name" className="festival-name" value={plan.name} placeholder="Name your festival" maxLength={55} onChange={(e) => setPlan((p) => p ? { ...p, name: e.target.value } : p)}/>
          <p>{plan.stage === "lineup" ? "Pick your performers. Build a lineup within your listener budget." : "Place your booked artists into sets and shape each day."}</p>
        </div>
        <div className="stage-switch" aria-label="Planner stages">
          <button className={plan.stage === "lineup" ? "active" : ""} onClick={() => changeStage("lineup")}><ListMusic size={18}/> Lineup</button>
          <button className={plan.stage === "schedule" ? "active" : ""} onClick={() => changeStage("schedule")} disabled={!plan.artists.length}><CalendarDays size={18}/> Schedule</button>
        </div>
      </div>
      <BudgetBar plan={plan}/>
      {notice && <div className="notice" role="status">{notice}<button className="icon-button" aria-label="Dismiss message" onClick={() => setNotice("")}><X size={18}/></button></div>}
      {plan.stage === "lineup" ? <div className="workspace">
        <section className="search-panel">
          <div className="section-heading"><h2>Discover artists</h2><p>Search Spotify artists to see how much of your budget they'll use.</p></div>
          <form className="search-form" onSubmit={searchArtists}><Search size={20}/><input aria-label="Search for an artist" placeholder="Try Fred again.., Radiohead, Beyoncé" value={query} onChange={(e) => setQuery(e.target.value)}/><button className="primary-btn" type="submit" disabled={loading || !query.trim()}>{loading ? "Searching..." : "Search"}</button></form>
          {error && <div className="error-box" role="alert"><CircleAlert size={19}/>{error}</div>}
          {detail && <div className="detail-card">
            <div className="detail-top"><Avatar artist={detail}/><div className="detail-name"><h3>{detail.name}</h3><a href={"https://open.spotify.com/artist/" + detail.id} target="_blank" rel="noreferrer">View on Spotify ↗</a></div><button className="icon-button" aria-label="Close artist details" onClick={() => setDetail(null)}><X size={19}/></button></div>
            <div className="detail-metrics"><span>BOOKING COST</span><strong>{detail.listeners === null ? "Unavailable" : num(detail.listeners)}</strong><span>monthly listeners</span></div>
            <div className="genres"><span>Genre{detail.genreSource ? " · " + detail.genreSource : ""}</span><div>{detail.genres.length ? detail.genres.slice(0, 6).map((g) => <span key={g} className="tag">{g}</span>) : <span className="muted">Not available</span>}</div></div>
            {bookedIds.has(detail.id) ? <button className="secondary-btn full" disabled><Check size={18}/> Already in your lineup</button> :
              <button className="primary-btn full" disabled={!canBook} onClick={() => bookArtist(detail)}><Plus size={19}/>{detail.listeners === null ? "Listener count unavailable" : remaining(plan) <= 0 || detail.listeners > remaining(plan) ? "Over budget" : "Add to lineup"}</button>}
            {detail.listeners !== null && !bookedIds.has(detail.id) && (detail.listeners > remaining(plan) || remaining(plan) <= 0) && <p className="warning-text">Not enough budget. Remove another artist to free up listeners.</p>}
          </div>}
          {results.length > 0 ? <div className="results"><div className="results-heading"><h3>Search results</h3><span>{results.length} found</span></div>{results.map((artist) => <button key={artist.id} className={"result-row" + (detail?.id === artist.id ? " selected-result" : "")} onClick={() => viewArtist(artist)} disabled={detailLoading === artist.id}>
            <Avatar artist={artist} small/><div className="result-name"><strong>{artist.name}</strong>{artist.listeners !== null && <span>{num(artist.listeners)} monthly listeners</span>}</div>
            {bookedIds.has(artist.id) ? <span className="added"><Check size={16}/> Added</span> : <span className="result-action">{detailLoading === artist.id ? "Loading..." : "View"}<ChevronRight size={17}/></span>}
          </button>)}</div> : searched && !loading && <div className="empty-search"><Search size={26}/><strong>No artists found</strong><span>Try another artist name.</span></div>}
          {!results.length && !searched && !loading && !error && <div className="empty-search"><div className="empty-icon"><Headphones size={34}/></div><strong>Find your first headliner</strong><span>Every artist costs their Spotify monthly listeners.</span></div>}
        </section>
        <aside className="lineup-panel">
          <div className="lineup-title"><div><h2>Your lineup</h2><p>{plan.artists.length} {plan.artists.length === 1 ? "artist" : "artists"} booked</p></div><span className="count-bubble">{plan.artists.length}</span></div>
          {plan.artists.length ? <div className="booked-list">{plan.artists.map((artist) => <div className="booked-row" key={artist.id}><Avatar artist={artist} small/><div className="booked-info"><strong>{artist.name}</strong><span>{num(artist.listeners)} listeners</span></div><button className="icon-button remove-button" aria-label={"Remove " + artist.name} title="Remove and refund listeners" onClick={() => removeArtist(artist.id)}><X size={17}/></button></div>)}</div> : <div className="empty-lineup"><div className="empty-icon"><ListMusic size={30}/></div><strong>Your lineup is empty</strong><p>Artists you book will show up here.</p></div>}
          <div className="lineup-bottom"><div className="lineup-total"><span>Total listener cost</span><strong>{num(spent(plan))}</strong></div><button className="primary-btn full" disabled={!plan.artists.length} onClick={() => changeStage("schedule")}>Arrange your schedule <ArrowRight size={19}/></button></div>
        </aside>
      </div> : <div className="workspace schedule-workspace">
        <section className="schedule-panel">
          <div className="section-heading schedule-heading"><div><h2>Festival schedule</h2><p>Set the time, length and day for each performance.</p></div><button className="secondary-btn" onClick={copySchedule} disabled={!plan.slots.length}><Copy size={16}/> Copy schedule</button></div>
          <div className="day-tabs" aria-label="Festival day">{Array.from({ length: plan.days }, (_, day) => <button key={day} className={selectedDay === day ? "active" : ""} onClick={() => setSelectedDay(day)}><span>Day {day + 1}</span><span className="day-count">{plan.slots.filter((s) => s.day === day).length} sets</span></button>)}</div>
          <div className="day-summary"><span><Clock3 size={16}/> {daySlots.length ? time(daySlots[0].start) + " – " + time(Math.max(...daySlots.map((s) => s.start + s.duration))) : "No sets scheduled"}</span><span>{daySlots.length} {daySlots.length === 1 ? "set" : "sets"}</span></div>
          <div className="schedule-board" onDragOver={(e) => e.preventDefault()} onDrop={onDrop}>
            {daySlots.length ? daySlots.map((slot) => {
              const artist = plan.artists.find((a) => a.id === slot.artistId);
              if (!artist) return null;
              return <div className="slot" key={slot.artistId}>
                <div className="slot-time"><strong>{time(slot.start)}</strong><span>{time(slot.start + slot.duration)}</span></div>
                <div className="slot-card"><div className="slot-artist"><Avatar artist={artist} small/><div><strong>{artist.name}</strong><span>{slot.duration} min set</span></div><button className="icon-button" title="Return artist to unscheduled pool" aria-label={"Unschedule " + artist.name} onClick={() => unschedule(artist.id)}><X size={17}/></button></div>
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
          {unscheduled.length ? <div className="booked-list">{unscheduled.map((artist) => <div className="booked-row pool-row" key={artist.id} draggable onDragStart={(e) => { e.dataTransfer.setData("text/plain", artist.id); e.dataTransfer.effectAllowed = "move"; }}><GripVertical className="grip" size={15}/><Avatar artist={artist} small/><div className="booked-info"><strong>{artist.name}</strong><span>{compact(artist.listeners)} monthly listeners</span></div><button className="add-set" onClick={() => scheduleArtist(artist.id)} title={"Schedule " + artist.name + " on Day " + (selectedDay + 1)} aria-label={"Schedule " + artist.name + " on Day " + (selectedDay + 1)}><Plus size={19}/></button></div>)}</div> :
            <div className="empty-lineup"><div className="empty-icon"><Check size={32}/></div><strong>All artists scheduled!</strong><p>Your festival lineup is ready.</p></div>}
          <div className="lineup-bottom"><p className="pool-tip">Add artists to Day {selectedDay + 1}. Sets start at 45 minutes and can be edited.</p><button className="secondary-btn full" onClick={() => changeStage("lineup")}><ArrowLeft size={17}/> Back to lineup</button></div>
        </aside>
      </div>}
    </main>}
    <footer>Listener statistics by StreamClout · Additional genre data by MusicBrainz · Not affiliated with Spotify</footer>
    {resetOpen && <div className="modal-backdrop" role="presentation" onClick={() => setResetOpen(false)}><div className="modal" role="dialog" aria-modal="true" aria-labelledby="reset-title" onClick={(e) => e.stopPropagation()}><h2 id="reset-title">Start a new festival?</h2><p>Your current lineup and schedule will be cleared.</p><div className="modal-buttons"><button className="secondary-btn" onClick={() => setResetOpen(false)}>Keep festival</button><button className="primary-btn" onClick={startOver}>Start over</button></div></div></div>}
  </div>;
}

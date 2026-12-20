"use client";

import { FormEvent, useState } from "react";

type Artist = {
  id?: string;
  artist_id?: string;
  name: string;
  image?: string;
  image_url?: string;
  avatar_url?: string;
  followers?: number;
  monthly_listeners?: number;
  genres?: string[];
  genre_source?: string;
  [key: string]: unknown;
};

function number(value?: number) {
  if (value == null) return "Not available";
  return new Intl.NumberFormat("en-US").format(value);
}

export default function Home() {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Artist[]>([]);
  const [selected, setSelected] = useState<Artist | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function search(event: FormEvent) {
    event.preventDefault();
    if (!query.trim()) return;
    setLoading(true);
    setError("");
    setSelected(null);
    setResults([]);
    try {
      const response = await fetch(`/api/search?q=${encodeURIComponent(query.trim())}`);
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Search failed.");
      const artists = Array.isArray(data.artists) ? data.artists : [];
      setResults(artists);
      if (!artists.length) setError("No artists found. Try another search.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }

  async function chooseArtist(artist: Artist) {
    const id = String(artist.artist_id || artist.id || "");
    if (!id) {
      setError("This result did not include an artist ID.");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const response = await fetch(`/api/artist?id=${encodeURIComponent(id)}`);
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not load artist details.");
      setSelected(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load artist details.");
    } finally {
      setLoading(false);
    }
  }

  const image = selected?.avatar_url || selected?.image_url || selected?.image;

  return (
    <main className="shell">
      <header className="topbar"><div className="brand-mark">♫</div><span>ARTIST LOOKUP</span><span className="top-note">POWERED BY STREAMCLOUT</span></header>
      <section className="hero">
        <p className="eyebrow">THE NUMBERS BEHIND THE MUSIC</p>
        <h1>Find an artist.<br /><span>Know their reach.</span></h1>
        <p className="intro">Explore Spotify artists and discover their monthly listeners, followers, and more.</p>
        <form className="search" onSubmit={search}>
          <span className="search-icon">⌕</span>
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search an artist..." aria-label="Search an artist" />
          <button disabled={loading || !query.trim()}>{loading ? "SEARCHING…" : "SEARCH"}</button>
        </form>
        {error && <p className="error">{error}</p>}
      </section>

      {results.length > 0 && !selected && <section className="results">
        <h2>SEARCH RESULTS</h2>
        <div className="artist-list">
          {results.map((artist, index) => {
            const id = String(artist.artist_id || artist.id || index);
            const avatar = artist.avatar_url || artist.image_url || artist.image;
            return <button className="artist-row" key={id} onClick={() => chooseArtist(artist)}>
              {avatar ? <img src={avatar} alt="" /> : <div className="avatar-placeholder">♫</div>}
              <span>{artist.name}</span><span className="arrow">↗</span>
            </button>;
          })}
        </div>
      </section>}

      {selected && <section className="profile">
        <button className="back" onClick={() => setSelected(null)}>← Back to results</button>
        <div className="profile-head">
          {image ? <img className="profile-image" src={String(image)} alt={`${selected.name} artist portrait`} /> : <div className="profile-image avatar-placeholder">♫</div>}
          <div><p className="eyebrow">ARTIST PROFILE</p><h2>{selected.name}</h2>
            <a className="spotify-link" href={`https://open.spotify.com/artist/${selected.artist_id || selected.id}`} target="_blank" rel="noreferrer">OPEN IN SPOTIFY ↗</a>
          </div>
        </div>
        <div className="stats">
          <div className="stat"><span>MONTHLY LISTENERS</span><strong>{number(selected.monthly_listeners as number | undefined)}</strong></div>
          <div className="stat"><span>FOLLOWERS</span><strong>{number(selected.followers as number | undefined)}</strong></div>
          <div className="stat"><span>WORLD RANK</span><strong>{number(selected.world_rank as number | undefined)}</strong></div>
        </div>
        {<div className="genres"><span>GENRES{selected.genre_source ? ` · ${selected.genre_source}` : ""}</span><div>{Array.isArray(selected.genres) && selected.genres.length > 0 ? selected.genres.map((genre) => <i key={genre}>{genre}</i>) : <i>Not available</i>}</div></div>}
        <p className="data-note">Streaming figures are daily snapshots and may not update in real time.</p>
      </section>}

      <footer>Streaming statistics by StreamClout. Additional genre data by MusicBrainz. Not affiliated with or endorsed by Spotify.</footer>
    </main>
  );
}

export const GENRES = ["Pop", "Rock", "Hip Hop", "R&B / Soul", "Electronic", "Indie", "Alternative", "Country", "Metal", "Jazz", "Folk", "Latin", "Reggae", "Classical", "Blues", "Punk", "World", "Other"];
const normalize=(s:string)=>s.normalize("NFKD").replace(/\p{M}/gu,"").toLowerCase().replace(/[^\p{L}\p{N}]+/gu," ").trim();
export function categories(genres:string[]) {
  const out=new Set<string>();
  for(const raw of genres){
    const g=normalize(raw);
    const direct=GENRES.find(x=>normalize(x)===g);
    if(direct)out.add(direct);
    const patterns:[string,RegExp][]=[
      ["Hip Hop",/\b(hip hop|hiphop|rap|trap|drill|boom bap|grime)\b/],
      ["R&B / Soul",/\b(r b|rnb|rhythm and blues|soul|motown|funk|neo soul)\b/],
      ["Electronic",/\b(electronic|electronica|edm|house|techno|trance|dubstep|drum and bass|ambient|electro|uk garage|dance music|dnb)\b/],
      ["Indie",/\b(indie|bedroom pop)\b/],["Alternative",/\b(alternative|alt rock|alt pop|grunge|shoegaze)\b/],
      ["Metal",/\b(metal|metalcore|deathcore|djent)\b/],["Punk",/\b(punk|pop punk|hardcore punk)\b/],
      ["Rock",/\b(rock|grunge|shoegaze|britpop|rockabilly)\b/],
      ["Country",/\b(country|americana|bluegrass)\b/],["Jazz",/\b(jazz|bebop|swing)\b/],
      ["Folk",/\b(folk|singer songwriter)\b/],
      ["Latin",/\b(latin|latino|reggaeton|salsa|bachata|cumbia|regional mexican|banda|corridos|tango|urbano|bossa nova)\b/],
      ["Reggae",/\b(reggae|dancehall|ska|dub)\b/],["Classical",/\b(classical|orchestra|opera|baroque|chamber|symphonic)\b/],
      ["Blues",/\bblues\b/],["Pop",/\b(pop|kpop|jpop|k pop|j pop|synthpop|europop|britpop)\b/],
      ["World",/\b(world|afrobeat|afrobeats|afropop|bollywood|amapiano)\b/]
    ];
    for(const [name,pattern] of patterns) if(pattern.test(g)) out.add(name);
  }
  return Array.from(out);
}
export type GenreSelection=string[];
export function normalizeGenres(value:unknown):GenreSelection|undefined{
  if(typeof value==="string"&&GENRES.includes(value))return [value];
  if(!Array.isArray(value)||!value.length||value.length>GENRES.length||!value.every(v=>typeof v==="string"&&GENRES.includes(v)))return undefined;
  return Array.from(new Set<string>(value));
}
export function selectedGenres(r:{genre:string;genres?:GenreSelection}):GenreSelection{return r.genres??(r.genre?[r.genre]:[])}
export function matchesGenre(genres:string[],selection:string|GenreSelection,preset?:string){
  const picked=typeof selection==="string"?(selection?[selection]:[]):selection;
  if(!picked.length)return true;
  if(!genres.length)return false;
  const groups=categories(genres);
  return picked.some(g=>g==="Other"?groups.length===0||groups.includes("Other"):groups.includes(g))||(preset==="monsters-of-rock"&&groups.includes("Metal"));
}
export function canBookGenre(a:{genres:string[];special?:boolean;manual?:boolean},selection:string|GenreSelection,preset?:string){
  const locked=typeof selection==="string"?!!selection:selection.length>0;
  return !locked||!!a.special||(!a.manual&&matchesGenre(a.genres,selection,preset));
}

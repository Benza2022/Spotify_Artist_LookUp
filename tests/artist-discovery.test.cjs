// Run with: node tests/artist-discovery.test.cjs
const assert=require('node:assert/strict');
const ts=require('typescript');
const fs=require('node:fs');
require.extensions['.ts']=(mod,path)=>mod._compile(ts.transpileModule(fs.readFileSync(path,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,esModuleInterop:true}}).outputText,path);
const {CATALOG,catalogArtist,datedActivity,careerHint,randomPool,keyOf}=require('../app/artist-catalog.ts');
const {validEvidence,overlapsEra}=require('../app/era.ts');
const era={from:1970,to:1979};
const alwaysFalse=()=>false;
let seed=47865;
const rng=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
const opts={rng,era,genre:'',budget:195e6,booked:new Set(),warm:alwaysFalse,recentFailure:alwaysFalse};
const anchors=CATALOG.filter(a=>datedActivity(a,era));
assert(anchors.length>=120);
assert(anchors.filter(a=>a.id).length>=25);
assert.equal(new Set(CATALOG.map(a=>keyOf(a.name))).size,CATALOG.length);
for(const a of CATALOG){
  for(const [from,to] of a.eras)assert(from<=to&&from>=1&&to<=2026,a.name);
  for(const year of a.activityYears||[])assert(Number.isInteger(year)&&year>=1&&year<=2026,a.name);
}
for(const name of ['Queen','Elton John','David Bowie','Aerosmith','Stevie Wonder','Dolly Parton','Prince','Bob Dylan','Frank Sinatra']){
  const evidence=datedActivity(catalogArtist(name),era);
  assert(validEvidence(evidence)&&overlapsEra(evidence,era),name);
}
for(const name of ['KAROL G','Bad Bunny','Morgan Wallen','Korn','Bring Me The Horizon','Arctic Monkeys','SZA','BTS','Dua Lipa','Sam Cooke','Otis Redding']){
  assert(!careerHint(catalogArtist(name),era),name);
  assert(!datedActivity(catalogArtist(name),era),name);
}
for(const [name,years] of [['Queen',[1970,1980,1990,2000,2010,2020]],['Dolly Parton',[1960,1970,1980,1990,2000,2010,2020]],['Stevie Wonder',[1960,1970,1980,1990,2000,2020]],['Nirvana',[1980,1990]]]){
  for(const from of years)assert(datedActivity(catalogArtist(name),{from,to:Math.min(from+9,2026)}),name+' '+from);
}
assert(!datedActivity(catalogArtist('ABBA'),{from:1990,to:1999}));
assert(!datedActivity(catalogArtist('Nirvana'),{from:2000,to:2009}));
const chosen=new Set();
for(let i=0;i<100;i++){
  const pool=randomPool(opts).slice(0,8);
  assert(pool.every(a=>datedActivity(a,era)));
  chosen.add(pool[0].name);
}
assert(chosen.size>20);
const country=randomPool({...opts,genre:'Country'}).slice(0,8);
assert(country.every(a=>a.genres.includes('Country')&&datedActivity(a,era)));
const rock=randomPool({...opts,genre:'Rock'}).slice(0,8);
assert(rock.every(a=>a.genres.includes('Rock')&&datedActivity(a,era)));
const picked=rock[0];
assert(!randomPool({...opts,booked:new Set([keyOf(picked.name)])}).some(a=>a.name===picked.name));
assert(!randomPool({...opts,recentFailure:a=>a.name===picked.name}).slice(0,8).some(a=>a.name===picked.name));
console.log('Discovery tests passed:',anchors.length,'dated 1970s artists;',chosen.size,'different first picks in 100 runs; era, genre, duplicate and cooldown checks passed.');

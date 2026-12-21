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
const {catalogOrigin,DISCOVERY_CATALOG,countryCandidateCount,countriesNeedingDiscovery}=require('../app/artist-catalog.ts');
const {validGeography,validGeoEvidence,geographyMatches,canBookGeography,geographyLabel}=require('../app/geography.ts');
for(const a of CATALOG)assert(validGeoEvidence(catalogOrigin(a)),a.name);
for(const [name,geo] of [['Queen','GB'],['The Beatles','europe'],['Bad Bunny','latin-america'],['BTS','east-asia'],['Rihanna','caribbean'],['AC/DC','AU'],['Dua Lipa','AL'],['Tyla','ZA'],['Björk','IS'],['Atif Aslam','PK']]){
  assert(geographyMatches(catalogOrigin(catalogArtist(name)),geo),name+' '+geo);
}
assert(!geographyMatches(catalogOrigin(catalogArtist('Taylor Swift')),'GB'));
assert(!geographyMatches(catalogOrigin(catalogArtist('BTS')),'latin-america'));
assert(!validGeography('__proto__'));
assert(!validGeography('nonsense'));
assert.equal(geographyLabel('GB'),'United Kingdom');
assert(!canBookGeography({manual:true,geoEvidence:catalogOrigin(catalogArtist('Queen'))},'GB'));
assert(!canBookGeography({},'GB'));
assert(canBookGeography({special:true},'GB'));
assert(canBookGeography({geoEvidence:catalogOrigin(catalogArtist('Queen'))},'GB'));
const discoveryMatches=(a,g)=>geographyMatches(catalogOrigin(a),g)||!!a.originHint?.some(c=>geographyMatches({countries:[c],source:'ConcertLe catalog'},g));
for(const geo of ['GB','europe','latin-america','JP','KR','africa','ZA']){
  assert(randomPool({...opts,era:undefined,geo}).slice(0,8).every(a=>discoveryMatches(a,geo)),geo);
}
const britishRock=randomPool({...opts,geo:'GB',genre:'Rock'}).slice(0,8);
assert(britishRock.length===8&&britishRock.every(a=>geographyMatches(catalogOrigin(a),'GB')&&a.genres.includes('Rock')&&datedActivity(a,era)));
console.log('Geography tests passed:',CATALOG.length,'artists with origin data; region, country, combined locks, manual rejection and special act checks.');
const {normalizeGeography}=require('../app/geography.ts');
assert.deepEqual(normalizeGeography('GB'),['GB']); // old links and drafts
assert.deepEqual(normalizeGeography(['GB','IE','GB']),['GB','IE']);
assert.equal(normalizeGeography([]),undefined);
assert.equal(normalizeGeography(['GB','__proto__']),undefined);
assert.equal(normalizeGeography(['GB',null]),undefined);
assert.deepEqual(normalizeGeography(JSON.parse(JSON.stringify(['GB','IE']))),['GB','IE']);
const ukIreland=['GB','IE'];
assert(geographyMatches(catalogOrigin(catalogArtist('Queen')),ukIreland));
assert(geographyMatches(catalogOrigin(catalogArtist('U2')),ukIreland));
assert(!geographyMatches(catalogOrigin(catalogArtist('Taylor Swift')),ukIreland));
assert(!geographyMatches(catalogOrigin(catalogArtist('Queen')),[]));
assert(geographyMatches(catalogOrigin(catalogArtist('BTS')),['europe','KR']));
assert(geographyMatches(catalogOrigin(catalogArtist('AC/DC')),['oceania','latin-america']));
assert(!geographyMatches(catalogOrigin(catalogArtist('Taylor Swift')),['oceania','latin-america']));
const combinedPool=randomPool({...opts,era:undefined,geo:ukIreland});
assert(combinedPool.some(a=>a.name==='Queen')&&combinedPool.some(a=>a.name==='U2'));
assert(combinedPool.every(a=>discoveryMatches(a,ukIreland)));
assert(randomPool({...opts,geo:ukIreland,genre:'Rock'}).slice(0,8).every(a=>geographyMatches(catalogOrigin(a),ukIreland)&&datedActivity(a,era)&&a.genres.includes('Rock')));
console.log('Multiple geography tests passed: country union, mixed regions, existing links, combined genre and era rules.');

const {normalizeGenres,selectedGenres,matchesGenre,canBookGenre}=require('../app/genres.ts');
assert.deepEqual(normalizeGenres('Rock'),['Rock']);
assert.deepEqual(normalizeGenres(['Rock','Jazz','Rock']),['Rock','Jazz']);
assert.equal(normalizeGenres([]),undefined);
assert.equal(normalizeGenres(['Rock','not-a-genre']),undefined);
assert.deepEqual(selectedGenres({genre:'Country'}),['Country']);
assert.deepEqual(selectedGenres({genre:'',genres:['Rock','Jazz']}),['Rock','Jazz']);
assert(canBookGenre({genres:['classic rock']},['Rock','Jazz']));
assert(canBookGenre({genres:['bebop jazz']},['Rock','Jazz']));
assert(!canBookGenre({genres:['country']},['Rock','Jazz']));
assert(!canBookGenre({genres:['Rock'],manual:true},['Rock','Jazz']));
assert(canBookGenre({genres:[],special:true},['Rock','Jazz']));
assert(canBookGenre({genres:['Metal']},['Rock'],'monsters-of-rock'));
const multiRockJazz=randomPool({...opts,genre:['Rock','Jazz']}).slice(0,8);
assert(multiRockJazz.every(a=>matchesGenre(a.genres,['Rock','Jazz'])&&datedActivity(a,era)));
const {COUNTRIES}=require('../app/geography.ts');
const coverage=COUNTRIES.filter(c=>countryCandidateCount(c.code)>=5);
assert(coverage.length>=200);
assert(DISCOVERY_CATALOG.length>1500);
assert(DISCOVERY_CATALOG.every(a=>!catalogOrigin(a)&&a.originHint.length>0));
assert(countriesNeedingDiscovery(['DJ'],new Set()).includes('DJ'));
assert(countryCandidateCount('DJ')>=5);
assert(randomPool({...opts,geo:['DJ'],era:undefined}).every(a=>discoveryMatches(a,['DJ'])));
const hint=randomPool({...opts,geo:['DJ'],era:undefined})[0];
assert(!canBookGeography({geoEvidence:catalogOrigin(hint)},['DJ']));
assert(randomPool({...opts,geo:['DJ'],era:undefined,additional:[{name:'Verified test candidate',id:'0123456789012345678901',genres:['Pop'],eras:[],geoEvidence:{countries:['DJ'],source:'Wikidata'}}]}).some(a=>a.id==='0123456789012345678901'));
console.log('Multi-genre and discovery tests passed:',DISCOVERY_CATALOG.length,'source-indexed extra candidates;',coverage.length,'of',COUNTRIES.length,'countries/territories have five or more local candidates. Verified origin still required.');

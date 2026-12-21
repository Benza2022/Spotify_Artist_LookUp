// Country/territory codes (ISO 3166-1 alpha-2). Regions intentionally overlap:
// Latin America and the Caribbean, for example, are also in the Americas.
export type Geography=string;
export type GeographySelection=Geography[];
export type GeoEvidence={countries:string[];source:"ConcertLe catalog"|"MusicBrainz"|"Wikidata"};
const group=(label:string,codes:string)=>({label,countries:codes.split(" ")});
const north="CA US BM GL PM",central="BZ CR SV GT HN MX NI PA",caribbean="AI AG AW BS BB BQ VG KY CU CW DM DO GD GP HT JM MQ MS PR BL KN LC MF VC SX TT TC VI";
const south="AR BO BR CL CO EC FK GF GY PY PE SR UY VE";
const westEurope="AT BE FR DE LI LU MC NL CH",northEurope="AX DK EE FI FO GG IS IE IM JE LV LT NO SJ SE GB",southEurope="AL AD BA HR GI GR IT MT ME MK PT SM RS SI ES VA XK",eastEurope="BY BG CZ HU MD PL RO RU SK UA";
const eastAsia="CN HK JP MO MN KP KR TW",southAsia="AF BD BT IN MV NP PK LK",southEastAsia="BN KH ID LA MY MM PH SG TH TL VN",centralAsia="KZ KG TJ TM UZ",westAsia="AM AZ BH CY GE IQ IL JO KW LB OM PS QA SA SY TR AE YE";
const africa="DZ AO BJ BW BF BI CV CM CF TD KM CG CD CI DJ EG GQ ER SZ ET GA GM GH GN GW KE LS LR LY MG MW ML MR MU YT MA MZ NA NE NG RE RW SH ST SN SC SL SO ZA SS SD TZ TG TN UG EH ZM ZW";
const oceania="AU NZ AS CK FJ PF GU KI MH FM NR NC NU NF MP PW PG PN WS SB TK TO TV VU WF UM";
export const REGIONS:Record<string,{label:string;countries:string[]}>={
  "africa":group("Africa",africa),
  "asia":group("Asia",[eastAsia,southAsia,southEastAsia,centralAsia,westAsia,"IR"].join(" ")),
  "caribbean":group("Caribbean",caribbean),
  "central-america":group("Central America",central),
  "east-asia":group("East Asia",eastAsia),
  "europe":group("Europe",[westEurope,northEurope,southEurope,eastEurope].join(" ")),
  "latin-america":group("Latin America & Caribbean",central+" "+caribbean+" "+south),
  "middle-east":group("Middle East",westAsia+" IR EG"),
  "north-america":group("North America",north+" "+central+" "+caribbean),
  "oceania":group("Oceania",oceania),
  "south-america":group("South America",south),
  "south-asia":group("South Asia",southAsia),
  "southeast-asia":group("Southeast Asia",southEastAsia),
};
const names=new Intl.DisplayNames(["en"],{type:"region"});
const codes=new Set(Object.values(REGIONS).flatMap(r=>r.countries).concat(["AQ","BV","GS","HM","TF","IO","CC","CX"]));
export const COUNTRIES=Array.from(codes).map(code=>({code,label:names.of(code)||code})).sort((a,b)=>a.label.localeCompare(b.label));
export function validGeography(value:unknown):value is Geography{return typeof value==="string"&&(codes.has(value)||Object.prototype.hasOwnProperty.call(REGIONS,value));}
// Shared URLs and stored drafts from the original geography lock used one
// string. Normalize both formats into a nonempty, duplicate-free selection.
export function normalizeGeography(value:unknown):GeographySelection|undefined{
  if(validGeography(value))return [value];
  if(!Array.isArray(value)||!value.length||value.length>COUNTRIES.length+Object.keys(REGIONS).length||!value.every(validGeography))return undefined;
  return Array.from(new Set<Geography>(value));
}
export function geographyLabel(value:Geography|GeographySelection):string{
  if(Array.isArray(value))return new Intl.ListFormat("en",{type:"disjunction"}).format(value.map(v=>geographyLabel(v)));
  return Object.prototype.hasOwnProperty.call(REGIONS,value)?REGIONS[value].label:names.of(value)||value;
}
export function validGeoEvidence(value:unknown):value is GeoEvidence{
  if(!value||typeof value!=="object")return false;
  const e=value as GeoEvidence;
  return Array.isArray(e.countries)&&e.countries.length>0&&e.countries.length<=12&&e.countries.every(c=>codes.has(c))&&["ConcertLe catalog","MusicBrainz","Wikidata"].includes(e.source);
}
export function geographyMatches(e:GeoEvidence|undefined,geo?:Geography|GeographySelection){
  if(geo===undefined)return true;
  const selected=normalizeGeography(geo);
  // Union, not intersection: any selected country OR region is eligible.
  return !!selected&&validGeoEvidence(e)&&selected.some(g=>e.countries.some(c=>Object.prototype.hasOwnProperty.call(REGIONS,g)?REGIONS[g].countries.includes(c):c===g));
}
export function canBookGeography(a:{special?:boolean;manual?:boolean;geoEvidence?:GeoEvidence},geo?:Geography|GeographySelection){
  return geo===undefined||!!a.special||(!a.manual&&geographyMatches(a.geoEvidence,geo));
}

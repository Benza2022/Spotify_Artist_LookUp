// Run with: node tests/festival-library.test.cjs
const assert=require("node:assert/strict"),fs=require("node:fs"),ts=require("typescript");
require.extensions[".ts"]=(mod,path)=>mod._compile(ts.transpileModule(fs.readFileSync(path,"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,esModuleInterop:true}}).outputText,path);
const {LIBRARY_KEY,readFestivalLibrary,writeFestivalLibrary,upsertFestival,removeFestival}=require("../app/saved-festivals.ts");
const {normalizeStageNames,withStageName,withoutStage}=require("../app/schedule.ts");
const store=new Map(),storage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)};
const validate=p=>{if(!p||typeof p.name!=="string"||!Array.isArray(p.acts))throw Error("Invalid plan");return p};
const migrate=p=>({name:p.name,acts:p.artists});
const a={name:"Dreamfest!",acts:[{name:"King Chainz"}],days:1,stages:[1]};
const b={name:"Dreamfest!",acts:[],days:2,stages:[1,1]};
assert.deepEqual(readFestivalLibrary(storage,validate,migrate).entries,[]);
storage.setItem("concertle-v2",JSON.stringify(a));
let loaded=readFestivalLibrary(storage,validate,migrate);
assert.equal(loaded.migrated,true);assert.equal(loaded.entries.length,1);assert.deepEqual(loaded.entries[0].plan,a);
const id=loaded.entries[0].id;
writeFestivalLibrary(storage,loaded.entries);
assert.equal(readFestivalLibrary(storage,validate,migrate).migrated,false);
// Matching festival names have independent stable IDs; finishing changes an
// entry, not its identity or the other festival.
let entries=upsertFestival(loaded.entries,"second",b,false,100);
entries=upsertFestival(entries,id,a,true,101);
assert.equal(entries.length,2);assert.equal(entries[0].finished,true);assert.equal(entries[1].id,"second");
writeFestivalLibrary(storage,entries);
loaded=readFestivalLibrary(storage,validate,migrate);
assert.equal(loaded.entries[0].id,id);assert.equal(loaded.entries[0].finished,true);
assert.deepEqual(loaded.entries[1].plan,b);
writeFestivalLibrary(storage,removeFestival(removeFestival(entries,id),"second"));
assert.deepEqual(readFestivalLibrary(storage,validate,migrate).entries,[]); // don't resurrect the legacy draft
store.delete(LIBRARY_KEY);store.delete("concertle-v2");storage.setItem("dream-festival-plan-v1",JSON.stringify({name:"Old dream",artists:[]}));
assert.equal(readFestivalLibrary(storage,validate,migrate).entries[0].plan.name,"Old dream");
assert.throws(()=>writeFestivalLibrary({setItem(){throw Error("Quota")}},entries),/Quota/);
const stages=[2,3];
let names=withStageName(stages,undefined,0,0,"  Main Stage  ");
names=withStageName(stages,names,1,1,"Moonlight");
assert.deepEqual(names,[["Main Stage",""],["","Moonlight",""]]);
assert.deepEqual(normalizeStageNames(stages,JSON.parse(JSON.stringify(names))),names);
const acts=[{id:"first",day:0,stage:0,start:480,duration:30},{id:"later",day:1,stage:2,start:540,duration:45}];
const removed=withoutStage({stages,stageNames:names,acts},1,0);
assert.deepEqual(removed.stageNames,[["Main Stage",""],["Moonlight",""]]);
assert.equal(removed.acts[1].stage,1);
const defaultOnly=withStageName([1],undefined,0,0,"Stage 1");
assert.equal(defaultOnly,undefined);
assert.equal(withStageName([1],[["Stage A"]],0,0,""),undefined);
assert.equal(normalizeStageNames([1],[["X".repeat(250)]])[0][0].length,120);
assert.deepEqual(normalizeStageNames([2,1],[["Named"]]),[["Named",""],[""]]);
console.log("Festival library and stage tests passed: legacy migration, multiple drafts, stable IDs, completion, removal, reload, quota errors, stage renaming and renumbering.");

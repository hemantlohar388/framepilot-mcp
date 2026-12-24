import test from "node:test";
import assert from "node:assert/strict";
import { z } from "zod";
import { LocalCore, shapes } from "../dist/core.js";

const parse = (scenes, extra={}) => z.object(shapes.cinema).parse({
  project:"Continuity", lead:"Mira", portrait:"asset:Mira", look:"Warm side light", scenes, ...extra
});
const opening = {prompt:"She turns to the window.", duration:4, dialogue:"मैं यहाँ हूँ।"};
test("Cinema preview pins the same lead and keeps Hindi dialogue verbatim", async () => {
  const core = new LocalCore();
  core.generate = () => { throw Error("preview must not generate"); };
  const plan = await core.cinema(parse([opening,{prompt:"She smiles.", reference_images:["asset:Mira","asset:Room"]}]));
  assert.equal(plan.queued,false);
  assert.equal(plan.shots[0].words,3);
  assert.match(plan.shots[0].prompt,/मैं यहाँ हूँ।/);
  assert.match(plan.shots[1].prompt,/Silent performance/);
  assert.deepEqual(plan.shots[1].references,["asset:Mira","asset:Room"]);
  for(const shot of plan.shots) {
    assert.equal(shot.references[0],"asset:Mira");
    assert.match(shot.prompt,/Warm side light/);
  }
});
test("a conflicting late shot stops the entire batch before dispatch", async () => {
  const core = new LocalCore();
  let calls = 0;
  core.generate = async () => { calls++; };
  for(const change of [{chain_previous:true},{last_frame:"asset:frame"},{reference_previous:true},
    {first_frame:"asset:frame"},{reference_images:["a","b","c"]},{dialogue:"one two three four five six seven eight nine ten"}]){
    await assert.rejects(core.cinema(parse([opening,{...opening,...change}],{submit:true})), /Shot 2/);
  }
  assert.equal(calls,0);
});
test("dispatch preserves per-scene price limits and explicit zero cap", async () => {
  const core = new LocalCore();
  core.generate = async a => a;
  const a = await core.cinema(parse([opening,{...opening,max_credits:2}],{submit:true,max_credits:0}));
  assert.equal(a.max_credits,0);
  assert.equal(a.scenes[1].max_credits,2);
  assert.deepEqual(a.scenes[0].reference_images,["asset:Mira"]);
  assert.ok(!("dialogue" in a.scenes[0]));
});
test("invalid portrait and out-of-range sync shifts are rejected",async()=>{
  await assert.rejects(new LocalCore().cinema(parse([opening],{portrait:"missing.jpg"})),/portrait/);
  for(const n of [-2001,2001,0.25]) assert.equal(z.object(shapes.assemble).safeParse({project:"demo",trims:[{audio_offset_ms:n}]}).success,false);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import * as finance from '../src/utils/finance.js';

// Drive the real hook with controlled effects, timers and network responses.
function harness({ storage = new Map(), queryResult = { data: null, error: null } } = {}) {
  const slots = [], effects = [], timers = new Map(); let cursor = 0, id = 0, output, rpc, nextQuery = queryResult;
  const react = {
    useState(initial) { const i = cursor++; if (!(i in slots)) slots[i] = typeof initial === 'function' ? initial() : initial; return [slots[i], next => { slots[i] = typeof next === 'function' ? next(slots[i]) : next; }]; },
    useRef(initial) { const i = cursor++; return slots[i] ||= {current: initial}; },
    useCallback(fn, deps) { const i=cursor++; const old=slots[i]; if (!old || deps.some((d,j)=>!Object.is(d,old.deps[j]))) slots[i]={fn,deps}; return slots[i].fn; },
    useEffect(fn, deps) { const i = cursor++; const old = slots[i]; if (!old || deps.some((d,j) => !Object.is(d, old.deps[j]))) { slots[i] = {deps, cleanup: old?.cleanup}; effects.push(() => { slots[i].cleanup?.(); slots[i].cleanup = fn(); }); } },
  };
  const localStorage = {
    getItem: k => (storage.has(k) ? storage.get(k) : null),
    setItem: (k, v) => storage.set(k, String(v)),
    removeItem: k => storage.delete(k),
  };
  const query = {select(){return this;},eq(){return this;},async maybeSingle(){return nextQuery;}};
  const context = vm.createContext({...finance, ...react, localStorage, supabase: {from:()=>query, rpc: (...args)=>rpc(...args)}, setTimeout(fn){timers.set(++id, fn);return id;},clearTimeout(i){timers.delete(i);},setInterval(){return 0;},clearInterval(){},window:{addEventListener(){},removeEventListener(){}},document:{visibilityState:'visible'}});
  const code = readFileSync(new URL('../src/hooks/useFinanceData.js', import.meta.url),'utf8').replace(/^import .*;\r?\n/gm,'').replace('export function useFinanceData','function useFinanceData');
  vm.runInContext(code, context);
  return {
    storage,
    render(){cursor=0;output=context.useFinanceData('user','2026-11');while(effects.length)effects.shift()();return output;},
    async ready(){this.render();await new Promise(setImmediate);return this.render();},
    setRpc(fn){rpc=fn;},
    setQuery(res){nextQuery=res;},
    tick(){const pending=[...timers.values()];timers.clear();pending.forEach(fn=>fn());},
  };
}
test('autosave waits for edits, serializes requests and preserves edits made in flight', async () => {
  const h=harness();let f=await h.ready();let resolve;const calls=[];
  h.setRpc((_,args)=>{calls.push(args);return new Promise(r=>{resolve=r;});});
  f.add('expense');f=h.render();h.tick();f=h.render();assert.equal(f.saving,true);assert.equal(calls.length,1);
  const row=f.expense[0];f.update('expense',row.id,{value:123});f=h.render();h.tick();assert.equal(calls.length,1);
  resolve({data:1,error:null});await new Promise(setImmediate);f=h.render();assert.equal(f.expense[0].value,123);assert.equal(f.dirty,true);
  h.tick();h.render();assert.equal(calls.length,2);assert.equal(calls[1].p_revision,1);assert.equal(calls[1].p_data.expense[0].value,123);
  resolve({data:2,error:null});await new Promise(setImmediate);f=h.render();assert.equal(f.dirty,false);
  assert.equal(h.storage.size,0);
});
test('failed save preserves draft and pauses automatic retry', async () => {
  const h=harness();let f=await h.ready();let calls=0;
  h.setRpc(async()=>{calls++;return {error:{message:'CONFLICT'}};});f.add('expense');h.render();h.tick();await new Promise(setImmediate);f=h.render();
  assert.equal(f.dirty,true);assert.match(f.error,/outro dispositivo/);h.tick();assert.equal(calls,1);
});
test('createMonth conflict returns error without poisoning current month autosave', async () => {
  const h=harness();let f=await h.ready();
  h.setRpc(async()=>({error:{message:'CONFLICT'}}));
  const res=await f.createMonth('2026-12', finance.emptyMonth());
  f=h.render();
  assert.equal(res.ok,false);assert.match(res.error,/já existe/);assert.equal(f.error,'');
});
test('quiet background refresh ignores transient network errors', async () => {
  const h=harness();let f=await h.ready();
  h.setQuery({data:null,error:{message:'offline'}});
  await f.load(true);f=h.render();
  assert.equal(f.error,'');assert.equal(f.loaded,true);
});
test('unsaved draft is restored after reload when server revision matches', async () => {
  const storage=new Map();
  const h1=harness({storage});let f1=await h1.ready();
  f1.add('expense');f1=h1.render();
  const id=f1.expense[0].id;
  f1.update('expense',id,{name:'Luz',value:180});h1.render();
  assert.equal(storage.size,1);
  const h2=harness({storage});const f2=await h2.ready();
  assert.equal(f2.dirty,true);assert.equal(f2.expense.length,1);assert.equal(f2.expense[0].name,'Luz');assert.equal(f2.expense[0].value,180);
});
test('network failure retries automatically and clears the issue on success', async () => {
  const h=harness();let f=await h.ready();let calls=0;
  h.setRpc(async()=>{calls++;return calls===1?{error:{message:'Failed to fetch'}}:{data:1,error:null};});
  f.add('expense');h.render();h.tick();await new Promise(setImmediate);f=h.render();
  assert.equal(f.saveIssue,'network');assert.match(f.error,/conexão/);assert.equal(f.dirty,true);
  h.tick();await new Promise(setImmediate);f=h.render();
  assert.equal(calls,2);assert.equal(f.saveIssue,null);assert.equal(f.error,'');assert.equal(f.dirty,false);
});
test('conflict does not retry and draft from an older revision is surfaced, not silently dropped', async () => {
  const storage=new Map();
  const h1=harness({storage});let f1=await h1.ready();
  h1.setRpc(async()=>({error:{message:'CONFLICT'}}));
  f1.add('expense');f1=h1.render();f1.update('expense',f1.expense[0].id,{name:'Luz',value:90});h1.render();h1.tick();await new Promise(setImmediate);f1=h1.render();
  assert.equal(f1.saveIssue,'conflict');
  const h2=harness({storage,queryResult:{data:{data:finance.emptyMonth(),revision:3},error:null}});let f2=await h2.ready();
  assert.equal(f2.dirty,false);assert.equal(f2.staleDraft.expense[0].name,'Luz');
  f2.dismissStaleDraft();f2=h2.render();assert.equal(f2.staleDraft,null);assert.equal(storage.size,0);
});

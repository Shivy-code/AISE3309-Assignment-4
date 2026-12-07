import test from 'node:test';
import assert from 'node:assert/strict';
import {createApp} from '../app.js';
import {report,filters,date} from '../validation.js';
const valid={ref:'A4-DEMO-001',make:'CESSNA',serial:'208B5824',jasc:'3414',date:'2025-12-01',discrepancy:'Test discrepancy'};
test('rejects impossible dates, reversed ranges and whitespace-only required fields',()=>{
 assert.throws(()=>date('2025-02-29','Date',true));assert.equal(date('2024-02-29','Date'), '2024-02-29');
 assert.throws(()=>filters({from:'2025-12-01',to:'2025-01-01'}));
 assert.throws(()=>report({...valid,discrepancy:'   '},true));
 assert.throws(()=>report({...valid,discrepancy:'😀'.repeat(17000)},true));
});
async function fixture(t,execute){const calls=[];const app=createApp({query:async()=>[[]],execute:async(sql,params)=>{calls.push({sql,params});return execute(sql,params);}});const server=app.listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));t.after(()=>new Promise(r=>server.close(r)));return {url:`http://127.0.0.1:${server.address().port}`,calls};}
const send=(url,method,body)=>fetch(url,{method,headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
test('create binds all input and returns 201',async t=>{const {url,calls}=await fixture(t,()=>[{affectedRows:1}]);const r=await send(url+'/api/reports','POST',{...valid,discrepancy:"Engine's alert <script>"});assert.equal(r.status,201);assert.equal(calls.length,1);assert(!calls[0].sql.includes('Engine'));assert.equal(calls[0].params[5],"Engine's alert <script>");});
test('invalid create does not reach database',async t=>{const {url,calls}=await fixture(t,()=>{throw Error('must not run');});assert.equal((await send(url+'/api/reports','POST',{...valid,make:''})).status,400);assert.equal(calls.length,0);});
test('duplicate reference is a readable conflict',async t=>{const {url}=await fixture(t,()=>{throw {code:'ER_DUP_ENTRY'};});assert.equal((await send(url+'/api/reports','POST',valid)).status,409);});
test('foreign key error is a readable validation response',async t=>{const {url}=await fixture(t,()=>{throw {code:'ER_NO_REFERENCED_ROW_2'};});assert.equal((await send(url+'/api/reports','POST',valid)).status,400);});
test('update changes editable fields only; missing report yields 404',async t=>{const {url,calls}=await fixture(t,()=>[{affectedRows:0}]);assert.equal((await send(url+'/api/report','PUT',valid)).status,404);assert(!calls[0].sql.includes('SET Make'));assert.equal(calls[0].params.at(-1),valid.ref);});
test('delete requires exact confirmation',async t=>{const {url,calls}=await fixture(t,()=>[{affectedRows:1}]);assert.equal((await send(url+'/api/report','DELETE',{ref:valid.ref,confirm:'wrong'})).status,400);assert.equal(calls.length,0);assert.equal((await send(url+'/api/report','DELETE',{ref:valid.ref,confirm:valid.ref})).status,200);assert.equal(calls.length,1);});
test('search binds injection text as a value and uses both aircraft key columns',async t=>{const {url,calls}=await fixture(t,sql=>[sql.includes('COUNT(*)')?[{total:0}]:[]]);const injection="' OR 1=1 --";assert.equal((await fetch(url+'/api/reports?'+new URLSearchParams({keyword:injection}))).status,200);assert.equal(calls.length,2);for(const c of calls){assert(!c.sql.includes(injection));assert(c.params.includes(injection));assert(c.sql.includes('a.SerialNo=mr.SerialNo'));}});
test('statistics restricts group identifiers; pagination rejects invalid values',async t=>{const {url,calls}=await fixture(t,()=>[[]]);assert.equal((await fetch(url+'/api/stats?group=evil')).status,400);assert.equal((await fetch(url+'/api/reports?page=-1')).status,400);assert.equal(calls.length,0);assert.equal((await fetch(url+'/api/stats?group=jasc')).status,200);assert(calls[0].sql.includes('GROUP BY mr.JASCCode'));});
test('cross-origin browser writes rejected',async t=>{const {url,calls}=await fixture(t,()=>[[]]);const r=await fetch(url+'/api/reports',{method:'POST',headers:{Origin:'https://example.com','Content-Type':'application/json'},body:JSON.stringify(valid)});assert.equal(r.status,403);assert.equal(calls.length,0);});

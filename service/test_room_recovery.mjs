// Run the production Worker against actual SQLite, with D1's promise API.
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import worker from './worker.mjs';
const sqlite=new DatabaseSync(':memory:');
sqlite.exec(readFileSync(new URL('./schema.sql',import.meta.url),'utf8'));
class Statement {
  constructor(sql,args=[]){this.sql=sql;this.args=args;}
  bind(...args){return new Statement(this.sql,args);}
  async all(){return {results:sqlite.prepare(this.sql).all(...this.args)};}
  async first(){return sqlite.prepare(this.sql).get(...this.args)||null;}
  async run(){const r=sqlite.prepare(this.sql).run(...this.args);return {success:true,meta:{changes:Number(r.changes)}};}
}
const env={DB:{prepare:sql=>new Statement(sql),batch:async statements=>{
  sqlite.exec('BEGIN');try{const results=[];for(const s of statements)results.push(await s.run());sqlite.exec('COMMIT');return results;}catch(e){sqlite.exec('ROLLBACK');throw e;}
}}};
async function send(d,expected=200) {
  const response=await worker.fetch(new Request('https://rooms.test/v1/rooms',{method:'POST',headers:{'Content-Type':'application/json','CF-Connecting-IP':'127.0.0.1'},body:JSON.stringify(d)}),env);
  const r=await response.json();assert.equal(response.status,expected,JSON.stringify(r));return r;
}
const create=name=>send({op:'create',name,title:'Test BTC',capacity:32,protocol:1,edition:'BTC'});

let now=2000000000000;Date.now=()=>now;
for(const ft of [1,2,5]){
 const host=await create('Organizador'),code=host.room_code;
 const call=(who,op,values={},status=200)=>send({op,token:who.token,room_code:code,...values},status);
 const join=name=>send({op:'join',room_code:code,name,protocol:1,edition:'BTC'});
 const a=await join('P1'),b=await join('P2');
 const offer=await call(a,'duel_offer',{target:b.self_id,ft,characters:2,seconds:360});
 let room=await call(b,'duel_accept',{duel_id:offer.duel.id}),battle=room.combat.id;
 const compat='a'.repeat(64),score=[ft-1,0];
 const hb=(who,args={})=>call(who,'duel_recovery_heartbeat',{duel_id:offer.duel.id,battle_id:battle,attempt:0,compat,connected:true,score,...args});
 await hb(a);await hb(b);
 const proof={blank:320,local_hash:'a'.repeat(16),peer_hash:'b'.repeat(16)};
 await hb(a,{proof});room=await hb(b,{proof:{...proof,local_hash:proof.peer_hash,peer_hash:proof.local_hash}});
 assert.deepEqual(room.combat.recovery.score,score);assert.equal(room.combat.recovery.confirmations,0);
 assert.equal(room.room_code,code);assert.equal(room.users.length,3);assert(!room.duel.recovery,'Private proofs must not leak');
 const vote=(who,accept,status=200,extra={})=>call(who,'duel_recovery_vote',{duel_id:offer.duel.id,battle_id:battle,attempt:0,compat,accept,...extra},status);
 await vote(host,true,400);await vote(a,true,200);
 room=await vote(b,true);const resumed=room.combat.id;
 assert.notEqual(resumed,battle);assert.equal(room.combat.recovery_attempt,1);assert.deepEqual(room.combat.resume_score,score);assert.equal(room.combat.matches[0].code,'');
 assert.equal(room.combat.recovery,null);assert.equal(room.room_code,code);
 await vote(a,true,400); // Old attempt cannot restart or alter the set.
 await call(a,'tournament_report',{tournament_id:battle,match:1,score:[ft,0]},400);
 if(ft>1)await call(a,'tournament_report',{tournament_id:resumed,match:1,score:[0,ft]},400);
 room=await call(a,'tournament_report',{tournament_id:resumed,match:1,score:[ft,0]});
 room=await call(b,'tournament_report',{tournament_id:resumed,match:1,score:[ft,0]});
 assert.equal(room.combat.status,'finished');assert.equal(room.combat.champion,a.self_id);
 assert.equal(room.users.length,3);assert.equal(room.room_code,code);
 assert.equal(sqlite.prepare("SELECT count(*) AS n FROM sqlite_master WHERE name='btc_ranked_beta'").get().n,0,'Casual recovery must not create a ranked ledger');
}
console.log('PASS: FT1/2/5 room recovery, agreed checkpoints/proofs, both votes, new connection, same membership, attempt fencing, final result, no ranked points');

// Recovery rejection, expiry and mismatching proofs never award a winner.
for(const outcome of ['decline','expiry','mismatch','single']){
 const host=await create('Host'),code=host.room_code;
 const call=(who,op,values={},status=200)=>send({op,token:who.token,room_code:code,...values},status);
 const b=await send({op:'join',room_code:code,name:'Guest',protocol:1,edition:'BTC'});
 const offer=await call(host,'duel_offer',{target:b.self_id,ft:2,characters:2,seconds:360});
 const room=await call(b,'duel_accept',{duel_id:offer.duel.id});
 const base={duel_id:offer.duel.id,battle_id:room.combat.id,attempt:0,compat:'a'.repeat(64),connected:true};
 const hb=(who,extra={})=>call(who,'duel_recovery_heartbeat',{...base,...extra});
 await hb(host,{score:[1,0]});await hb(b,{score:[0,0]}); // Disagreement must keep the checkpoint at zero.
 const proof={blank:640,local_hash:'c'.repeat(16),peer_hash:'d'.repeat(16)};
 await hb(host,{proof});
 if(outcome!=='single')await hb(b,{proof:{...proof,blank:outcome==='mismatch'?672:640,local_hash:proof.peer_hash,peer_hash:proof.local_hash}});
 let current=await call(host,'poll');
 if(['decline','expiry'].includes(outcome)){
  assert.deepEqual(current.combat.recovery.score,[0,0]);
  if(outcome==='decline')current=await call(b,'duel_recovery_vote',{...base,accept:false});
  else{for(let step=0;step<4;step++){now+=30001;await call(b,'poll');current=await call(host,'poll');}}
 }else{assert.equal(current.combat.recovery,null);now+=45001;current=await call(host,'poll');}
 assert.equal(current.combat.status,'finished');assert.equal(current.combat.champion,0);assert.equal(current.users.length,2);
 assert(current.messages.at(-1).text.includes('sala permanece abierta'));
}
console.log('PASS: decline, expiry, single/mismatching proofs, no unconfirmed checkpoint, no winner, same room');

import {desyncProof,pairedDesync} from './ranked_recovery.mjs';

const reject=message=>{throw new Error(message);};
function abort(r,reason,announce){
 const t=r.duel.battle,m=t.matches[0];
 t.status='finished';t.current=0;t.champion=0;t.revision++;
 Object.assign(m,{state:'done',winner:null,score:null,code:''});
 r.duel.recovery.phase='finished';announce(r,reason+' · sin resultado. La sala permanece abierta.');
}
export function sweepRoomRecovery(r,now,announce){
 const c=r.duel?.recovery;if(!c||c.phase==='finished'||r.duel.battle?.status!=='running')return;
 if(c.phase==='recovering'&&now>=c.expires)abort(r,'Reanudación caducada',announce);
 else if(c.phase==='playing'&&c.deadline&&now>=c.deadline)abort(r,'Desync sin confirmación coincidente de ambos jugadores',announce);
}
export function roomRecovery(r,u,d,now,announce,random,fail=reject){
 const duel=r.duel,t=duel?.battle,m=t?.matches[0];
 if(r.ranked_id||!m||t.status!=='running'||!['duel_recovery_heartbeat','duel_recovery_vote'].includes(d.op))fail('Reanudación de sala no disponible');
 if(![m.p1,m.p2].includes(u.id))fail('Solo los dos luchadores pueden reanudar');
 if(d.duel_id!==duel.id||d.battle_id!==t.id)fail('Ese intento de combate ya terminó');
 const c=duel.recovery??={players:[m.p1,m.p2],phase:'playing',attempt:0,checkpoint:[0,0],scores:{},compat:{},connected:{},desync_proofs:{},votes:{}};
 if(d.attempt!==(c.attempt||0))fail('Ese intento de combate ya terminó');
 if(d.op==='duel_recovery_heartbeat'){
  if(c.phase!=='playing')return;
  if(!/^[a-f0-9]{64}$/.test(d.compat||''))fail('Instalación no verificada para reanudar');
  if(c.compat[u.id]&&c.compat[u.id]!==d.compat)fail('La instalación cambió durante el combate');
  c.compat[u.id]=d.compat;if(d.connected===true)c.connected[u.id]=true;
  const score=d.score,base=c.checkpoint,previous=c.scores[u.id]||base;
  if(Array.isArray(score)&&score.length===2&&score.every((v,i)=>Number.isInteger(v)&&v>=base[i]&&v>=previous[i]&&v<t.ft))c.scores[u.id]=score.slice();
  const [a,b]=c.players.map(id=>c.scores[id]);
  if(a&&b&&a.every((v,i)=>v===b[i]))c.checkpoint=a.slice();
  const proof=desyncProof(d.proof);
  if(proof){c.desync_proofs[u.id]??=proof;c.deadline??=now+45000;}
  if(c.players.every(id=>c.compat[id]&&c.connected[id])&&c.compat[m.p1]===c.compat[m.p2]&&pairedDesync(c)){
   if(c.attempt>=3){abort(r,'Límite de reanudaciones alcanzado',announce);return;}
   c.phase='recovering';c.expires=now+120000;c.votes={};t.revision++;
   announce(r,'Desync confirmado · continuar el FT desde '+c.checkpoint.join(' : ')+'. Ambos luchadores deben aceptar.');
  }
 }else{
  if(c.phase!=='recovering'||now>=c.expires)fail('La reanudación ya no está disponible');
  if(typeof d.accept!=='boolean')fail('Respuesta de reanudación inválida');
  if(!d.accept){abort(r,u.name+' rechazó continuar',announce);return;}
  if(d.compat!==c.compat[u.id])fail('La instalación cambió; no se puede conservar el marcador');
  c.votes[u.id]=true;
  if(c.players.every(id=>c.votes[id])){
   c.attempt++;c.phase='playing';c.deadline=null;c.desync_proofs={};c.connected={};c.scores={};c.votes={};
   t.id=random(12);t.revision++;m.code='';m.reports={};m.score=null;
   for(const player of Object.values(r.users))if(c.players.includes(player.id))player.ready=true;
   announce(r,'Ambos aceptaron · preparando otra conexión desde '+c.checkpoint.join(' : ')+'.');
  }
 }
}
export function roomRecoveryView(r,uid){
 const c=r.duel?.recovery;if(!c)return {recovery_supported:1,recovery_enabled:false,recovery_attempt:0,resume_score:[0,0]};
 const enabled=c.players.every(id=>c.compat[id])&&c.compat[c.players[0]]===c.compat[c.players[1]];
 return {recovery_supported:1,recovery_enabled:enabled,recovery_attempt:c.attempt||0,resume_score:c.checkpoint,
  recovery:c.phase==='recovering'?{score:c.checkpoint,expires:c.expires,accepted:!!c.votes[uid],confirmations:c.players.filter(id=>c.votes[id]).length}:null};
}

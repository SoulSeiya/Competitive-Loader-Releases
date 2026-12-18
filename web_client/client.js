'use strict';
const $=s=>document.querySelector(s);
let current='home',activeFilter='all',animated=false,playing=false,timer,state=null,roomPage=0,friendPage=0,dmPeer='',newsPage=0,newsVersion=0,lastRoom=null,lastDuelResult=null,memberPage=0;
window.btcRenderErrors=[];window.addEventListener('error',e=>window.btcRenderErrors.push(e.message));
const signatures={};
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function changed(key,value){const next=JSON.stringify(value);if(signatures[key]===next)return false;signatures[key]=next;return true;}
async function api(kind,values={}){try{const result=await window.pywebview.api.command(kind,values);if(!result.ok){toast(result.error);return null;}return result;}catch(e){toast('No se pudo completar la operación.');return null;}}
function toast(s){clearTimeout(timer);$('#toast').textContent=s;$('#toast').hidden=false;timer=setTimeout(()=>$('#toast').hidden=true,6000);}
function dialog(html){$('#dialog').classList.remove('setup-dialog','profile-dialog','profile-authorizing');$('#dialog-content').innerHTML=html;$('#dialog').showModal();$('#profile-menu').hidden=true;}
function closeDialog(){$('#dialog').close();}

// A separate top-layer dialog keeps the current form intact underneath it.
const duelAlert=document.createElement('dialog');
duelAlert.id='duel-alert';duelAlert.setAttribute('aria-labelledby','duel-alert-title');
document.body.append(duelAlert);
duelAlert.addEventListener('cancel',e=>e.preventDefault());
const duelAlerts=createDuelAlertController({
    show(offer,respond){
        duelAlert.innerHTML=`<span class="eyebrow">TE HAN DESAFIADO</span><h2 id="duel-alert-title">${esc(offer.name||'Un jugador')} quiere pelear.</h2><p>Acepta el duelo para abrir el juego.</p><div class="duel-offer-rules"><span>FT${esc(offer.ft)}</span><span>${esc(offer.seconds)} segundos</span><span>${esc(offer.characters)} personajes</span></div><p class="duel-offer-note">Elige tus personajes dentro del juego.</p><footer><button class="secondary" id="duel-alert-decline">Rechazar</button><button class="primary" id="duel-alert-accept">ACEPTAR DUELO ↗</button></footer>`;
        $('#duel-alert-decline').onclick=()=>respond(false);
        $('#duel-alert-accept').onclick=()=>respond(true);
        if(!duelAlert.open)duelAlert.showModal();
        $('#duel-alert-decline').focus();
    },
    hide(){duelAlert.close();},
    pending(value){duelAlert.querySelectorAll('button').forEach(b=>b.disabled=value);},
    async reply(offer,accept){
        const result=offer.kind==='social'
            ?await api('social',{op:accept?'accept':'decline',event:offer.id})
            :await api(accept?'accept_duel':'decline_duel');
        if(result)toast(accept?'Duelo aceptado. Preparando el juego…':'Desafío rechazado.');
        return !!result;
    }
});

function footer(primary='Aceptar'){return '<footer><button class="secondary" type="button" onclick="closeDialog()">Cancelar</button><button class="primary" type="submit">'+esc(primary)+'</button></footer>';}
function screen(id,html){const el=document.createElement('section');el.id=id;el.className='view';el.innerHTML=html;$('main').append(el);}
function showView(id){current=id;document.querySelectorAll('.view').forEach(e=>e.classList.toggle('active',e.id===id));document.querySelectorAll('nav button').forEach(e=>e.classList.toggle('active',e.dataset.view===(['lobby','duel'].includes(id)?'rooms':id)));$('#profile-menu').hidden=true;if(id==='rooms'){api('rooms');renderRooms();}if(id==='duel'){if(innerWidth<=1000){$('#social').hidden=true;$('#social-toggle').setAttribute('aria-expanded','false');}renderCombat();}}
function openFriends(){$('#social').hidden=false;$('#social-toggle').setAttribute('aria-expanded','true');}
function socialToggle(){const open=$('#social').hidden;$('#social').hidden=!open;$('#social-toggle').setAttribute('aria-expanded',String(open));}
$('#social-toggle').onclick=socialToggle;$('#close-social').onclick=socialToggle;
if(innerWidth<=900){$('#social').hidden=true;$('#social-toggle').setAttribute('aria-expanded','false');}
$('#profile-toggle').onclick=()=>$('#profile-menu').hidden=!$('#profile-menu').hidden;
document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>showView(b.dataset.view));
document.querySelectorAll('[data-filter]').forEach(b=>b.onclick=()=>{activeFilter=b.dataset.filter;roomPage=0;document.querySelectorAll('[data-filter]').forEach(x=>x.classList.toggle('active',x===b));renderRooms();});
$('#room-search').oninput=()=>{roomPage=0;renderRooms();};
$('#room-list').replaceChildren();
$('#social').querySelectorAll('.friend').forEach(e=>e.remove());
const headings=$('#social').querySelectorAll('.social-heading');headings[0].querySelector('span').id='friends-count';headings[1].remove();
const friends=document.createElement('div');friends.className='social-friends';friends.id='friends-list';$('#social').insertBefore(friends,$('.social-hint'));
$('.social-hint').innerHTML='Clic para abrir el chat · clic derecho para más opciones.<br><span id="inbox-summary" role="status" aria-live="polite"></span><br><button onclick="copyFriendCode()" id="friend-code">Mi código de amigo</button>';
let roster=[];
function renderRooms(){const q=$('#room-search').value.toLocaleLowerCase('es');roster=(state?.rooms||[]).filter(r=>(activeFilter==='all'||r.locked===(activeFilter==='private'))&&(r.title+' '+r.host).toLocaleLowerCase('es').includes(q));const size=innerHeight<760?3:5;const max=Math.max(0,Math.ceil(roster.length/size)-1);roomPage=Math.min(roomPage,max);$('#room-list').replaceChildren();for(const r of roster.slice(roomPage*size,(roomPage+1)*size)){const row=document.createElement('div');row.className='room-row';row.innerHTML=`<span class="room-name">${esc(r.title)}<small>${r.locked?'◈ Con contraseña':'Abierta'} · ${esc(r.host)}</small></span><span class="value rules">Acordadas en duelo</span><span class="value region">BTC</span><span class="value slots">${r.count} / ${r.capacity}</span>`;const join=document.createElement('button');join.className='join';join.textContent='ENTRAR ↗';join.disabled=r.count>=r.capacity;join.onclick=()=>joinRoom(r);row.append(join);$('#room-list').append(row);}if(!roster.length)$('#room-list').innerHTML='<p class="empty">No hay salas que coincidan. Puedes crear una o actualizar la lista.</p>';$('#room-count').textContent=roster.length+' salas';const pager=$('.pagination>span:last-child');pager.replaceChildren();for(const [title,delta] of [['←',-1],['→',1]]){const b=document.createElement('button');b.textContent=title;b.disabled=delta<0?roomPage===0:roomPage>=max;b.onclick=()=>{roomPage+=delta;renderRooms();};pager.append(b);}const refresh=document.createElement('button');refresh.textContent='Actualizar';refresh.onclick=()=>api('rooms');pager.append(refresh);}
function createRoom(){if(state?.room){showView('lobby');toast('Sal de tu sala actual antes de crear otra.');return;}dialog('<h2>Tu sala, tus reglas.</h2><p>Reúne a tus amigos para conversar y desafiarse.</p><form id="room-form"><label>Nombre de la sala<input name="title" required maxlength="40" placeholder="Práctica BTC"></label><label>Plazas<select name="capacity"><option>2</option><option>4</option><option selected>8</option><option>16</option><option>32</option></select></label><label>Acceso<select name="access"><option value="public">Público</option><option value="private">Con contraseña</option></select></label><label id="password-label" hidden>Contraseña<input type="password" name="password" maxlength="64"></label>'+footer('CREAR SALA')+'</form>');$('#room-form [name="access"]').onchange=e=>{$('#password-label').hidden=e.target.value!=='private';$('#room-form [name="password"]').required=e.target.value==='private';};$('#room-form').onsubmit=async e=>{e.preventDefault();const f=new FormData(e.target);if(await api('create',{title:f.get('title'),capacity:Number(f.get('capacity')),password:f.get('access')==='private'?f.get('password'):''})){closeDialog();toast('Creando la sala…');}};}
function joinRoom(r){if(state?.room){showView('lobby');toast('Ya estás en una sala.');return;}if(r.locked){dialog('<h2>'+esc(r.title)+'</h2><p>Esta sala tiene contraseña.</p><form id="join-form"><label>Contraseña<input type="password" name="password" required></label>'+footer('ENTRAR')+'</form>');$('#join-form').onsubmit=async e=>{e.preventDefault();if(await api('join',{code:r.room_code,password:e.target.password.value}))closeDialog();};}else api('join',{code:r.room_code});}
screen('lobby','<span class="eyebrow">SALA BTC</span><div class="view-heading"><div><button class="back" onclick="leaveRoom()">← Salir de la sala</button><h1 id="lobby-name">Tu sala</h1></div><button class="secondary" onclick="inviteFromList()">Invitar amigo</button></div><div class="room-view-tabs"><button class="chip active" data-pane="players">Jugadores y duelos</button><button class="chip" data-pane="chat">Chat de sala</button></div><div class="room-layout" id="lobby-layout"><div class="room-side" data-room-pane="players"><div class="section-line"><span id="member-count">JUGADORES</span><button class="text-action" onclick="showView(\'duel\')">Ver combate ↗</button></div><div id="members"></div><div class="duel-invite" id="incoming-duel" hidden></div><div class="room-footer"><button class="secondary" onclick="api(\'ready\')" id="ready-button">Marcarme listo</button><small>Los personajes se seleccionan dentro del juego.</small></div></div><div class="room-side chat-panel" data-room-pane="chat"><div class="section-line"><span>CHAT DE SALA</span></div><div class="chat-stream" id="lobby-chat" aria-live="polite"></div><form class="chat-compose" id="lobby-compose"><input maxlength="300" placeholder="Escribe a la sala…" aria-label="Mensaje a la sala" required><button>ENVIAR ↗</button></form></div></div>');
document.querySelectorAll('[data-pane]').forEach(b=>b.onclick=()=>{$('#lobby-layout').classList.toggle('chat-selected',b.dataset.pane==='chat');document.querySelectorAll('[data-pane]').forEach(x=>x.classList.toggle('active',x===b));});
$('#lobby-compose').onsubmit=async e=>{e.preventDefault();const input=e.target.querySelector('input');if(await api('chat',{text:input.value}))input.value='';};
async function leaveRoom(){if(state?.ranked?.match&&!state.ranked.match.finished){rankedForfeit();return;}if(await api('leave'))showView('rooms');}
function chatMessage(stream,name,text,kind=''){const el=document.createElement('div');el.className='chat-message '+kind;const author=document.createElement('strong');author.textContent=name;const p=document.createElement('p');p.textContent=text;el.append(author,p);stream.append(el);}
function renderLobby(){const r=state.room;if(!r)return;$('#lobby-name').textContent=r.title;$('#member-count').textContent='JUGADORES / '+r.users.length+' DE '+r.capacity;const me=r.users.find(u=>u.id===r.self_id);$('#ready-button').textContent=me?.ready?'Volver a disponible':'Marcarme listo';if(changed('members',[r.users,r.self_id,r.host_id,memberPage,innerHeight,!!r.duel])){$('#members').replaceChildren();const pageSize=innerHeight<760?(r.duel?2:3):(r.duel?4:5);memberPage=Math.min(memberPage,Math.max(0,Math.ceil(r.users.length/pageSize)-1));for(const u of r.users.slice(memberPage*pageSize,(memberPage+1)*pageSize)){const el=document.createElement('div');el.className='member';el.innerHTML=`<span class="avatar">${esc(u.name[0])}</span><span class="member-name">${esc(u.name)}${u.id===r.self_id?' · TÚ':''}<small>${u.id===r.host_id?'Anfitrión · ':''}${u.ready?'Listo':'Disponible'}</small></span>`;if(u.id!==r.self_id){const actions=document.createElement('div');actions.className='member-actions';const challenge=document.createElement('button');challenge.className='text-action';challenge.textContent='Desafiar ↗';challenge.onclick=()=>challengePlayer(u.id,u.name,false);actions.append(challenge);if(r.self_id===r.host_id){const kick=document.createElement('button');kick.className='text-action';kick.textContent='Expulsar';kick.onclick=()=>confirmAction('Expulsar a '+u.name+' de la sala',()=>api('kick',{target:u.id}));actions.append(kick);}el.append(actions);}$('#members').append(el);}if(r.users.length>pageSize){const bar=document.createElement('div');bar.className='member-pagination';for(const [title,delta] of [['←',-1],['→',1]]){const b=document.createElement('button');b.textContent=title;b.disabled=delta<0?memberPage===0:(memberPage+1)*pageSize>=r.users.length;b.onclick=()=>{memberPage+=delta;renderLobby();};bar.append(b);}$('#members').append(bar);}}
if(changed('chat',[r.room_code,r.messages])){const stream=$('#lobby-chat'),follow=stream.scrollHeight-stream.scrollTop-stream.clientHeight<60;stream.replaceChildren();for(const m of r.messages)chatMessage(stream,m.author,m.text,m.author===me?.name?'mine':'');if(follow)stream.scrollTop=stream.scrollHeight;}
const d=r.duel;const box=$('#incoming-duel');if(changed('duel',[d,r.combat?.status])){box.replaceChildren();box.hidden=!d;if(d){box.innerHTML=`<span class="eyebrow">${d.status==='pending'?'DESAFÍO PENDIENTE':r.combat?.status==='finished'?'DUELO FINALIZADO':'DUELO EN CURSO'}</span><h3 style="margin-top:8px">${esc(d.name1)} vs ${esc(d.name2)}</h3><p>FT${d.ft} · ${d.seconds} segundos · máximo ${d.characters} personajes</p>`;for(const [text,op] of d.status==='pending'&&d.to===r.self_id?[['ACEPTAR','accept_duel'],['Rechazar','decline_duel']]:[]){const b=document.createElement('button');b.className='primary';b.textContent=text;b.onclick=()=>api(op);box.append(b);}const view=document.createElement('button');view.className='text-action';view.textContent='Ver estado ↗';view.onclick=()=>showView('duel');box.append(view);if((d.status==='pending'||r.combat?.status==='running')&&(r.self_id===r.host_id||[d.from,d.to].includes(r.self_id))){const cancel=document.createElement('button');cancel.className='text-action';cancel.textContent='Cancelar duelo';cancel.onclick=()=>confirmAction('Cancelar este duelo',()=>api('cancel_duel'));box.append(cancel);}}}}
function challengePlayer(target,name,friend){dialog(`<span class="eyebrow">DUELO DIRECTO</span><h2 style="margin-top:12px">Acuerden las reglas.</h2><p>Desafío a ${esc(name)}. El rival debe aceptar.</p><form id="duel-rules"><div class="rule-inputs"><label>Primero a<select name="ft">${[1,2,3,4,5].map(n=>`<option ${n===2?'selected':''}>${n}</option>`).join('')}</select></label><label>Segundos<select name="seconds"><option>180</option><option>240</option><option>360</option><option>480</option></select></label><label>Máximo de personajes<select name="characters"><option>1</option><option selected>2</option><option>3</option><option>4</option><option>5</option></select></label></div><p>Los personajes se seleccionan dentro del juego.</p>${footer('ENVIAR DESAFÍO')}</form>`);$('#duel-rules').onsubmit=async e=>{e.preventDefault();const f=new FormData(e.target);if(await api('challenge',{target,friend,ft:Number(f.get('ft')),seconds:Number(f.get('seconds')),characters:Number(f.get('characters'))})){closeDialog();toast('Desafío enviado; esperando respuesta.');}};}
screen('duel',`<div class="view-heading duel-heading"><div><button class="back" id="duel-back" onclick="showView(state?.room?'lobby':'rooms')">← Volver</button><span class="eyebrow">BTC / DUELOS</span><h1 id="duel-heading">Frente a frente.</h1></div><div class="duel-phase-badge" id="duel-phase"></div></div><div class="duel-arena"><div class="duel-players" id="match-preview"></div><div class="duel-rules" id="match-rules"></div><div class="duel-status" id="duel-status" aria-live="polite"></div><div class="prototype-actions" id="duel-actions"></div><button class="text-action duel-history" onclick="history()">Mi historial de combates ↗</button></div>`);
function renderCombat(){
    const v=state?.duel_view;if(!v)return;
    const done=v.phase==='finished',ft=v.ft||0;
    $('#duel-heading').textContent=done?(v.winner_name?'GG. Set terminado.':'Set terminado.'):'Frente a frente.';
    const phaseLabels={idle:'SIN DUELO',pending:'DESAFÍO PENDIENTE',launching:'ABRIENDO JUEGO',connecting:'CONECTANDO',active:'EN JUEGO',confirming:'CONFIRMANDO',finished:'RESULTADO CONFIRMADO'};
    $('#duel-phase').textContent=phaseLabels[v.phase]||'';$('#duel-phase').dataset.phase=v.phase;
    const player=(p,i)=>{
        const dots=Array.from({length:ft},(_,n)=>`<i class="${n<p.wins?'won':''}"></i>`).join('');
        const portrait=p.is_self&&state.avatar?`<img src="${esc(state.avatar)}" alt="">`:esc(Array.from(p.name)[0]||'?');
        return `<article class="duel-player player-${i+1} ${p.winner?'set-winner':''}"><div class="duel-player-top"><span class="duel-player-side">P${i+1}${p.is_self?' · TÚ':''}</span>${p.winner?'<span class="duel-victory">VICTORIA</span>':''}</div><span class="duel-avatar">${portrait}</span><h2 title="${esc(p.name)}">${esc(p.name)}</h2><span class="duel-wins">${p.wins}${ft?' / '+ft:''} <small>victorias del set</small></span><div class="duel-pips" aria-label="${p.wins} victorias de ${ft}">${dots}</div><p class="duel-remaining">${done?(p.winner?'Ganador del set':'Set finalizado'):ft?(p.remaining===1?'A una victoria del set':`Faltan ${p.remaining} para ganar`):'Esperando las reglas'}</p></article>`;
    };
    const target=ft?'FT'+ft:'VS';
    const count=`<div class="duel-center"><span class="duel-target">${target}</span><div class="duel-count"><strong>${v.score[0]}</strong><span>:</span><strong>${v.score[1]}</strong></div><span class="duel-target-note">${ft?'PRIMERO A '+ft:'DUELO BTC'}</span></div>`;
    $('#match-preview').innerHTML=player(v.players[0],0)+count+player(v.players[1],1);
    $('#match-rules').innerHTML=v.ft?`<span><strong>${v.ft}</strong> victorias para ganar</span><span><strong>${v.seconds}</strong> segundos</span><span>Máximo <strong>${v.characters}</strong> personajes</span>`:'Los personajes se eligen dentro del juego.';
    $('#duel-status').textContent=state.rematch_pending?'Preparando revancha. El rival deberá aceptar.':v.status;
    const actions=$('#duel-actions');actions.replaceChildren();
    const button=(text,style,action,disabled=false)=>{const b=document.createElement('button');b.textContent=text;b.className=style;b.onclick=action;b.disabled=disabled;actions.append(b);};
    if(done){
        button(state.rematch_pending?'PREPARANDO REVANCHA…':'REVANCHA ↗','primary',()=>api('rematch',{battle_id:v.id}),state.rematch_pending||state.busy||!v.can_rematch);
        button(v.temporary?'SALIR':'VOLVER A LA SALA','secondary',async()=>{if(await api('duel_done'))showView(state.room&&!v.temporary?'lobby':'home');});
    }else if(v.can_accept){
        button('ACEPTAR DUELO ↗','primary',()=>api('accept_duel'),state.busy);
        button('Rechazar','secondary',()=>api('decline_duel'),state.busy);
    }else if(v.phase==='idle')button('BUSCAR RIVAL ↗','primary',()=>showView('rooms'));
    else if(!state.running&&v.id)button('Abrir juego','secondary',launch,state.busy);
}
const dm=document.createElement('aside');dm.className='dm-window';dm.hidden=true;dm.innerHTML='<div class="dm-header"><span><strong id="dm-name"></strong><small>Conversación privada</small></span><button onclick="closeDm()" aria-label="Cerrar chat">×</button></div><div class="chat-stream" id="dm-stream"></div><form class="chat-compose" id="dm-compose"><input maxlength="500" placeholder="Escribe un mensaje…" required><button>ENVIAR ↗</button></form>';$('.workspace').append(dm);
async function openDm(friend){$('#context').hidden=true;messageNotice.hidden=true;dmPeer=friend.id;$('#dm-name').textContent=friend.name;dm.hidden=false;$('#dm-stream').replaceChildren();await api('social',{op:'messages',target:friend.id});}
function closeDm(){dm.hidden=true;dmPeer='';api('close_chat');}
$('#dm-compose').onsubmit=async e=>{e.preventDefault();const input=e.target.querySelector('input');if(await api('social',{op:'message',target:dmPeer,text:input.value}))input.value='';};
function friendContext(e,f){e.preventDefault();const menu=$('#context');menu.replaceChildren();for(const [title,fn] of [['Enviar mensaje',()=>openDm(f)],['Invitar a mi sala',()=>api('social',{op:'invite',target:f.id})],['Desafiar a un duelo',()=>challengePlayer(f.id,f.name,true)],['Eliminar amigo',()=>confirmAction('Eliminar a '+f.name+' de tus amigos',()=>api('social',{op:'remove_friend',target:f.id}))]]){const b=document.createElement('button');b.textContent=title;b.onclick=()=>{menu.hidden=true;fn();};menu.append(b);}menu.hidden=false;menu.style.left=Math.max(8,Math.min(e.clientX,innerWidth-205))+'px';menu.style.top=Math.max(8,Math.min(e.clientY,innerHeight-195))+'px';}
let socialNoticePage=0,socialNoticeTimer;
const seenSocialMessages=new Set(),seenSocialActions=new Set();
const socialNotices=document.createElement('section');socialNotices.id='social-notices';
$('#social').insertBefore(socialNotices,$('.social-hint'));
const messageNotice=document.createElement('button');messageNotice.id='social-message-notice';messageNotice.hidden=true;messageNotice.setAttribute('aria-live','polite');document.body.append(messageNotice);
function renderSocialNotices(signals){
    const list=signals.actions;socialNotices.replaceChildren();socialNotices.hidden=!list.length;
    if(!list.length)return;
    socialNoticePage=Math.min(socialNoticePage,list.length-1);
    const item=list[socialNoticePage];
    const heading=document.createElement('div');heading.className='section-line';heading.innerHTML='<span>SOLICITUDES / '+list.length+'</span>';
    if(list.length>1){const pager=document.createElement('span');for(const [label,delta] of [['←',-1],['→',1]]){const b=document.createElement('button');b.textContent=label;b.disabled=delta<0?socialNoticePage===0:socialNoticePage===list.length-1;b.onclick=()=>{socialNoticePage+=delta;renderFriends();};pager.append(b);}heading.append(pager);}
    socialNotices.append(heading);
    const title=document.createElement('strong');title.textContent=item.name;socialNotices.append(title);
    const line=document.createElement('p');line.textContent=item.actionKind==='friend'?'Quiere agregarte como amigo.':'Te invita a '+(item.title||'su sala')+'.';socialNotices.append(line);
    const actions=document.createElement('div');actions.className='social-request-actions';
    for(const [label,accept] of [['Aceptar',true],['Rechazar',false]]){const b=document.createElement('button');b.className=accept?'primary':'secondary';b.textContent=label;b.onclick=async()=>{actions.querySelectorAll('button').forEach(x=>x.disabled=true);const args=item.actionKind==='friend'?{op:accept?'accept_friend':'reject_friend',target:item.id}:{op:accept?'accept':'decline',event:item.id};const result=await api('social',args);if(result)toast('Respuesta enviada.');setTimeout(()=>actions.querySelectorAll('button').forEach(x=>x.disabled=false),1500);};actions.append(b);}
    socialNotices.append(actions);
}
function renderFriends(){
    const rows=state.social?.friends||[],signals=socialSignals(state.social);
    $('#friends-count').textContent='AMIGOS / '+rows.length;
    const size=innerHeight<760?(signals.actions.length?2:5):(signals.actions.length?5:8);
    friendPage=Math.min(friendPage,Math.max(0,Math.ceil(rows.length/size)-1));friends.replaceChildren();
    for(const f of [...rows].sort((a,b)=>Number(!!signals.unread[b.id])-Number(!!signals.unread[a.id])||Number(b.online)-Number(a.online)||a.name.localeCompare(b.name)).slice(friendPage*size,(friendPage+1)*size)){
        const count=signals.unread[f.id]||0,el=document.createElement('button');el.className='friend'+(count?' has-unread':'');el.dataset.friend=f.id;
        el.setAttribute('aria-label',f.name+(count?', '+count+' mensajes nuevos':', abrir conversación'));
        el.innerHTML=`<span class="avatar">${esc(f.name[0])}</span><span class="friend-copy"><strong><span class="friend-display-name">${esc(f.name)}</span>${count?'<span class="friend-unread">'+count+'</span>':''}</strong><small class="${count?'unread-label':f.online?'live':''}">${count?'Mensaje nuevo · abrir chat':esc({playing:'En el juego',room:'En una sala',online:'Disponible',offline:'Desconectado'}[f.activity]||(f.online?'Disponible':'Desconectado'))}</small></span>`;
        el.onclick=()=>openDm(f);el.oncontextmenu=e=>friendContext(e,f);friends.append(el);
    }
    if(!rows.length)friends.innerHTML='<p class="social-hint">Agrega amigos usando su código BTC.</p>';
    if(rows.length>size){const bar=document.createElement('div');for(const [title,d] of [['←',-1],['→',1]]){const b=document.createElement('button');b.textContent=title;b.disabled=d<0?friendPage===0:(friendPage+1)*size>=rows.length;b.onclick=()=>{friendPage+=d;renderFriends();};bar.append(b);}friends.append(bar);}
    $('#inbox-summary').textContent=signals.total?signals.total+' avisos pendientes':'Sin avisos pendientes';
    $('#social-toggle .notification').hidden=!signals.total;
    $('#social-toggle').setAttribute('aria-label',signals.total?'Amigos · '+signals.total+' avisos pendientes':'Mostrar u ocultar amigos');
    $('#friend-code').textContent=state.social?.me?.code?'Copiar '+state.social.me.code:'Mi código de amigo';
    renderSocialNotices(signals);
    const freshAction=signals.actions.find(a=>!seenSocialActions.has(a.actionKind+':'+a.id));
    for(const a of signals.actions)seenSocialActions.add(a.actionKind+':'+a.id);
    if(freshAction){openFriends();toast(freshAction.name+(freshAction.actionKind==='friend'?' te envió una solicitud de amistad.':' te invitó a su sala.'));}
    const fresh=newSocialSignals(state.social?.events,seenSocialMessages).filter(e=>dm.hidden||e.sender!==dmPeer);
    if(fresh.length){const event=fresh[0];clearTimeout(socialNoticeTimer);messageNotice.textContent=event.name+' te envió un mensaje · Abrir chat ↗';messageNotice.hidden=false;messageNotice.onclick=()=>{messageNotice.hidden=true;openDm({id:event.sender,name:event.name});};socialNoticeTimer=setTimeout(()=>messageNotice.hidden=true,7000);}
}

function inviteFromList(){if(!state?.room){toast('Entra primero en una sala.');return;}const rows=(state.social?.friends||[]).filter(f=>f.online);dialog('<h2>Invita a tu sala.</h2><p>Amigos conectados</p><div id="invite-list"></div><footer><button class="secondary" onclick="closeDialog()">Cerrar</button></footer>');for(const f of rows){const b=document.createElement('button');b.className='friend';b.textContent=f.name;b.onclick=async()=>{if(await api('social',{op:'invite',target:f.id})){closeDialog();toast('Invitación enviada.');}};$('#invite-list').append(b);}if(!rows.length)$('#invite-list').textContent='No hay amigos disponibles.';}
async function copyFriendCode(){const code=state?.social?.me?.code;if(!code){toast('Espera a que el perfil social se conecte.');return;}try{await navigator.clipboard.writeText(code);toast('Código copiado.');}catch{dialog('<h2>Tu código BTC</h2><input readonly value="'+esc(code)+'"><footer><button class="secondary" onclick="closeDialog()">Cerrar</button></footer>');}}
function addFriend(){dialog('<h2>Encuentra a tu gente.</h2><p>Introduce el código BTC de tu amigo.</p><form id="friend-form"><label>Código de amigo<input name="code" required placeholder="BTC-…"></label>'+footer('ENVIAR SOLICITUD')+'</form>');$('#friend-form').onsubmit=async e=>{e.preventDefault();if(await api('social',{op:'add',code:e.target.code.value})){closeDialog();toast('Solicitud enviada.');}};}

function profile(){
    const identity=state?.identity||{},linked=identity.challonge;
    dialog(`<span class="eyebrow">${identity.ready?'TU IDENTIDAD BTC':'BIENVENIDO A RISING BATTLE'}</span><h2>${identity.ready?'Tu perfil.':'Elige cómo te conocerán.'}</h2><p>Tu nombre se usa en amigos, salas y combates. Este perfil se guarda en este PC.</p><form id="profile-form"><label>Nombre visible<input name="name" value="${esc(identity.ready?state.profile.name:'')}" placeholder="Tu nombre de jugador" required maxlength="16" ${linked?'disabled':''}></label><small>Máximo 16 bytes UTF-8. Challonge puede usar un nombre abreviado en el juego.</small>${linked?'':'<button type="button" class="secondary" id="profile-avatar" onclick="api(\'avatar\')">Elegir imagen local</button>'}<section id="profile-link"></section><footer>${identity.ready?'<button type="button" class="secondary" onclick="closeDialog()">Cerrar</button>':''}${linked?'':'<button class="primary" type="submit">'+(identity.ready?'GUARDAR PERFIL':'GUARDAR Y CONTINUAR')+'</button>'}</footer></form>`);
    $('#dialog').classList.add('profile-dialog');
    $('#profile-form').onsubmit=async e=>{e.preventDefault();if(await api('profile',{name:e.target.elements.namedItem('name').value})){closeDialog();toast('Perfil local guardado.');}};
    renderProfileLink(true);
}
function renderProfileLink(force=false){
    if(!$('#profile-link')||!$('#dialog').open)return;
    const identity=state?.identity||{},linked=identity.challonge,device=identity.device;
    $('#dialog').classList.toggle('profile-authorizing',!!device);
    if(!force&&!changed('profile-link',identity))return;
    if(linked&&!$('#profile-form input').disabled){profile();return;}
    if(!linked&&$('#profile-form input').disabled){profile();return;}
    $('#profile-link').innerHTML=`<div class="section-line"><span>CHALLONGE · OPCIONAL</span><span>${linked?'VINCULADO':'PERFIL LOCAL'}</span></div>${linked?'<strong>'+esc(linked.username)+'</strong><p>Tu código BTC, amistades, historial y puntos se conservan.</p>':'<p>Usa el nombre y la foto de tu cuenta. No necesitas Challonge para jugar.</p>'}<p id="identity-status">${esc(identity.status||'')}</p>${device?'<div class="identity-code"><strong>'+esc(device.user_code)+'</strong><button type="button" class="primary" onclick="api(\'challonge_open\')">Abrir autorización ↗</button></div>':''}<div class="identity-actions"><button type="button" class="secondary" id="identity-connect" ${identity.busy?'disabled':''}>${linked?'Actualizar desde Challonge':'Vincular Challonge'}</button>${identity.busy||device?'<button type="button" class="text-action" id="identity-cancel">Cancelar</button>':''}${linked?'<button type="button" class="text-action" id="identity-unlink">Desvincular</button>':''}</div>`;
    $('#identity-connect').onclick=()=>api('challonge_connect');
    if($('#identity-cancel'))$('#identity-cancel').onclick=()=>api('challonge_cancel');
    if($('#identity-unlink'))$('#identity-unlink').onclick=()=>api('challonge_unlink');
}
function renderProfileOnboarding(){
    renderProfileLink();
    if(state?.identity&&!state.identity.ready&&!$('#dialog').open&&!duelAlert.open)profile();
}

function showSettings(){dialog('<h2>A tu manera.</h2><p id="runtime-setting">'+esc(state?.runtime||'Selecciona tu instalación')+'</p><div class="settings-actions"><button class="primary" onclick="setupDialog()">Instalar desde mi ISO</button><button class="secondary" onclick="api(\'installation\')">Usar instalación existente</button><button class="secondary" onclick="confirmAction(\'Cambiar la memory instalada\',()=>api(\'memory\'))">Importar memory</button><button class="secondary" onclick="confirmAction(\'Cambiar la ISO competitiva instalada\',()=>api(\'iso\'))">Cambiar ISO</button><button class="secondary" onclick="api(\'logs\')">Abrir registros</button><button class="secondary" onclick="performanceDialog()">Fluidez del juego</button></div><label>Fondo<select id="background-setting"><option value="static">Ilustración estática</option><option value="animated">Animado · opcional</option></select></label><label><input type="checkbox" id="fast-start-setting"> Inicio ágil: omitir logos, intro y copyright</label><label><input type="checkbox" id="close-duel-setting"> Cerrar al terminar el juego abierto por un duelo</label><button class="text-action" onclick="diagnosticsDialog()">Diagnósticos de desync · información ↗</button><p style="margin-top:18px">Motor BTC fijo. El fondo se pausa al ejecutar el juego.</p><footer><button class="secondary" onclick="closeDialog()">Cerrar</button></footer>');$('#fast-start-setting').checked=state?.preferences.fast_start!==false;$('#close-duel-setting').checked=state?.preferences.close_duel_game!==false;$('#fast-start-setting').onchange=e=>api('preferences',{fast_start:e.target.checked});$('#close-duel-setting').onchange=e=>api('preferences',{close_duel_game:e.target.checked});$('#background-setting').value=animated?'animated':'static';$('#background-setting').onchange=e=>{animated=e.target.value==='animated';applyAnimation();};}
function confirmAction(title,action){if($('#dialog').open)closeDialog();dialog('<h2>'+esc(title)+'?</h2><p>Confirma para continuar.</p><footer><button class="secondary" onclick="closeDialog()">Cancelar</button><button class="primary" id="confirm-action">Continuar</button></footer>');$('#confirm-action').onclick=()=>{closeDialog();action();};}
function confirmExit(){confirmAction(state?.ranked?.match&&!state.ranked.match.finished?'Abandonar la ranked y cerrar el cliente':'Cerrar el cliente mientras el juego sigue abierto',()=>api('exit'));$('#dialog-content p').textContent=state?.ranked?.match&&!state.ranked.match.finished?'Abandonar concede la victoria y los puntos al rival.':'Se detendrán los registros y la protección de la memory online.';}
function applyAnimation(){$('#hero-art').style.backgroundImage=animated&&!playing?"linear-gradient(90deg,#080d16f5 0%,#080d16d9 27%,#080d1644 65%),linear-gradient(0deg,#080d16 1%,transparent 55%),url('assets/background.webp')":'';$('#animation-toggle').textContent=playing?'Fondo en pausa · juego abierto':'Fondo animado: '+(animated?'activado':'desactivado');}
function toggleAnimation(){animated=!animated;applyAnimation();}
function launch(){if(state?.update_state==='available'&&!state.admin){confirmAction('Actualizar y reiniciar solo el Loader',()=>api('update'));return;}if(!state?.installed){setupDialog();return;}api('play');}
// Offline FT practice against the CPU (maximum difficulty). Rules apply when the game opens.
function practiceDialog(){if(!state?.installed){setupDialog();return;}if(state?.running){toast('Cierra el juego para iniciar la práctica: sus reglas se aplican al abrirlo.');return;}dialog(`<span class="eyebrow">PRÁCTICA VS CPU</span><h2 style="margin-top:12px">Entrena tu set.</h2><p>La CPU juega siempre en dificultad máxima. En el juego elige Duelo (1 personaje) o Team Battle contra la CPU. El marcador FT, la presentación de cada combate y el GG funcionan igual que online. Los resultados no se guardan.</p><form id="practice-rules"><div class="rule-inputs"><label>Primero a<select name="ft">${[1,2,3,4,5].map(n=>`<option ${n===2?'selected':''}>${n}</option>`).join('')}</select></label><label>Segundos<select name="seconds"><option>180</option><option>240</option><option>360</option><option>480</option></select></label><label>Máximo de personajes<select name="characters">${[1,2,3,4,5].map(n=>`<option ${n===2?'selected':''}>${n}</option>`).join('')}</select></label></div>${footer('INICIAR PRÁCTICA')}</form>`);$('#practice-rules').onsubmit=async e=>{e.preventDefault();const f=new FormData(e.target);if(await api('practice',{ft:Number(f.get('ft')),seconds:Number(f.get('seconds')),characters:Number(f.get('characters'))})){closeDialog();toast('Abriendo el juego en modo práctica contra la CPU.');}};}
{const entry=document.createElement('button');entry.className='text-action practice-entry';entry.id='practice-entry';entry.textContent='Práctica FT contra la CPU ↗';entry.onclick=practiceDialog;$('.launch').after(entry);}
function updates(){newsPage=0;newsVersion=0;dialog('<h2>Novedades del Loader.</h2><p>Instalado: '+esc(state?.version||'')+' · decomp BTC fijo</p><label>Publicación<select id="news-version"></select></label><p id="news-status" style="margin-top:15px"></p><div id="news-notes" class="news-notes"></div><div style="display:flex;justify-content:space-between"><button class="text-action" onclick="newsMove(-1)">←</button><span id="news-count"></span><button class="text-action" onclick="newsMove(1)">→</button></div><footer><button class="secondary" onclick="api(\'check_updates\')">Buscar</button><button class="secondary" onclick="api(\'release_page\')">GitHub ↗</button><button class="primary" id="install-update" onclick="confirmAction(\'Actualizar y reiniciar solo el Loader\',()=>api(\'update\'))">Actualizar</button></footer>');signatures.news=null;renderNews();}
function newsRows(){return [{tag:state.version,name:'Esta versión · '+state.version,notes:state.highlights},...(state.releases||[])];}
function notePages(text){const parts=[];text=String(text||'Sin notas de cambios.');while(text.length){let end=Math.min(640,text.length);if(end<text.length){const split=text.lastIndexOf('\n',end);if(split>320)end=split;}parts.push(text.slice(0,end).trim());text=text.slice(end).trim();}return parts.length?parts:['Sin notas de cambios.'];}
function newsMove(delta){newsPage=Math.max(0,newsPage+delta);renderNews();}
function renderNews(){if(!$('#news-notes'))return;const rows=newsRows();if(changed('news',rows)){const select=$('#news-version');select.replaceChildren();rows.forEach((r,i)=>{const opt=document.createElement('option');opt.value=i;opt.textContent=r.name;select.append(opt);});newsVersion=Math.min(newsVersion,rows.length-1);select.value=newsVersion;select.onchange=e=>{newsVersion=Number(e.target.value);newsPage=0;renderNews();};}const pages=notePages(rows[newsVersion]?.notes);newsPage=Math.min(newsPage,pages.length-1);$('#news-notes').textContent=pages[newsPage];$('#news-count').textContent=(newsPage+1)+' / '+pages.length;$('#news-status').textContent=state.checking?'Consultando GitHub…':state.release_error?'No se pudo consultar GitHub. Puedes reintentar y seguir jugando.':({available:'Hay una actualización del Loader disponible.',current:'Estás al día.',missing_asset:'La publicación aún no incluye el paquete del Loader.'}[state.update_state]||'Consulta las notas de esta versión.');$('#install-update').disabled=state.admin||state.busy||state.running||state.checking||state.update_state!=='available';}
function renderState(){renderAdmin();renderSetup();playing=state.running;$('#game-state').textContent=state.busy?state.status:playing?(state.practice?'Práctica FT'+state.practice.ft+' contra la CPU · dificultad máxima':'Juego abierto · fondo en pausa'):state.installed?'Competitive Edition · lista para jugar':'Instala BTC desde tu ISO para empezar';$('.launch>.primary').disabled=state.busy||playing;$('#practice-entry').disabled=state.busy||playing;$('.launch>.primary').textContent=state.update_state==='available'&&!state.admin?(state.update_download?.phase==='downloading'?'DESCARGANDO LOADER…':'ACTUALIZAR LOADER ↗'):playing?'JUEGO ABIERTO':state.installed?'JUGAR ↗':'INSTALAR BTC ↗';$('#client-status').textContent=current==='ranked'&&!state.busy?(state.ranked_error||state.ranked_status):state.status;$('.version').textContent='RISING BATTLE · '+state.version;$('.profile-row h3').textContent=state.profile.name;$('.profile-row small').lastChild.textContent=playing?'En el juego':state.social_status;for(const el of document.querySelectorAll('.right-tools>.avatar,.profile-row>.avatar')){el.textContent=state.avatar?'':state.profile.name[0];el.style.backgroundImage=state.avatar?'url("'+state.avatar+'")':'';el.style.backgroundSize='cover';el.style.backgroundPosition='center';}$('#update-summary').textContent=state.update_state==='available'?'Nueva actualización disponible ↗':'Novedades y actualizaciones ↗';if(changed('background',[animated,playing]))applyAnimation();if(changed('rooms',state.rooms))renderRooms();if(changed('friends',[state.social?.friends,state.social?.incoming,state.social?.events]))renderFriends();const r=state.room;const key=r?String(r.room_code||r.title):null;if(key!==lastRoom){const previousRoom=lastRoom;lastRoom=key;if(r)showView('lobby');else if(['lobby','duel'].includes(current))showView(state.last_duel?.room_code===previousRoom?'duel':state.ranked?.match?.finished?'ranked':'rooms');}if(r)renderLobby();if(current==='duel'&&changed('combat',[state.duel_view,playing,state.rematch_pending,state.busy,state.avatar]))renderCombat();const resultId=state.last_duel?.combat?.id;if(resultId&&resultId!==lastDuelResult){lastDuelResult=resultId;showView('duel');renderCombat();}const convo=state.conversation;if(!dm.hidden&&convo?.target===dmPeer&&changed('conversation',convo)){$('#dm-stream').replaceChildren();for(const m of convo.messages)chatMessage($('#dm-stream'),m.sender===state.social?.me?.id?'Tú':$('#dm-name').textContent,m.text);$('#dm-stream').scrollTop=$('#dm-stream').scrollHeight;}renderNews();renderRanked();renderRankedRecovery();renderRoomRecovery();duelAlerts.update(state);renderProfileOnboarding();}
let polling=false;
async function poll(){if(polling)return;polling=true;try{state=await window.pywebview.api.state();if(!diagnosticNoticeShown&&state.diagnostics?.enabled){diagnosticNoticeShown=true;toast('Diagnósticos de desync obligatorios: envío automático de datos técnicos a BTC. Consulta los detalles en Ajustes.');}renderState();}catch(e){window.btcRenderErrors.push(String(e));$('#client-status').textContent='Reconectando con el Loader…';}finally{polling=false;if(!window.btcClosing)setTimeout(poll,document.hidden?1800:650);}}
document.addEventListener('click',e=>{if(!e.target.closest('[data-friend]')&&!e.target.closest('#context'))$('#context').hidden=true;if(!e.target.closest('#profile-menu')&&!e.target.closest('#profile-toggle'))$('#profile-menu').hidden=true;});
document.addEventListener('keydown',e=>{if(e.key==='Escape'){$('#context').hidden=true;$('#profile-menu').hidden=true;}});
window.addEventListener('resize',()=>{if(innerWidth<=1000){$('#social').hidden=true;$('#social-toggle').setAttribute('aria-expanded','false');}if(state){renderRooms();renderFriends();if(state.room)renderLobby();if(current==='duel')renderCombat();}});
window.addEventListener('pywebviewready',()=>{poll();api('rooms');});
window.btcReady=true;

let rankedPage=0;
screen('ranked',`<span class="eyebrow">BETA COMPETITIVA / BTC</span><div class="view-heading"><div><h1>Cada set cuenta.</h1><p>FT2 · 360 segundos · máximo 2 personajes. Selección dentro del juego.</p></div><button class="secondary" onclick="api('ranked_refresh')">Actualizar</button></div><div class="ranked-layout"><div class="ranked-overview"><span class="eyebrow" id="rank-tier">CLASIFICACIÓN PROVISIONAL</span><div class="ranked-points" id="rank-points">—</div><p class="muted" id="rank-record">Conectando tu perfil BTC…</p><div class="ranked-state" id="rank-state">Preparando la beta.</div><div id="rank-match" class="ranked-match" hidden></div><div class="ranked-actions"><button class="primary" id="rank-queue" onclick="api('ranked_queue')">BUSCAR RANKED ↗</button><button class="secondary" id="rank-cancel" onclick="api('ranked_cancel')" hidden>Cancelar búsqueda</button><button class="secondary" id="rank-forfeit" onclick="rankedForfeit()" hidden>Abandonar set</button></div><p class="ranked-hint">Salir voluntariamente o cerrar el juego durante el set cuenta como derrota. Una desconexión de un solo jugador tiene 45 segundos de margen. Los casos ambiguos no otorgan puntos.</p><button class="text-action" onclick="rankedHistory()">Ver historial ranked ↗</button></div><div class="ranked-ladder"><div class="section-line"><span>CLASIFICACIÓN DE LA BETA</span><span id="rank-season">BTC / PRUEBAS</span></div><div id="rank-leaderboard"></div><div class="rank-pagination"><button class="text-action" onclick="rankedPage=Math.max(0,rankedPage-1);renderRanked()">←</button><span id="rank-page-count"></span><button class="text-action" onclick="rankedPage++;renderRanked()">→</button></div><p class="ranked-hint">Puntuación provisional del perfil BTC de este PC. Esta temporada de prueba podrá reiniciarse antes de la clasificación oficial.</p></div></div>`);
function rankedForfeit(){confirmAction('Abandonar este set ranked',()=>api('ranked_forfeit'));$('#dialog-content p').textContent='El rival recibirá la victoria y los puntos. Se cerrará el duelo y se aplicará una espera antes de buscar otra ranked.';}
function rankedHistory(){const rows=state?.ranked?.history||[];dialog('<h2>Tus sets ranked.</h2><p>Resultados guardados por el servidor de la beta.</p><div id="rank-history" style="max-height:48vh;overflow:auto"></div><footer><button class="secondary" onclick="closeDialog()">Cerrar</button></footer>');if(!rows.length)$('#rank-history').innerHTML='<p>Aún no hay sets terminados.</p>';for(const r of rows){const row=document.createElement('div');row.className='notification-item';row.innerHTML='<h3>'+r.names.map(esc).join(' vs ')+'</h3><p>'+esc(r.reason)+' · '+(r.delta>0?'+':'')+r.delta+' puntos'+(r.fairplay_delta?' · +'+r.fairplay_delta+' juego limpio':'')+' · '+esc(new Date(r.finished).toLocaleDateString())+'</p>';$('#rank-history').append(row);}}
function renderRanked(){if(!state)return;const r=state.ranked,match=r?.match,active=!!match&&!match.finished,queued=!!r?.queued,blocked=!!r&&Date.now()<r.me.blocked_until;
$('#rank-points').textContent=r?r.me.rating:'—';$('#rank-tier').textContent=r?r.me.tier+' / RANKED BETA':'CLASIFICACIÓN PROVISIONAL';$('#rank-record').textContent=r?r.me.wins+' victorias · '+r.me.losses+' derrotas · '+r.me.played+' sets · juego limpio '+(r.me.fairplay_points||0):state.ranked_status;
$('#rank-state').textContent=state.busy?state.status:state.ranked_error?state.ranked_error:queued?'Buscando un rival compatible…':active?(match.confirming_fault?'Confirmando el desync con el rival…':match.phase==='playing'?'Set en curso · continúa en el juego.':'Rival encontrado. Preparando la selección de personajes…'):blocked?'Espera '+Math.ceil((r.me.blocked_until-Date.now())/1000)+' s por el abandono anterior.':r?(state.ranked_rules_ready?state.ranked_status:'El formato FT2 / 360 s / 2 personajes está pendiente de activación en el servicio.'):state.ranked_status;
$('#rank-queue').hidden=active||queued;$('#rank-queue').disabled=state.busy||!!state.room||!state.social||!r||blocked||!state.ranked_rules_ready;$('#rank-cancel').hidden=!queued;$('#rank-forfeit').hidden=!active||match?.phase==='recovering';
const box=$('#rank-match');box.hidden=!match||queued;if(match){const result=match.finished?(match.winner===null?'SET SIN PUNTOS':match.winner===r.me.id?'GG · VICTORIA':'GG · DERROTA'):'TU PRÓXIMO SET';box.innerHTML='<span class="eyebrow">'+result+'</span><h3>'+match.names.map(esc).join(' <span class="muted">vs</span> ')+'</h3>'+(match.finished?'<p>'+esc(match.reason)+' · <strong>'+(match.delta>0?'+':'')+match.delta+' puntos</strong></p>':'<p>FT2 · 360 s · 2 personajes</p>');}
const rows=r?.leaderboard||[],size=innerHeight<760?4:6;rankedPage=Math.min(rankedPage,Math.max(0,Math.ceil(rows.length/size)-1));$('#rank-page-count').textContent=(rankedPage+1)+' / '+Math.max(1,Math.ceil(rows.length/size));$('#rank-season').textContent=r?.season||'BTC / PRUEBAS';if(changed('ladder',[rows,rankedPage,size])){const list=$('#rank-leaderboard');list.replaceChildren();for(const [offset,p] of rows.slice(rankedPage*size,(rankedPage+1)*size).entries()){const el=document.createElement('div');el.className='rank-entry';el.innerHTML='<span class="muted">'+(rankedPage*size+offset+1).toString().padStart(2,'0')+'</span><span>'+esc(p.name)+'<small>'+esc(p.tier)+' · '+p.played+' sets</small></span><strong>'+p.rating+'</strong>';list.append(el);}if(!rows.length)list.innerHTML='<p class="room-empty">La clasificación aparecerá al conectar el servicio ranked.</p>';}if(active&&match.phase==='recovering'){box.append(recoveryControls(match));}}

// First installation uses only the bundled, reviewed engine and the user's files.
function setupDialog(){
    dialog(`<span class="eyebrow">PRIMERA INSTALACIÓN</span><h2>Prepara tu BTC.</h2><p>Motor 0.1.38.1 incluido. Selecciona tus archivos; no se descarga el decomp.</p><div class="setup-files">${[['destination','Carpeta de instalación','Elegir carpeta'],['iso','ISO competitiva','Elegir ISO'],['memory','Memory PS2 · opcional para offline','Elegir memory']].map(([id,label,button])=>`<div class="setup-file"><div><strong>${label}</strong><span id="setup-${id}" class="setup-path"></span></div><button class="secondary setup-pick" onclick="api('setup_choose',{field:'${id}'})">${button}</button></div>`).join('')}</div><button id="setup-clear-memory" class="text-action" onclick="api('setup_clear_memory')">Continuar sin memory</button><p class="setup-note">Se creará una carpeta nueva CompetitiveRuntime. No se reemplaza ninguna instalación. La memory competitiva será necesaria para ranked y debe coincidir entre jugadores.</p><div class="setup-progress" aria-live="polite"><strong id="setup-step"></strong><p id="setup-message"></p><p id="setup-error" class="setup-error"></p></div><footer><button class="secondary" id="setup-close" onclick="closeDialog()">Cerrar</button><button class="primary" id="setup-start" onclick="api('setup_start')">INSTALAR BTC</button><button class="primary" id="setup-play" hidden onclick="closeDialog();launch()">JUGAR ↗</button></footer>`);
    $('#dialog').classList.add('setup-dialog');renderSetup();
}
function renderSetup(){
    if(!$('#setup-start')||!state?.setup)return;
    const v=state.setup,installing=v.phase==='installing',done=v.phase==='complete';
    for(const field of ['destination','iso','memory']){const el=$('#setup-'+field);el.textContent=v[field]||(field==='memory'?'Puedes importarla después desde Ajustes.':'Sin seleccionar');el.title=v[field]||'';}
    document.querySelectorAll('.setup-pick').forEach(b=>b.disabled=state.busy||state.running);
    $('#setup-clear-memory').hidden=!v.memory||done;$('#setup-clear-memory').disabled=state.busy;
    $('#setup-close').disabled=installing||state.busy;
    $('#setup-start').hidden=done;$('#setup-start').disabled=state.busy||state.running||!v.iso;
    $('#setup-play').hidden=!done;
    $('#setup-step').textContent=({engine:'1 / 6 · Motor incluido',extract:'2 / 6 · Datos competitivos',intro:'3 / 6 · Intro compatible',memory:'4 / 6 · Memory',validate:'5 / 6 · Verificación',publish:'6 / 6 · Guardando',complete:'BTC listo para jugar'})[v.step]||'Elige tus archivos para comenzar';
    $('#setup-message').textContent=v.message||'La preparación puede tardar varios minutos.';
    $('#setup-error').textContent=v.error||'';
}

function performanceDialog(){
    dialog('<span class="eyebrow">RENDIMIENTO DEL JUEGO</span><h2>Fluidez.</h2><p>Los cambios se aplican al volver a abrir el juego.</p><label><input type="checkbox" id="art-performance"> Filtro rápido de texturas de idiomas</label><p>Reduce comprobaciones de imágenes cuando se usa arte de idiomas europeos. Conserva la comprobación completa de las coincidencias.</p><label><input type="checkbox" id="timer-performance"> Temporización precisa de Windows · opcional</label><p>Alternativa de temporizador. Puede mejorar o empeorar la regularidad según el equipo; viene desactivada. Si notas más tirones, desactívala.</p><footer><button class="secondary" onclick="closeDialog()">Cerrar</button></footer>');
    $('#art-performance').checked=state?.preferences.fast_menu_art!==false;
    $('#timer-performance').checked=state?.preferences.precise_timing===true;
    $('#art-performance').onchange=e=>api('preferences',{fast_menu_art:e.target.checked});
    $('#timer-performance').onchange=e=>api('preferences',{precise_timing:e.target.checked});
}

// Required diagnostics notice is visible once per client session.
let diagnosticNoticeShown=false;

function diagnosticsDialog(){
 dialog('<span class="eyebrow">SOPORTE BTC</span><h2>Diagnósticos de desync.</h2><p id="diagnostics-setting"><strong>Envío automático obligatorio</strong></p><p>Para investigar los fallos de las partidas, cuando el motor confirma un desync se envía al equipo BTC un informe técnico: jugadores, personajes, trajes, escenario, acciones registradas, versiones, huellas de datos, reglas y estado de red. Esta función no se puede desactivar desde el cliente.</p><p>No envía chats, ISO, memory, credenciales ni rutas personales. Retención del servicio: 14 días. Si falla la conexión, el cliente reintenta el envío en segundo plano.</p><p id="diagnostics-status"></p><button class="text-action" id="diagnostics-history">Enviar diagnósticos anteriores ↗</button><footer><button class="secondary" onclick="showSettings()">Volver a Ajustes</button><button class="primary" onclick="closeDialog()">Listo</button></footer>');
 $('#diagnostics-history').onclick=()=>confirmAction('Enviar resúmenes técnicos de los registros anteriores a BTC. Sin archivos completos ni chats.',()=>api('diagnostics_history'));
 $('#diagnostics-status').textContent=state?.diagnostics?.status||'';
}

// Ranked desync recovery reuses the approved dialog/button styles.
let lastRankedRecoveryPrompt='';
function recoveryChoice(accept,scope='ranked'){closeDialog();if(scope==='room')api('room_recovery',{accept,battle_id:state.room?.combat?.id});else api('ranked_recovery',{accept});}
function recoveryControls(match,scope='ranked'){
 const area=document.createElement('div'),score=match.recovery?.score||[0,0];
 const p=document.createElement('p');p.textContent='Desync confirmado · marcador conservado '+score.join(' : ')+'. La pelea interrumpida no suma un punto.';area.append(p);
 const a=document.createElement('button');a.className='primary';a.textContent=match.recovery?.accepted?'Aceptado · esperando al rival':'Continuar '+score.join(' : ');a.disabled=state.busy||!!match.recovery?.accepted;a.onclick=()=>recoveryChoice(true,scope);
 const b=document.createElement('button');b.className='secondary';b.textContent=scope==='room'?'Cancelar continuación':'Salir sin puntos';b.disabled=state.busy;b.onclick=()=>recoveryChoice(false,scope);area.append(a,b);return area;
}
function recoveryRewardText(){return state?.ranked?.features?.recovery_loser_rating===6?'Al completar el FT: el ganador recibe Elo normal y +10 de juego limpio por separado. El perdedor no pierde Elo y recibe +6 puntos de ranked. Se aplica una sola vez; abandonar no concede esta protección.':'Al completar el FT: Elo normal y bono de juego limpio, +10 al ganador y +3 al perdedor, una sola vez.';}
function renderRankedRecovery(){
 const match=state?.ranked?.match;
 if(!match||match.finished||match.phase!=='recovering'){if($('#ranked-recovery-controls')&&$('#dialog').open)closeDialog();return;}
 const existing=$('#ranked-recovery-controls');if(existing){const buttons=existing.querySelectorAll('button');if(buttons.length){buttons[0].disabled=state.busy||!!match.recovery?.accepted;buttons[1].disabled=state.busy;}}
 const key=match.id+':'+(match.attempt||0);
 if(key===lastRankedRecoveryPrompt||state.busy||$('#dialog').open)return;
 lastRankedRecoveryPrompt=key;
 dialog('<span class="eyebrow">RANKED / DESYNC</span><h2>Continuar el FT.</h2><p>Ambos jugadores deben aceptar. Se abrirá una sesión nueva con el último marcador confirmado por ambos. Si alguien rechaza o la solicitud caduca, el set termina sin puntos.</p><div id="ranked-recovery-controls"></div><p>'+esc(recoveryRewardText())+'</p>');
 $('#ranked-recovery-controls').append(recoveryControls(match));
}

function renderAdmin(){
 const enabled=state.admin===true;
 document.querySelector('.preview b').textContent=enabled?'ADMIN PRIVADO':'BETA PÚBLICA';
 let button=document.querySelector('#admin-reports-nav');
 if(enabled&&!button){
  button=document.createElement('button');button.id='admin-reports-nav';button.dataset.view='reports';button.textContent='REPORTES';button.onclick=()=>showView('reports');document.querySelector('nav').append(button);
  const section=document.createElement('section');section.className='view';section.id='reports';
  section.innerHTML='<span class="eyebrow">ADMINISTRACIÓN PRIVADA</span><h1>Reportes de combate.</h1><p class="muted">Desync Match · Jugador 1 / Jugador 2</p><p>Compara personajes, trajes, escenario y habilidades registradas en ambos equipos. Una acción cercana al fallo no confirma su causa.</p><div class="launch"><button class="primary" onclick="api(\'admin_reports\')">ABRIR PANEL PROTEGIDO ↗</button></div><p class="muted">El panel se abre en una ventana de esta aplicación y requiere tu acceso de administrador. No incluye credenciales.</p>';
  document.querySelector('main').append(section);
 }
 if(button)button.hidden=!enabled;
 if(!enabled&&current==='reports')showView('home');
}

// Room recovery is separate from ranked: no rating, bonuses or room departure.
let lastRoomRecoveryPrompt='';
function renderRoomRecovery(){
 const room=state?.room,combat=room?.combat,rec=combat?.recovery,old=$('#room-recovery-inline');
 if(!rec){old?.remove();if($('#room-recovery-dialog')&&$('#dialog').open)closeDialog();return;}
 if(!old){const area=document.createElement('div');area.id='room-recovery-inline';$('#incoming-duel').append(area);}
 const area=$('#room-recovery-inline');area.replaceChildren();
 if(![1,2].includes(combat.role)){area.textContent='Desync: los luchadores están decidiendo si continúan el FT.';return;}
 area.append(recoveryControls(combat,'room'));const activeDialog=$('#room-recovery-dialog');if(activeDialog)activeDialog.replaceChildren(recoveryControls(combat,'room'));
 const key=combat.id+':'+(combat.recovery_attempt||0);
 if(key===lastRoomRecoveryPrompt||state.busy||$('#dialog').open)return;
 lastRoomRecoveryPrompt=key;showView('lobby');
 dialog('<span class="eyebrow">SALA / DESYNC</span><h2>Continuar el FT de la sala.</h2><p>Ambos luchadores deben aceptar en 120 segundos. Se conserva el marcador confirmado y se vuelve a selección de personajes con una conexión nueva. La sala y el chat siguen abiertos. No se conceden puntos ranked.</p><div id="room-recovery-dialog"></div>');
 $('#room-recovery-dialog').append(recoveryControls(combat,'room'));
}

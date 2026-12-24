const $=s=>document.querySelector(s),T=THREE;
const GUNS=[{n:'Volt Rifle',mag:30,dmg:30,gap:110,len:1,c:0x2d8cff},{n:'Pulse SMG',mag:45,dmg:20,gap:70,len:.65,c:0x35e0a1},{n:'Nova Lancer',mag:6,dmg:140,gap:800,len:1.4,c:0xffa33d}];
const MODES={solo:1,'2v2':4,'3v3':6},COL={blue:0x2d9cff,red:0xff3b4a};
let gun=0,mode='solo',peer,conns=[],host,hostConn,me='host',players={},score={blue:0,red:0},running=false,ammo,last=0,firing=false,aiming=false,reloading=false,end=0;
const R=new T.WebGLRenderer({canvas:$('#gl'),alpha:true,antialias:true});R.setPixelRatio(Math.min(devicePixelRatio,2));R.autoClear=false;
const world=new T.Scene(),cam=new T.PerspectiveCamera(65,1,.1,100),gs=new T.Scene(),gc=new T.PerspectiveCamera(50,1,.05,20);
for(const s of[world,gs]){s.add(new T.HemisphereLight(0xcfe8ff,0x223355,1.1));const d=new T.DirectionalLight(0xffffff,1);d.position.set(2,4,3);s.add(d)}
function resize(){R.setSize(innerWidth,innerHeight,false);for(const c of[cam,gc]){c.aspect=innerWidth/innerHeight;c.updateProjectionMatrix()}}
addEventListener('resize',resize);resize();

const mat=(color,m=.85,r=.3,e=0)=>new T.MeshStandardMaterial({color,metalness:m,roughness:r,emissive:e});
function makeGun(g){const o=new T.Group(),steel=mat(0x78828f),dark=mat(0x222831,.6,.5),glow=mat(g.c,.3,.3,g.c);
 const add=(geo,m,x,y,z,rx=0)=>{const p=new T.Mesh(geo,m);p.position.set(x,y,z);p.rotation.x=rx;o.add(p)};
 const box=(w,h,d)=>new T.BoxGeometry(w,h,d),cyl=(r,l)=>new T.CylinderGeometry(r,r,l,20);
 add(box(.14,.17,.6),steel,0,0,0);add(box(.1,.05,.55),dark,0,.11,0);
 add(cyl(.035,.7*g.len),dark,0,.03,-.3-.35*g.len,Math.PI/2);
 add(box(.11,.11,.35*g.len),dark,0,-.01,-.45);
 for(let i=0;i<4;i++)add(cyl(.055,.025),steel,0,.03,-.55-i*.11*g.len,Math.PI/2);
 add(box(.145,.025,.4),glow,0,.02,0);add(box(.09,.3,.13),dark,0,-.22,-.12,.3);
 add(box(.09,.24,.11),dark,0,-.18,.2,-.35);add(box(.11,.14,.25),steel,0,-.02,.42);
 add(cyl(.05,.22),dark,0,.19,0,Math.PI/2);add(cyl(.04,.01),glow,0,.19,.115,Math.PI/2);return o}
let view=makeGun(GUNS[0]);gs.add(view);
function setGun(){gs.remove(view);view=makeGun(GUNS[gun]);gs.add(view)}

function drone(team){const o=new T.Group(),b=mat(0x39414d),g=mat(COL[team],.3,.4,COL[team]);
 o.add(new T.Mesh(new T.SphereGeometry(.45,20,14),b),new T.Mesh(new T.TorusGeometry(.6,.08,8,32),g));
 for(const x of[-.8,.8]){const w=new T.Mesh(new T.BoxGeometry(.5,.08,.25),b);w.position.x=x;o.add(w)}
 world.add(o);return o}

function choices(el,items,cur,set){const d=$(el);d.innerHTML='';items.forEach(([k,label])=>{const b=document.createElement('button');b.textContent=label;b.className=k===cur?'on':'';b.onclick=()=>{set(k);ui()};d.append(b)})}
function ui(){choices('#weapons',GUNS.map((g,i)=>[i,g.n]),gun,k=>{gun=k;setGun()});
 choices('#modes',[['solo','Solo drones'],['2v2','2v2'],['3v3','3v3']],mode,k=>mode=k);$('#play').textContent=mode==='solo'?'Play':'Create private room'}
ui();
const say=t=>$('#msg').textContent=t;

// Orientation: gyroscope, with drag-to-look fallback
let ori=null,yaw=0,pitch=0,offset=0;
const qz=new T.Quaternion(),q1=new T.Quaternion(-Math.SQRT1_2,0,0,Math.SQRT1_2),Z=new T.Vector3(0,0,1),Y=new T.Vector3(0,1,0),E=new T.Euler();
function deviceQ(){const r=Math.PI/180,q=new T.Quaternion().setFromEuler(E.set(ori.beta*r,ori.alpha*r,-ori.gamma*r,'YXZ'));
 return q.multiply(q1).multiply(qz.setFromAxisAngle(Z,-(screen.orientation?.angle??window.orientation??0)*r))}
addEventListener('deviceorientation',e=>{if(e.alpha!=null)ori=e});
let drag;$('#hud').addEventListener('pointerdown',e=>{if(e.target.id==='hud')drag=e});
addEventListener('pointermove',e=>{if(drag&&e.pointerId===drag.pointerId){yaw+=(e.clientX-drag.clientX)*.005;pitch=Math.max(-1.2,Math.min(1.2,pitch+(e.clientY-drag.clientY)*.005));drag=e}});
addEventListener('pointerup',e=>{if(drag&&e.pointerId===drag.pointerId)drag=null});
// Sound is synthesised, so no audio files are needed
let ac,lastHp=500;
const buzz=p=>navigator.vibrate?.(p);
function tone(f,to,dur,type='square',vol=.15,delay=0){if(!ac)return;const t=ac.currentTime+delay,o=ac.createOscillator(),g=ac.createGain();
 o.type=type;o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(to,t+dur);
 g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.001,t+dur);o.connect(g).connect(ac.destination);o.start(t);o.stop(t+dur)}
const SFX={shot:()=>{const[f,d]=[[520,.1],[780,.06],[240,.4]][gun];tone(f,60,d,'sawtooth',.2)},
 hit:()=>tone(1500,900,.07),hurt:()=>tone(160,50,.25,'sawtooth',.3),empty:()=>tone(200,150,.04),
 reload:()=>{tone(300,500,.08);tone(500,900,.1,'square',.15,1.35)},
 end:()=>[440,554,659].forEach((f,i)=>tone(f,f,.25,'triangle',.2,i*.18))};
document.addEventListener('click',e=>{if(e.target.closest('#menu button')){ac||=new(window.AudioContext||window.webkitAudioContext)();ac.resume();tone(660,880,.05,'sine',.1)}},true);
async function sensors(){try{await window.DeviceOrientationEvent?.requestPermission?.()}catch{}
 try{$('#cam').srcObject=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}},audio:false})}catch{say('Camera unavailable. Open over https and allow access.')}}

// Networking: the room creator is the authority
const send=m=>host?conns.forEach(c=>c.open&&c.send(m)):hostConn?.open&&hostConn.send(m);
const newPlayer=(name,team)=>({name,team,hp:500,x:(Math.random()-.5)*6,z:team==='blue'?8:-8,y:0});
const pickTeam=()=>{const n=t=>Object.values(players).filter(p=>p.team===t).length;return n('blue')<=n('red')?'blue':'red'};
function lobby(){$('#pick').hidden=true;$('#lobby').hidden=false;$('#start').hidden=!host;
 $('#roster').innerHTML='';for(const p of Object.values(players)){const li=document.createElement('li');li.className=p.team;li.textContent=p.team.toUpperCase()+': '+p.name;$('#roster').append(li)}}
const myName=()=>$('#name').value.trim()||'Player';
function sync(){send({t:'lobby',players,mode});lobby()}
function createRoom(){const code=Array.from({length:5},()=>'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[Math.random()*31|0]).join('');
 host=true;me='host';players={host:newPlayer(myName(),'blue')};say('Creating room…');
 peer=new Peer('prismstrike-'+code);peer.on('error',e=>say('Connection error: '+e.type));
 peer.on('open',()=>{say('Share this code with friends.');$('#room').textContent=`Room ${code} (${mode})`;lobby()});
 peer.on('connection',c=>{c.on('open',()=>{if(running||conns.length+1>=MODES[mode]){c.send({t:'full'});return}
   conns.push(c);players[c.peer]=newPlayer(String(c.metadata||'Player').slice(0,10),pickTeam());sync()});
  c.on('data',m=>{const p=players[c.peer];if(!p)return;if(m.t==='pos'){p.x=m.x;p.z=m.z}if(m.t==='hit')damage(c.peer,m.id,m.g)});
  c.on('close',()=>{if(!players[c.peer])return;conns=conns.filter(x=>x!==c);delete players[c.peer];if(!running)sync()})})}
function join(){const code=$('#code').value.trim().toUpperCase();if(code.length!==5)return say('Enter the 5-character room code.');
 sensors();host=false;say('Joining…');peer=new Peer();peer.on('error',()=>say('Room not found or network blocked.'));
 peer.on('open',id=>{me=id;hostConn=peer.connect('prismstrike-'+code,{metadata:myName()});
  hostConn.on('data',m=>{if(m.t==='full')return say('Room is full or already playing.');
   if(m.t==='lobby'){players=m.players;mode=m.mode;$('#room').textContent=`Room ${code} (${mode})`;say('Waiting for the host.');lobby()}
   if(m.t==='start'){players=m.players;begin()}
   if(m.t==='state'){const mine=players[me];for(const id in m.players){const p=m.players[id];if(id===me&&mine&&mine.hp>0){p.x=mine.x;p.z=mine.z}}players=m.players;score=m.score;end=Date.now()+m.left}
   if(m.t==='over')finish(m.score)});
  hostConn.on('close',()=>{if(hostConn)quit('The host left the match.')})})}
function damage(from,to,g){const a=players[from],b=players[to];if(!running||!a||!b||!GUNS[g]||a.hp<=0||b.hp<=0||(mode!=='solo'&&a.team===b.team))return;
 b.hp-=GUNS[g].dmg;if(b.hp<=0){b.hp=0;score[a.team]++;if(b.bot){delete players[to];setTimeout(addBot,1500)}else setTimeout(()=>{if(players[to]===b)Object.assign(b,newPlayer(b.name,b.team))},4000)}}
let bots=0;function addBot(){if(!running||mode!=='solo')return;const a=Math.random()*6.28;players['bot'+bots++]={name:'Drone',team:'red',hp:90,bot:true,x:Math.sin(a)*9,z:Math.cos(a)*9,y:Math.random()*2,a}}

const meshes={};
function begin(){running=true;score={blue:0,red:0};ammo=GUNS[gun].mag;reloading=false;end=Date.now()+180000;yaw=pitch=0;lastHp=500;
 offset=(players[me].team==='red'?Math.PI:0)-(ori?new T.Euler().setFromQuaternion(deviceQ(),'YXZ').y:0);
 $('#menu').hidden=true;$('#hud').hidden=false}
function finish(s){SFX.end();buzz([100,60,100]);quit(s.blue===s.red?`Draw ${s.blue}-${s.red}`:`${s.blue>s.red?'Blue':'Red'} wins. Blue ${s.blue}, Red ${s.red}`)}
function quit(text=''){running=false;firing=false;hostConn=null;conns=[];peer?.destroy();peer=null;players={};
 for(const id in meshes){world.remove(meshes[id]);delete meshes[id]}
 $('#marks').innerHTML='';$('#menu').hidden=false;$('#hud').hidden=true;$('#pick').hidden=false;$('#lobby').hidden=true;say(text)}
$('#play').onclick=async()=>{await sensors();if(mode!=='solo')return createRoom();host=true;me='host';players={host:newPlayer(myName(),'blue')};players.host.z=0;begin();for(let i=0;i<3;i++)addBot()};
$('#join').onclick=join;$('#leave').onclick=()=>quit();$('#quit').onclick=()=>quit();
$('#start').onclick=()=>{const t=Object.values(players).map(p=>p.team);if(!t.includes('red'))return say('Wait for at least one Red player.');send({t:'start',players});begin()};

function reload(){if(reloading||ammo===GUNS[gun].mag)return;reloading=true;SFX.reload();buzz(40);setTimeout(()=>{ammo=GUNS[gun].mag;reloading=false},1500)}
function shoot(now){const g=GUNS[gun],p=players[me];if(reloading||!p||p.hp<=0||now-last<g.gap)return;if(!ammo){SFX.empty();return reload()}
 last=now;ammo--;view.position.z+=.08;SFX.shot();buzz([15,40,70][gun]);
 const ray=new T.Raycaster();ray.setFromCamera({x:0,y:0},cam);let best,dist=99;
 for(const id in meshes){if(players[id]?.team===p.team||players[id]?.hp<=0)continue;const h=ray.intersectObject(meshes[id],true)[0]
   ||(ray.ray.distanceToPoint(meshes[id].position)<.7&&{distance:cam.position.distanceTo(meshes[id].position)});if(h&&h.distance<dist){best=id;dist=h.distance}}
 if(best){host?damage(me,best,gun):send({t:'hit',id:best,g:gun});SFX.hit();const n=document.createElement('div');n.className='dmg';n.textContent='-'+g.dmg;$('#hud').append(n);setTimeout(()=>n.remove(),600);$('#cross').style.color='#ff3b4a';setTimeout(()=>$('#cross').style.color='',100)}}
const hold=(el,on,off)=>{$(el).onpointerdown=e=>{e.currentTarget.setPointerCapture(e.pointerId);on()};$(el).onpointerup=$(el).onpointercancel=off};
hold('#fire',()=>firing=true,()=>firing=false);$('#aim').onclick=()=>aiming=!aiming;$('#reload').onclick=reload;
let joy={x:0,y:0};const st=$('#stick');
function move(e){const r=st.getBoundingClientRect();let x=(e.clientX-r.left-55)/45,y=(e.clientY-r.top-55)/45,l=Math.max(1,Math.hypot(x,y));joy={x:x/l,y:y/l};st.firstChild.style.transform=`translate(${joy.x*34}px,${joy.y*34}px)`}
st.onpointerdown=e=>{st.setPointerCapture(e.pointerId);move(e)};st.onpointermove=e=>{if(st.hasPointerCapture(e.pointerId))move(e)};
st.onpointerup=st.onpointercancel=()=>{joy={x:0,y:0};st.firstChild.style.transform=''};

let prev=0,netAt=0;const marks={},v=new T.Vector3();
function frame(now){requestAnimationFrame(frame);const dt=Math.min((now-prev)/1000,.05);prev=now;R.clear();
 if(!running){gc.fov=50;gc.updateProjectionMatrix();view.position.set(.75,-.05,-2);view.rotation.set(.1,now/1200,0);view.scale.setScalar(1);R.render(gs,gc);return}
 const p=players[me];
 if(ori){cam.quaternion.setFromAxisAngle(Y,offset+yaw).multiply(deviceQ())}else cam.rotation.set(pitch,offset+yaw,0,'YXZ');
 const h=new T.Euler().setFromQuaternion(cam.quaternion,'YXZ').y;
 if(p.hp>0){p.x+=(joy.x*Math.cos(h)+joy.y*Math.sin(h))*3*dt;p.z+=(-joy.x*Math.sin(h)+joy.y*Math.cos(h))*3*dt;p.x=Math.max(-12,Math.min(12,p.x));p.z=Math.max(-12,Math.min(12,p.z))}
 cam.position.set(p.x,0,p.z);cam.updateMatrixWorld();
 if(host){for(const id in players){const b=players[id];if(!b.bot)continue;b.a+=dt*.3;b.x=p.x+Math.sin(b.a)*8;b.z=p.z+Math.cos(b.a)*8;
    if(p.hp>0&&Math.random()<dt*.25){p.hp=Math.max(0,p.hp-25);if(!p.hp){score.red++;setTimeout(()=>p.hp=500,4000)}}}}
 if(firing)shoot(now);
 if(now-netAt>100){netAt=now;const left=end-Date.now();
  if(host){send({t:'state',players,score,left});if(left<=0){send({t:'over',score});const s={...score};setTimeout(()=>finish(s),200);running=false}}else send({t:'pos',x:p.x,z:p.z})}
 for(const id in meshes)if(!players[id]){world.remove(meshes[id]);delete meshes[id];marks[id]?.remove();delete marks[id]}
 for(const id in players){if(id===me)continue;const b=players[id],m=meshes[id]||(meshes[id]=drone(b.team));
  m.position.set(b.x,(b.y||0)+Math.sin(now/400+b.x)*.15,b.z);m.lookAt(cam.position);m.visible=b.hp>0;
  let el=marks[id];if(!el?.isConnected){el=marks[id]=document.createElement('div');el.className='mark '+b.team;$('#marks').append(el)}
  v.copy(m.position).applyMatrix4(cam.matrixWorldInverse);const behind=v.z>0;v.applyMatrix4(cam.projectionMatrix);
  let x=v.x,y=v.y;const off=behind||Math.abs(x)>.9||Math.abs(y)>.85;if(off){if(behind){x=-x;y=-y}const k=Math.max(Math.abs(x),Math.abs(y))||1;x=x/k*.88;y=y/k*.8}
  el.hidden=b.hp<=0;el.style.left=(x+1)*50+'%';el.style.top=(1-y)*50+'%';el.textContent=(off?'▲ ':'')+b.name}
 if(p.hp<lastHp){SFX.hurt();$('#hud').animate([{boxShadow:'inset 0 0 90px 30px #f00c'},{boxShadow:'inset 0 0 0 0 #f000'}],500);buzz(p.hp?80:[200,80,200])}lastHp=p.hp;
 $('#top').textContent=p.hp>0?`Blue ${score.blue}  |  ${Math.max(0,(end-Date.now())/1000|0)}s  |  Red ${score.red}`:'Down! Respawning…';
 $('#hp i').style.width=p.hp/5+'%';$('#hp i').style.background=p.hp>150?'#fff':'#ff3b4a';$('#hp span').textContent=p.hp;$('#ammo').textContent=reloading?'Reloading':`${ammo} / ${GUNS[gun].mag}`;
 R.render(world,cam);R.clearDepth();
 gc.fov+=((aiming?32:50)-gc.fov)*.2;gc.updateProjectionMatrix();
 const t=new T.Vector3(aiming?0:.28,aiming?-.19:-.27,-.75);view.position.lerp(t,.25);view.rotation.set(0,aiming?0:.06,0);view.scale.setScalar(.9);R.render(gs,gc)}
requestAnimationFrame(frame);

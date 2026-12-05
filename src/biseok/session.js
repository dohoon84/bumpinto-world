// [biseok] 비석치기 경기 세션 — 가게에 들어가면 만들고, 나오면 dispose.
//   원작: willy187 비석치기 프로토타입(three 0.170 · Rapier 0.14). 범핀투월드 연동을 위해
//   자체 WebGLRenderer·rAF·Physics Lab 을 빼고, 월드 렌더러를 빌려 세로 패널(뷰포트·시저)에만 그린다.
//   이 파일은 가게 근처에서만 import() 되므로 Rapier(WASM) 도 그때 처음 받는다.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import RAPIER from '@dimforge/rapier3d-compat';
import { clamp, rad, direction, launchSpeed, advanceMatch, aim, toppleDuration } from './rules.js';
import balance from './config/balance.json';
import levels from './config/levels.json';
import cpu from './config/cpu.json';
import './session.css';

const AUDIO = `${import.meta.env.BASE_URL}biseok/audio/`;
let rapierReady = null;
/** Rapier WASM 초기화(한 번만). 가게 근처에서 미리 부른다. */
export function initPhysics() { rapierReady ??= RAPIER.init(); return rapierReady; }

const MARKUP = `<main id="bsk-game"><div id="bsk-scene"></div><header><span id="bsk-level">LV.1</span><span id="bsk-turn">내 차례</span><span id="bsk-timer">05.0s</span></header><section id="bsk-scoreboard" aria-label="점수"><span>내 점수 <b id="bsk-my-score">0</b></span><span>단판 1위 <b id="bsk-best-score">0</b></span><span>누적 1위 <b id="bsk-total-score">0</b></span><small>이 기기 기록 · 가게 밖 전광판에 오늘 순위</small></section><span id="bsk-match-score">0승 0패</span><div id="bsk-direction"><i></i></div><div class="meter left"><b id="bsk-anglebar"></b><span id="bsk-angle">40°</span></div><div class="meter right"><b id="bsk-powerbar"></b><span id="bsk-power">0%</span></div><div id="bsk-hit-score" role="status" aria-atomic="true" hidden><span id="bsk-hit-score-bubble"><span>명중!</span><strong id="bsk-hit-points"></strong></span></div><div id="bsk-result-callout" role="status" aria-atomic="true"><div id="bsk-result-card"><span id="bsk-result-title"></span><span id="bsk-result-detail"></span></div></div><div id="bsk-message">불러오는 중…</div><button type="button" id="bsk-reset">다시 시작</button><button type="button" id="bsk-exit">나가기</button><button type="button" id="bsk-sound" aria-label="소리">♪</button></main><div id="bsk-rotate" hidden><div class="bsk-rot-box"><b class="bsk-rot-glyph" aria-hidden="true">↻</b><h3>세로로 돌려주세요</h3><p>비석치기는 세로 화면에서 플레이해요.<br>돌리면 바로 이어서 할 수 있어요.</p><button type="button" id="bsk-rot-exit">가게 나가기</button></div></div>`;

/**
 * @param {{ renderer: THREE.WebGLRenderer, root: HTMLElement, startMuted?: boolean, onExit?: () => void,
 *   onRunEnd?: (run: { score: number, level: number, durationMs: number }) => void }} opts
 */
export async function createBiseokSession({ renderer, root, startMuted = false, onExit, onRunEnd } = {}) {
await initPhysics();
const lab = false;
let disposed = false;
root.innerHTML = MARKUP;
const gameEl = root.querySelector('#bsk-game');
const sceneEl = root.querySelector('#bsk-scene');
const $ = (id) => root.querySelector('#bsk-' + id);
const scene=new THREE.Scene();scene.background=new THREE.Color(0xcde6fc);scene.fog=new THREE.Fog(0xcde6fc,15,32);
const camera=new THREE.PerspectiveCamera(44,1,.05,60);const world=new RAPIER.World({x:0,y:-9.81,z:0});world.timestep=1/120;
scene.add(new THREE.HemisphereLight(0xffffff,0x7e95b0,1.55));const sun=new THREE.DirectionalLight(0xffffff,1.95);sun.position.set(-4,9,4);
// 그림자는 월드 렌더러 설정을 따른다(폰은 보통 꺼짐). 세션이 shadowMap 을 켜고 끄면 월드 재질이 다시 컴파일되므로 건드리지 않음.
sun.castShadow=!!renderer.shadowMap.enabled;sun.shadow.mapSize.set(1024,1024);sun.shadow.camera.left=-6;sun.shadow.camera.right=6;sun.shadow.camera.top=9;sun.shadow.camera.bottom=-9;sun.shadow.normalBias=.012;scene.add(sun);
let runStart=performance.now(),reported=false;
function reportRun(){if(reported)return;reported=true;try{onRunEnd?.({score:runScore,level:stage+1,durationMs:Math.round(performance.now()-runStart)});}catch{/* */}}
const _size=new THREE.Vector2();
function draw(){
 const r=gameEl.getBoundingClientRect();
 if(r.width<2||r.height<2)return;
 renderer.getSize(_size);
 const y=_size.y-r.bottom;
 const prev=renderer.getScissorTest();
 renderer.setRenderTarget(null);
 renderer.setViewport(r.left,y,r.width,r.height);
 renderer.setScissor(r.left,y,r.width,r.height);
 renderer.setScissorTest(true);
 renderer.render(scene,camera);
 renderer.setScissorTest(prev);
 renderer.setViewport(0,0,_size.x,_size.y);
}
function mesh(w,h,d,color,x,y,z,parent=scene){const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),new THREE.MeshStandardMaterial({color,roughness:.85}));m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;}
mesh(30,.15,30,0xcde6fc,0,-.085,-3);
mesh(2.6,.12,8,0xcad1d8,.11,-.055,-3);
for(const x of [-1.19,1.41]){
 mesh(.045,.008,8,0x1484e6,x,.009,-3);
 for(let z=0;z>=-6;z--)mesh(.20,.006,.023,0xffffff,x+Math.sign(.11-x)*.12,.009,z);
}
mesh(2.35,.006,.032,0xffffff,.11,.009,.43);
const targetMark=new THREE.Mesh(new THREE.RingGeometry(.165,.188,40),new THREE.MeshBasicMaterial({color:0x0072dd}));
targetMark.rotation.x=-Math.PI/2;
scene.add(targetMark);
const groundCollider=world.createCollider(RAPIER.ColliderDesc.cuboid(15,.1,15).setTranslation(0,-.1,-3).setFriction(balance.physics.ground.friction));
function character(color){
 const g=new THREE.Group();scene.add(g);
 const upper=new THREE.Group();upper.position.set(-.245,0,.10);upper.rotation.y=-.48;g.add(upper);
 function rounded(w,h,d,col,x,y,z,p){const m=mesh(w,h,d,col,x,y,z,p);return m;}
 rounded(.34,.39,.24,color,0,.70,0,upper);
 rounded(.33,.105,.245,0x0c1d42,0,.46,0,upper);
 const head=new THREE.Group();head.position.set(0,1.025,0);upper.add(head);
 const face=new THREE.Mesh(new THREE.IcosahedronGeometry(.19,1),new THREE.MeshStandardMaterial({color:0xdfb18a,flatShading:true}));face.scale.set(1,.96,.91);face.castShadow=true;head.add(face);
 const hair=new THREE.Mesh(new THREE.SphereGeometry(.193,10,6,0,Math.PI*2,0,Math.PI*.57),new THREE.MeshStandardMaterial({color:0x0c1d42,flatShading:true}));hair.castShadow=true;hair.position.y=.035;head.add(hair);
 for(const x of [-.065,.065])mesh(.022,.028,.012,0x0c1d42,x,-.012,-.169,head);
 const arms=[];for(const x of [-.215,.215]){const arm=new THREE.Group();arm.position.set(x,.83,0);upper.add(arm);mesh(.115,.14,.13,color,0,-.065,0,arm);mesh(.09,.19,.095,0xdfb18a,0,-.22,0,arm);arms.push(arm);}
 mesh(.145,.40,.17,0x0c1d42,-.20,.255,.045,g);mesh(.18,.12,.29,0xffffff,-.20,.06,-.005,g);mesh(.185,.027,.295,0x596975,-.20,.015,-.005,g);
 const leg=new THREE.Group();leg.position.set(.11,.48,0);g.add(leg);
 mesh(.15,.12,.17,0x0c1d42,-.10,.025,.025,leg);
 const thigh=mesh(.135,.22,.15,0x0c1d42,-.055,-.09,.025,leg);
 thigh.rotation.z=-.40;
 const knee=new THREE.Group();
 knee.position.y=-.20;
 leg.add(knee);
 const shin=mesh(.10,.195,.115,0x0c1d42,-.104,-.09,.025,knee);
 shin.rotation.z=.16;
 mesh(.18,.12,.30,0xffffff,0,-.19,-.08,knee);
 mesh(.185,.025,.305,0x596975,0,-.25,-.08,knee);
 return {g,leg,knee,upper,arms};
}
const player=character(0x0072dd),opponent=character(0xff3b3d);const foot=new THREE.Vector3(.11,.1625,-.08),wait=new THREE.Vector3(1.53,0,-1.78);let active=player;opponent.g.position.copy(wait);
function stoneMesh(w,h,d,tone,topHighlight){
 const geometry=new RoundedBoxGeometry(w,h,d,2,.006);
 const normals=geometry.attributes.normal;
 const points=geometry.attributes.position;
 const base=new THREE.Color(tone);
 const highlight=new THREE.Color(0xb4c1cb);
 const shadow=new THREE.Color(0x435362);
 const colors=[];
 for(let i=0;i<normals.count;i++){
  const slope=normals.getY(i);
  const streak=Math.sin(points.getX(i)*82+points.getZ(i)*37+points.getY(i)*21);
  const color=base.clone().lerp(shadow,Math.max(0,-slope)*.7)
   .lerp(highlight,.12+Math.max(0,slope)*topHighlight+streak*.085);
  colors.push(color.r,color.g,color.b);
 }
 geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
 const stone=new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.86}));
 stone.castShadow=true;
 stone.receiveShadow=true;
 scene.add(stone);
 return stone;
}
const throwMesh=stoneMesh(.12,.025,.16,0x435362,.06);
const targetMesh=stoneMesh(.16,.24,.03,0x657582,.48);
let target,stone,stoneCollider,targetCollider;
let stage=0,match={player:0,cpu:0},side='player',state='ready',results={},power=0,angle=40,yaw=0,started=0,pointer=null,origin=null,elapsed=0,tilted=0,launch=null,anim=0,muted=false,audio,epoch=0;
muted=!!startMuted;
const music=document.createElement('audio');
music.id='bsk-bgm';
music.src=AUDIO+'bgm_match_loop.webm';
music.preload='none';
music.loop=true;
music.volume=.30;
gameEl.append(music);
$('sound').setAttribute('aria-pressed',String(!muted));
$('sound').textContent=muted?'×':'♪';
function resumeMusic(){
 if(!muted&&music.paused&&!disposed)music.play().catch(()=>{});
}
sceneEl.addEventListener('pointerup',()=>{resumeMusic();unlockEffects();});
$('reset').addEventListener('click',()=>{resumeMusic();unlockEffects();});
$('sound').addEventListener('click',()=>{
 muted=!muted;
 $('sound').textContent=muted?'×':'♪';
 $('sound').setAttribute('aria-pressed',String(!muted));
 if(muted){
  music.pause();
  stopEffects();
 }else{
  resumeMusic();
  unlockEffects();
 }
});
const scoreKey='biseok-records-v1';
let records={best:0,total:0};
try{
 const stored=JSON.parse(localStorage.getItem(scoreKey));
 if(Number.isSafeInteger(stored?.best)&&stored.best>=0&&Number.isSafeInteger(stored?.total)&&stored.total>=0)records=stored;
}catch{}
let runScore=0,matchScore=0;
let hitBonusAwarded=false,hitScoreTimer;
const hitBonus=100;
const scoreFormat=new Intl.NumberFormat('ko-KR');
function showScores(){
 $('my-score').textContent=scoreFormat.format(runScore);
 $('best-score').textContent=scoreFormat.format(records.best);
 $('total-score').textContent=scoreFormat.format(records.total);
 $('match-score').textContent=match.player+'승 '+match.cpu+'패';
}
function saveRecords(){
 try{localStorage.setItem(scoreKey,JSON.stringify(records));}catch{}
}
const physics=balance.physics;const cfg=balance.throw;const kickAngle=.65;const releaseOffset=new THREE.Vector3(0,-.3175,-.08).applyAxisAngle(new THREE.Vector3(1,0,0),kickAngle);const releaseHeight=.48+releaseOffset.y;const speedMax=launchSpeed(cfg.referenceFlightDistanceMetersAtFullPower,releaseHeight,cfg.referenceLaunchAngleDegrees);let last=performance.now(),acc=0;
let kickFromHip=0,kickFromKnee=0,kickFromLift=0,kickDuration=.24;
const footSocket=new THREE.Vector3(0,-.1175,-.08);
const queue=new RAPIER.EventQueue(true);const dust=[];let impactShake=0,hitTarget=false;let turnsCompleted=0;let labRunning=false,labHits=0,labWins=0,labCount=0,labSpeed=1;const dustGeometry=new THREE.IcosahedronGeometry(.035,0);const dustMaterial=new THREE.MeshBasicMaterial({color:0xb4c1cb,transparent:true,opacity:.65,depthWrite:false});
const impactMaterial=new THREE.MeshBasicMaterial({color:0xffd230,transparent:true,opacity:.85,depthWrite:false});
const impactRing=new THREE.Mesh(new THREE.RingGeometry(.8,1,40),new THREE.MeshBasicMaterial({color:0xffd230,transparent:true,depthWrite:false,side:THREE.DoubleSide}));
impactRing.rotation.x=-Math.PI/2;
impactRing.visible=false;
scene.add(impactRing);
let impactTime=0;
function burst(p,count=8,strength=1){for(let i=0;i<count;i++){if(dust.length>=64)break;const m=new THREE.Mesh(dustGeometry,strength>1&&i%3===0?impactMaterial:dustMaterial);m.position.set(p.x,p.y,p.z);scene.add(m);dust.push({m,v:new THREE.Vector3((Math.random()-.5)*1.6,.4+Math.random()*.9,(Math.random()-.5)*1.6).multiplyScalar(strength),life:.35+Math.random()*.3});}}
function clearDust(){for(const d of dust)scene.remove(d.m);dust.length=0;impactShake=0;impactRing.visible=false;}
function showImpact(position){
 burst(position,32,2);
 impactShake=.16;
 impactTime=0;
 impactRing.position.set(position.x,.013,position.z);
 impactRing.scale.setScalar(.09);
 impactRing.material.opacity=.85;
 impactRing.visible=true;
 playEffect('stone_hit',.6,false,.09);
 if(!lab&&side==='player')showHitScore();
}
function hideHitScore(){
 clearTimeout(hitScoreTimer);
 $('hit-score').hidden=true;
}
function showHitScore(){
 if(!hitBonusAwarded){
  hitBonusAwarded=true;
  runScore+=hitBonus;
  matchScore+=hitBonus;
  $('hit-points').textContent='+'+scoreFormat.format(hitBonus);
  showScores();
 }else{
  $('hit-points').textContent='';
 }
 $('hit-score').hidden=false;
 hitScoreTimer=setTimeout(hideHitScore,700);
}
function updateDust(dt){
 if(impactRing.visible){
  impactTime+=dt;
  const progress=Math.min(impactTime/.32,1);
  impactRing.scale.setScalar(.09+progress*.65);
  impactRing.material.opacity=.85*(1-progress);
  impactRing.visible=progress<1;
 }
for(let i=dust.length-1;i>=0;i--){const d=dust[i];d.life-=dt;d.v.y-=2.5*dt;d.m.position.addScaledVector(d.v,dt);d.m.scale.setScalar(Math.max(.01,d.life*2));if(d.life<=0){scene.remove(d.m);dust.splice(i,1);}}}
function resize(){const w=Math.max(1,gameEl.clientWidth),h=Math.max(1,gameEl.clientHeight);const a=w/h;if(Math.abs(a-camera.aspect)>1e-4){camera.aspect=a;baseCamera();}}
const targetInView=new THREE.Vector3();
const cameraSideAngle=Math.tan(rad(10));
function baseCamera(shift=0,shake=0){
 const narrowness=clamp((.5625-camera.aspect)/.12,0,1);
 const focusZ=-2.30-shift;
 const cameraZ=4.95+narrowness*1.95-shift;
 camera.position.set(foot.x+(cameraZ-focusZ)*cameraSideAngle,4.65+narrowness*1.20,cameraZ);
 camera.lookAt(foot.x,.12,focusZ);
 camera.updateMatrixWorld(true);
 // Shift the framing horizontally to center the target without rolling the camera.
 const targetZ=foot.z-levels.levels[stage].distanceMeters;
 targetInView.set(foot.x,.12,targetZ).applyMatrix4(camera.matrixWorldInverse);
 camera.filmOffset=camera.getFilmWidth()*targetInView.x/-targetInView.z;
 camera.updateProjectionMatrix();
 camera.position.x+=shake;
 camera.updateMatrixWorld(true);
}
function setKickPose(ch,hip,knee=0,lift=0){
 ch.leg.rotation.x=hip;
 ch.leg.position.y=.48+lift;
 ch.knee.rotation.x=knee;
 ch.upper.rotation.x=-hip*.35;
 ch.upper.rotation.z=hip*.18;
 ch.arms[0].rotation.x=-hip*.85;
 ch.arms[1].rotation.x=hip*.57;
 ch.arms[0].rotation.z=-Math.abs(hip)*.30;
 ch.arms[1].rotation.z=Math.abs(hip)*.40;
}
function attachStone(){
 throwMesh.position.copy(footSocket);
 active.knee.localToWorld(throwMesh.position);
 active.knee.getWorldQuaternion(throwMesh.quaternion);
}
function dragPose(){
 const pull=power/100;
 setKickPose(active,-.10-.36*pull,-.12-.55*pull,.025+.025*pull);
 attachStone();
}
function removeBodies(){if(stone){world.removeRigidBody(stone);stone=null;}if(target){world.removeRigidBody(target);target=null;}}
function opponentProfile(){
 return cpu.profiles.find(profile=>profile.id===levels.levels[stage].cpuProfileId);
}
function setupTurn(){hideHitScore();stopFlightSound();shoePending=!lab&&side==='player';playShoeSound();delete $('result-callout').dataset.outcome;clearDust();hitTarget=false;removeBodies();active=side==='player'?player:opponent;const idle=side==='player'?opponent:player;active.g.position.set(0,0,0);idle.g.position.copy(wait);setKickPose(active,0);setKickPose(idle,0);const d=levels.levels[stage].distanceMeters;target=world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(.11,.12,foot.z-d).setCcdEnabled(true));targetCollider=world.createCollider(RAPIER.ColliderDesc.cuboid(.08,.12,.015).setMass(balance.physics.targetStone.massKg).setFriction(.7).setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS),target);targetMesh.position.set(.11,.12,foot.z-d);targetMesh.quaternion.identity();targetMark.position.set(.11,.011,foot.z-d);throwMesh.position.copy(foot);throwMesh.quaternion.identity();power=0;angle=40;yaw=0;state='ready';$('turn').textContent=side==='player'?'내 차례':opponentProfile().name+' 차례';$('message').textContent=side==='player'?'오른발을 잡고 아래로 당겨보세요':opponentProfile().name+' 조준 중';$('timer').textContent='05.0s';baseCamera();if(side==='cpu'&&!lab){const token=epoch;setTimeout(()=>{if(token===epoch&&state==='ready'&&side==='cpu')cpuThrow();},850);}}
function restart(){stopEffects();runStart=performance.now();reported=false;turnsCompleted=0;epoch++;stage=0;match={player:0,cpu:0};runScore=0;matchScore=0;hitBonusAwarded=false;showScores();side='player';results={};clearPointer();$('level').textContent='LV.1';setupTurn();}
function cpuThrow(){const p=opponentProfile();const d=levels.levels[stage].distanceMeters-foot.z+releaseOffset.z;const err=cap=>{let n;do{n=Math.sqrt(-2*Math.log(Math.max(Number.MIN_VALUE,Math.random())))*Math.cos(2*Math.PI*Math.random())*cap*cpu.errorDistribution.sigmaFractionOfCap;}while(Math.abs(n)>cap);return n;};angle=clamp(30+err(p.verticalErrorMaxDegrees),20,60);const ideal=launchSpeed(d,releaseHeight-.09,angle);power=clamp(ideal/speedMax*100+err(p.powerErrorMaxPercentagePoints),0,100);yaw=err(p.horizontalErrorMaxDegrees);fire();}
function fire(){if(!['aim','ready'].includes(state))return;const wasAiming=state==='aim';
 if(power===0){endAim();$('timer').textContent='0.0s';finish(false);return;}
 kickFromHip=active.leg.rotation.x;
 kickFromKnee=active.knee.rotation.x;
 kickFromLift=active.leg.position.y-.48;
 kickDuration=wasAiming?.16:.24;
 launch={power,angle,yaw};anim=0;state='kick';clearPointer();startPullSound();$('message').textContent='';}
function release(){stone=world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(throwMesh.position.x,throwMesh.position.y,throwMesh.position.z).setRotation(throwMesh.quaternion).setCcdEnabled(true));stoneCollider=world.createCollider(RAPIER.ColliderDesc.cuboid(.06,.0125,.08).setMass(balance.physics.throwStone.massKg).setFriction(.65).setRestitution(.1).setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS),stone);const v=speedMax*launch.power/100,a=rad(launch.angle),b=rad(launch.yaw);stone.setLinvel({x:v*Math.cos(a)*Math.sin(b),y:v*Math.sin(a),z:-v*Math.cos(a)*Math.cos(b)},true);stone.setAngvel({x:3,y:.3,z:.2},true);elapsed=0;tilted=0;acc=0;state='flight';startFlightSound();}
function showResult(outcome,title,detail){
 if(outcome==='loss')playEffect('defeat',.6,false,.10);
 else playEffect('victory',.6,false,.075);
 $('result-title').textContent=title;
 $('result-detail').textContent=detail;
 $('result-callout').dataset.outcome=outcome;
 $('message').textContent='';
}
function finish(ok){stopFlightSound();if(lab){labCount++;labHits+=Number(hitTarget);labWins+=Number(ok);$('lab-stats').textContent=`${labCount}회 · 명중 ${labHits} (${Math.round(labHits/labCount*100)}%) · 전도 ${labWins} (${Math.round(labWins/labCount*100)}%)`;}turnsCompleted++;state='result';results[side]=ok;$('message').textContent=ok?'성공!':hitTarget?'맞았지만 넘어지지 않았어요':'빗나갔어요';if(lab){const token=epoch;setTimeout(()=>{if(token===epoch&&labRunning){setupTurn();cpuThrow();}},Math.max(150,850/labSpeed));return;}const token=epoch;
 setTimeout(()=>{
  if(token!==epoch)return;
  if(Object.keys(results).length===1){
   side=side==='player'?'cpu':'player';
   setupTurn();
   return;
  }

  const decision=advanceMatch(match,results.player,results.cpu,levels.match.winsRequired);
  match=decision.wins;
  results={};
  if(decision.roundWinner==='player'){
   // Prototype points use the planned toppling award and distance multipliers.
   const points=400*(1+(levels.levels[stage].distanceMeters-2)/4);
   matchScore+=points;
   runScore+=points;
  }
  showScores();
  const matchLine=match.player+'승 '+match.cpu+'패';
  if(decision.matchWinner){
   records.best=Math.max(records.best,matchScore);
   const runEnded=decision.matchWinner==='cpu'||stage===levels.levels.length-1;
   if(runEnded){records.total+=runScore;reportRun();}
   saveRecords();
   showScores();
   if(runEnded){
    if(decision.matchWinner==='player')showResult('clear','전 스테이지 제패!','최종 점수 '+scoreFormat.format(runScore));
    else showResult('loss','스테이지 패배','LV.'+(stage+1)+' · '+matchLine);
    return;
   }
   showResult('clear','스테이지 클리어!','LV.'+(stage+1)+' · '+matchLine);
  }else if(decision.roundWinner==='player'){
   showResult('win','라운드 승리!',matchLine);
  }else if(decision.roundWinner==='cpu'){
   showResult('loss','라운드 패배',matchLine);
  }

  function nextRound(){
   if(token!==epoch)return;
   if(decision.roundWinner!=='rematch')hitBonusAwarded=false;
   if(decision.matchWinner){
    stage++;
    match={player:0,cpu:0};
    matchScore=0;
    $('level').textContent=`LV.${stage+1}`;
    showScores();
   }
   side=levels.levels[stage].firstTurn;
   setupTurn();
  }

  if(decision.roundWinner==='rematch'){
   nextRound();
   if(side==='player')$('message').textContent='무승부 · 다시 던져보세요';
  }else{
   setTimeout(nextRound,decision.matchWinner?1500:1050);
  }
 },1000);
}

const canvas=sceneEl;
const projectedFoot=new THREE.Vector3();
const effectNames=['aim_pull','stone_flight','stone_hit','stone_land','stone_on_shoe','victory','defeat'];
const effectFiles=lab?[]:effectNames.map(name=>fetch(AUDIO+'sfx_'+name+'.mp3')
 .then(response=>response.ok?response.arrayBuffer():null)
 .catch(()=>null));
const effectBuffers=new Map();
const playingEffects=new Set();
let effectsLoading,shoePending,pullSoundSource,pullSoundTimer,flightSoundSource,stoneLanded;
function unlockEffects(){
 if(disposed)return;
 audio??=new AudioContext();
 audio.resume().then(()=>{
  playShoeSound();
  startPullSound();
 }).catch(()=>{});
 effectsLoading??=Promise.all(effectFiles.map(async(file,index)=>{
  try{
   const bytes=await file;
   if(bytes)effectBuffers.set(effectNames[index],await audio.decodeAudioData(bytes));
  }catch{}
  playShoeSound();
  startPullSound();
 }));
}
function playEffect(name,volume=.6,loop=false,offset=0){
 const buffer=effectBuffers.get(name);
 if(muted||!buffer||audio.state!=='running')return null;
 const source=audio.createBufferSource();
 const gain=audio.createGain();
 source.buffer=buffer;
 source.loop=loop;
 if(offset>0){
  const now=audio.currentTime;
  gain.gain.setValueAtTime(0,now);
  gain.gain.linearRampToValueAtTime(volume,now+.003);
 }else{
  gain.gain.value=volume;
 }
 source.connect(gain).connect(audio.destination);
 playingEffects.add(source);
 source.onended=()=>{
  playingEffects.delete(source);
  source.disconnect();
  gain.disconnect();
 };
 source.start(0,offset);
 return source;
}
function playShoeSound(){
 if(shoePending&&playEffect('stone_on_shoe',.5))shoePending=false;
}
function startFlightSound(){
 stoneLanded=false;
 // Start on the audible whoosh instead of the recording's quiet lead-in.
 flightSoundSource=playEffect('stone_flight',.55,true,.25);
}
function stopFlightSound(){
 if(flightSoundSource){
  playingEffects.delete(flightSoundSource);
  flightSoundSource.stop();
 }
 flightSoundSource=null;
}
function startPullSound(){
 const opponentPulling=side==='cpu'&&state==='kick'&&anim<kickDuration-.16;
 if((pullSoundTimer||opponentPulling)&&!pullSoundSource){
  // The original recording starts quietly. Use an audible stretch immediately.
  pullSoundSource=playEffect('aim_pull',2.6,true,.84);
 }
}
function stopPullSound(){
 clearTimeout(pullSoundTimer);
 pullSoundTimer=null;
 if(pullSoundSource){
  playingEffects.delete(pullSoundSource);
  pullSoundSource.stop();
 }
 pullSoundSource=null;
}
function stopEffects(){
 stopFlightSound();
 stopPullSound();
 for(const source of playingEffects)source.stop();
 playingEffects.clear();
}
function overFoot(e){
 if(lab||side!=='player'||state!=='ready')return false;
 projectedFoot.copy(throwMesh.position).project(camera);
 const rect=canvas.getBoundingClientRect();
 const x=(projectedFoot.x+1)*rect.width/2;
 const y=(1-projectedFoot.y)*rect.height/2;
 return Math.hypot(e.clientX-rect.left-x,e.clientY-rect.top-y)<=36;
}
function clearPointer(){
 stopPullSound();
 const captured=pointer;
 pointer=null;
 delete canvas.dataset.hand;
 if(captured!==null&&canvas.hasPointerCapture(captured))canvas.releasePointerCapture(captured);
}
function endAim(){
 state='ready';
 clearPointer();
 power=0;
 setKickPose(active,0);
 attachStone();
 $('timer').textContent='05.0s';
}
canvas.addEventListener('pointerdown',e=>{
 if(e.button!==0||!overFoot(e))return;
 unlockEffects();
 pointer=e.pointerId;
 canvas.setPointerCapture(pointer);
 origin={x:e.clientX,y:e.clientY};
 started=performance.now();
 state='aim';
 if(e.pointerType==='mouse')canvas.dataset.hand='closed';
 dragPose();
});
canvas.addEventListener('pointermove',e=>{
 if(state==='aim'&&e.pointerId===pointer){
  const previousPower=power;
  ({power,angle}=aim(e.clientX-origin.x,e.clientY-origin.y,canvas.clientWidth,canvas.clientHeight));
  if(power>previousPower&&!muted){
   // A stationary pointer stops emitting events, so expire the motion cue quickly.
   clearTimeout(pullSoundTimer);
   pullSoundTimer=setTimeout(stopPullSound,75);
   startPullSound();
  }else{
   stopPullSound();
  }
  dragPose();
 }else if(state==='ready'&&e.pointerType==='mouse'){
  if(overFoot(e))canvas.dataset.hand='open';
  else delete canvas.dataset.hand;
 }
});
canvas.addEventListener('pointerleave',()=>{
 if(pointer===null)delete canvas.dataset.hand;
});
canvas.addEventListener('pointerup',e=>{
 if(state!=='aim'||e.pointerId!==pointer)return;
 if(power===0)endAim();
 else fire();
});
function cancelAim(e){
 if(state==='aim'&&e.pointerId===pointer)endAim();
}
canvas.addEventListener('pointercancel',cancelAim);
canvas.addEventListener('lostpointercapture',cancelAim);
const onVis=()=>{
 if(document.hidden){
  stopEffects();
  if(state==='aim')endAim();
  music.pause();
 }
};
document.addEventListener('visibilitychange',onVis);
$('reset').onclick=restart;
function frame(now,dtIn){const dt=Math.min(Math.max(0,dtIn||0),.25);if(document.hidden)return;if(state==='aim'){const t=now-started;yaw=direction(t,cfg.horizontalAimRoundTripMs);$('timer').textContent=`${Math.max(0,(cfg.aimTimeoutMs-t)/1000).toFixed(1)}s`;if(t>=cfg.aimTimeoutMs)fire();}if(state==='kick'){
 anim+=dt;
 const swing=clamp((anim-(kickDuration-.16))/.16,0,1);
 if(swing>0&&pullSoundSource)stopPullSound();
 const eased=swing*swing*(3-2*swing);
 const hip=swing===0?-.20*Math.sin(Math.PI*anim/.08):THREE.MathUtils.lerp(kickFromHip,kickAngle,eased);
 setKickPose(active,hip,kickFromKnee*(1-eased),kickFromLift*(1-eased));
 attachStone();
 if(swing===1)release();
}if(state==='flight'){acc+=dt;while(acc>=1/120&&state==='flight'){world.step(queue);acc-=1/120;elapsed+=1/120;queue.drainCollisionEvents((a,b,started)=>{if(!started)return;const isStone=[a,b].includes(stoneCollider.handle),isTarget=[a,b].includes(targetCollider.handle);if(isStone&&isTarget){
 stopFlightSound();
 if(!hitTarget)showImpact(target.translation());
 hitTarget=true;
}else if(isStone&&[a,b].includes(groundCollider.handle)){
 stopFlightSound();
 if(!stoneLanded&&!hitTarget)playEffect('stone_land');
 stoneLanded=true;
 burst(stone.translation(),7);
}else if(isTarget&&hitTarget){
 burst(target.translation(),10);
}});const q=target.rotation();const up=new THREE.Vector3(0,1,0).applyQuaternion(new THREE.Quaternion(q.x,q.y,q.z,q.w));let touching=false;world.contactPair(targetCollider,groundCollider,manifold=>{if(manifold.numSolverContacts()>0)touching=true;});tilted=toppleDuration(tilted,up.y,touching,1/120,balance.physics.topple.minimumTiltDegrees);if(tilted+1e-9>=balance.physics.topple.minimumDurationMs/1000)finish(true);else if(elapsed>=physics.resolution.maximumPhysicsWindowMs/1000){const angular=target.angvel();const moving=Math.hypot(angular.x,angular.y,angular.z)>.15;const leaning=up.y<.85;if(elapsed>=(physics.resolution.maximumPhysicsWindowMs+physics.resolution.settlingGraceMs)/1000||(!moving&&!leaning))finish(false);}}for(const [body,obj] of [[stone,throwMesh],[target,targetMesh]])if(body){const p=body.translation(),q=body.rotation();obj.position.set(p.x,p.y,p.z);obj.quaternion.set(q.x,q.y,q.z,q.w);}const recovery=Math.exp(-dt*12);setKickPose(active,active.leg.rotation.x*recovery);}
$('direction').firstElementChild.style.left=`${(yaw+20)/40*100}%`;$('anglebar').style.height=`${(angle-20)/40*100}%`;$('powerbar').style.height=`${power}%`;$('angle').textContent=`${Math.round(angle)}°`;$('power').textContent=`${Math.round(power)}%`;updateDust(dt);if(state==='flight'||state==='result'){
 const targetZ=clamp(throwMesh.position.z,-levels.levels[stage].distanceMeters,0);
 const shift=Math.min(.65,Math.abs(targetZ)*.12);
 baseCamera(shift,Math.sin(now*.08)*impactShake);
 impactShake=Math.max(0,impactShake-dt*.4);
}
draw();
}
$('exit').onclick=()=>onExit?.();
$('rot-exit').onclick=()=>onExit?.();
resize();setupTurn();showScores();
return {
 scene,camera,
 get state(){return state;},
 get stage(){return stage+1;},
 get score(){return runScore;},
 /** 세로 안내 표시(폰 가로일 때). 켜져 있으면 게임 시간을 멈춘다. */
 rotate(on){const el=$('rotate');if(el.hidden===!on)return;el.hidden=!on;gameEl.style.visibility=on?'hidden':'';if(on){stopEffects();if(state==='aim')endAim();music.pause();}},
 tick(dt){if(disposed||!$('rotate').hidden)return;resize();frame(performance.now(),dt);},
 setMuted(m){muted=!!m;$('sound').textContent=muted?'×':'♪';$('sound').setAttribute('aria-pressed',String(!muted));if(muted){music.pause();stopEffects();}},
 /** 경기 중에 나가면 그때까지 점수를 한 판으로 친다(0점은 제외). */
 endRun(){if(reported||runScore<=0)return;records.best=Math.max(records.best,matchScore);records.total+=runScore;saveRecords();reportRun();},
 // 개발 서버에서만: 자동 검사용 투척
 debug:import.meta.env.DEV?{ throwAs:(p,a,y)=>{if(state!=='ready'||side!=='player')return false;power=p;angle=a;yaw=y;fire();return true;}, perfect(){if(state!=='ready'||side!=='player')return false;const d=levels.levels[stage].distanceMeters-foot.z+releaseOffset.z;angle=30;power=clamp(launchSpeed(d,releaseHeight-.09,angle)/speedMax*100,0,100);yaw=0;fire();return true;}, get side(){return side;} }:null,
 dispose(){
  if(disposed)return;disposed=true;epoch++;
  try{stopEffects();}catch{/* */}
  clearTimeout(hitScoreTimer);
  try{music.pause();music.removeAttribute('src');music.load();}catch{/* */}
  try{audio?.close?.();}catch{/* */}
  document.removeEventListener('visibilitychange',onVis);
  try{clearPointer();}catch{/* */}
  removeBodies();
  try{queue.free();}catch{/* */}
  try{world.free();}catch{/* */}
  const geos=new Set(),mats=new Set();
  scene.traverse(o=>{if(o.geometry)geos.add(o.geometry);const m=o.material;if(m)(Array.isArray(m)?m:[m]).forEach(x=>mats.add(x));});
  geos.add(dustGeometry);mats.add(dustMaterial);mats.add(impactMaterial);
  for(const g of geos)g.dispose();for(const m of mats)m.dispose();
  sun.shadow?.map?.dispose?.();
  scene.clear();
  root.innerHTML='';
 },
};
}

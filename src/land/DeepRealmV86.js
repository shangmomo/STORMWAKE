import {Group,Mesh,Vector3,Color,BufferGeometry,Float32BufferAttribute} from '../engine/index.js';
import {Material} from '../engine/render/Material.js';
import {commonModule} from '../engine/render/wgsl/common.js';
import {sphere,cylinder,box,rod,torus} from '../world/boat/GeoKit.js';
import {REALM,CHAMBERS,realmPoint,realmProfile,realmContains,buildRealmGeometry} from './DeepRealmLayoutV86.js';
import {canPersonal} from '../core/ControlPolicy.js';
import {landCoop} from './LandEncounterGuideV832.js';
import {canStandAt,moveLand} from '../player/LandMotorV78.js';
import {strikeLineBlocked,sweptBladeContact} from './LandCombatTiming.js';
import {loadUndergroundActor,loadDungeonProp,syncUndergroundRig,triggerUndergroundHit} from './UndergroundRigsV86.js';
import {canCreaturePerceive,stepInertialYaw} from './CreatureKinematicsV88.js';
const V=(x,y,z)=>new Vector3(x,y,z),D=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z),wrap=x=>Math.atan2(Math.sin(x),Math.cos(x));
export const REALM_ENEMIES=Object.freeze([
 {id:'spider-a',name:'织影蜘蛛',kind:'spider',x:-5,d:13,hp:120,r:.68,h:1.45,damage:12,coins:25,room:0},
 {id:'spider-b',name:'织影蜘蛛',kind:'spider',x:5,d:19,hp:120,r:.68,h:1.45,damage:12,coins:25,room:0},
 {id:'matriarch',name:'织影蛛后',kind:'spider',x:0,d:23,hp:450,r:1.48,h:3.1,damage:27,coins:180,room:0,boss:true},
 {id:'scorpion-a',name:'晶甲毒蝎',kind:'scorpion',x:-6,d:50,hp:180,r:.90,h:1.9,damage:17,coins:40,room:1},
 {id:'scorpion-b',name:'晶甲毒蝎',kind:'scorpion',x:6,d:56,hp:180,r:.90,h:1.9,damage:17,coins:40,room:1},
 {id:'scorpion-king',name:'晶甲蝎王',kind:'scorpion',x:0,d:64,hp:650,r:1.65,h:3.45,damage:34,coins:260,room:1,boss:true},
 {id:'sentinel-a',name:'失落石卫',kind:'golem',x:-7,d:98,hp:240,r:.95,h:2.5,damage:22,coins:55,room:2},
 {id:'sentinel-b',name:'失落石卫',kind:'golem',x:7,d:106,hp:240,r:.95,h:2.5,damage:22,coins:55,room:2},
 {id:'king',name:'深渊岩王',kind:'golem',x:0,d:120,hp:900,r:1.85,h:4.7,damage:42,coins:400,room:2,boss:true}
]);
export const REALM_CHESTS=Object.freeze([
 {id:'chest-0',room:0,bossId:'matriarch',name:'织影秘宝金箱',x:7.5,d:24.5,yaw:-Math.PI*.75,coins:80},
 {id:'chest-1',room:1,bossId:'scorpion-king',name:'晶甲秘宝金箱',x:-8.8,d:65.5,yaw:Math.PI*.25,coins:120},
 {id:'chest-2',room:2,bossId:'king',name:'失落王庭金箱',x:10.2,d:123.5,yaw:-Math.PI*.75,coins:180},
]);
export const REALM_ELIXIRS=Object.freeze([
 {id:'elixir-0',name:'潮汐灵药祭坛',x:-2.3,d:35.5},
 {id:'elixir-1',name:'深渊灵药祭坛',x:2.4,d:80.5},
]);
function realmCaveMaterial(){
 return new Material({
  name:'V87 fractal crystal cavern',vertexColors:true,roughness:.9,metalness:.06,side:'double',underwaterLighting:'none',modules:[commonModule],
  surface:`
   let p = in.P;
   let grain = mx_fractal_noise_float3(p * 1.45, 3, 2.1, 0.5);
   let strata = sin(p.y * 2.1 + p.x * 0.38 + p.z * 0.29 + grain * 2.6);
   let fissure = smoothstep(0.82, 0.985, strata);
   let wet = smoothstep(0.35, 0.95, abs(in.N.y));
   let veinNoise = mx_noise_float3(p * 0.62 + vec3f(0.0, grain * 0.8, 0.0));
   let vein = smoothstep(0.66, 0.82, veinNoise) * (1.0 - wet * 0.65);
   let depth = clamp((-760.0 - p.z) / 132.0, 0.0, 1.0);
   let colA = vec3f(0.88, 0.55, 0.24);
   let colB = vec3f(0.22, 0.86, 0.78);
   let colC = vec3f(0.62, 0.38, 0.96);
   let zoneCol = select(mix(colA, colB, clamp(depth * 2.2, 0.0, 1.0)), mix(colB, colC, clamp((depth - 0.45) * 1.85, 0.0, 1.0)), depth > 0.45);
   s.albedo *= (0.68 + grain * 0.42) * (1.0 - fissure * 0.28);
   s.roughness = clamp(0.92 - wet * 0.24 - vein * 0.35, 0.28, 0.97);
   s.emissive += zoneCol * vein * 0.38;
  `
 });
}
const material=(color,emissive=0)=>new Material({color,emissive,roughness:.78,metalness:.08,underwaterLighting:'lite'});
const rock=material(0x4f5755),shell=material(0x343e3e),bone=material(0xa59977),crystal=material(0x467e80,0x174e4a),eye=material(0xd9b077,0xb16b1f),gold=material(0xd4af62,0x3a260a),warning=new Material({color:0xf3ab55,emissive:0xc45d22,lit:false,side:'double',underwaterLighting:'none'});
function part(parent,g,m,x=0,y=0,z=0,sx=1,sy=1,sz=1){const a=new Mesh(g,m);a.position.set(x,y,z);a.scale.set(sx,sy,sz);a.castShadow=true;a.receiveShadow=true;parent.add(a);return a;}
function limb(parent,a,b,r,m){return part(parent,rod(V(...a),V(...b),r,7),m);}
function createCreature(spec){const root=new Group(),body=new Group(),limbs=[];root.add(body);const scale=spec.r/.68;if(spec.kind==='golem')body.scale.setScalar(scale);else body.scale.set(spec.r/.94,spec.h/(spec.kind==='spider'?.92:1.23),spec.r/.94);const joint=(x,y,z)=>{const g=new Group();g.position.set(x,y,z);body.add(g);limbs.push(g);return g;};
 if(spec.kind==='spider'||spec.kind==='scorpion'){
  const spider=spec.kind==='spider';part(body,sphere(1,14,10),shell,0,.50,-.30,.40,.32,.52);part(body,sphere(1,12,8),rock,0,.46,.35,.30,.24,.33);
  for(const s of [-1,1]){for(let i=0;i<(spider?4:3);i++){const z=-.60+i*.35,l=joint(s*.24,.46,z);limb(l,[0,0,0],[s*.35,.23,.08],.065,rock);limb(l,[s*.35,.23,.08],[s*.66,-.43,.19],.048,bone);}for(let j=0;j<3;j++)part(body,sphere(.045,8,6),eye,s*(.10+j*.065),.53,.58-j*.025);if(!spider){const arm=joint(s*.26,.43,.45);limb(arm,[0,0,0],[s*.32,.03,.35],.12,shell);part(arm,sphere(1,10,8),rock,s*.34,.02,.47,.19,.15,.25);limb(arm,[s*.25,.06,.57],[s*.16,.07,.83],.07,bone);limb(arm,[s*.46,-.05,.57],[s*.27,-.03,.83],.07,bone);}}
  if(!spider){let prev=[0,.50,-.65];for(let i=0;i<7;i++){const a=i*.30,pt=[0,.50+.62*Math.sin(a),-.65-.52*Math.sin(a+.4)];limb(body,prev,pt,.10-i*.006,crystal);part(body,sphere(.12-i*.006,8,6),shell,...pt);prev=pt;}limb(body,prev,[0,1.02,-.71],.055,bone);}
 }else{part(body,sphere(1,10,7),rock,0,.95,0,.39,.52,.28);part(body,sphere(1,10,7),shell,0,1.48,.04,.23,.23,.20);part(body,sphere(.10,8,6),crystal,0,1.03,.26);for(const s of [-1,1]){part(body,sphere(.055,8,6),eye,s*.095,1.51,.22);const arm=joint(s*.39,1.18,0);limb(arm,[0,0,0],[s*.12,-.36,0],.16,rock);part(arm,sphere(1,9,6),shell,s*.12,-.49,.03,.18,.20,.17);const leg=joint(s*.19,.61,0);limb(leg,[0,0,0],[s*.04,-.47,0],.14,rock);part(leg,box(.27,.13,.34),shell,s*.04,-.53,.07);}}
 const rings={};for(const id of ['swipe','slam','charge']){const arc=id==='slam'?Math.PI:id==='charge'?.42:.9,g=new BufferGeometry(),v=[],ix=[];for(let i=0;i<=48;i++){const a=-arc+i*2*arc/48;for(const r of [.95,1])v.push(Math.sin(a)*r,0,Math.cos(a)*r);if(i<48){const k=i*2;ix.push(k,k+1,k+2,k+1,k+3,k+2);}}g.setAttribute('position',new Float32BufferAttribute(v,3));g.setIndex(ix);g.computeVertexNormals();const m=part(root,g,warning,0,.045,0);m.castShadow=false;m.visible=false;rings[id]=m;}return {root,body,limbs,rings};}
const patterns={swipe:{arc:.9,wind:1.0,recovery:1.2,range:2.1},slam:{arc:Math.PI,wind:1.5,recovery:1.75,range:3.0},charge:{arc:.42,wind:.85,recovery:1.4,range:3.4}};
export function realmAttack(e){const p=patterns[e.style||'swipe'];return {...p,range:p.range+e.spec.r*.65};}
export function stepRealmEnemy(e,p,dt,{active=true,patrol=false,lineBlocked=false,targetSpeed=1.5,move=()=>false,hit=()=>{}}={}){dt=Math.max(0,Math.min(.05,dt||0));if(e.dead)return;const d=D(e.pos,p),angle=Math.atan2(p.x-e.pos.x,p.z-e.pos.z);e.moving=false;e.patrolClock=(e.patrolClock||0)+dt;
 const maxSpd=e.spec.boss?1.35:2.0;
 const rampSpeed=goal=>{const cur=e.speed||0,rate=goal<cur?9.5:6.2;e.speed=Math.max(0,cur+Math.max(-rate*dt,Math.min(rate*dt,goal-cur)));};
 if(!active&&!patrol){e.state='idle';e.timer=0;e.cooldown=.5;rampSpeed(0);e.yawRate=(e.yawRate||0)*Math.exp(-dt*8);return;}
 e.cooldown=Math.max(0,e.cooldown-dt);
 if(e.state==='windup'){e.yawRate=0;rampSpeed(0);e.timer-=dt;if(e.timer<=0){const a=realmAttack(e);e.state='recover';e.timer=a.recovery;e.serial++;if(e.style==='charge')move(e.pos.x+Math.sin(e.yaw)*Math.min(.85,d*.35),e.pos.z+Math.cos(e.yaw)*Math.min(.85,d*.35));if(d<=a.range&&Math.abs(wrap(angle-e.yaw))<=a.arc+.02&&Math.abs(e.pos.y-p.y)<2.4)hit(e.spec.damage+(e.style==='charge'?6:0));}return;}
 if(e.state==='recover'){e.yawRate=0;rampSpeed(0);e.timer-=dt;if(e.timer<=0){e.state='idle';e.cooldown=.38;}return;}
 const perceived=active&&canCreaturePerceive({x:e.pos.x,z:e.pos.z,yaw:e.yaw},p,16,{alerted:(e.alert||0)>0||e.hp<e.spec.hp,lineBlocked,targetSpeed,closeHearing:4.0});
 if(perceived){
  e.alert=5.5;
  const {yawError,alignment}=stepInertialYaw(e,angle,dt,{maxTurnRate:e.spec.boss?2.2:2.9,angularAccel:e.spec.boss?8.5:11.5,speed:e.speed||0});
  const order=e.spec.boss?(e.hp<e.spec.hp*.5?['charge','slam','swipe']:['swipe','slam']):['swipe'];e.style=order[e.serial%order.length];const a=realmAttack(e);
  if(d<=a.range-.15&&e.cooldown<=0&&Math.abs(yawError)<.22){e.state='windup';e.timer=a.wind;rampSpeed(0);return;}
  if(d>Math.max(e.spec.r+1.0,a.range-.45)){
   rampSpeed(maxSpd*Math.max(.08,alignment));
   if(e.speed>.04)e.moving=move(e.pos.x+Math.sin(e.yaw)*dt*e.speed,e.pos.z+Math.cos(e.yaw)*dt*e.speed);
   if(!e.moving)e.speed*=.5;
  }else rampSpeed(0);
 }else{
  e.alert=Math.max(0,(e.alert||0)-dt);
  if(patrol&&e.home&&Math.sin(e.patrolClock*.38)>-.25){
   const a=e.patrolClock*.26+(e.spec.x||0),tx=e.home.x+Math.sin(a)*(e.spec.boss?1.6:2.2),tz=e.home.z+Math.cos(a)*1.4;
   if(Math.hypot(tx-e.pos.x,tz-e.pos.z)>.32){
    const {alignment}=stepInertialYaw(e,Math.atan2(tx-e.pos.x,tz-e.pos.z),dt,{maxTurnRate:1.8,angularAccel:6.5,speed:e.speed||0});
    rampSpeed(maxSpd*.38*Math.max(0,alignment));
    if(e.speed>.04)e.moving=move(e.pos.x+Math.sin(e.yaw)*dt*e.speed,e.pos.z+Math.cos(e.yaw)*dt*e.speed);
   }else rampSpeed(0);
  }else{e.state='idle';rampSpeed(0);e.yawRate=(e.yawRate||0)*Math.exp(-dt*8);}
 }}
export class DeepRealmV86{
 constructor(a){this.a=a;this.app=a.app;this.c=this.app.colliders;this.t=this.app.terrainData;this.active=false;this.time=0;this.blessingTimer=0;const t=this.t;this.entry=V(REALM.entrance.x,t.heightAt(REALM.entrance.x,REALM.entrance.z),REALM.entrance.z);this.exit=realmPoint(0,REALM.exit);this.root=new Group();this.root.name='V86 isolated three-level underground realm';this.root.visible=false;this.app.scene.add(this.root);const {geometry,world}=buildRealmGeometry();this.world=world;part(this.root,geometry,realmCaveMaterial());this.lights=[];this.props=[];
  this.enemies=REALM_ENEMIES.map(spec=>{const model=createCreature(spec),home=realmPoint(spec.x,spec.d),e={spec,...model,pos:home.clone(),home,hp:spec.hp,yaw:0,state:'idle',timer:0,cooldown:.5,serial:0,dead:false,style:'swipe',actor:null};e.root.position.copy(home);e.root.rotation.y=0;this.root.add(e.root);if(typeof document!=='undefined'){const rigKind=spec.kind==='golem'&&!spec.boss?'sentinel':spec.kind;loadUndergroundActor(rigKind,{targetHeight:spec.h,targetRadius:spec.r,boss:!!spec.boss}).then(actor=>{if(!actor)return;e.root.add(actor.rig.group);e.actor=actor;e.body.visible=false;});}return e;});
  // Visible stone portals; upgraded to carved 3D dungeon arch GLB in browser.
  this.makeGate(this.app.scene,this.entry,0x4fa998);this.makeGate(this.root,this.exit,0xc5a566);
  this.app.localLights?.add({position:V(this.entry.x,this.entry.y+2.8,this.entry.z),color:new Color(0x70ddc3),intensity:4.8,range:12,kind:'lantern',flicker:.03});
  for(const [j,room] of CHAMBERS.entries())for(const side of [-1,1])for(let k=0;k<3;k++){const d=room.lo+3+k*(room.hi-room.lo-6)/2,{width:w}=realmProfile(d),p=realmPoint(side*(w-2.5),d);const pillarHolder=new Group();pillarHolder.position.copy(p);this.root.add(pillarHolder);const fallbackPillar=part(pillarHolder,cylinder(.48,.73,3.2,8),rock,0,1.6,0);this.props.push({p,r:.73,h:3.2});if(typeof document!=='undefined'){loadDungeonProp('column.glb').then(col=>{if(!col)return;col.scale.setScalar(.68);pillarHolder.add(col);fallbackPillar.visible=false;}).catch(()=>{});}for(let i=0;i<3;i++){const c=part(this.root,cylinder(.02,.19,.75+i*.18,5),crystal,p.x+(i-1)*.30,p.y+3.25+i*.08,p.z);c.rotation.z=(i-1)*.25;}this.addLight(V(p.x,p.y+3.6,p.z),j===0?0xe2ad68:j===1?0x68dfcc:0xd8bfff,22);}
  for(const [d,col] of [[15,0xf0be7a],[23,0xe8a86b],[51,0x76efe0],[63,0x64dfcf],[98,0xdfc8ff],[112,0xe8d4ff],[123,0xf2d09b]]){const p=realmPoint(0,d);this.addLight(V(p.x,p.y+5.2,p.z),col,25);}
  // Distinct silhouettes by zone: overhead web ribs, crystal veins and a ruined throne.
  for(const d of [13,20,24])for(const side of [-1,1]){const w=realmProfile(d).width,p=realmPoint(side*(w-1.9),d);for(let k=0;k<5;k++){const a=k*Math.PI/4;limb(this.root,[p.x,p.y+6,p.z],[p.x+side*.6,p.y+6+Math.sin(a)*2,p.z+Math.cos(a)*2],.027,bone);}}
  for(const d of [49,59,65])for(const side of [-1,1]){const w=realmProfile(d).width,p=realmPoint(side*(w-1.4),d);for(let k=0;k<5;k++){const h=1.1+(k%3)*.4,m=part(this.root,cylinder(.03,.24,h,5),crystal,p.x+(k%2)*.25,p.y+h*.5,p.z+(k-2)*.38);m.rotation.z=(k-2)*.17;}this.props.push({p,r:.85,h:2.1});}
  const throne=realmPoint(0,129);this.thronePos=throne;part(this.root,box(3.5,.55,2.2),rock,throne.x,throne.y+.275,throne.z);part(this.root,box(2.4,3.4,.5),shell,throne.x,throne.y+1.7,throne.z-.65);part(this.root,torus(.42,.045,6,24),gold,throne.x,throne.y+2.2,throne.z-.36);this.props.push({p:throne,r:1.65,h:3.4});
  for(const d of [4,32,39,76,84,129]){const p=realmPoint(0,d);this.addLight(V(p.x,p.y+4,p.z),0xe8bd78,13);for(const side of [-1,1])part(this.root,box(.18,.06,1.2),crystal,p.x+side*1.6,p.y+.05,p.z);}
  // Interactive Boss Golden Chests & Elixir Shrines (placed in side alcoves clear of central route).
  this.chests=REALM_CHESTS.map(spec=>{const pos=realmPoint(spec.x,spec.d),g=new Group();g.position.copy(pos);g.rotation.y=spec.yaw;this.root.add(g);const fb=part(g,box(.85,.62,.62),gold,0,.31,0);const entry={...spec,pos,g,lid:null,opened:false};if(typeof document!=='undefined'){loadDungeonProp('chest_gold.glb').then(art=>{if(!art)return;art.scale.setScalar(.82);art.position.y=.15;fb.visible=false;g.add(art);art.traverse?.(o=>{if(o.name==='ChestTop')entry.lid=o;});}).catch(()=>{});}this.addLight(V(pos.x,pos.y+1.4,pos.z),0xffd26e,7);return entry;});
  this.elixirs=REALM_ELIXIRS.map(spec=>{const pos=realmPoint(spec.x,spec.d),g=new Group();g.position.copy(pos);this.root.add(g);part(g,cylinder(.42,.54,.68,10),rock,0,.34,0);const flask=part(g,sphere(.18,10,8),crystal,0,.86,0);const entry={...spec,pos,g,flask,usedAt:-99};if(typeof document!=='undefined'){loadDungeonProp('potion.glb').then(art=>{if(!art)return;art.scale.setScalar(.42);art.position.y=.69;flask.visible=false;g.add(art);entry.flask=art;}).catch(()=>{});}this.addLight(V(pos.x,pos.y+1.3,pos.z),0x6effdf,8);return entry;});
  if(typeof document!=='undefined'){
   for(const [x,d] of [[-2.4,128.4],[2.4,128.4],[-2.7,33],[2.7,77]]){const pos=realmPoint(x,d);loadDungeonProp('candelabrum.glb').then(art=>{if(!art)return;art.position.copy(pos);art.scale.setScalar(.95);this.root.add(art);}).catch(()=>{});}
   for(const [x,d,ry] of [[-8.6,15,.5],[8.5,21,-1.1],[-10.2,102,.8]]){const pos=realmPoint(x,d);loadDungeonProp('bones.glb').then(art=>{if(!art)return;art.position.copy(pos);art.rotation.y=ry;art.scale.setScalar(.85);this.root.add(art);}).catch(()=>{});}
   for(const [x,d,ry] of [[-10.5,53,.4],[11.2,94,-.7]]){const pos=realmPoint(x,d);loadDungeonProp('column_broken.glb').then(art=>{if(!art)return;art.position.copy(pos);art.rotation.y=ry;art.scale.setScalar(.75);this.root.add(art);}).catch(()=>{});}
  }
 }
 makeGate(parent,p,color){const g=new Group();g.position.copy(p);parent.add(g);const fallback=new Group();g.add(fallback);for(const s of [-1,1]){part(fallback,cylinder(.22,.32,2.4,8),rock,s*1.22,1.2,0);const q=V(p.x+s*1.22,p.y,p.z);if(parent===this.root)this.props.push({p:q,r:.32,h:2.4});else this.c.addCylinder(q.x,q.z,.32,q.y,q.y+2.4,{tag:'v86:entry-post'});}part(fallback,torus(1.2,.16,8,36,Math.PI),material(color,0x23605a),0,2.4,0);part(fallback,box(2.3,.12,.65),rock,0,.06,0);if(typeof document!=='undefined'){loadDungeonProp('arch.glb').then(art=>{if(!art)return;art.scale.set(.74,.86,.82);g.add(art);fallback.visible=false;}).catch(()=>{});}return g;}
 addLight(p,color,range){const l=this.app.localLights?.add({position:p,color:new Color(color),intensity:0,range,kind:'lantern',flicker:.025});if(l)this.lights.push(l);}
 get w(){return this.app.game?.state;}
 safe(){return !landCoop(this.app)&&canPersonal(this.app)&&this.app.player.mode==='walk'&&this.a.hp>0&&!this.a.deathTimer&&!this.app.player.carryingChest;}
 near(p,q,r=2.4){return D(p,q)<r&&Math.abs(p.y-q.y)<1.8;}
 wants(p){if(!this.safe())return false;if(!this.active)return this.near(p,this.entry);return this.near(p,this.exit)||this.chests.some(c=>this.near(p,c.pos,2.5))||this.elixirs.some(e=>this.near(p,e.pos,2.4))||this.near(p,this.thronePos,3.1);}
 register(director,player){if(!this.safe()||this.a.pendingStrike)return;const pos=player.position;
  if(!this.active){
   if(this.a.battleTimer>0||!this.near(pos,this.entry))return;
   if(strikeLineBlocked(this.c,{x:pos.x,y:pos.y+1,z:pos.z},{x:this.entry.x,y:this.entry.y+1,z:this.entry.z},.2))return;
   director.add({id:'v86:portal',position:this.entry,range:2.4,heightRange:1.8,priority:110,label:this.a.stance?'E 自动收刀并进入深层地下王国（单人）':'E 进入深层地下王国（单人）',perform:()=>this.transition(true)},player);
   return;
  }
  if(this.a.battleTimer<=0&&this.near(pos,this.exit)&&!strikeLineBlocked(this.c,{x:pos.x,y:pos.y+1,z:pos.z},{x:this.exit.x,y:this.exit.y+1,z:this.exit.z},.2)){
   director.add({id:'v86:portal',position:this.exit,range:2.4,heightRange:1.8,priority:110,label:this.a.stance?'E 自动收刀并返回沉岩洞':'E 返回沉岩洞',perform:()=>this.transition(false)},player);
  }
  for(const ch of this.chests){
   if(!this.near(pos,ch.pos,2.5))continue;
   const boss=this.enemies.find(e=>e.spec.id===ch.bossId),unlocked=!!boss?.dead,receipt='land:v87:'+ch.id,paid=!!this.w?.rewardReceipts?.includes(receipt);
   director.add({id:'v87:'+ch.id,position:ch.pos,range:2.5,heightRange:1.8,priority:108,label:!unlocked?`🔒 ${ch.name} · 击败${boss?.spec.name||'首领'}后开启`:ch.opened||paid?`${ch.name} · 已开启`:`✦ ${ch.name} · E 开启秘宝`,perform:()=>{
    if(!unlocked){this.a._message(`宝箱受符文封印，请先击败本厅首领「${boss?.spec.name}」！`,3.5);return;}
    if(this.a.stance)this.a.sheathe?.(true);
    ch.opened=true;if(ch.lid)ch.lid.rotation.z=1.02;
    this.a.hp=Math.min(100,this.a.hp+45);this.a.stamina=100;
    if(paid){this.a._message(`${ch.name}已开启过，残余灵气为你恢复了45点生命与全部体力。`,4);return;}
    if(this.w?.grantMoney?.(ch.coins,receipt))this.a._message(`✦ 开启${ch.name}！获得 ${ch.coins} 金币，生命与体力大幅恢复！`,5);
    else this.a._message(`✦ 开启${ch.name}！生命与体力已恢复。`,4);
   }},player);
  }
  for(const ex of this.elixirs){
   if(!this.near(pos,ex.pos,2.4))continue;
   const cd=Math.max(0,20-(this.time-ex.usedAt));
   director.add({id:'v87:'+ex.id,position:ex.pos,range:2.4,heightRange:1.8,priority:106,label:cd>0?`${ex.name} · 凝聚中 ${Math.ceil(cd)}s`:`✦ ${ex.name} · E 饮用灵药（恢复生命/体力）`,perform:()=>{
    if(cd>0){this.a._message(`灵药正在重新凝聚（剩余 ${Math.ceil(cd)} 秒）。`,2.5);return;}
    if(this.a.stance)this.a.sheathe?.(true);
    ex.usedAt=this.time;this.a.hp=Math.min(100,this.a.hp+65);this.a.stamina=100;
    this.a._message('✦ 饮下深渊灵药：生命恢复 +65，体力已回满！',4);
   }},player);
  }
  if(this.near(pos,this.thronePos,3.2)){
   director.add({id:'v87:throne-stele',position:this.thronePos,range:3.2,heightRange:2.2,priority:105,label:this.blessingTimer>0?`✦ 失落王座古铭 · 深渊战意生效中（${Math.ceil(this.blessingTimer)}s）`:'✦ 失落王座古铭 · E 觉醒深渊战意（近战伤害+25%）',perform:()=>{
    this.blessingTimer=180;this.a.stamina=100;
    this.a._message('✦ 古王战意觉醒：180秒内深渊近战伤害提升 25%！',5);
   }},player);
  }
 }
 attach(){if(!this.c.triangleWorlds.includes(this.world))this.c.triangleWorlds.push(this.world);for(const p of this.props){if(!p.collider)p.collider=this.c.addCylinder(p.p.x,p.p.z,p.r,p.p.y,p.p.y+p.h,{tag:'v86:pillar',solid:false});p.collider.solid=true;}for(const e of this.enemies){if(!e.collider)e.collider=this.c.addCylinder(e.pos.x,e.pos.z,e.spec.r,e.pos.y,e.pos.y+e.spec.h,{tag:'v86:'+e.spec.id,solid:false});e.collider.solid=false;}}
 detach(){const i=this.c.triangleWorlds.indexOf(this.world);if(i>=0)this.c.triangleWorlds.splice(i,1);for(const o of [...this.props,...this.enemies])if(o.collider)o.collider.solid=false;this.root.visible=false;for(const l of this.lights)l.intensity=0;this.active=false;}
 reset(){this.blessingTimer=0;for(const e of this.enemies){e.pos.copy(e.home);e.root.position.copy(e.home);e.root.rotation.y=0;e.root.visible=true;e.hp=e.spec.hp;e.dead=false;e.state='idle';e.timer=0;e.cooldown=.5;e.serial=0;e.yaw=0;e.yawRate=0;e.speed=0;e.alert=0;if(e.actor){e.actor._deadPlayed=false;e.actor._lastAttackSerial=-1;e.actor._oneShotRemaining=0;}for(const r of Object.values(e.rings))r.visible=false;}for(const ch of this.chests){ch.opened=false;if(ch.lid)ch.lid.rotation.z=0;}}
 transition(enter){if(!this.safe()||this.a.pendingStrike||this.a.battleTimer>0||enter===this.active||!this.near(this.app.player.position,enter?this.entry:this.exit))return false;if(this.a.stance){if(this.a.sheathe)this.a.sheathe(true);else this.a.stance=false;}const p=this.app.player,target=enter?realmPoint(0,REALM.arrival):V(REALM.returnPoint.x,this.t.heightAt(REALM.returnPoint.x,REALM.returnPoint.z),REALM.returnPoint.z);if(enter)this.attach();if(!canStandAt(this.c,target)){if(enter)this.detach();this.a._message('入口或返程位置被阻挡，请重试。',4);return false;}if(enter){this.reset();this.active=true;this.root.visible=true;for(const l of this.lights)l.intensity=6.4;}else this.detach();p.position.copy(target);p.velocity.set(0,0,0);p.mode='walk';p.grounded=true;p.yaw=enter?0:Math.PI;p.pitch=0;p._camY=null;p.camOff=p.camOffV=0;p._lastSafeLand=target.clone();p._previousSafeLand=null;this.app.input.resetPhysicalState?.();this.a._message(enter?'进入深层地下王国：三座大厅、九只怪物、三口首领秘宝金箱与灵药祭坛。':'已返回沉岩洞。',6);return true;}
 update(dt){if(!this.active)return;const p=this.app.player,point=p.position,pSpd=Math.hypot(p.velocity?.x||0,p.velocity?.z||0);if(!realmContains(point,3)||landCoop(this.app)){const q=V(REALM.returnPoint.x,this.t.heightAt(REALM.returnPoint.x,REALM.returnPoint.z),REALM.returnPoint.z);this.detach();if(canStandAt(this.c,q)){p.position.copy(q);p.velocity.set(0,0,0);p.mode='walk';p._lastSafeLand=q.clone();p._previousSafeLand=null;p._camY=null;}return;}this.time+=dt;this.blessingTimer=Math.max(0,this.blessingTimer-dt);
  for(const ex of this.elixirs)if(ex.flask){ex.flask.visible=this.time-ex.usedAt>=20;ex.flask.rotation.y=this.time*1.4;}
  for(const e of this.enemies){if(e.dead){e.root.visible=false;e.collider.solid=false;continue;}const d=D(point,e.pos);e.root.visible=true;const room=CHAMBERS[e.spec.room],inRoom=REALM.z-point.z>=room.lo-2&&REALM.z-point.z<=room.hi+2,active=this.safe()&&inRoom&&d<16&&Math.abs(point.y-e.pos.y)<3,patrol=this.safe()&&d<34;const oldSolid=e.collider.solid;e.collider.solid=false;const lineBlocked=d<18?strikeLineBlocked(this.c,{x:e.pos.x,y:e.pos.y+1.15,z:e.pos.z},{x:point.x,y:point.y+1.15,z:point.z},.14):true;e.collider.solid=oldSolid;const move=(x,z)=>{const depth=REALM.z-z;if(depth<room.lo+.7||depth>room.hi-.7||Math.abs(x-REALM.x)>realmProfile(depth).width-e.spec.r-1)return false;const next=V(x,realmProfile(depth).y,z);e.collider.solid=false;const r=moveLand(this.c,e.pos,next,{radius:e.spec.r,height:Math.max(e.spec.h,2*e.spec.r+.02),grounded:true,stepHeight:.3,groundAt:(x,z)=>realmProfile(REALM.z-z).y});e.collider.solid=true;if(D(r,e.pos)<.001||D(r,point)<e.spec.r+.48)return false;e.pos.set(r.x,r.y,r.z);return true;};const hit=damage=>{const old=e.collider.solid;e.collider.solid=false;const blocked=strikeLineBlocked(this.c,{x:e.pos.x,y:e.pos.y+1,z:e.pos.z},{x:point.x,y:point.y+1,z:point.z},.15);e.collider.solid=old;if(!blocked)this.a._takeDamage(damage);};stepRealmEnemy(e,point,dt,{active,patrol,lineBlocked,targetSpeed:pSpd,move,hit});e.root.position.copy(e.pos);e.root.rotation.y=e.yaw;e.collider.x=e.pos.x;e.collider.z=e.pos.z;e.collider.yMin=e.pos.y;e.collider.yMax=e.pos.y+e.spec.h;e.collider.solid=d>e.spec.r+.35&&d<40;if(e.actor){syncUndergroundRig(e.actor,dt,{moving:e.moving,speed:e.speed||0,refSpeed:e.spec.boss?1.35:2.0,attacking:e.state==='windup',heavy:e.style==='slam'||e.style==='charge',attackSerial:e.serial+1,windupDuration:realmAttack(e).wind});}else{e.body.position.y=e.moving?.06*Math.sin(this.time*10):0;e.body.rotation.x=e.state==='windup'?-.15:e.state==='recover'?.12:0;for(const [i,l] of e.limbs.entries())l.rotation.x=(e.moving?.30:.03)*Math.sin(this.time*(e.moving?9:2)+i*1.6);}for(const [id,r] of Object.entries(e.rings)){r.visible=e.state==='windup'&&e.style===id;r.scale.setScalar(realmAttack(e).range);}}}
 strike(swing,p,dir){if(!this.active||!this.safe())return false;let any=false;const mult=this.blessingTimer>0?1.25:1;for(const e of this.enemies){if(e.dead||swing.targetsHit.has('v86:'+e.spec.id)||Math.abs(e.pos.y-p.y)>2.5)continue;const a={x:p.x,y:p.y+1,z:p.z},b={x:e.pos.x,y:e.pos.y+1,z:e.pos.z};if(!sweptBladeContact(swing,a,dir,b,e.spec.r))continue;const old=e.collider.solid;e.collider.solid=false;const blocked=strikeLineBlocked(this.c,a,b,.12);e.collider.solid=old;if(blocked)continue;swing.targetsHit.add('v86:'+e.spec.id);any=true;e.alert=6.0;e.hp=Math.max(0,e.hp-swing.damage*mult*(e.state==='recover'?1.3:1));if(e.hp<=0){const id='land:v86:'+e.spec.id,paid=this.w?.rewardReceipts?.includes(id);if(paid||this.w?.grantMoney(e.spec.coins,id)){e.dead=true;e.root.visible=false;e.collider.solid=false;const chestHint=e.spec.boss?' · 本厅秘宝金箱已解封！':'';this.a._message(e.spec.name+' 已击败'+(paid?'（重复挑战）':'，获得 '+e.spec.coins+' 金币')+chestHint,4.5);}else{e.hp=1;this.a._message('奖励保存失败，请再次攻击。',4);}}else triggerUndergroundHit(e.actor);}return any;}
 hud(){const p=this.app.freeCam&&this.app.camera?.position?this.app.camera.position:this.app.player.position;if(!this.active){if(D(p,this.entry)<180){const bearing=(Math.round(Math.atan2(this.entry.x-p.x,p.z-this.entry.z)*180/Math.PI)+360)%360;return '深层地下王国入口 · '+Math.round(D(p,this.entry))+'m / '+bearing+'° · 雕花石拱门，靠近 E 进入';}return '';}const d=REALM.z-p.z,room=CHAMBERS.find(r=>d>=r.lo&&d<=r.hi),near=this.enemies.filter(e=>!e.dead).sort((a,b)=>D(p,a.pos)-D(p,b.pos))[0],count=this.enemies.filter(e=>e.dead).length,openChests=this.chests.filter(c=>c.opened||this.w?.rewardReceipts?.includes('land:v87:'+c.id)).length;return '深层地下王国 · '+(room?.name||'连接坡道')+' · 击败 '+count+'/9 · 秘宝 '+openChests+'/3'+(this.blessingTimer>0?' · ✦战意+25%':'')+'\n'+(near?near.spec.name+' '+Math.ceil(near.hp)+'/'+near.spec.hp+' · '+Math.round(D(p,near.pos))+'m · '+(near.state==='windup'?'蓄力！'+({swipe:'横扫',slam:'震荡',charge:'突刺'}[near.style]):near.state==='recover'?'收招反击':'可挑战'):'怪物已肃清，记得开启各厅首领金箱！')+'\n坡道设灵药补给台 · 入口返程 '+Math.round(D(p,this.exit))+'m（按 E 返回）';}
}

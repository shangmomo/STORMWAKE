import { canCreaturePerceive, stepInertialYaw, stepInertialVelocity } from './CreatureKinematicsV88.js';
// V37/V88 island-boss encounter: deterministic, bounded, server-portable AI with
// realistic directional vision cone, smooth angular inertia, and bell-curve lunge kinematics.
const hypot = Math.hypot;
const unit = (x,z) => {const d=hypot(x,z)||1;return [x/d,z/d];};
const finite = n => Number.isFinite(n) ? n : 0;
export const CORSAIR = Object.freeze({
  arena:{x:390,z:-512,radius:16}, hp:720, speed:3.8, reach:2.8, leash:18,
  attacks:Object.freeze({cutlass:{windup:.72,recovery:.68,damage:17,range:3.0},
    lunge:{windup:.87,recovery:.88,damage:24,range:2.8},
    whirl:{windup:1.10,recovery:1.05,damage:20,range:4.2},
    feint:{windup:.54,recovery:.62,damage:12,range:2.6}})
});
export function newCorsairState(x=CORSAIR.arena.x,z=CORSAIR.arena.z){
  return {x,z,homeX:x,homeZ:z,yaw:0,yawRate:0,alert:0,patrolClock:0,lungeTotal:.34,hp:CORSAIR.hp,maxHp:CORSAIR.hp,
    state:'idle',timer:0,cooldown:.8,attackSerial:0,attackStyle:'cutlass',
    vx:0,vz:0,strafeSign:1,phase:1,hitSerial:-1,dead:false};
}
export function advanceCorsair(e, target, rawDt, {active=true,lineBlocked=false,targetSpeed=1.5}={}){
  const dt=Math.min(.05,Math.max(0,finite(rawDt)));
  if(e.dead||!active||dt===0)return {moving:false,strike:false,style:e.attackStyle,speed:0};
  const dx=target.x-e.x,dz=target.z-e.z,dist=hypot(dx,dz);
  const [ux,uz]=unit(dx,dz), leash=hypot(e.x-e.homeX,e.z-e.homeZ);
  const phase=e.hp<e.maxHp*.42?2:1;
  e.strafeSign=Number.isFinite(e.strafeSign)&&e.strafeSign!==0?e.strafeSign:1;
  e.patrolClock=(e.patrolClock||0)+dt;
  const curSpeed=hypot(e.vx||0,e.vz||0);
  const turnTo=angle=>stepInertialYaw(e,angle,dt,{maxTurnRate:3.2,angularAccel:14.0,speed:curSpeed,speedTurnDamping:.08});
  e.phase=phase;e.cooldown=Math.max(0,e.cooldown-dt);
  const perceived=canCreaturePerceive(e,target,26,{
    alerted:(e.alert||0)>0||e.hp<e.maxHp,
    lineBlocked,
    targetSpeed,
    closeHearing:5.4,
  });
  let strike=false,wantVx=0,wantVz=0;
  // Recovering or staggered bosses visibly leave an opening; do not chase.
  if(['telegraph','recover','stagger','lunge'].includes(e.state)){
    e.yawRate=(e.yawRate||0)*Math.exp(-dt*12);
    e.timer-=dt;
    if(e.state==='lunge'){
      const total=e.lungeTotal||.34;
      const u=Math.max(0,Math.min(1,1-e.timer/total));
      // Smooth bell-curve surge: accelerates from rest and brakes cleanly (no velocity teleport)
      const surge=(phase===2?13.4:10.8)*Math.sin(u*Math.PI);
      wantVx=e.dashX*surge;
      wantVz=e.dashZ*surge;
      strike=true; // the caller de-duplicates by attackSerial
      if(e.timer<=0){e.state='recover';e.timer=CORSAIR.attacks.lunge.recovery;}
    } else if(e.timer<=0){
      if(e.state==='telegraph'){
        const style=e.attackStyle;
        e.attackSerial++;
        if(style==='lunge') {
          e.state='lunge';e.lungeTotal=.34;e.timer=.34;
          [e.dashX,e.dashZ]=[Math.sin(e.yaw),Math.cos(e.yaw)];
          strike=true;
        } else {e.state='recover';e.timer=CORSAIR.attacks[style].recovery;strike=true;}
      } else {e.state=perceived?'circle':'idle';e.timer=.48;}
    }
  }else if(leash>CORSAIR.leash || (!perceived&&leash>2.8)){
    e.state='return';
    e.alert=Math.max(0,(e.alert||0)-dt*1.5);
    const [bx,bz]=unit(e.homeX-e.x,e.homeZ-e.z);
    const {alignment}=turnTo(Math.atan2(bx,bz));
    const fwd=Math.max(.08,alignment)*4.2;
    wantVx=Math.sin(e.yaw)*fwd;wantVz=Math.cos(e.yaw)*fwd;
  }else if(perceived){
    e.alert=5.5;
    const heading=Math.atan2(ux,uz);
    const {yawError}=turnTo(heading);
    if(e.cooldown<=0&&dist<(phase===2?8.5:6.6)&&Math.abs(yawError)<.35){
      e.state='telegraph';
      const patterns=phase===1?['cutlass','lunge','feint','whirl']:['feint','lunge','whirl','cutlass'];
      e.attackStyle=patterns[e.attackSerial%patterns.length];
      e.timer=CORSAIR.attacks[e.attackStyle].windup*(phase===2?.82:1);
      e.cooldown=e.timer+CORSAIR.attacks[e.attackStyle].recovery+.38;
      // Freeze attack heading to preserve readable telegraphs.
    } else {
      e.state='circle';
      e.timer-=dt;
      if(e.timer<=0){e.strafeSign*=-1;e.timer=1.15+((e.attackSerial%3)*.35);}
      const distanceDrive=dist>5.2?1:dist<3.2?-.50:0;
      const side=phase===2?2.45:1.75;
      wantVx=(ux*distanceDrive*CORSAIR.speed-uz*e.strafeSign*side);
      wantVz=(uz*distanceDrive*CORSAIR.speed+ux*e.strafeSign*side);
    }
  }else {
    e.alert=Math.max(0,(e.alert||0)-dt);
    // Calm camp inspection patrol when player hasn't entered his sight cone
    const a=e.patrolClock*.24;
    const px=e.homeX+Math.sin(a)*2.6,pz=e.homeZ+Math.cos(a)*1.8;
    const pd=hypot(px-e.x,pz-e.z);
    if(pd>.35&&Math.sin(e.patrolClock*.4)>-.25){
      e.state='patrol';
      const {alignment}=turnTo(Math.atan2(px-e.x,pz-e.z));
      const spd=1.15*Math.max(0,alignment);
      wantVx=Math.sin(e.yaw)*spd;wantVz=Math.cos(e.yaw)*spd;
    }else{
      e.state='idle';
      e.yawRate=(e.yawRate||0)*Math.exp(-dt*8);
    }
  }
  const outSpeed=e.state==='lunge'
    ? (e.vx=wantVx,e.vz=wantVz,hypot(wantVx,wantVz))
    : stepInertialVelocity(e,wantVx,wantVz,dt,{accel:11.5,brake:14.5});
  let moving=outSpeed>.06;
  if(moving && leash>=CORSAIR.leash && (e.vx*(e.x-e.homeX)+e.vz*(e.z-e.homeZ))>0){
    e.vx=0;e.vz=0;moving=false;
  }
  const cfg=CORSAIR.attacks[e.attackStyle] || CORSAIR.attacks.cutlass;
  return {moving,strike,style:e.attackStyle,range:cfg.range,damage:cfg.damage*(phase===2?1.12:1),
    phase,telegraph:e.state==='telegraph',exposed:e.state==='recover',speed:hypot(e.vx,e.vz)};
}

export function corsairAttackFacing(e,target){if(e.attackStyle==='whirl')return true;const angle=Math.atan2(target.x-e.x,target.z-e.z);return Math.abs(Math.atan2(Math.sin(angle-e.yaw),Math.cos(angle-e.yaw)))<(e.attackStyle==='lunge'?.62:1.0);}

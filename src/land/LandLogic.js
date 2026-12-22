import {advanceLurker,LURKER} from './LurkerV83.js';
import {advanceBear} from './BearBrainV73.js';
import { advanceCorsair, CORSAIR } from './LandCorsairBrain.js';
import { canCreaturePerceive, stepInertialYaw, stepInertialVelocity } from './CreatureKinematicsV88.js';
// STORMWAKE V31: CPU-only land expedition, enemy AI and safe save migration.
// Keeping this module independent of the renderer makes encounter timing testable.

export const LAND_SAVE_KEY = 'tidewater:land-expedition:v31';

export const LAND_SITES = Object.freeze( {
	board: { x: 57, z: -80 },
	forest: { x: -43, z: -167 },
	lighthouse: { x: -140, z: -260 },
	// Terrain-tested switchbacks: path replanned at 2m lattice resolution and
	// compressed only where sub-meter interpolation stays under 0.60 gradient.
	trail: [ [ 57, -80 ], [ 20, -132 ], [ -30, -164 ], [ -82, -208 ],
		[ -98, -220 ], [ -136, -220 ], [ -138, -220 ], [ -142, -220 ],
		[ -144, -254 ], [ -140, -260 ] ],
	// These are walkable terrain placements; height is sampled at runtime.
	mirrors: [ [ -151, -257 ], [ -136, -247 ], [ -129, -265 ] ],
} );

export const LAND_SPECIES = Object.freeze( {
	lurker:{name:'岩湖潜伏者 · Lurker',hp:LURKER.hp,speed:0,sight:9,reach:3.15,windup:1.05,recovery:1.8,damage:23,reward:LURKER.reward},
	bear: {name:'灰苔棕熊',hp:235,speed:4.6,sight:15,reach:2.4,windup:.85,recovery:3.15,damage:23,reward:60},
	crab: { name: '潮蚀寄居兽', hp: 68, speed: 2.0, sight: 16, reach: 2.0, windup: .82, recovery: .95, damage: 12, reward: 8 },
	hound: { name: '夜影猎犬', hp: 52, speed: 3.6, sight: 24, reach: 1.9, windup: .48, recovery: .72, damage: 10, reward: 11 },
	wraith: { name: '失落水手', hp: 92, speed: 2.3, sight: 22, reach: 2.5, windup: .95, recovery: 1.05, damage: 16, reward: 17 },
	warden: { name: '灯塔守望者', hp: 520, speed: 2.75, sight: 36, reach: 3.65, windup: 1.26, recovery: 1.05, damage: 22, reward: 250 },
	corsair: { name: '荒潮船长 · 巴尔博萨', hp: CORSAIR.hp, speed: CORSAIR.speed, sight: 26, reach: CORSAIR.reach, windup: .72, recovery: .8, damage: 17, reward: 180 },
	skeleton: { name: '潮蚀骸骨水手', hp: 115, speed: 3.1, sight: 24, reach: 2.35, windup: .68, recovery: .88, damage: 15, reward: 24 },
} );

export function restoreLandSave( raw ) {
	const data = raw && typeof raw === 'object' ? raw : {};
	return {
		stage: Number.isInteger( data.stage ) ? Math.max( 0, Math.min( 4, data.stage ) ) : 0,
		mirrors: Array.from( { length: 3 }, ( _, i ) => Number.isInteger( data.mirrors?.[ i ] ) ?
			( ( data.mirrors[ i ] % 4 ) + 4 ) % 4 : 0 ),
		kills: Number.isInteger( data.kills ) ? Math.max( 0, Math.min( 99999, data.kills ) ) : 0,
		shrineFound: data.shrineFound === true,
		lastRaidDay: Number.isInteger( data.lastRaidDay ) ? Math.max( 0, data.lastRaidDay ) : 0,
	};
}

export function landPhase( hour, restored = false ) {
	const h = ( ( Number.isFinite( hour ) ? hour : 12 ) % 24 + 24 ) % 24;
	if ( restored ) return h >= 20 || h < 4 ? 'guarded-night' : 'calm';
	if ( h >= 20 || h < 4 ) return 'invasion';
	if ( h >= 18.5 && h < 20 ) return 'warning';
	return 'calm';
}

export function allMirrorsAligned( angles ) {
	return Array.isArray( angles ) && angles.length === 3 && angles.every( ( a, i ) => a === [ 2, 1, 3 ][ i ] );
}

export function rotateMirror( angles, index ) {
	if ( !Array.isArray( angles ) || index < 0 || index > 2 ) return false;
	angles[ index ] = ( ( angles[ index ] || 0 ) + 1 ) % 4;
	return allMirrorsAligned( angles );
}

export function createLandEnemy( id, type, x, z, options = {} ) {
	const cfg = LAND_SPECIES[ type ];
	if ( !cfg ) throw new Error( `Unknown land creature ${type}` );
	const seed = ( Math.abs( Math.round( x * 7 + z * 13 ) ) % 19 ) * .33;
	return { id, type, x, z, homeX: x, homeZ: z, yaw: 0, yawRate: 0, patrolClock: seed, hp: cfg.hp, maxHp: cfg.hp,
		state: 'idle', timer: 0, cooldown: .4, vx: 0, vz: 0, alert: 0, attackSerial: 0, attackStyle: 'claw',
		persistent: !! options.persistent, raid: !! options.raid, dead: false, ...options };
}

// Returns a single contact event when windup expires. No direct damage is dealt
// here: the game layer decides whether a timed dodge, guard or range check wins.
export function advanceLandEnemy( e, target, dt, { active = true, illuminated = false, lineBlocked = false, targetSpeed = 1.5 } = {} ) {
	dt = Math.max( 0, Math.min( .05, Number.isFinite( dt ) ? dt : 0 ) );
	const cfg = LAND_SPECIES[ e.type ];
	if(e.type==='lurker')return advanceLurker(e,target,dt,{active,lineBlocked,targetSpeed});
	if(e.type==='bear')return advanceBear(e,target,dt,{active,lineBlocked,targetSpeed});
	if (e.type === 'corsair') return advanceCorsair(e,target,dt,{active,lineBlocked,targetSpeed});
	if ( !cfg || e.dead || !active ) return { strike: false, moving: false, speed: 0 };
	const dx = target.x - e.x, dz = target.z - e.z, distance = Math.hypot( dx, dz );
	const speed = cfg.speed * ( e.type === 'warden' && e.hp < cfg.hp * .5 ? 1.32 : 1 );
	const retreat = e.type === 'wraith' && illuminated;
	const approachX = distance > .001 ? dx / distance : 0;
	const approachZ = distance > .001 ? dz / distance : 0;
	e.cooldown = Math.max( 0, e.cooldown - dt );
	e.patrolClock = ( e.patrolClock || 0 ) + dt;
	const curSpeed = Math.hypot( e.vx || 0, e.vz || 0 );
	const heading = Math.atan2( dx, dz );
	const maxTurnRate = e.type === 'warden' ? 1.85 : e.type === 'hound' ? 3.3 : 2.65;
	const angularAccel = e.type === 'warden' ? 6.8 : 10.5;
	const turn = ( goal ) => stepInertialYaw( e, goal, dt, { maxTurnRate, angularAccel, speed: curSpeed } );

	const perceived = canCreaturePerceive( e, target, cfg.sight, {
		alerted: ( e.alert || 0 ) > 0 || !!e.raid || !!e.corsairGuard || e.hp < e.maxHp,
		lineBlocked,
		targetSpeed,
		closeHearing: e.type === 'hound' ? 5.2 : 3.6,
	} );
	const homeDistance = Math.hypot( e.x - e.homeX, e.z - e.homeZ );
	const leash = e.type === 'warden' ? 18 : 34;
	const returning = homeDistance > leash || ( !perceived && homeDistance > 2.6 && !retreat );

	let strike = false, moving = false, strikeStyle = 'claw';
	let wantVx = 0, wantVz = 0;

	if ( e.state === 'stagger' || e.state === 'telegraph' || e.state === 'recover' ) {
		e.yawRate = ( e.yawRate || 0 ) * Math.exp( -dt * 10 );
		e.timer -= dt;
		if ( e.timer <= 0 ) {
			if ( e.state === 'telegraph' ) {
				strike = true;
				strikeStyle = e.attackStyle;
				e.attackSerial ++;
				e.state = 'recover';
				e.timer = cfg.recovery;
			} else e.state = perceived ? 'chase' : 'idle';
		}
	} else if ( returning ) {
		e.state = 'return';
		e.alert = Math.max( 0, ( e.alert || 0 ) - dt * 1.4 );
		const homeHeading = Math.atan2( e.homeX - e.x, e.homeZ - e.z );
		const { alignment } = turn( homeHeading );
		const forwardScale = Math.max( 0, alignment );
		wantVx = Math.sin( e.yaw ) * cfg.speed * .72 * forwardScale;
		wantVz = Math.cos( e.yaw ) * cfg.speed * .72 * forwardScale;
	} else if ( perceived && !retreat ) {
		e.state = 'chase';
		e.alert = 5.0;
		const { yawError, alignment } = turn( heading );
		const strikeReach = e.type === 'warden' ? 6.2 : cfg.reach;
		if ( distance < strikeReach && e.cooldown <= 0 && ( Math.abs( yawError ) < ( e.type === 'warden' ? .62 : .48 ) || distance < 1.25 ) ) {
			e.state = 'telegraph';
			e.attackStyle = e.type === 'warden' ? [ 'sweep', 'shockwave', 'rush' ][ e.attackSerial % 3 ] : 'claw';
			const windup = cfg.windup * ( e.attackStyle === 'shockwave' ? 1.18 : e.attackStyle === 'rush' ? .73 : 1 ) *
				( e.type === 'warden' && e.hp < cfg.hp * .5 ? .78 : 1 );
			e.timer = windup;
			e.cooldown = windup + cfg.recovery + .18;
		} else if ( distance > cfg.reach * .72 ) {
			const forwardScale = Math.max( 0.08, alignment );
			wantVx = Math.sin( e.yaw ) * speed * forwardScale;
			wantVz = Math.cos( e.yaw ) * speed * forwardScale;
		}
	} else {
		e.alert = Math.max( 0, ( e.alert || 0 ) - dt );
		if ( retreat && distance < 11 ) {
			e.state = 'flee';
			turn( Math.atan2( -approachX, -approachZ ) );
			wantVx = -approachX * cfg.speed * 1.3;
			wantVz = -approachZ * cfg.speed * 1.3;
		} else if ( e.type !== 'warden' && Math.sin( e.patrolClock * .42 ) > -.15 ) {
			// Calm sentry patrol around home so creatures have living, directional sightlines
			e.state = 'patrol';
			const a = e.patrolClock * .26;
			const px = e.homeX + Math.sin( a ) * 2.2;
			const pz = e.homeZ + Math.cos( a ) * 2.2;
			const pd = Math.hypot( px - e.x, pz - e.z );
			if ( pd > .35 ) {
				const { alignment } = turn( Math.atan2( px - e.x, pz - e.z ) );
				const walkSpd = cfg.speed * .38 * Math.max( 0, alignment );
				wantVx = Math.sin( e.yaw ) * walkSpd;
				wantVz = Math.cos( e.yaw ) * walkSpd;
			}
		} else {
			e.state = 'idle';
			e.yawRate = ( e.yawRate || 0 ) * Math.exp( -dt * 8 );
		}
	}

	const newSpeed = stepInertialVelocity( e, wantVx, wantVz, dt, {
		accel: e.state === 'flee' ? 80 : 9.2,
		brake: 12.5,
	} );
	moving = newSpeed > 0.05;
	return { strike, moving, speed: newSpeed, distance, style: strikeStyle,
		damage: strikeStyle === 'shockwave' ? cfg.damage * .85 : strikeStyle === 'rush' ? cfg.damage * 1.12 : cfg.damage,
		range: strikeStyle === 'shockwave' ? 6.1 : strikeStyle === 'rush' ? 4.7 : cfg.reach + .35 };
}

export function landEnemyHit( e, amount ) {
	if ( e.dead || !( amount > 0 ) ) return false;
	e.hp = Math.max( 0, e.hp - amount );
	e.alert = 6.0;
	if ( e.hp === 0 ) { e.dead = true; e.state = 'dead'; e.timer = 0; }
	else { e.state = 'stagger'; e.timer = e.type==='bear'?2.87:e.type === 'warden' ? .18 : e.type === 'corsair' ? .28 : .34; e.cooldown = Math.max( e.cooldown, .6 ); }
	return e.dead;
}

export function targetWithinStrike( attacker, victim, range, vertical = 2.8 ) {
	return Math.hypot( attacker.x - victim.x, attacker.z - victim.z ) <= range &&
		Math.abs( ( attacker.y || 0 ) - ( victim.y || 0 ) ) <= vertical;
}


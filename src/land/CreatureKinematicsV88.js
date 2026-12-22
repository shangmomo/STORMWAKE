// V88: Realistic directional vision (FOV cone + peripheral + hearing + LOS occlusion)
// and inertial angular/linear kinematics so 3D creatures & NPCs never snap-turn or teleport.

const clamp = ( v, lo, hi ) => Math.max( lo, Math.min( hi, v ) );

export function wrapAngle( a ) {
	return Math.atan2( Math.sin( a ), Math.cos( a ) );
}

export function canCreaturePerceive( actor, target, sight, {
	fovCos = 0.18,
	peripheralCos = -0.38,
	peripheralScale = 0.58,
	closeHearing = 3.6,
	alerted = false,
	lineBlocked = false,
	targetSpeed = 1.5,
} = {} ) {
	if ( !actor || !target || !( sight > 0 ) ) return false;
	const ax = actor.x ?? actor.pos?.x ?? 0;
	const az = actor.z ?? actor.pos?.z ?? 0;
	const dx = target.x - ax;
	const dz = target.z - az;
	const dist = Math.hypot( dx, dz );
	if ( !Number.isFinite( dist ) ) return false;
	if ( dist < 0.001 ) return true;

	// Once alerted / provoked in active combat, maintain awareness unless far or long-occluded.
	if ( alerted ) {
		if ( !lineBlocked && dist <= sight * 1.18 ) return true;
		if ( lineBlocked && dist <= Math.min( sight * 0.55, 8.5 ) ) return true;
	}

	// Footstep / close-proximity hearing (quieter when player walks slowly, louder when sprinting).
	const noiseScale = targetSpeed > 3.4 ? 1.32 : targetSpeed < 0.7 ? 0.68 : 1.0;
	const hearingRange = Math.min( sight, closeHearing * noiseScale );
	if ( !lineBlocked && dist <= hearingRange ) return true;
	if ( dist <= 1.85 && !lineBlocked ) return true;

	// Solid cave walls, stone pillars, and cliffs block visual sightlines.
	if ( lineBlocked ) return false;
	if ( dist > sight ) return false;

	const yaw = Number.isFinite( actor.yaw ) ? actor.yaw : 0;
	const fwdX = Math.sin( yaw );
	const fwdZ = Math.cos( yaw );
	const cosTheta = ( dx * fwdX + dz * fwdZ ) / dist;

	// Primary binocular forward cone (~159 deg total)
	if ( cosTheta >= fovCos ) return dist <= sight;
	// Side peripheral awareness (~112 deg from forward on each side)
	if ( cosTheta >= peripheralCos ) return dist <= sight * peripheralScale;
	// Rear blindspot: unseen from behind outside close hearing range!
	return false;
}

export function stepInertialYaw( actor, desiredYaw, dt, {
	maxTurnRate = 2.6,
	angularAccel = 10.5,
	speed = 0,
	speedTurnDamping = 0.16,
} = {} ) {
	const yaw = Number.isFinite( actor.yaw ) ? actor.yaw : 0;
	const err = wrapAngle( desiredYaw - yaw );
	const effMax = maxTurnRate / ( 1 + Math.max( 0, speed ) * speedTurnDamping );
	const desiredRate = clamp( err * 3.4, -effMax, effMax );
	const prevRate = Number.isFinite( actor.yawRate ) ? actor.yawRate : 0;
	const maxDelta = angularAccel * dt;
	const nextRate = prevRate + clamp( desiredRate - prevRate, -maxDelta, maxDelta );
	actor.yawRate = nextRate;
	actor.yaw = wrapAngle( yaw + nextRate * dt );
	const rem = wrapAngle( desiredYaw - actor.yaw );
	return { yawError: rem, alignment: Math.cos( rem ) };
}

export function stepInertialVelocity( actor, desiredVx, desiredVz, dt, {
	accel = 9.5,
	brake = 12.5,
} = {} ) {
	const curVx = Number.isFinite( actor.vx ) ? actor.vx : 0;
	const curVz = Number.isFinite( actor.vz ) ? actor.vz : 0;
	const wantSpeedSq = desiredVx * desiredVx + desiredVz * desiredVz;
	const curSpeedSq = curVx * curVx + curVz * curVz;
	const rate = wantSpeedSq < curSpeedSq ? brake : accel;
	const dvx = desiredVx - curVx;
	const dvz = desiredVz - curVz;
	const dLen = Math.hypot( dvx, dvz );
	const maxStep = rate * dt;
	if ( dLen <= maxStep || dLen < 1e-6 ) {
		actor.vx = desiredVx;
		actor.vz = desiredVz;
	} else {
		const k = maxStep / dLen;
		actor.vx = curVx + dvx * k;
		actor.vz = curVz + dvz * k;
	}
	return Math.hypot( actor.vx, actor.vz );
}

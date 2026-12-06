// Pure ship sailing & 4-point wave buoyancy physics (engine-agnostic, unit-testable).
// Combines realistic wind-vs-heading sailing power (close-hauled, beam reach,
// broad reach, running) with auxiliary oar/motor push in harbour so players
// never get stuck in irons when leaving the pier.

export const SHIP_SPECS = {
	sloop: {
		id: 'sloop',
		nameKey: 'ship.sloop',
		length: 13.5,
		beam: 4.4,
		draft: 1.2,
		deckY: 1.65,
		maxSpeed: 12.5,
		harbourSpeed: 4.2,
		turnRate: 0.72,
		mass: 1.0,
		buoyancyPoints: [
			[ 0, 5.2 ], // bow
			[ 0, - 5.2 ], // stern
			[ - 1.9, 0 ], // port
			[ 1.9, 0 ], // starboard
		],
		cannons: 2,
		maxHp: 120,
		cost: 0,
	},
	dutch: {
		id: 'dutch',
		nameKey: 'ship.dutch',
		length: 26.0,
		beam: 7.4,
		draft: 2.1,
		deckY: 2.85,
		maxSpeed: 15.5,
		harbourSpeed: 4.6,
		turnRate: 0.48,
		mass: 2.2,
		buoyancyPoints: [
			[ 0, 10.5 ],
			[ 0, - 10.5 ],
			[ - 3.3, 0 ],
			[ 3.3, 0 ],
		],
		cannons: 6,
		maxHp: 280,
		cost: 600,
	},
};

/**
 * Wind efficiency multiplier from the angle between ship heading and wind vector.
 * Even dead into the wind returns a small harbour/tacking floor so the vessel
 * always remains manoeuvrable.
 */
export function sailWindFactor( headingRad, windDirX, windDirZ ) {

	// forward vector of ship: (+sin(heading), +cos(heading))
	const fx = Math.sin( headingRad );
	const fz = Math.cos( headingRad );
	// cos of angle between travel direction and downwind direction (-1 = headwind, +1 = tailwind)
	const dot = fx * windDirX + fz * windDirZ;
	// beam reach (dot ≈ 0) and broad reach (dot ≈ 0.5) are fastest on a rigged vessel
	if ( dot < - 0.75 ) return 0.25; // in irons -> auxiliary tacking/oars
	if ( dot < 0.2 ) return 0.45 + ( dot + 0.75 ) * 0.65; // close-hauled -> beam reach
	return 1.05 - Math.abs( dot - 0.45 ) * 0.28; // broad reach peak

}

export class ShipPhysics {

	constructor( spec = SHIP_SPECS.sloop, { x = 69.8, z = 36.5, heading = 0 } = {} ) {

		this.spec = spec;
		this.x = x;
		this.y = 0;
		this.z = z;
		this.heading = heading; // radians; 0 = +Z (south, out to sea)
		this.pitch = 0;
		this.roll = 0;
		this.speed = 0; // forward m/s
		this.angularVel = 0;
		this.sail = 0; // 0 = furled, 0..1 = hoisted
		this.rudder = 0; // -1..1
		this.anchored = true;
		this.hp = spec.maxHp;

	}

	setSpec( spec ) {

		this.spec = spec;
		this.hp = Math.min( this.hp, spec.maxHp );

	}

	/**
	 * Step kinematics, wind propulsion, shallow-ground avoidance and 4-point wave buoyancy.
	 * @param {number} dt
	 * @param {{ throttle?: number, steer?: number, wind?: { speed: number, vector: { x: number, y: number } }, waterHeight?: (x:number,z:number)=>number, terrainHeight?: (x:number,z:number)=>number }} env
	 */
	step( dt, env = {} ) {

		const s = this.spec;
		const throttle = env.throttle || 0; // -1..1 (W/S)
		const steer = env.steer || 0; // -1..1 (A/D)

		// adjust sail hoist smoothly when not anchored
		if ( ! this.anchored && throttle !== 0 ) {

			this.sail = Math.max( - 0.25, Math.min( 1, this.sail + throttle * dt * 0.65 ) );

		} else if ( this.anchored ) {

			this.sail *= Math.max( 0, 1 - dt * 2.5 );

		}

		// rudder smoothing
		const targetRudder = steer;
		this.rudder += ( targetRudder - this.rudder ) * Math.min( 1, dt * 5 );

		// wind propulsion
		const windSpeed = env.wind?.speed ?? 8.5;
		const wx = env.wind?.vector?.x ?? 1;
		const wz = env.wind?.vector?.y ?? 0;
		const windBoost = Math.min( 1.35, 0.55 + windSpeed / 14 );
		const efficiency = sailWindFactor( this.heading, wx, wz );
		const targetSpeed = this.anchored ? 0
			: this.sail >= 0
				? this.sail * ( s.harbourSpeed * 0.45 + ( s.maxSpeed - s.harbourSpeed * 0.45 ) * efficiency * windBoost )
				: this.sail * s.harbourSpeed;

		const drag = this.anchored ? 2.4 : 0.65;
		this.speed += ( targetSpeed - this.speed ) * Math.min( 1, dt * drag );

		// turning: rudder authority grows with forward flow, plus gentle harbour pivot
		const turnAuth = this.anchored ? 0 : ( 0.35 + 0.65 * Math.min( 1, Math.abs( this.speed ) / 4 ) );
		const targetYawRate = - this.rudder * s.turnRate * turnAuth * ( this.speed < - 0.5 ? - 1 : 1 );
		this.angularVel += ( targetYawRate - this.angularVel ) * Math.min( 1, dt * 4 );
		this.heading = ( this.heading + this.angularVel * dt + Math.PI * 2 ) % ( Math.PI * 2 );

		const fx = Math.sin( this.heading );
		const fz = Math.cos( this.heading );
		const nx = this.x + fx * this.speed * dt;
		const nz = this.z + fz * this.speed * dt;

		// shallow-ground / island shoreline prevention: check bow & centre seabed depth
		const bowX = nx + fx * ( s.length * 0.45 );
		const bowZ = nz + fz * ( s.length * 0.45 );
		const groundHere = env.terrainHeight ? Math.max( env.terrainHeight( nx, nz ), env.terrainHeight( bowX, bowZ ) ) : - 20;
		const minClearance = - s.draft * 0.65;
		if ( groundHere > minClearance ) {

			// gently push off shoal & arrest forward motion instead of beaching permanently
			this.speed *= - 0.25;

		} else {

			this.x = nx;
			this.z = nz;

		}

		// 4-point wave buoyancy (heave, pitch, roll)
		if ( env.waterHeight ) {

			const rx = Math.cos( this.heading );
			const rz = - Math.sin( this.heading );
			const pts = s.buoyancyPoints;
			const h = pts.map( ( [ lx, lz ] ) => env.waterHeight( this.x + rx * lx + fx * lz, this.z + rz * lx + fz * lz ) );
			const avgY = ( h[ 0 ] + h[ 1 ] + h[ 2 ] + h[ 3 ] ) * 0.25;
			const targetPitch = Math.atan2( h[ 0 ] - h[ 1 ], pts[ 0 ][ 1 ] - pts[ 1 ][ 1 ] );
			const targetRoll = Math.atan2( h[ 2 ] - h[ 3 ], pts[ 3 ][ 0 ] - pts[ 2 ][ 0 ] ) + this.rudder * Math.min( 1, Math.abs( this.speed ) / 10 ) * 0.08;
			const k = Math.min( 1, dt * ( 3.2 / Math.sqrt( s.mass ) ) );
			this.y += ( avgY - this.y ) * k;
			this.pitch += ( Math.max( - 0.28, Math.min( 0.28, targetPitch ) ) - this.pitch ) * k;
			this.roll += ( Math.max( - 0.34, Math.min( 0.34, targetRoll ) ) - this.roll ) * k;

		}

	}

	/** Convert ship-local coordinates (lx = starboard, ly = up, lz = bow) to world space. */
	localToWorld( lx, ly, lz ) {

		const s = Math.sin( this.heading ), c = Math.cos( this.heading );
		return {
			x: this.x + c * lx + s * lz,
			y: this.y + ly,
			z: this.z - s * lx + c * lz,
		};

	}

	/** Convert world XZ into ship-local (lx = starboard, lz = bow). */
	worldToLocal( wx, wz ) {

		const dx = wx - this.x, dz = wz - this.z;
		const s = Math.sin( this.heading ), c = Math.cos( this.heading );
		return { lx: c * dx - s * dz, lz: s * dx + c * dz };

	}

}

// CC0 open-source rigged GLB loader for underground creatures:
// DeepRealmV86 (spider, scorpion, golem), UndergroundAdventureV85 (serpent),
// and LurkerV83 (lurker). Falls back cleanly to procedural silhouettes in
// headless/offline environments.
import { Color, Vector3 } from '../engine/index.js';
import { loadGLB } from '../engine/loaders/GLTF.js';
import { SkinnedModel } from '../engine/render/Skinning.js';

const BASE = import.meta.env?.BASE_URL || '/';
const UG_ROOT = BASE + 'models/underground/';
const LAND_ROOT = BASE + 'models/land/';

export const UNDERGROUND_SPECS = Object.freeze( {
	spider: Object.freeze( { file: 'spider.glb', root: UG_ROOT, license: 'CC0', defaultHeight: 1.45, maxSpanFactor: 2.35 } ),
	scorpion: Object.freeze( { file: 'scorpion.glb', root: UG_ROOT, license: 'CC0', defaultHeight: 1.9, maxSpanFactor: 2.2 } ),
	golem: Object.freeze( { file: 'warden.glb', root: LAND_ROOT, license: 'CC0', defaultHeight: 2.5, maxSpanFactor: 1.9 } ),
	serpent: Object.freeze( { file: 'serpent.glb', root: UG_ROOT, license: 'CC0', defaultHeight: 2.4, maxSpanFactor: 2.3 } ),
	lurker: Object.freeze( { file: 'lurker.glb', root: UG_ROOT, license: 'CC0', defaultHeight: 1.6, maxSpanFactor: 2.25 } ),
} );

const ACTION_MATCH = Object.freeze( {
	idle: [ /^idle$/i, /(?:^|[|_])idle$/i, /(?:^|[|_])idle(?:[_|]|$)/i ],
	walk: [ /^walk$/i, /(?:^|[|_])walk$/i, /(?:^|[|_])jump$/i ],
	run: [ /^run$/i, /(?:^|[|_])run$/i, /(?:^|[|_])walk$/i, /(?:^|[|_])jump$/i ],
	attack: [ /^attack$/i, /(?:^|[|_])attack$/i, /bite_front/i, /bite/i, /^punch$/i, /(?:^|[|_])punch$/i ],
	heavy: [ /^weapon$/i, /(?:^|[|_])weapon$/i, /bite_inplace/i, /(?:^|[|_])jump$/i, /(?:^|[|_])attack$/i ],
	hit: [ /^hitreact$/i, /hitrecieve/i, /(?:^|[|_])hit(?:react)?(?:[_|]|$)/i ],
	death: [ /^death$/i, /(?:^|[|_])death$/i ],
} );

export function assignUndergroundActions( clipNames ) {
	const names = [ ...clipNames ];
	const actions = {};
	for ( const [ action, patterns ] of Object.entries( ACTION_MATCH ) ) {
		const found = patterns.map( re => names.find( n => re.test( n ) ) ).find( Boolean );
		if ( found ) actions[ action ] = found;
	}
	return actions;
}

const glbCache = new Map();
function sharedGLB( url ) {
	if ( !glbCache.has( url ) ) {
		glbCache.set( url, loadGLB( url ).catch( err => {
			glbCache.delete( url );
			throw err;
		} ) );
	}
	return glbCache.get( url );
}

function rigBounds( rig ) {
	const lo = new Vector3( Infinity, Infinity, Infinity );
	const hi = new Vector3( -Infinity, -Infinity, -Infinity );
	const pt = new Vector3();
	const M = rig.jointData;
	for ( const n of rig.gltf.nodes ) {
		if ( n.skin !== 0 || n.mesh == null ) continue;
		for ( const p of rig.gltf.meshes[ n.mesh ] ) {
			const v = p.attributes.POSITION.array;
			const j = p.attributes.JOINTS_0.array;
			const w = p.attributes.WEIGHTS_0.array;
			const norm = w instanceof Uint8Array ? 255 : w instanceof Uint16Array ? 65535 : 1;
			const count = v.length / 3;
			const step = count > 2400 ? 2 : 1;
			for ( let i = 0; i < count; i += step ) {
				let x = 0, y = 0, z = 0, sum = 0;
				for ( let k = 0; k < 4; k ++ ) {
					const a = w[ i * 4 + k ] / norm;
					if ( a <= 0 ) continue;
					const b = j[ i * 4 + k ] * 16;
					const vx = v[ i * 3 ], vy = v[ i * 3 + 1 ], vz = v[ i * 3 + 2 ];
					x += ( M[ b ] * vx + M[ b + 4 ] * vy + M[ b + 8 ] * vz + M[ b + 12 ] ) * a;
					y += ( M[ b + 1 ] * vx + M[ b + 5 ] * vy + M[ b + 9 ] * vz + M[ b + 13 ] ) * a;
					z += ( M[ b + 2 ] * vx + M[ b + 6 ] * vy + M[ b + 10 ] * vz + M[ b + 14 ] ) * a;
					sum += a;
				}
				if ( sum > 0.5 ) {
					pt.set( x / sum, y / sum, z / sum );
					lo.min( pt );
					hi.max( pt );
				}
			}
		}
	}
	return { lo, hi };
}

function themeMaterial( kind, boss, info ) {
	const name = ( info.name || '' ).toLowerCase();
	const out = { underwaterLighting: 'lite', roughness: 0.72, metalness: 0.12 };
	if ( kind === 'spider' ) {
		if ( name.includes( '001' ) ) {
			out.color = new Color( boss ? 0xb5346e : 0x992626 );
			out.emissive = new Color( boss ? 0x6b143f : 0x3b0d0d );
			out.roughness = 0.4;
		} else {
			out.color = new Color( boss ? 0x261d33 : 0x1e2024 );
			out.emissive = new Color( boss ? 0x160a24 : 0x06080b );
			out.roughness = 0.58;
			out.metalness = 0.22;
		}
	} else if ( kind === 'scorpion' ) {
		if ( name === 'main' ) {
			out.color = new Color( boss ? 0x247c85 : 0x2a666b );
			out.emissive = new Color( boss ? 0x18575e : 0x0d3236 );
			out.roughness = 0.42;
			out.metalness = 0.28;
		} else if ( name === 'main_dark' ) {
			out.color = new Color( boss ? 0x153d47 : 0x173136 );
			out.emissive = new Color( boss ? 0x0c2c33 : 0x06161a );
			out.roughness = 0.55;
		} else if ( name === 'white' ) {
			out.color = new Color( boss ? 0x98f2ea : 0xd6c7a5 );
			out.emissive = new Color( boss ? 0x246b66 : 0x1c170f );
		}
	} else if ( kind === 'golem' ) {
		// Re-theme bundled Quaternius warden into an ancient runic cave stone golem.
		out.color = new Color( boss ? 0x3d344f : 0x4b5154 );
		out.emissive = new Color( boss ? 0x452078 : 0x1c152e );
		out.roughness = 0.86;
		out.metalness = 0.14;
	} else if ( kind === 'serpent' ) {
		if ( name === 'darkgreen' || name === 'lightgreen' ) {
			out.color = new Color( name === 'darkgreen' ? 0x1f5c52 : 0x3f8f82 );
			out.emissive = new Color( 0x103c35 );
			out.roughness = 0.48;
			out.metalness = 0.22;
		} else if ( name === 'yellow' || name === 'red' ) {
			out.emissive = new Color( name === 'yellow' ? 0x6b470c : 0x4d1010 );
		}
	} else if ( kind === 'lurker' ) {
		if ( name === 'green' ) {
			out.color = new Color( 0x2c564a );
			out.emissive = new Color( 0x0c2b26 );
			out.roughness = 0.52;
		} else if ( name === 'yellow' ) {
			out.color = new Color( 0x5c8f7d );
			out.emissive = new Color( 0x1b4f44 );
		} else if ( name === 'red' ) {
			out.color = new Color( 0x62e5c6 );
			out.emissive = new Color( 0x2c8c76 );
		}
	}
	return out;
}

export async function loadUndergroundActor( kind, { targetHeight, targetRadius = 1, boss = false } = {} ) {
	if ( typeof document === 'undefined' ) return null;
	const spec = UNDERGROUND_SPECS[ kind ];
	if ( !spec ) return null;
	try {
		const gltf = await sharedGLB( spec.root + spec.file );
		if ( !gltf.skins?.length || !gltf.animations?.length ) throw new Error( 'Missing skeleton/animation' );
		const rig = await SkinnedModel.create( gltf, {
			materialOptions: info => themeMaterial( kind, boss, info ),
		} );
		const actions = assignUndergroundActions( rig.clipNames() );
		if ( !actions.idle ) throw new Error( 'Missing idle clip' );
		rig.play( actions.idle, { fade: 0.01 } );
		rig.update( 0 );

		const { lo, hi } = rigBounds( rig );
		const span = hi.clone().sub( lo );
		const desiredH = targetHeight || spec.defaultHeight;
		let scale = span.y > 0.05 && Number.isFinite( span.y ) ? desiredH / span.y : 1;
		const horiz = Math.max( span.x, span.z );
		const maxHoriz = Math.max( targetRadius * ( spec.maxSpanFactor || 2.2 ), desiredH * 1.45 );
		if ( horiz > 0.05 && horiz * scale > maxHoriz ) {
			scale = maxHoriz / horiz;
		}
		scale = Math.max( 0.05, Math.min( 20, scale ) );
		const cx = ( lo.x + hi.x ) * 0.5;
		const cz = ( lo.z + hi.z ) * 0.5;
		rig.group.scale.setScalar( scale );
		rig.group.position.set( -cx * scale, -lo.y * scale, -cz * scale );
		rig.group.rotation.y = 0;

		return {
			kind,
			boss,
			rig,
			actions,
			scale,
			license: spec.license,
			_lastAttackSerial: -1,
			_oneShotRemaining: 0,
			_deadPlayed: false,
		};
	} catch ( err ) {
		console.warn( `[STORMWAKE] Underground GLB "${ kind }" fallback to procedural mesh:`, err );
		return null;
	}
}

export function triggerUndergroundHit( actor ) {
	if ( !actor?.rig || actor._deadPlayed ) return;
	const clip = actor.actions.hit;
	if ( !clip ) return;
	const dur = actor.rig.clipDuration( clip ) || 0.35;
	const layer = actor.rig.play( clip, { fade: 0.06, loop: false, speed: 1.15 } );
	if ( layer ) { layer.time = 0; layer.ended = false; }
	actor._oneShotRemaining = Math.max( actor._oneShotRemaining || 0, dur / 1.15 );
}

export function syncUndergroundRig( actor, dt, {
	moving = false,
	attacking = false,
	heavy = false,
	attackSerial = 0,
	dead = false,
	windupDuration = 0.9,
} = {} ) {
	if ( !actor?.rig ) return;
	const rig = actor.rig;
	if ( dead ) {
		if ( !actor._deadPlayed && actor.actions.death ) {
			actor._deadPlayed = true;
			const layer = rig.play( actor.actions.death, { fade: 0.1, loop: false, speed: 1 } );
			if ( layer ) { layer.time = 0; layer.ended = false; }
		}
		rig.update( dt );
		return;
	}
	actor._deadPlayed = false;
	actor._oneShotRemaining = Math.max( 0, ( actor._oneShotRemaining || 0 ) - dt );

	if ( attacking && actor._lastAttackSerial !== attackSerial ) {
		actor._lastAttackSerial = attackSerial;
		const clip = ( heavy && actor.actions.heavy ) || actor.actions.attack || actor.actions.idle;
		if ( clip ) {
			const dur = rig.clipDuration( clip ) || 0.8;
			const speed = Math.max( 0.55, Math.min( 2.2, ( dur * 0.65 ) / Math.max( 0.15, windupDuration ) ) );
			const layer = rig.play( clip, { fade: 0.08, loop: false, speed } );
			if ( layer ) { layer.time = 0; layer.ended = false; }
			actor._oneShotRemaining = dur / speed;
		}
	} else if ( actor._oneShotRemaining <= 0 ) {
		const targetClip = moving
			? ( actor.actions.walk || actor.actions.run || actor.actions.idle )
			: actor.actions.idle;
		if ( targetClip && rig.current !== targetClip ) {
			rig.play( targetClip, { fade: 0.2, loop: true } );
		}
	}
	rig.update( dt );
}

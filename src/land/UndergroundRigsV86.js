// CC0 open-source rigged GLB loader for underground, cave boss, and night-raid
// creatures + 3D dungeon architecture & bone-attached weapons.
// Preserves procedural fallback in headless/offline environments.
import { BufferAttribute, BufferGeometry, Color, Group, Matrix4, Mesh, Quaternion, Vector3 } from '../engine/index.js';
import { loadGLB } from '../engine/loaders/GLTF.js';
import { SkinnedModel } from '../engine/render/Skinning.js';
import { loadStaticArtistModel } from '../ship/HeritageAssetRig.js';

const BASE = import.meta.env?.BASE_URL || '/';
const UG_ROOT = BASE + 'models/underground/';
const LAND_ROOT = BASE + 'models/land/';
const V47_ROOT = BASE + 'models/stormwake_v47/';

export const UNDERGROUND_SPECS = Object.freeze( {
	spider: Object.freeze( { file: 'spider.glb', root: UG_ROOT, license: 'CC0', defaultHeight: 1.45, maxSpanFactor: 2.4 } ),
	scorpion: Object.freeze( { file: 'scorpion.glb', root: UG_ROOT, license: 'CC0', defaultHeight: 1.9, maxSpanFactor: 2.3 } ),
	crab: Object.freeze( { file: 'scorpion.glb', root: UG_ROOT, license: 'CC0', defaultHeight: 1.15, maxSpanFactor: 2.1 } ),
	sentinel: Object.freeze( { file: 'quaternius_characters_skeleton.glb', root: V47_ROOT, license: 'CC0', defaultHeight: 2.35, maxSpanFactor: 1.8, rightWeapon: 'spear' } ),
	golem: Object.freeze( { file: 'warden.glb', root: LAND_ROOT, license: 'CC0', defaultHeight: 4.5, maxSpanFactor: 1.9 } ),
	serpent: Object.freeze( { file: 'serpent.glb', root: UG_ROOT, license: 'CC0', defaultHeight: 2.45, maxSpanFactor: 2.35 } ),
	lurker: Object.freeze( { file: 'lurker.glb', root: UG_ROOT, license: 'CC0', defaultHeight: 1.85, maxSpanFactor: 2.65 } ),
	corsair: Object.freeze( { file: 'quaternius_characters_captain_barbarossa.glb', root: V47_ROOT, license: 'CC0', defaultHeight: 1.98, maxSpanFactor: 1.7 } ),
	skeleton: Object.freeze( { file: 'quaternius_characters_skeleton.glb', root: V47_ROOT, license: 'CC0', defaultHeight: 1.78, maxSpanFactor: 1.7, rightWeapon: 'cutlass' } ),
} );

// Sword/Bite takes priority over generic Punch so armed pirate bosses & skeleton
// raiders slash with their actual blades.
const ACTION_MATCH = Object.freeze( {
	idle: [ /^idle$/i, /(?:^|[|_])idle$/i, /(?:^|[|_])idle(?:[_|]|$)/i ],
	walk: [ /^walk$/i, /(?:^|[|_])walk$/i, /(?:^|[|_])jump$/i ],
	run: [ /^run$/i, /(?:^|[|_])run$/i, /(?:^|[|_])walk$/i, /(?:^|[|_])jump$/i ],
	attack: [ /^sword$/i, /(?:^|[|_])sword$/i, /^attack$/i, /(?:^|[|_])attack$/i, /bite_front/i, /bite/i, /^punch$/i, /(?:^|[|_])punch$/i ],
	heavy: [ /^weapon$/i, /(?:^|[|_])weapon$/i, /bite_inplace/i, /^punch$/i, /(?:^|[|_])jump$/i, /(?:^|[|_])attack$/i ],
	dodge: [ /^duck$/i, /dodge/i, /roll/i ],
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

const propCache = new Map();
export async function loadDungeonProp( file, { root = UG_ROOT } = {} ) {
	if ( typeof document === 'undefined' ) return null;
	const url = root + file;
	if ( !propCache.has( url ) ) {
		propCache.set( url, sharedGLB( url ).then( g => loadStaticArtistModel( url, g ) ).catch( err => {
			propCache.delete( url );
			throw err;
		} ) );
	}
	const asset = await propCache.get( url );
	const clone = asset.root.clone( true );
	clone.traverse?.( obj => {
		if ( obj.material ) obj.material.underwaterLighting = 'lite';
	} );
	return clone;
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
	// Never overwrite textured character atlases (e.g. Barbarossa / Skeleton) with flat tint!
	if ( info.textures?.albedo ) {
		const out = { roughness: 0.68, metalness: 0.14 };
		if ( kind === 'sentinel' ) {
			out.color = new Color( 0xc8e4f0 );
			out.emissive = new Color( 0x102838 );
		} else if ( kind === 'skeleton' ) {
			out.color = new Color( 0xd8f2e8 );
			out.emissive = new Color( 0x0b2a24 );
		} else if ( kind === 'corsair' ) {
			out.emissive = new Color( 0x120b08 );
		} else if ( kind === 'golem' ) {
			out.color = new Color( boss ? 0xd2c8eb : 0xb8c2c9 );
			out.emissive = new Color( boss ? 0x10081f : 0x090812 );
			out.roughness = 0.56;
			out.metalness = 0.24;
		}
		return out;
	}
	const out = { roughness: 0.62, metalness: 0.18 };
	if ( kind === 'spider' ) {
		if ( name.includes( '001' ) ) {
			out.color = new Color( boss ? 0xff3b8d : 0xe03232 );
			out.emissive = new Color( boss ? 0x8f1650 : 0x5c1010 );
			out.roughness = 0.32;
		} else {
			out.color = new Color( boss ? 0x38264d : 0x262b33 );
			out.emissive = new Color( boss ? 0x190d29 : 0x090c12 );
			out.roughness = 0.48;
			out.metalness = 0.28;
		}
	} else if ( kind === 'scorpion' || kind === 'crab' ) {
		const coastal = kind === 'crab';
		if ( name === 'main' ) {
			out.color = new Color( coastal ? 0x425e56 : boss ? 0x2996a1 : 0x2f767d );
			out.emissive = new Color( coastal ? 0x0c1f1c : boss ? 0x1b626b : 0x0f373b );
			out.roughness = 0.38;
			out.metalness = 0.32;
		} else if ( name === 'main_dark' ) {
			out.color = new Color( coastal ? 0x263834 : boss ? 0x164652 : 0x19373d );
			out.emissive = new Color( coastal ? 0x050e0c : boss ? 0x0e3138 : 0x07181c );
			out.roughness = 0.5;
		} else if ( name === 'white' ) {
			out.color = new Color( boss ? 0xa6fff6 : 0xe3d4b4 );
			out.emissive = new Color( boss ? 0x2b7a74 : 0x1f1910 );
		}
	} else if ( kind === 'golem' ) {
		out.color = new Color( boss ? 0x6a5c8a : 0x69737a );
		out.emissive = new Color( boss ? 0x140a29 : 0x0a0814 );
		out.roughness = 0.62;
		out.metalness = 0.24;
	} else if ( kind === 'serpent' ) {
		if ( name === 'darkgreen' || name === 'lightgreen' ) {
			out.color = new Color( name === 'darkgreen' ? 0x236b5f : 0x48a899 );
			out.emissive = new Color( 0x13453d );
			out.roughness = 0.42;
			out.metalness = 0.25;
		} else if ( name === 'yellow' || name === 'red' ) {
			out.emissive = new Color( name === 'yellow' ? 0x80560f : 0x611313 );
		}
	} else if ( kind === 'lurker' ) {
		// Subterranean bioluminescent cave raptor stalker
		if ( /eye|teeth|claw|tongue|red|yellow/i.test( name ) ) {
			out.color = new Color( 0x82ffe6 );
			out.emissive = new Color( 0x35b396 );
			out.roughness = 0.28;
		} else if ( /belly|light|second|stripe/i.test( name ) ) {
			out.color = new Color( 0x55a89a );
			out.emissive = new Color( 0x16453e );
		} else {
			out.color = new Color( 0x366963 );
			out.emissive = new Color( 0x0d2926 );
			out.roughness = 0.46;
			out.metalness = 0.22;
		}
	}
	return out;
}

const _mat4 = new Matrix4();
const _pos = new Vector3();
const _quat = new Quaternion();
const _scl = new Vector3();

function asFloatAttr( a ) {
	if ( a.array instanceof Float32Array ) return a.array;
	const denom = { 5120: 127, 5121: 255, 5122: 32767, 5123: 65535 }[ a.componentType ] || 1;
	const out = new Float32Array( a.array.length );
	for ( let i = 0; i < out.length; i ++ ) out[ i ] = a.normalized ? Math.max( -1, a.array[ i ] / denom ) : a.array[ i ];
	return out;
}

async function attachEmbeddedAndExternalWeapons( rig, gltf, spec ) {
	const attachments = [];
	// 1. Re-materialize any bone-parented unskinned mesh nodes inside the GLB
	//    (e.g. Captain Barbarossa's Weapon_Cutlass on Middle1.R, Skeleton's Weapon_Dagger on Middle1.L).
	const atlasMat = rig.materials[ 0 ] || null;
	gltf.nodes.forEach( ( n, nodeIndex ) => {
		if ( n.mesh === undefined || n.skin !== undefined ) return;
		const holder = new Group();
		holder.name = 'bone-prop:' + ( n.name || nodeIndex );
		for ( const p of gltf.meshes[ n.mesh ] ) {
			if ( !p.attributes?.POSITION ) continue;
			const geo = new BufferGeometry();
			const pos = asFloatAttr( p.attributes.POSITION );
			geo.setAttribute( 'position', new BufferAttribute( pos, 3 ) );
			if ( p.attributes.NORMAL ) geo.setAttribute( 'normal', new BufferAttribute( asFloatAttr( p.attributes.NORMAL ), 3 ) );
			geo.setAttribute( 'uv', new BufferAttribute( p.attributes.TEXCOORD_0 ? asFloatAttr( p.attributes.TEXCOORD_0 ) : new Float32Array( pos.length / 3 * 2 ), 2 ) );
			if ( p.indices ) geo.setIndex( new BufferAttribute( p.indices instanceof Uint8Array ? Uint16Array.from( p.indices ) : p.indices, 1 ) );
			geo.computeBoundingSphere();
			// Note: atlasMat uses skinning vertex shader, so clone a non-skinned static artist model instead!
			holder.userData.needsStaticBuild = true;
		}
		attachments.push( { nodeIndex, name: n.name || '' } );
	} );

	const live = [];
	if ( attachments.length ) {
		try {
			const staticArt = await loadStaticArtistModel( spec.root + spec.file, gltf );
			for ( const att of attachments ) {
				let found = null;
				staticArt.root.traverse?.( o => {
					if ( !found && o.name === att.name ) found = o;
				} );
				if ( found ) {
					const prop = found.clone( true );
					prop.traverse?.( o => { if ( o.material ) o.material.underwaterLighting = 'lite'; } );
					rig.group.add( prop );
					live.push( { nodeIndex: att.nodeIndex, object: prop, localMatrix: null } );
				}
			}
		} catch ( e ) {
			console.warn( '[STORMWAKE] Embedded bone prop skipped:', e );
		}
	}

	// 2. Attach right-hand external weapon (e.g. Spear for Ruin Sentinels, Cutlass for Skeleton Raiders).
	if ( spec.rightWeapon ) {
		const handIdx = gltf.nodes.findIndex( n => /^Middle1\.R$/i.test( n.name || '' ) );
		if ( handIdx >= 0 ) {
			try {
				const weaponRoot = spec.rightWeapon === 'spear'
					? await loadDungeonProp( 'spear.glb', { root: UG_ROOT } )
					: await loadDungeonProp( 'quaternius_weapon_cutlass.glb', { root: V47_ROOT } );
				if ( weaponRoot ) {
					if ( spec.rightWeapon === 'spear' ) weaponRoot.scale.setScalar( 0.19 );
					const grip = new Matrix4().compose(
						new Vector3( 0.0244, 0.0927, -0.0529 ),
						new Quaternion( 0.713965, -0.673047, 0.138969, 0.133978 ),
						new Vector3( 1, 1, 1 ),
					);
					const wrapper = new Group();
					wrapper.add( weaponRoot );
					rig.group.add( wrapper );
					live.push( { nodeIndex: handIdx, object: wrapper, localMatrix: grip } );
				}
			} catch ( e ) {
				console.warn( '[STORMWAKE] External hand weapon skipped:', e );
			}
		}
	}
	return live;
}

export function syncRigAttachments( actor ) {
	const list = actor?._attachments;
	const rig = actor?.rig;
	if ( !list?.length || !rig?.world ) return;
	for ( const item of list ) {
		_mat4.fromArray( rig.world, item.nodeIndex * 16 );
		if ( item.localMatrix ) _mat4.multiply( item.localMatrix );
		_mat4.decompose( _pos, _quat, _scl );
		item.object.position.copy( _pos );
		item.object.quaternion.copy( _quat );
		item.object.scale.copy( _scl );
	}
}

export async function loadUndergroundActor( kind, { targetHeight, targetRadius = 1, boss = false } = {} ) {
	if ( typeof document === 'undefined' ) return null;
	const spec = UNDERGROUND_SPECS[ kind ];
	if ( !spec ) return null;
	try {
		const gltf = await sharedGLB( spec.root + spec.file );
		if ( !gltf.skins?.length || !gltf.animations?.length ) throw new Error( 'Missing skeleton/animation' );
		const rig = await SkinnedModel.create( gltf, {
			materials: info => themeMaterial( kind, boss, info ),
		} );
		// Essential: prevent underground & cave meshes below y = 0 from darkening under ocean water extinction!
		for ( const mat of rig.materials ) mat.underwaterLighting = 'lite';

		const actions = assignUndergroundActions( rig.clipNames() );
		if ( !actions.idle ) throw new Error( 'Missing idle clip' );
		rig.play( actions.idle, { fade: 0.01 } );
		rig.update( 0 );

		const { lo, hi } = rigBounds( rig );
		const span = hi.clone().sub( lo );
		const desiredH = targetHeight || spec.defaultHeight;
		let scale = span.y > 0.05 && Number.isFinite( span.y ) ? desiredH / span.y : 1;
		const horiz = Math.max( span.x, span.z );
		const maxHoriz = Math.max( targetRadius * ( spec.maxSpanFactor || 2.2 ), desiredH * 1.55 );
		if ( horiz > 0.05 && horiz * scale > maxHoriz ) {
			scale = maxHoriz / horiz;
		}
		scale = Math.max( 0.05, Math.min( 20, scale ) );
		const cx = ( lo.x + hi.x ) * 0.5;
		const cz = ( lo.z + hi.z ) * 0.5;
		rig.group.scale.setScalar( scale );
		rig.group.position.set( -cx * scale, -lo.y * scale, -cz * scale );
		rig.group.rotation.y = 0;

		const _attachments = await attachEmbeddedAndExternalWeapons( rig, gltf, spec );

		const actor = {
			kind,
			slot: kind,
			boss,
			rig,
			actions,
			scale,
			license: spec.license,
			_attachments,
			_lastAttackSerial: -1,
			_oneShotRemaining: 0,
			_deadPlayed: false,
		};
		syncRigAttachments( actor );
		return actor;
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
	speed = 0,
	refSpeed = 2.0,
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
		syncRigAttachments( actor );
		return;
	}
	actor._deadPlayed = false;
	actor._oneShotRemaining = Math.max( 0, ( actor._oneShotRemaining || 0 ) - dt );

	if ( attacking && actor._lastAttackSerial !== attackSerial ) {
		actor._lastAttackSerial = attackSerial;
		const clip = ( heavy && actor.actions.heavy ) || actor.actions.attack || actor.actions.idle;
		if ( clip ) {
			const dur = rig.clipDuration( clip ) || 0.8;
			const playRate = Math.max( 0.55, Math.min( 2.2, ( dur * 0.65 ) / Math.max( 0.15, windupDuration ) ) );
			const layer = rig.play( clip, { fade: 0.08, loop: false, speed: playRate } );
			if ( layer ) { layer.time = 0; layer.ended = false; }
			actor._oneShotRemaining = dur / playRate;
		}
	} else if ( actor._oneShotRemaining <= 0 ) {
		const useRun = moving && speed > refSpeed * 0.68 && actor.actions.run;
		const targetClip = moving
			? ( useRun ? actor.actions.run : ( actor.actions.walk || actor.actions.run || actor.actions.idle ) )
			: actor.actions.idle;
		const strideRate = moving && speed > 0.02
			? Math.max( 0.48, Math.min( 1.38, speed / Math.max( 0.35, useRun ? refSpeed : refSpeed * 0.55 ) ) )
			: 1.0;
		if ( targetClip && rig.current !== targetClip ) {
			rig.play( targetClip, { fade: 0.22, loop: true, speed: strideRate } );
		} else if ( targetClip ) {
			const layer = rig.layers?.find( l => l.clip?.name === targetClip && l.target > 0 );
			if ( layer ) layer.speed = strideRate;
		}
	}
	rig.update( dt );
	syncRigAttachments( actor );
}

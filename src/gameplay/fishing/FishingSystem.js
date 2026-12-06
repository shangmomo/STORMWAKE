// 3D Fishing system:
//   - Press R on foot or ship deck to equip/stow the rod
//   - Hold LMB to charge cast power, release to cast bobber into water
//   - Wait for nibbles; click LMB during bite plunge to set the hook
//   - Hold/release LMB during the tension fight (CatchMinigame) to land the fish
//   - Caught fish go into Economy's fish hold and species log

import * as THREE from 'three/webgpu';
import { WORLD } from '../../world/WorldLayout.js';
import { FISH_SPECIES, rollCatch } from './FishData.js';
import { CatchMinigame } from './CatchMinigame.js';
import { h } from '../../ui/UIRoot.js';
import { t, getLanguage } from '../../core/i18n.js';

const LINE_PTS = 12;

export class FishingSystem {

	constructor() {

		this.equipped = false;
		this.phase = 'stowed'; // stowed | idle | charging | flying | waiting | biting | fighting
		this.charge = 0;
		this.bobberPos = new THREE.Vector3();
		this.bobberVel = new THREE.Vector3();
		this.biteTimer = 0;
		this.waitTimer = 0;
		this.nibbleTimer = 0;
		this.pendingCatch = null;
		this.fight = null;
		this._tipPos = new THREE.Vector3();
		this._rippleAge = 0;

	}

	init( game ) {

		this.game = game;
		game.fishing = this;
		this._buildMeshes( game.scene );
		this._buildUI( game.ui.hud );

		game.bus.on( 'game:change', ( st ) => {

			if ( st !== 'playing' ) this.stow();

		} );

	}

	_buildMeshes( scene ) {

		// tapered bamboo/graphite fishing rod + reel
		this.rodGroup = new THREE.Group();
		const rodMat = new THREE.MeshStandardNodeMaterial( { color: 0x6e4726, roughness: 0.65 } );
		const gripMat = new THREE.MeshStandardNodeMaterial( { color: 0x25201a, roughness: 0.85 } );
		const reelMat = new THREE.MeshStandardNodeMaterial( { color: 0xc89a42, roughness: 0.35, metalness: 0.7 } );
		const grip = new THREE.Mesh( new THREE.CylinderGeometry( 0.024, 0.028, 0.42, 8 ), gripMat );
		grip.rotation.x = Math.PI / 2;
		grip.position.z = 0.2;
		const blank = new THREE.Mesh( new THREE.CylinderGeometry( 0.006, 0.02, 2.55, 8 ), rodMat );
		blank.rotation.x = Math.PI / 2;
		blank.position.z = 1.65;
		const reel = new THREE.Mesh( new THREE.CylinderGeometry( 0.055, 0.055, 0.05, 10 ), reelMat );
		reel.rotation.z = Math.PI / 2;
		reel.position.set( 0, - 0.055, 0.42 );
		this.rodGroup.add( grip, blank, reel );
		this.rodTipLocal = new THREE.Vector3( 0, 0, 2.92 );
		this.rodGroup.visible = false;
		scene.add( this.rodGroup );

		// red & white floating bobber
		this.bobber = new THREE.Group();
		const top = new THREE.Mesh( new THREE.SphereGeometry( 0.12, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55 ), new THREE.MeshStandardNodeMaterial( { color: 0xe04838, roughness: 0.4 } ) );
		const bot = new THREE.Mesh( new THREE.SphereGeometry( 0.12, 10, 8, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5 ), new THREE.MeshStandardNodeMaterial( { color: 0xf4f0e6, roughness: 0.4 } ) );
		const quill = new THREE.Mesh( new THREE.CylinderGeometry( 0.015, 0.015, 0.28, 6 ), new THREE.MeshStandardNodeMaterial( { color: 0xffe484, roughness: 0.3 } ) );
		quill.position.y = 0.14;
		this.bobber.add( top, bot, quill );
		this.bobber.visible = false;
		scene.add( this.bobber );

		// water ripple ring around bobber
		const ringGeo = new THREE.RingGeometry( 0.25, 0.36, 20 );
		ringGeo.rotateX( - Math.PI / 2 );
		this.ripple = new THREE.Mesh( ringGeo, new THREE.MeshBasicNodeMaterial( { color: 0xe6f6ff, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide } ) );
		this.ripple.visible = false;
		scene.add( this.ripple );

		// fishing line
		const linePos = new Float32Array( LINE_PTS * 3 );
		this.lineGeo = new THREE.BufferGeometry();
		this.lineGeo.setAttribute( 'position', new THREE.BufferAttribute( linePos, 3 ) );
		this.line = new THREE.Line( this.lineGeo, new THREE.LineBasicMaterial( { color: 0xeae6dc, transparent: true, opacity: 0.7 } ) );
		this.line.frustumCulled = false;
		this.line.visible = false;
		scene.add( this.line );

	}

	_buildUI( hud ) {

		this.bannerEl = h( 'div.sw-fish-banner.sw-panel.sw-hidden' );
		this.powerFill = h( 'div.sw-fish-bar-fill' );
		this.powerBox = h( 'div.sw-fish-meter.sw-panel.sw-hidden',
			h( 'div.sw-fish-label', { i18n: 'fishing.castPower' } ),
			h( 'div.sw-fish-track', this.powerFill ) );

		this.tensionMarker = h( 'div.sw-fish-marker' );
		this.staminaFill = h( 'div.sw-fish-stamina-fill' );
		this.fightTitle = h( 'div.sw-fish-fight-title' );
		this.fightSub = h( 'div.sw-fish-fight-sub' );
		this.fightBox = h( 'div.sw-fish-fight.sw-panel.sw-hidden',
			this.fightTitle,
			this.fightSub,
			h( 'div.sw-fish-tension',
				h( 'div.sw-fish-zone' ),
				this.tensionMarker ),
			h( 'div.sw-fish-stamina', this.staminaFill ) );

		hud.append( this.bannerEl, this.powerBox, this.fightBox );

	}

	stow() {

		this.equipped = false;
		this.phase = 'stowed';
		this.charge = 0;
		this.fight = null;
		this.pendingCatch = null;
		this.rodGroup.visible = false;
		this.bobber.visible = false;
		this.ripple.visible = false;
		this.line.visible = false;
		this._hideUI();

	}

	_hideUI() {

		this.bannerEl?.classList.add( 'sw-hidden' );
		this.powerBox?.classList.add( 'sw-hidden' );
		this.fightBox?.classList.add( 'sw-hidden' );

	}

	equip() {

		const p = this.game.player;
		if ( ! p || p.isAtHelm || p.mode.is( 'swim' ) ) {

			this.game.ui.toast( t( 'fishing.cannotHere' ) );
			return;

		}

		this.equipped = true;
		this.phase = 'idle';
		this.rodGroup.visible = true;
		this.game.ui.toast( t( 'fishing.equipped' ) );

	}

	update( dt, game ) {

		if ( ! game.state.is( 'playing' ) || game.modals.open ) return;

		// R key toggles rod
		if ( game.input.pressed( 'rod' ) ) {

			if ( this.equipped ) this.stow();
			else this.equip();
			return;

		}

		if ( ! this.equipped ) return;

		// automatically stow if player starts swimming or takes the helm
		const player = game.player;
		if ( ! player || player.isAtHelm || player.mode.is( 'swim' ) ) {

			this.stow();
			return;

		}

		this._positionRod( player, game );

		if ( this.phase === 'idle' ) {

			this._hideUI();
			if ( game.input.down( 'primary' ) ) {

				this.phase = 'charging';
				this.charge = 0.08;

			}

		} else if ( this.phase === 'charging' ) {

			this.charge = Math.min( 1, this.charge + dt * 0.9 );
			this.powerBox.classList.remove( 'sw-hidden' );
			this.powerFill.style.width = ( this.charge * 100 ).toFixed( 0 ) + '%';
			if ( ! game.input.down( 'primary' ) ) this._launchCast( player, game );

		} else if ( this.phase === 'flying' ) {

			this.powerBox.classList.add( 'sw-hidden' );
			this.bobberVel.y -= 18 * dt;
			this.bobberPos.addScaledVector( this.bobberVel, dt );
			const wy = this._waterY( this.bobberPos.x, this.bobberPos.z, game );
			const ty = game.terrain ? game.terrain.heightAt( this.bobberPos.x, this.bobberPos.z ) : - 10;
			if ( this.bobberPos.y <= wy ) {

				if ( ty > wy - 0.15 ) {

					// landed on dry ground
					game.ui.toast( t( 'fishing.castToWater' ) );
					this._resetLine();

				} else {

					this.bobberPos.y = wy;
					this.phase = 'waiting';
					this.waitTimer = 2.6 + Math.random() * 4.2;
					this.nibbleTimer = 0.9 + Math.random() * 1.4;
					this._rippleAge = 0;
					this.ripple.visible = true;
					game.bus.emit( 'fishing:splash', this.bobberPos );

				}

			}

		} else if ( this.phase === 'waiting' ) {

			const wy = this._waterY( this.bobberPos.x, this.bobberPos.z, game );
			this.nibbleTimer -= dt;
			let dip = Math.sin( game.time * 3.4 ) * 0.04;
			if ( this.nibbleTimer <= 0 ) {

				dip -= 0.14;
				this.nibbleTimer = 1.1 + Math.random() * 1.6;
				this._rippleAge = 0;

			}

			this.bobberPos.y = wy + dip;
			this.waitTimer -= dt;
			this.bannerEl.classList.remove( 'sw-hidden' );
			this.bannerEl.textContent = t( 'fishing.waiting' );

			if ( game.input.pressed( 'primary' ) ) {

				// reeled back early
				this._resetLine();

			} else if ( this.waitTimer <= 0 ) {

				this._triggerBite( game );

			}

		} else if ( this.phase === 'biting' ) {

			const wy = this._waterY( this.bobberPos.x, this.bobberPos.z, game );
			this.bobberPos.y = wy - 0.26 + Math.sin( game.time * 24 ) * 0.06;
			this.biteTimer -= dt;
			this.bannerEl.classList.remove( 'sw-hidden' );
			this.bannerEl.textContent = t( 'fishing.biteNow' );
			this.bannerEl.classList.add( 'is-bite' );

			if ( game.input.pressed( 'primary' ) ) {

				this._startFight( player, game );

			} else if ( this.biteTimer <= 0 ) {

				game.ui.toast( t( 'fishing.missedBite' ) );
				this._resetLine();

			}

		} else if ( this.phase === 'fighting' ) {

			this._stepFight( dt, player, game );

		}

		this._syncBobberAndLine( dt, game );

	}

	_positionRod( player, game ) {

		const yaw = player.yaw;
		const sx = Math.sin( yaw ), cz = Math.cos( yaw );
		const rx = - cz, rz = sx; // right vector
		const ox = player.position.x + rx * 0.34 + sx * 0.32;
		const oy = player.position.y + ( player.cameraMode === 'first' ? 1.38 : 1.18 );
		const oz = player.position.z + rz * 0.34 + cz * 0.32;
		this.rodGroup.position.set( ox, oy, oz );

		let pitch = 0.25;
		if ( this.phase === 'charging' ) pitch = 0.25 + this.charge * 0.65;
		else if ( this.phase === 'fighting' && this.fight ) pitch = 0.3 + this.fight.tension * 0.45 + this.fight.surge * 0.12;
		this.rodGroup.rotation.set( - pitch, yaw, 0, 'YXZ' );
		this.rodGroup.updateMatrixWorld( true );
		this._tipPos.copy( this.rodTipLocal ).applyMatrix4( this.rodGroup.matrixWorld );

	}

	_launchCast( player, game ) {

		const stats = game.economy ? game.economy.stats() : { castM: 22 };
		const dist = 6 + this.charge * ( stats.castM - 6 );
		const yaw = player.yaw;
		const speed = Math.sqrt( Math.max( 1, dist * 18 ) ) * 0.92;
		this.bobberPos.copy( this._tipPos );
		this.bobberVel.set( Math.sin( yaw ) * speed * 0.72, speed * 0.62, Math.cos( yaw ) * speed * 0.72 );
		this.bobber.visible = true;
		this.line.visible = true;
		this.phase = 'flying';
		game.bus.emit( 'fishing:cast', dist );

	}

	_triggerBite( game ) {

		const bx = this.bobberPos.x, bz = this.bobberPos.z;
		const wy = this._waterY( bx, bz, game );
		const ty = game.terrain ? game.terrain.heightAt( bx, bz ) : - 12;
		const depth = Math.max( 0.5, wy - ty );
		const nearReef = Math.hypot( bx - WORLD.reef.center.x, bz - WORLD.reef.center.z ) < WORLD.reef.radius + 22;
		const isNight = !! game.clock?.isNight;
		const isLake = !! game.undergroundLake?.contains?.( bx, bz );

		this.pendingCatch = rollCatch( { depth, nearReef, isNight, isLake } );
		this.phase = 'biting';
		this.biteTimer = 2.4;
		this._rippleAge = 0;
		game.bus.emit( 'fishing:bite', this.pendingCatch );

	}

	_startFight( player, game ) {

		const stats = game.economy ? game.economy.stats() : { lineKg: 8, reelSpeed: 1.4 };
		const dist = Math.max( 6, Math.hypot( this.bobberPos.x - player.position.x, this.bobberPos.z - player.position.z ) );
		this.fight = new CatchMinigame( {
			species: this.pendingCatch.id,
			kg: this.pendingCatch.kg,
			lineKg: stats.lineKg,
			reelSpeed: stats.reelSpeed,
			distance: dist,
		} );
		this.phase = 'fighting';
		this.bannerEl.classList.add( 'sw-hidden' );
		this.bannerEl.classList.remove( 'is-bite' );
		this.fightBox.classList.remove( 'sw-hidden' );

	}

	_stepFight( dt, player, game ) {

		const f = this.fight;
		const reeling = game.input.down( 'primary' );
		const res = f.update( dt, reeling );

		// move bobber toward player according to fight distance + lateral thrashing
		const dx = this.bobberPos.x - player.position.x;
		const dz = this.bobberPos.z - player.position.z;
		const curD = Math.max( 0.5, Math.hypot( dx, dz ) );
		const ang = Math.atan2( dx, dz ) + Math.sin( game.time * 7 ) * f.surge * 0.45 * dt;
		this.bobberPos.x = player.position.x + Math.sin( ang ) * Math.max( 1.5, f.distance );
		this.bobberPos.z = player.position.z + Math.cos( ang ) * Math.max( 1.5, f.distance );
		this.bobberPos.y = this._waterY( this.bobberPos.x, this.bobberPos.z, game ) - 0.12 - f.surge * 0.14;

		const sp = FISH_SPECIES[ f.species ];
		const name = getLanguage() === 'zh' ? sp.zh : sp.en;
		this.fightTitle.textContent = f.surge > 0.55 ? t( 'fishing.surgeWarn', { name } ) : t( 'fishing.fighting', { name } );
		this.fightSub.textContent = t( 'fishing.fightMeta', { dist: f.distance.toFixed( 1 ), kg: f.kg.toFixed( 1 ) } );
		this.tensionMarker.style.left = ( Math.max( 0, Math.min( 1, f.tension ) ) * 100 ).toFixed( 1 ) + '%';
		this.tensionMarker.classList.toggle( 'danger', f.tension > 0.85 || f.tension < 0.2 );
		this.staminaFill.style.width = ( f.stamina * 100 ).toFixed( 1 ) + '%';

		if ( res === 'caught' ) {

			const item = this.pendingCatch;
			const r = game.economy?.addCatch( item );
			const msg = r?.full
				? t( 'fishing.holdFull', { name, kg: item.kg.toFixed( 1 ) } )
				: t( 'fishing.caught', { name, kg: item.kg.toFixed( 1 ), gold: item.value } );
			game.ui.toast( msg, 3600 );
			game.bus.emit( 'fishing:caught', item );
			this._resetLine();

		} else if ( res === 'snapped' ) {

			game.ui.toast( t( 'fishing.snapped' ) );
			this._resetLine();

		} else if ( res === 'escaped' ) {

			game.ui.toast( t( 'fishing.escaped' ) );
			this._resetLine();

		}

	}

	_resetLine() {

		this.phase = 'idle';
		this.fight = null;
		this.pendingCatch = null;
		this.bobber.visible = false;
		this.ripple.visible = false;
		this.line.visible = false;
		this.bannerEl.classList.remove( 'is-bite' );
		this._hideUI();

	}

	_waterY( x, z, game ) {

		if ( game.undergroundLake?.contains?.( x, z ) ) return game.undergroundLake.waterY;
		return game.water ? game.water.heightAt( x, z ) : 0;

	}

	_syncBobberAndLine( dt, game ) {

		if ( this.bobber.visible ) {

			this.bobber.position.copy( this.bobberPos );
			this.bobber.rotation.z = Math.sin( game.time * 4 ) * 0.14;

		}

		if ( this.ripple.visible ) {

			this._rippleAge = ( this._rippleAge + dt * 0.9 ) % 1.4;
			const u = this._rippleAge / 1.4;
			const s = 0.6 + u * 4.2;
			this.ripple.position.set( this.bobberPos.x, this._waterY( this.bobberPos.x, this.bobberPos.z, game ) + 0.04, this.bobberPos.z );
			this.ripple.scale.setScalar( s );
			this.ripple.material.opacity = ( 1 - u ) * 0.55;

		}

		if ( this.line.visible ) {

			const pos = this.lineGeo.attributes.position;
			const sag = this.phase === 'fighting' ? Math.max( 0.02, ( 1 - ( this.fight?.tension || 0 ) ) * 0.45 ) : 0.65;
			for ( let i = 0; i < LINE_PTS; i ++ ) {

				const u = i / ( LINE_PTS - 1 );
				const x = THREE.MathUtils.lerp( this._tipPos.x, this.bobberPos.x, u );
				const z = THREE.MathUtils.lerp( this._tipPos.z, this.bobberPos.z, u );
				const y = THREE.MathUtils.lerp( this._tipPos.y, this.bobberPos.y, u ) - Math.sin( u * Math.PI ) * sag;
				pos.setXYZ( i, x, y, z );

			}

			pos.needsUpdate = true;

		}

	}

	dispose() {

		this.game?.scene.remove( this.rodGroup, this.bobber, this.ripple, this.line );
		this.bannerEl?.remove();
		this.powerBox?.remove();
		this.fightBox?.remove();

	}

}

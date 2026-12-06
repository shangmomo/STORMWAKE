// Clean Voyage Quest Director:
//   - Manages active quest, stage progress, reputation & completed quest list in SaveStore
//   - Places the Harbour Voyage Notice Board (E to accept/turn in quests)
//   - Spawns glowing 3D beacon/prop markers for the active objective
//   - Updates live Sea Chart markers and top-left HUD Objective Tracker

import * as THREE from 'three/webgpu';
import { VOYAGE_QUESTS, getQuest } from './VoyageDefs.js';
import { h } from '../../ui/UIRoot.js';
import { t, getLanguage } from '../../core/i18n.js';

const BOARD_POS = { x: 58.5, z: - 58.0 };

function buildNoticeBoard() {

	const g = new THREE.Group();
	const wood = new THREE.MeshStandardNodeMaterial( { color: 0x5c3c20, roughness: 0.85 } );
	const paper = new THREE.MeshStandardNodeMaterial( { color: 0xefe3c6, roughness: 0.9 } );
	const brass = new THREE.MeshStandardNodeMaterial( { color: 0xe0b867, emissive: 0x705118, emissiveIntensity: 0.4, roughness: 0.35, metalness: 0.6 } );

	for ( const sx of [ - 0.85, 0.85 ] ) {

		const post = new THREE.Mesh( new THREE.CylinderGeometry( 0.09, 0.11, 2.5, 8 ), wood );
		post.position.set( sx, 1.25, 0 );
		post.castShadow = true;
		g.add( post );

	}

	const board = new THREE.Mesh( new THREE.BoxGeometry( 1.9, 1.25, 0.12 ), wood );
	board.position.set( 0, 1.78, 0 );
	board.castShadow = true;
	const poster1 = new THREE.Mesh( new THREE.PlaneGeometry( 0.65, 0.82 ), paper );
	poster1.position.set( - 0.4, 1.8, 0.07 );
	const poster2 = new THREE.Mesh( new THREE.PlaneGeometry( 0.65, 0.72 ), paper );
	poster2.position.set( 0.4, 1.75, 0.07 );
	const lantern = new THREE.Mesh( new THREE.SphereGeometry( 0.16, 8, 8 ), brass );
	lantern.position.set( 0, 2.52, 0.12 );
	g.add( board, poster1, poster2, lantern );
	return g;

}

function buildBeaconGroup( propKind ) {

	const g = new THREE.Group();
	const color = propKind === 'lantern' ? 0x4ef7c8
		: propKind === 'flare' ? 0xff5a4a
			: propKind === 'echo' ? 0x52c8ff
				: 0xf4c860;

	const pillar = new THREE.Mesh(
		new THREE.CylinderGeometry( 0.65, 1.4, 42, 12, 1, true ),
		new THREE.MeshBasicNodeMaterial( { color, transparent: true, opacity: 0.24, depthWrite: false, side: THREE.DoubleSide } )
	);
	pillar.position.y = 21;
	const core = new THREE.Mesh(
		new THREE.OctahedronGeometry( 1.15, 0 ),
		new THREE.MeshStandardNodeMaterial( { color, emissive: color, emissiveIntensity: 1.5, roughness: 0.25 } )
	);
	core.position.y = 2.6;
	g.add( pillar, core );
	g.userData.core = core;
	return g;

}

export class VoyageDirector {

	constructor() {

		this.root = new THREE.Group();
		this.beacon = null;
		this._activeQuest = null;
		this._stageIdx = 0;

	}

	init( game ) {

		this.game = game;
		game.voyage = this;

		// restore persisted state
		const st = this._state();
		if ( st.activeId ) {

			this._activeQuest = getQuest( st.activeId );
			this._stageIdx = st.stageIdx | 0;

		}

		// build Harbour Voyage Notice Board
		const gy = Math.max(
			game.terrain ? game.terrain.heightAt( BOARD_POS.x, BOARD_POS.z ) : 0,
			game.colliders ? game.colliders.groundHeightAt( BOARD_POS.x, BOARD_POS.z, 20, 0.15 ) : - Infinity
		);
		this.boardPos = { x: BOARD_POS.x, y: gy, z: BOARD_POS.z };
		const board = buildNoticeBoard();
		board.position.set( BOARD_POS.x, gy, BOARD_POS.z );
		board.rotation.y = - 0.35;
		this.root.add( board );
		game.scene.add( this.root );

		game.interactions?.register( 'voyage:board', {
			radius: 3.4,
			priority: 2,
			position: () => ( { x: BOARD_POS.x, y: gy + 1.4, z: BOARD_POS.z } ),
			label: () => t( 'actions.voyageBoard' ),
			enabled: () => game.player?.mode.is( 'onFoot' ),
			interact: () => game.logbook?.open(),
		} );

		// HUD tracker (top-left, below FPS)
		if ( typeof document !== 'undefined' && game.ui?.hud ) {

			this.trackerTitle = h( 'div.sw-tracker-title' );
			this.trackerObj = h( 'div.sw-tracker-obj' );
			this.trackerDist = h( 'div.sw-tracker-dist' );
			this.trackerEl = h( 'div.sw-tracker.sw-panel.sw-hidden', this.trackerTitle, this.trackerObj, this.trackerDist );
			game.ui.hud.append( this.trackerEl );

		}

		this._syncStageVisuals();

	}

	_state() {

		let s = this.game.save.get( 'systems.voyage' );
		if ( ! s ) {

			s = { activeId: null, stageIdx: 0, completed: [], rep: 0 };
			this.game.save.set( 'systems.voyage', s );

		}

		return s;

	}

	get activeQuest() {

		return this._activeQuest;

	}

	get currentStage() {

		return this._activeQuest?.stages?.[ this._stageIdx ] || null;

	}

	get completed() {

		return this._state().completed || [];

	}

	get reputation() {

		return this._state().rep | 0;

	}

	accept( questId ) {

		const q = getQuest( questId );
		if ( ! q ) return false;
		this._activeQuest = q;
		this._stageIdx = 0;
		const s = this._state();
		this.game.save.set( 'systems.voyage', { ...s, activeId: q.id, stageIdx: 0 } );

		if ( q.weather && this.game.weather ) this.game.weather.setPreset( q.weather );
		this._syncStageVisuals();
		const zh = getLanguage() === 'zh';
		this.game.ui.toast( t( 'voyage.accepted', { name: zh ? q.zh : q.en } ), 3200 );
		this.game.bus.emit( 'voyage:accepted', q );
		return true;

	}

	abandon() {

		if ( ! this._activeQuest ) return;
		this._activeQuest = null;
		this._stageIdx = 0;
		const s = this._state();
		this.game.save.set( 'systems.voyage', { ...s, activeId: null, stageIdx: 0 } );
		this._syncStageVisuals();
		this.game.ui.toast( t( 'voyage.abandoned' ) );

	}

	advanceStage() {

		if ( ! this._activeQuest ) return;
		this._stageIdx ++;
		const q = this._activeQuest;
		if ( this._stageIdx >= q.stages.length ) {

			this._completeActive();
			return;

		}

		const s = this._state();
		this.game.save.set( 'systems.voyage', { ...s, activeId: q.id, stageIdx: this._stageIdx } );
		this._syncStageVisuals();
		const st = this.currentStage;
		const zh = getLanguage() === 'zh';
		this.game.ui.toast( t( 'voyage.stageDone', { next: zh ? st.zh : st.en } ), 3400 );
		this.game.bus.emit( 'voyage:stage', q, this._stageIdx );

	}

	_completeActive() {

		const q = this._activeQuest;
		const s = this._state();
		const completed = s.completed.includes( q.id ) ? s.completed : [ ...s.completed, q.id ];
		const rep = ( s.rep | 0 ) + ( q.rep || 1 );
		this._activeQuest = null;
		this._stageIdx = 0;
		this.game.save.set( 'systems.voyage', { activeId: null, stageIdx: 0, completed, rep } );
		this.game.economy?.addMoney( q.reward );
		if ( q.weather && this.game.weather ) this.game.weather.setPreset( 'fair' );
		this._syncStageVisuals();

		const zh = getLanguage() === 'zh';
		this.game.ui.toast( t( 'voyage.completed', { name: zh ? q.zh : q.en, gold: q.reward } ), 4200 );
		this.game.bus.emit( 'voyage:completed', q );

	}

	_syncStageVisuals() {

		// remove old beacon & stage interaction
		if ( this.beacon ) {

			this.root.remove( this.beacon );
			this.beacon = null;

		}

		this.game.interactions?.unregister( 'voyage:stage' );

		// update Sea Chart marker slot
		this.game.mapMarkers = ( this.game.mapMarkers || [] ).filter( ( m ) => m.id !== 'voyage:objective' );

		const st = this.currentStage;
		if ( ! st ) return;

		// spawn 3D beacon
		const gy = this.game.terrain ? Math.max( 0, this.game.terrain.heightAt( st.x, st.z ) ) : 0;
		this.beacon = buildBeaconGroup( st.prop );
		this.beacon.position.set( st.x, gy, st.z );
		this.root.add( this.beacon );

		// register E-key interaction if this is an interact stage
		if ( st.type === 'interact' ) {

			this.game.interactions?.register( 'voyage:stage', {
				radius: Math.max( 4, st.radius || 8 ),
				priority: 3,
				position: () => ( { x: st.x, y: gy + 1.5, z: st.z } ),
				label: () => ( getLanguage() === 'zh' ? st.actionZh : st.actionEn ),
				enabled: () => !! this.currentStage,
				interact: () => this.advanceStage(),
			} );

		}

		// add Sea Chart marker
		this.game.mapMarkers.push( {
			id: 'voyage:objective',
			x: st.x,
			z: st.z,
			color: '#ffdf6b',
			label: getLanguage() === 'zh' ? this._activeQuest.zh : this._activeQuest.en,
		} );

	}

	update( dt, game ) {

		const st = this.currentStage;
		const visible = !! st && game.state.is( 'playing' ) && game.settings.get( 'hud' ) !== 'hidden';
		this.trackerEl?.classList.toggle( 'sw-hidden', ! visible );
		if ( ! st ) return;

		if ( this.beacon?.userData.core ) {

			this.beacon.userData.core.rotation.y += dt * 1.6;
			this.beacon.userData.core.position.y = 2.6 + Math.sin( game.time * 2.5 ) * 0.35;

		}

		const p = game.player?.position;
		const sp = game.ship?.physics;
		const refX = game.player?.isAtHelm && sp ? sp.x : p ? p.x : 0;
		const refZ = game.player?.isAtHelm && sp ? sp.z : p ? p.z : 0;
		const dist = Math.hypot( st.x - refX, st.z - refZ );

		if ( visible ) {

			const zh = getLanguage() === 'zh';
			this.trackerTitle.textContent = zh ? this._activeQuest.zh : this._activeQuest.en;
			this.trackerObj.textContent = zh ? st.zh : st.en;
			this.trackerDist.textContent = `${Math.round( dist )} m`;

		}

		if ( st.type === 'reach' && dist <= ( st.radius || 22 ) && game.state.is( 'playing' ) ) {

			this.advanceStage();

		}

	}

	dispose() {

		this.game?.scene.remove( this.root );
		this.trackerEl?.remove();

	}

}

export { VOYAGE_QUESTS };

// Fish species, zone tables and gear upgrade tracks (ported & localized from Tidewater).

export const FISH_SPECIES = {
	sardine: { zh: '沙丁鱼', en: 'Sardine', zone: 'shallows', kg: [ 0.2, 0.7 ], price: 14, fight: 0.2, stamina: 5 },
	snapper: { zh: '红鲷鱼', en: 'Red Snapper', zone: 'shallows', kg: [ 0.8, 3.2 ], price: 18, fight: 0.38, stamina: 8 },
	bonefish: { zh: '北梭鱼', en: 'Bonefish', zone: 'shallows', kg: [ 1.2, 4.5 ], price: 22, fight: 0.55, stamina: 10 },
	parrotfish: { zh: '鹦嘴鱼', en: 'Parrotfish', zone: 'reef', kg: [ 1.0, 4.0 ], price: 24, fight: 0.45, stamina: 9 },
	grouper: { zh: '石斑鱼', en: 'Nassau Grouper', zone: 'reef', kg: [ 2.5, 9.5 ], price: 28, fight: 0.65, stamina: 12 },
	barracuda: { zh: '梭鱼', en: 'Great Barracuda', zone: 'reef', kg: [ 3.0, 14.0 ], price: 32, fight: 0.78, stamina: 14 },
	mahi: { zh: '鬼头刀', en: 'Mahi-Mahi', zone: 'deep', kg: [ 4.5, 16.0 ], price: 36, fight: 0.82, stamina: 15 },
	tuna: { zh: '黄鳍金枪鱼', en: 'Yellowfin Tuna', zone: 'deep', kg: [ 8.0, 32.0 ], price: 42, fight: 0.92, stamina: 18 },
	marlin: { zh: '蓝枪鱼', en: 'Blue Marlin', zone: 'deep', kg: [ 18.0, 58.0 ], price: 55, fight: 1.05, stamina: 22 },
	lanternfish: { zh: '灯笼鱼', en: 'Abyssal Lanternfish', zone: 'night', kg: [ 0.9, 3.5 ], price: 48, fight: 0.5, stamina: 10 },
	tarpon: { zh: '大海鲢', en: 'Silver Tarpon', zone: 'night', kg: [ 6.0, 24.0 ], price: 46, fight: 0.88, stamina: 17 },
	cavekoi: { zh: '地下玉鲤', en: 'Cavern Jade Koi', zone: 'lake', kg: [ 2.0, 8.0 ], price: 65, fight: 0.65, stamina: 13 },
};

export const UPGRADES = {
	line: {
		zh: '鱼线强度', en: 'Fishing Line',
		levels: [
			{ cost: 0, zh: '8磅尼龙线', en: '8 lb Mono', lineKg: 8 },
			{ cost: 60, zh: '18磅加强线', en: '18 lb Mono', lineKg: 18 },
			{ cost: 180, zh: '35磅编织线', en: '35 lb Braid', lineKg: 35 },
			{ cost: 450, zh: '65磅深海线', en: '65 lb Braid', lineKg: 65 },
		],
	},
	reel: {
		zh: '绕线轮', en: 'Reel',
		levels: [
			{ cost: 0, zh: '旧纺车轮', en: 'Old Reel', reelSpeed: 1.4 },
			{ cost: 90, zh: '顺滑纺车轮', en: 'Smooth Reel', reelSpeed: 2.0 },
			{ cost: 300, zh: '重型鼓轮', en: 'Heavy Reel', reelSpeed: 2.8 },
		],
	},
	rod: {
		zh: '钓竿', en: 'Rod',
		levels: [
			{ cost: 0, zh: '竹木手竿', en: 'Hand-me-down Rod', castM: 22 },
			{ cost: 75, zh: '碳素海竿', en: 'Graphite Rod', castM: 34 },
			{ cost: 240, zh: '远投矶钓竿', en: 'Surf Rod', castM: 48 },
		],
	},
	hold: {
		zh: '鱼舱容量', en: 'Fish Hold',
		levels: [
			{ cost: 0, zh: '便携鱼箱 (35 kg)', en: 'Cooler (35 kg)', holdKg: 35 },
			{ cost: 120, zh: '冰鲜木箱 (85 kg)', en: 'Ice Chest (85 kg)', holdKg: 85 },
			{ cost: 360, zh: '大型冷藏舱 (180 kg)', en: 'Fish Hold (180 kg)', holdKg: 180 },
		],
	},
	cannons: {
		zh: '舰炮火力', en: 'Ship Cannons',
		levels: [
			{ cost: 0, zh: '铁质轻炮 (36伤)', en: 'Light Iron (36)', cannonDmg: 36 },
			{ cost: 220, zh: '青铜重炮 (55伤)', en: 'Bronze Heavy (55)', cannonDmg: 55 },
			{ cost: 520, zh: '风暴破甲炮 (80伤)', en: 'Storm Cannon (80)', cannonDmg: 80 },
		],
	},
};

export function defaultUpgrades() {

	const u = {};
	for ( const k in UPGRADES ) u[ k ] = 0;
	return u;

}

export function gearStats( upgrades = {} ) {

	const out = {};
	for ( const [ k, track ] of Object.entries( UPGRADES ) ) {

		const i = Math.max( 0, Math.min( track.levels.length - 1, upgrades[ k ] | 0 ) );
		for ( const [ f, v ] of Object.entries( track.levels[ i ] ) ) {

			if ( f !== 'cost' && f !== 'zh' && f !== 'en' ) out[ f ] = v;

		}

	}

	return out;

}

export function nextUpgrade( upgrades, key ) {

	const track = UPGRADES[ key ];
	const i = ( upgrades?.[ key ] | 0 ) + 1;
	return track && i < track.levels.length ? { index: i, ...track.levels[ i ] } : null;

}

/** Pick a species and weight for a water depth, zone, and night flag. */
export function rollCatch( { depth = 4, nearReef = false, isNight = false, isLake = false, rng = Math.random } ) {

	const zone = isLake ? 'lake' : isNight && rng() < 0.45 ? 'night' : depth > 14 ? 'deep' : nearReef || depth > 5 ? 'reef' : 'shallows';
	const pool = Object.entries( FISH_SPECIES ).filter( ( [ , s ] ) => s.zone === zone );
	const [ id, sp ] = pool[ Math.floor( rng() * pool.length ) ] || [ 'snapper', FISH_SPECIES.snapper ];
	const kg = +( sp.kg[ 0 ] + Math.pow( rng(), 1.4 ) * ( sp.kg[ 1 ] - sp.kg[ 0 ] ) ).toFixed( 2 );
	const value = Math.max( 5, Math.round( kg * sp.price ) );
	return { id, kg, value };

}

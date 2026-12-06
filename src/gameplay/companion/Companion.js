// First Mate Barnaby (大副巴纳比) — Context-aware offline AI Companion.
// Accessible by pressing E next to Barnaby at the pier or via the Logbook.
// Zero external API key required; reads live game state (gold, fish hold,
// active voyage, weather, ship class, titans slain) to give helpful guidance.

import { h } from '../../ui/UIRoot.js';
import { t, getLanguage } from '../../core/i18n.js';

const PRESET_TOPICS = [
	{ id: 'fishing', zh: '去哪里钓鱼最赚钱？', en: 'Where is the best fishing?' },
	{ id: 'ship', zh: '怎么扬帆、升级船和打海怪？', en: 'How do I sail, upgrade and fight Titans?' },
	{ id: 'abyss', zh: '鹦鹉螺潜艇与深渊海沟怎么玩？', en: 'How do I dive in the Nautilus submarine?' },
	{ id: 'land', zh: '岛上矿井、霸王龙与深界地宫在哪？', en: 'Where are the Mine, T-Rex & Deep Realm?' },
];

export function companionReply( topicOrText, game, lang = 'zh' ) {

	const q = String( topicOrText || '' ).toLowerCase();
	const eco = game.economy;
	const money = eco?.money ?? 0;
	const holdKg = eco?.holdWeight?.() ?? 0;
	const weather = game.weather?.preset || 'fair';

	if ( q.includes( 'fish' ) || q.includes( '钓' ) || q.includes( '鱼' ) ) {

		return lang === 'zh'
			? `船长，你现在鱼舱装了 ${holdKg} kg 鱼。近海珊瑚礁能钓石斑和梭鱼，远海深水区能钓 50+ kg 的蓝枪鱼！夜晚还能钓到稀有的灯笼鱼；进入岛上地下矿井的暗湖更能钓起 65G/kg 的地下玉鲤。钓满后记得找码头的老乔卖掉！`
			: `Captain, your hold currently carries ${holdKg} kg. Try the western coral reef for grouper, deep waters for Blue Marlin, night seas for Lanternfish, or the underground cavern lake for prized Jade Koi (65 G/kg). Sell your haul to Joe at the pier!`;

	}

	if ( q.includes( 'abyss' ) || q.includes( 'sub' ) || q.includes( '潜' ) || q.includes( '深渊' ) || q.includes( '魔鲸' ) ) {

		return lang === 'zh'
			? `黄铜“鹦鹉螺号”潜艇就停在码头西侧水面！靠近按 E 即可驾驶：W/S 推进，Shift 下潜，空格上浮，左键发射声呐鱼雷。往南潜入深渊海沟，循着右下角声呐距离找到深海魔鲸，击杀可赢 580 金币！`
			: `The brass Nautilus submarine is moored on the west side of the pier! Press E to pilot: W/S thrust, Shift dive, Space ascend, LMB fire torpedoes. Dive south into the Abyssal Trench and follow sonar to the Deep-Sea Demon Whale for a 580G bounty!`;

	}

	if ( q.includes( 'land' ) || q.includes( 'mine' ) || q.includes( 'rex' ) || q.includes( '矿' ) || q.includes( '龙' ) || q.includes( '深界' ) ) {

		return lang === 'zh'
			? `按 M 打开风暴海图就能看到陆地坐标！岛东北有「矿井与暗湖」，乘升降梯下潜能挖发光晶矿、钓玉鲤，洞底紫色传送门直通「深界三厅地宫」（全通奖 1080 金币！）。更北的「化石谷」栖息着霸王龙，西侧还有海盗营地与海角灯塔——徒步收起钓竿按左键即可用燧发枪战斗！`
			: `Open the Sea Chart (M) to spot every island landmark! The Mine & Cavern Lake lie northeast (ride the lift to mine crystals, fish Jade Koi, or enter the Deep Realm 3-Hall portal for 1080G). Fossil Valley holds the T-Rex, and the Corsair Camp & Lighthouse lie west. Stow your rod and press LMB on foot to fire your flintlock!`;

	}

	if ( q.includes( 'ship' ) || q.includes( 'titan' ) || q.includes( '船' ) || q.includes( '怪' ) || q.includes( '航' ) ) {

		const need = Math.max( 0, 600 - money );
		return lang === 'zh'
			? `登船掌舵后按空格起锚、W 升帆、A/D 转向、左键齐射舰炮！当前天气为「${weather}」。你手头有 ${money} 金币${need > 0 ? `，再攒 ${need} 金币就能去玛塔船坞解锁荷兰商战帆船` : '，已足够去玛塔船坞解锁荷兰商战帆船啦'}！海图红点标出了 6 只深海巨兽，升级舰炮后就能出海狩猎！`
			: `Take the helm, press Space to weigh anchor, W for sails, A/D to steer and LMB for broadsides! Weather is ${weather}. You have ${money} gold${need > 0 ? ` (${need} more for the Dutch Merchantman at Marta's shipyard)` : ' — enough for the Dutch Merchantman at Marta’s shipyard'}! Red dots on the Sea Chart mark all 6 Sea Titans.`;

	}

	return lang === 'zh'
		? `船长好！我是大副巴纳比。你目前有 ${money} 金币，${game.voyage?.activeQuest ? `正在执行「${game.voyage.activeQuest.zh}」` : '按 J 可随时接取 7 条海上悬赏航程'}。点下方话题或直接提问，我随时为你指路！`
		: `Ahoy Captain! I'm First Mate Barnaby. You hold ${money} gold and ${game.voyage?.activeQuest ? `are sailing on "${game.voyage.activeQuest.en}"` : 'can press J anytime for 7 voyage contracts'}. Pick a topic below or ask me anything!`;

}

export class Companion {

	init( game ) {

		this.game = game;
		game.companion = this;

		// register First Mate Barnaby right beside the pier boardwalk
		if ( game.interactions ) {

			game.interactions.register( 'npc:barnaby', {
				radius: 3.4,
				priority: 1,
				position: () => ( { x: 52.5, y: 3.2, z: - 48 } ),
				label: () => t( 'actions.talkBarnaby' ),
				enabled: () => game.player?.mode.is( 'onFoot' ),
				interact: () => this.openModal(),
			} );

		}

	}

	openModal() {

		const lang = getLanguage();
		const logEl = h( 'div.sw-chat-log',
			h( 'div.sw-chat-msg', { text: companionReply( '', this.game, lang ) } ) );

		const ask = ( text ) => {

			if ( ! text.trim() ) return;
			logEl.append( h( 'div.sw-chat-msg.user', { text } ) );
			logEl.append( h( 'div.sw-chat-msg', { text: companionReply( text, this.game, lang ) } ) );
			logEl.scrollTop = logEl.scrollHeight;

		};

		const chips = h( 'div.sw-chat-chips', PRESET_TOPICS.map( ( tp ) =>
			h( 'button.sw-btn.small', { text: lang === 'zh' ? tp.zh : tp.en, onClick: () => ask( lang === 'zh' ? tp.zh : tp.en ) } )
		) );

		const inputEl = h( 'input.sw-chat-input', { type: 'text', placeholder: t( 'companion.placeholder' ) } );
		const send = () => {

			ask( inputEl.value );
			inputEl.value = '';

		};

		inputEl.addEventListener( 'keydown', ( e ) => {

			if ( e.key === 'Enter' ) send();

		} );

		this.game.ui.openModal( 'companion', [
			h( 'h2.sw-title', { i18n: 'companion.title' } ),
			logEl,
			chips,
			h( 'div.sw-chat-bar', inputEl, h( 'button.sw-btn.small.primary', { i18n: 'companion.send', onClick: send } ) ),
			h( 'div.sw-modal-actions', h( 'button.sw-btn', { i18n: 'menu.back', onClick: () => this.game.modals.pop( 'companion' ) } ) ),
		] );

	}

}

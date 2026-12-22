// V89.2: 7m36s (456s) 14-Act Complete All-Models & All-Systems Automated Defense Demo Director
// Covers: WebGPU FFT Ocean & ShoreSim, Village & Xiaoxi, 22m 3D Dutch Ship + Cabin + Lower Hold,
// Level-5 Storm Zone & 235m Volumetric Waterspout Vortex, 10-Ship 3D Ghost Fleet Broadside Battle,
// ALL 4 Sea Titans individually (1. Great White Shark, 2. Ancient Sea Turtle + Whale,
// 3. Giant Squid Kraken grapple+ink, 4. 3-Headed Abyssal Leviathan triple_bite+maelstrom),
// Deep-Sea Submarine vs Colossal Sea-God Leviathan (Interior + Exterior Torpedo/Counter-Sonar Battle),
// All Land Wildlife + Brown Bear + 12m T-Rex, Optical Lighthouse + Warden + Tidal Night FOV Stealth,
// Sunken Cave Captain Barbarossa Phase-2 Duel + Golden Chest, Mine Lift + Crystal Serpent + Lurker,
// and 3-Hall Deep Underground Kingdom (WGSL Crystal Veins + Spiders + Scorpions + Spear Sentinels + Abyssal Titan).

import { Euler, Vector3 } from '../engine/index.js';
import { G } from '../engine/render/Frame.js';
import { WORLD } from '../world/WorldLayout.js';
import { vortexCenter } from '../offshore/OffshoreField.js';
import { provokeTitan } from '../oceanhunt/TitanAI.js';
import { CORSAIR } from '../land/LandCorsairBrain.js';
import { LURKER } from '../land/LurkerV83.js';
import { REX } from '../land/RexBrain.js';
import { BEAR_HOME } from '../land/ExpeditionAssetsV73.js';
import { GUARDIAN } from '../land/UndergroundAdventureV85.js';
import { REALM, realmProfile } from '../land/DeepRealmLayoutV86.js';
import { collectDeposit } from '../game/UndergroundLedgerV85.js';
import { PirateThemeSynthV89 } from './PirateThemeSynthV89.js';

const _pos = new Vector3();
const _look = new Vector3();
const _upAxis = new Vector3( 0, 1, 0 );
const _euler = new Euler( 0, 0, 0, 'YXZ' );
const clamp = ( v, a, b ) => Math.max( a, Math.min( b, v ) );
const lerp = ( a, b, t ) => a + ( b - a ) * t;
const smooth = t => { t = clamp( t, 0, 1 ); return t * t * ( 3 - 2 * t ); };

export const DEFENSE_DEMO_ACTS = Object.freeze( [
	{
		id: 1, start: 0, end: 32, badge: '1幕·海洋引擎&海风镇伙伴',
		title: '第一幕 · WebGPU 频谱海洋引擎、海风镇居民与 AI 伙伴小汐',
		subtitle: 'WGSL FFT 海浪 / 浅滩碎浪泡沫 / 大气散射 / 村庄作息 NPC / 智能伙伴小汐与海钓经济',
		lines: [
			[ 0, 11, '各位老师好！下面由我作为组长，为大家完整演示我们基于 Three.js 架构思想与原生 WebGPU 开发的 3D 海洋冒险项目《STORMWAKE 怒潮航迹》。' ],
			[ 11, 22, '首先看到的是实时物理海洋与海风镇：海面由 GPU FFT 频谱与浅滩碎浪着色器驱动，镇上有昼夜作息的居民模型，以及具备状态记忆的 AI 伙伴小汐。' ],
			[ 22, 32, '玩家可在栈桥抛竿海钓、查看全域航海图与背包形成经济闭环；我的两位队友也重点参与了海岛生活交互与引导体验的打磨。' ],
		],
	},
	{
		id: 2, start: 32, end: 66, badge: '2幕·22米3D大帆船&船长室',
		title: '第二幕 · 22 米真实 3D 荷兰大帆船、可步入船长室内舱与底舱',
		subtitle: '高精度双桅 3D 大帆船 / 干舱水密遮罩 HullMask / 海图桌 / 下层货舱 / 起锚扬帆推进',
		lines: [
			[ 0, 12, '停泊在码头的是我们集成的 22 米高精度 3D 荷兰大帆船模型，包含双桅瞭望台、索具绳梯、船锚绞盘以及甲板船员系统。' ],
			[ 12, 23, '推门进入 3D 船长室内舱与下层底舱，我们编写了船体水密遮罩与移动表面碰撞，即使外海波浪起伏，海水也绝不会穿模进干舱内部。' ],
			[ 23, 34, '现在收起铁锚、展开满帆驶向远洋！船体受多采样点阿基米德浮力与风向推力共同驱动，航行姿态自然真实。' ],
		],
	},
	{
		id: 3, start: 66, end: 98, badge: '3幕·风暴区巨型水龙卷',
		title: '第三幕 · 外海五级风暴系统、动态暴雨闪电与 235 米体积水龙卷',
		subtitle: '空间连续气象场 / 五级狂浪与暴雨粒子 / WGSL 三维光线步进体积水龙卷旋涡力场',
		lines: [
			[ 0, 16, '驶入外海风暴走廊，我们的海洋气象系统会随空间坐标平滑升级为五级巨浪，天空乌云密布并伴随暴雨粒子与实时雷电高光。' ],
			[ 16, 32, '前方海面耸立的是高达 235 米的三维光线步进体积水龙卷！它不仅没有使用廉价贴图，还会对船体施加真实的切向旋涡吸力与阻尼力场。' ],
		],
	},
	{
		id: 4, start: 98, end: 130, badge: '4幕·幽灵舰队十舰海战',
		title: '第四幕 · 幽灯之夜与十艘 3D 幽灵舰队侧舷火炮海战',
		subtitle: '十艘独立血量 3D 幽焰战船 / 菲涅尔幽灵着色器 / 船舷可动 3D 火炮抛物线齐射与损管',
		lines: [
			[ 0, 16, '穿过风暴进入幽焰海域，海面上游弋着由旗舰与护卫舰组成的十艘 3D 幽灵舰队，船体采用自定义菲涅尔幽焰发光着色器，在夜海极具辨识度。' ],
			[ 16, 32, '敌舰采用惯性操舵与侧舷齐射战术；我们也操控甲板两侧的可动 3D 火炮装填实弹开火，炮弹遵循重力抛物线弹道并带有真实后坐力。' ],
		],
	},
	{
		id: 5, start: 130, end: 160, badge: '5幕·巨兽①大白鲨冲锋',
		title: '第五幕 · 四大海怪之一：猎兽军械台与大白鲨「深蓝破浪冲锋」',
		subtitle: '甲板 F3 猎兽军械锻造台 / 骨骼驱动大白鲨领地巡航 / 招牌攻击「深蓝破浪冲锋」',
		lines: [
			[ 0, 11, '接下来逐一展示我们设计的四头远洋巨兽！在甲板打开猎兽军械台，可以锻造鱼叉与风暴重炮，并查看四大巨兽的领地分布。' ],
			[ 11, 30, '第一头巨兽是深海掠食者「大白鲨」！它在水中高速游弋，锁定船只后会压低背鳍发动招牌的「深蓝破浪冲锋」，猛烈撞击船舷掀起浪花！' ],
		],
	},
	{
		id: 6, start: 160, end: 190, badge: '6幕·巨兽②玄武巨龟&座头鲸',
		title: '第六幕 · 四大海怪之二：远洋座头鲸生态与远古玄武巨龟「旋涡壁垒」',
		subtitle: '远洋座头鲸伴游喷水 / 远古玄武巨龟 3D 模型 / 范围控场攻击「旋涡壁垒」',
		lines: [
			[ 0, 11, '除了凶猛海怪，外海还生活着体型庞大的座头鲸生态模型，会在船只附近伴游换气、激起海面泡沫。' ],
			[ 11, 30, '第二头巨兽是盘踞礁盘的「远古玄武巨龟」！它体魄厚重，蓄力时会引动周身海水旋转，释放大范围的「旋涡壁垒」推转船身。' ],
		],
	},
	{
		id: 7, start: 190, end: 224, badge: '7幕·巨兽③大王乌贼锁船喷墨',
		title: '第七幕 · 四大海怪之三：大王乌贼（Kraken）触手锁船与黑潮喷墨',
		subtitle: '骨骼触手实时攀附船舷 / 招式一「深渊腕足绞杀」/ 招式二「黑潮喷墨」与重炮反击',
		lines: [
			[ 0, 17, '第三头巨兽是大家最期待的「大王乌贼 Kraken」！它拥有独立骨骼驱动的六条巨型触手，发动「深渊腕足绞杀」时会真实攀附锁住船舷并拖拽船只！' ],
			[ 17, 34, '进入狂暴后，大王乌贼还会喷发大范围「黑潮喷墨」干扰视线，玩家可以发射甲板鱼叉与舷炮轰击触手将其击退。' ],
		],
	},
	{
		id: 8, start: 224, end: 258, badge: '8幕·巨兽④三首海龙利维坦',
		title: '第八幕 · 四大海怪之四：三首深渊海龙·利维坦「三首狂噬 & 灭港海啸」',
		subtitle: '巨型三首海龙骨骼模型 / 招式一「三首狂噬」三头协同撕咬 / 招式二「灭港海啸」',
		lines: [
			[ 0, 17, '第四头海上巨兽是禁区霸主「三首深渊海龙·利维坦」！三颗龙首由骨骼链独立驱动，近身时会同时扑向甲板发动高伤害的「三首狂噬」！' ],
			[ 17, 34, '在半血狂暴阶段，三首利维坦更会引爆深海能量，掀起半径百米级的「灭港海啸」环形冲击波，展现极具压迫感的海战演出。' ],
		],
	},
	{
		id: 9, start: 258, end: 302, badge: '9幕·深海潜艇大战利维坦',
		title: '第九幕 · 深海魔鲸号潜艇大战终极深渊利维坦海神',
		subtitle: '潜艇第一人称内舱与水压损管 / 深海追尾视角 / 制导鱼雷·电磁鱼叉·深水炸弹 vs 高压水炮声波拦截',
		lines: [
			[ 0, 12, '从海面潜入千米海沟，我们设计了完整的深海潜艇战！这是潜艇第一人称内舱，设有驾驶台、分舱水压监测仪与气闸舱门。' ],
			[ 12, 28, '切到深海外部追尾视角，六万流明探照灯正前方就是终极深渊利维坦巨兽！我们锁定目标连续齐射声呐制导鱼雷、电磁鱼叉与深水炸弹。' ],
			[ 28, 44, '当深渊利维坦张开巨口喷射高压水炮时，潜艇立即释放反相声波脉冲环将其精准引爆拦截，构成完整的立体深海战斗闭环。' ],
		],
	},
	{
		id: 10, start: 302, end: 338, badge: '10幕·全陆地生态&棕熊&暴龙',
		title: '第十幕 · 海岛陆地全野生动物图鉴、灰苔棕熊扑击与 12 米暴龙撕咬战',
		subtitle: '鹿/狐/野猪/灰狼/高空翼龙/魔鬼鱼/远征会馆 / 灰苔棕熊立姿拍击 / 化石谷 12 米暴龙撕咬',
		lines: [
			[ 0, 12, '返航登陆东部古道，岛上栖息着梅花鹿、赤狐、野猪、灰狼群、高空盘旋的无齿翼龙、近海魔鬼鱼，并建有古道远征会馆与船长 NPC。' ],
			[ 12, 23, '穿过密林遇到灰苔棕熊，它会人立而起发动怒拍；所有生物的转弯和加减速都遵循真实物理惯性。' ],
			[ 23, 36, '深入北部化石谷，12 米巨型暴龙正在巡逻！它的转弯半径随奔跑速度自然变化，近身蓄力后会发动精准的颌骨撕咬攻击。' ],
		],
	},
	{
		id: 11, start: 338, end: 368, badge: '11幕·灯塔守望者&潮蚀潜行',
		title: '第十一幕 · 断崖光学灯塔解谜、守望者震荡波与「潮蚀之夜」盲区潜行',
		subtitle: '27 米砌石灯塔三镜光路校准 / 灯塔守望者震荡波 / 幽魂·猎犬·寄居兽·骸骨水手与视野锥潜行',
		lines: [
			[ 0, 13, '在西北断崖的 27 米砌石灯塔，校准三面光学反光镜折射光束点亮信标，即可迎战灯塔守望者，演示横扫与范围震荡波。' ],
			[ 13, 30, '入夜后的「潮蚀之夜」会出现幽魂水手、猎犬、寄居兽与持刀骸骨水手。我们实现了真实前向视野锥与背后盲区，绕后潜行绝不会触发瞬转闪现。' ],
		],
	},
	{
		id: 12, start: 368, end: 400, badge: '12幕·沉岩洞荒潮船长二阶段',
		title: '第十二幕 · 沉岩洞海盗营地、手持 3D 刀枪弹反与荒潮船长二阶段战',
		subtitle: '空手无遮挡视野 / 3D 弯刀与长枪丝滑拔收 / 荒潮船长旋风斩·冲刺·二阶段亲卫增援与开金箱',
		lines: [
			[ 0, 9, '来到沉岩洞海盗火炮营地，空手视野清爽无遮挡，按 1、2 键可随时拔出真实 3D 海盗弯刀与骑士长枪。' ],
			[ 9, 25, '对决肩停鹦鹉、手持弯刀的荒潮船长·巴尔博萨！用完美弹反化解他的旋风斩与钟形冲刺，打入二阶段后洞口长廊会有两名骷髅亲卫冲入增援。' ],
			[ 25, 32, '击败船长后封印解除，上前按 E 掀开 3D 黄金秘宝箱盖即可领取赏金并回满状态。' ],
		],
	},
	{
		id: 13, start: 400, end: 422, badge: '13幕·升降梯&晶岩巨蛇&潜伏者',
		title: '第十三幕 · 机械矿井升降梯、西侧晶岩湖采矿潜泳与双首领伏击演出',
		subtitle: '矿井升降梯与矿脉采掘 / 翡翠晶岩巨蛇突刺 / 西侧洞穴掠食兽「岩湖潜伏者」扇形蓄力扑击',
		lines: [
			[ 0, 11, '从营地后方搭乘矿井升降梯深入地下晶岩湖，可采掘矿石、潜泳打捞遗物，并迎战翡翠晶鳞的晶岩巨蛇首领！' ],
			[ 11, 22, '西侧灯火通明的洞穴巢穴中还盘踞着掠食兽「岩湖潜伏者」，蓄力时会投射醒目的橙色扇形攻击预警区。' ],
		],
	},
	{
		id: 14, start: 422, end: 456, badge: '14幕·地下王国三厅&朝霞收官',
		title: '第十四幕 · 深层地下王国三大厅全首领、WGSL 晶脉着色器与海上日出收官',
		subtitle: 'WGSL 分形发光晶脉岩壁 / 织影蛛后 / 灵药圣坛 / 晶甲蝎王 / 王座战意·枪卫与 4.7 米深渊岩王',
		lines: [
			[ 0, 9, '最后踏入三层递进的「深层地下王国」！洞壁采用纯 WGSL 分形岩层与深度渐变发光晶脉着色器，第一厅由织影巨蛛与蛛后把守。' ],
			[ 9, 18, '在坡道灵药祭坛饮药补给后，闯入第二厅迎战青色发光甲壳的晶甲毒蝎与晶甲蝎王震荡重击。' ],
			[ 18, 27, '在终焉王庭古王座觉醒深渊战意，击败持长枪的失落石卫与 4.7 米双翼深渊岩王，开启三厅首领秘宝金箱！' ],
			[ 27, 34, '伴随海上朝霞与 22 米大帆船远景，我们完成了海面、风暴、四巨兽、深潜、陆地与地下王国的全部实机展示，谢谢各位老师！' ],
		],
	},
] );

export const TOTAL_DEMO_SECONDS = 456;

export class DefenseDemoDirectorV89 {
	constructor( app ) {
		this.app = app;
		this.bgm = new PirateThemeSynthV89();
		this.playing = false;
		this.paused = false;
		this.recording = false;
		this.elapsed = 0;
		this.currentActId = 0;
		this.showPrompter = true;
		this._cameraOverride = null;
		this._triggered = new Set();
		this._recorder = null;
		this._recordedChunks = [];
		this._compCanvas = null;
		this._compCtx = null;
		this._micStream = null;
		this._abyssEntering = false;

		if ( typeof document !== 'undefined' ) {
			this._buildUI();
			const autoOpen = new URLSearchParams( location.search ).has( 'demo' );
			this.dock.hidden = !autoOpen;
			this.prompter.hidden = !autoOpen;
			if ( location.hostname === '127.0.0.1' ) {
				for ( const p of [ 'models/stormwake_v64/dutch_ship_lower_hold.glb', 'models/stormwake_v50/captains_quarters_access.glb' ] ) {
					fetch( '/' + p, { cache: 'only-if-cached', mode: 'same-origin' } )
						.then( r => ( r.ok ? r.arrayBuffer() : null ) )
						.then( b => { if ( b && b.byteLength > 1000000 ) fetch( '/api/put-ram-cache?path=' + encodeURIComponent( p ), { method: 'POST', body: b } ).catch( () => {} ); } )
						.catch( () => {} );
				}
			}
		}
	}

	_buildUI() {
		const style = document.createElement( 'style' );
		style.textContent = `
			.sw-demo-pill { position:fixed; top:10px; right:215px; z-index:99998; background:linear-gradient(135deg,#123d4a,#1b5b6c); color:#ecfffc; border:1px solid #59e3cf; border-radius:999px; padding:5px 13px; font:600 12px/1.2 system-ui,sans-serif; cursor:pointer; box-shadow:0 4px 14px rgba(0,0,0,.38); }
			.sw-demo-pill:hover { filter:brightness(1.12); }
			.sw-demo-dock { position:fixed; top:42px; left:50%; transform:translateX(-50%); z-index:99998; width:min(1040px,96vw); background:rgba(6,18,28,.92); backdrop-filter:blur(12px); border:1px solid rgba(89,227,207,.55); border-radius:14px; padding:10px 14px; color:#e6fffb; font:12px/1.4 system-ui,sans-serif; box-shadow:0 12px 36px rgba(0,0,0,.55); }
			.sw-demo-row { display:flex; flex-wrap:wrap; gap:7px; align-items:center; justify-content:space-between; }
			.sw-demo-btns { display:flex; flex-wrap:wrap; gap:6px; align-items:center; }
			.sw-demo-btn { background:#133e4c; color:#ebfffc; border:1px solid #44bba9; border-radius:8px; padding:5px 10px; font:600 12px system-ui,sans-serif; cursor:pointer; }
			.sw-demo-btn:hover { background:#1b5568; }
			.sw-demo-btn.is-rec { background:linear-gradient(135deg,#9b1c31,#d6324a); border-color:#ff8a9b; }
			.sw-demo-btn.is-gold { background:linear-gradient(135deg,#6b4c12,#9c711c); border-color:#f5cc73; color:#fff8e6; }
			.sw-demo-acts { display:flex; flex-wrap:wrap; gap:5px; margin-top:8px; }
			.sw-demo-act { background:rgba(18,52,66,.82); color:#c8f2ec; border:1px solid rgba(75,180,166,.38); border-radius:6px; padding:3.5px 8px; font:11.5px/1.25 "Microsoft YaHei",system-ui,sans-serif; cursor:pointer; white-space:nowrap; }
			.sw-demo-act:hover { background:#195466; }
			.sw-demo-act.is-on { background:#1f7688; color:#fff; border-color:#7bf7e4; font-weight:700; box-shadow:0 0 8px rgba(89,227,207,.35); }
			.sw-demo-prog { width:100%; height:5px; background:rgba(255,255,255,.12); border-radius:4px; margin-top:8px; overflow:hidden; }
			.sw-demo-prog > i { display:block; height:100%; width:0%; background:linear-gradient(90deg,#47dec9,#f5c76b); transition:width .2s linear; }
			.sw-demo-prompter { position:fixed; bottom:16px; left:50%; transform:translateX(-50%); z-index:99998; width:min(900px,94vw); background:rgba(4,14,22,.91); backdrop-filter:blur(10px); border:1.5px solid rgba(104,238,218,.62); border-radius:14px; padding:12px 18px; color:#f2fffd; box-shadow:0 10px 32px rgba(0,0,0,.55); pointer-events:none; }
			.sw-demo-prompter-tag { display:flex; justify-content:space-between; font:600 12px system-ui,sans-serif; color:#7ef2df; margin-bottom:5px; }
			.sw-demo-prompter-line { font:600 18px/1.55 "Microsoft YaHei",system-ui,sans-serif; color:#ffffff; letter-spacing:.3px; text-shadow:0 1px 3px rgba(0,0,0,.7); }
			.sw-demo-prompter-next { font:13px/1.4 system-ui,sans-serif; color:#9ec7c0; margin-top:5px; }
			.sw-demo-countdown { position:fixed; inset:0; z-index:99999; display:flex; flex-direction:column; align-items:center; justify-content:center; background:rgba(3,12,20,.68); backdrop-filter:blur(5px); color:#fff; font:700 64px/1.2 system-ui,sans-serif; }
			.sw-demo-countdown small { font:500 18px/1.5 system-ui,sans-serif; color:#8ef5e4; margin-top:12px; }
		`;
		document.head.appendChild( style );

		this.pill = document.createElement( 'button' );
		this.pill.type = 'button';
		this.pill.className = 'sw-demo-pill';
		this.pill.textContent = '🎬 答辩14幕全模型录制';
		this.pill.onclick = () => {
			const show = this.dock.hidden;
			this.dock.hidden = !show;
			this.prompter.hidden = !( show && this.showPrompter );
		};
		document.body.appendChild( this.pill );

		this.dock = document.createElement( 'section' );
		this.dock.className = 'sw-demo-dock';
		this.dock.innerHTML = `
			<div class="sw-demo-row">
				<div class="sw-demo-btns">
					<b style="color:#7ef2df;font-size:13px">🎬 答辩全模型导演台（14幕完整版 · 7:36）</b>
					<button type="button" class="sw-demo-btn is-rec" data-act="rec-mic">🎙️ 一键自动演示 + 麦克风与海盗配乐直录</button>
					<button type="button" class="sw-demo-btn is-gold" data-act="rec-bgm">🎬 录制纯净视频 + 海盗主题曲（免麦/后期剪映配音）</button>
					<button type="button" class="sw-demo-btn" data-act="preview">▶ 仅预览演示</button>
					<button type="button" class="sw-demo-btn" data-act="pause" hidden>⏸ 暂停</button>
					<button type="button" class="sw-demo-btn is-rec" data-act="stop" hidden>⏹ 结束并下载视频</button>
				</div>
				<div class="sw-demo-btns">
					<label class="sw-demo-btn" style="font-weight:500" title="可选：导入你本地的《加勒比海盗》原声 MP3 替换内置交响合成">
						🎵 换本地MP3<input type="file" accept="audio/*" data-act="mp3" hidden>
					</label>
					<label style="display:flex;align-items:center;gap:4px;color:#b9ebe4">
						配乐<input type="range" min="0" max="70" value="26" data-act="vol" style="width:58px">
					</label>
					<button type="button" class="sw-demo-btn" data-act="bgm-test">🔊 试听配乐</button>
					<button type="button" class="sw-demo-btn" data-act="prompter">提词器: 开</button>
					<button type="button" class="sw-demo-btn" data-act="hide" title="收起面板">✕</button>
				</div>
			</div>
			<div class="sw-demo-acts" data-demo-acts></div>
			<div class="sw-demo-prog"><i data-demo-bar></i></div>
			<div style="display:flex;justify-content:space-between;margin-top:4px;color:#99cbc4;font-size:11px">
				<span data-demo-status>已收录：风暴水龙卷 + 幽灵舰队10舰 + 四大海怪(鲨/龟/大王乌贼/三首利维坦) + 深海潜艇战 + 全陆地与地下三厅（提词框不会录进视频）</span>
				<span data-demo-clock>00:00 / 07:36</span>
			</div>
		`;
		document.body.appendChild( this.dock );

		const actsWrap = this.dock.querySelector( '[data-demo-acts]' );
		for ( const act of DEFENSE_DEMO_ACTS ) {
			const b = document.createElement( 'button' );
			b.type = 'button';
			b.className = 'sw-demo-act';
			b.dataset.jumpAct = String( act.id );
			b.textContent = act.badge;
			b.title = `${ act.title }\n${ act.subtitle }`;
			b.onclick = () => this.jumpToAct( act.id );
			actsWrap.appendChild( b );
		}

		this.prompter = document.createElement( 'aside' );
		this.prompter.className = 'sw-demo-prompter';
		this.prompter.innerHTML = `
			<div class="sw-demo-prompter-tag">
				<span data-prompter-act>准备就绪 · 点击上方任意幕次可秒切预览，点击录制一键成片（本提词框不会录进导出视频）</span>
				<span data-prompter-remain>共 14 幕 · 07:36</span>
			</div>
			<div class="sw-demo-prompter-line" data-prompter-cur>「各位老师好！下面由我作为组长，为大家完整演示我们基于 WebGPU 开发的 3D 海洋冒险项目《STORMWAKE 怒潮航迹》……」</div>
			<div class="sw-demo-prompter-next" data-prompter-next>包含：WebGPU海洋、22米大帆船、风暴水龙卷、幽灵舰队、大白鲨、玄武巨龟、大王乌贼、三首利维坦、深海潜艇、暴龙、荒潮船长、地下王国三大厅。</div>
		`;
		document.body.appendChild( this.prompter );

		this.dock.addEventListener( 'click', e => {
			const btn = e.target.closest( '[data-act]' );
			if ( !btn ) return;
			const act = btn.dataset.act;
			if ( act === 'rec-mic' ) this.startRecordingFlow( { withMic: true } );
			else if ( act === 'rec-bgm' ) this.startRecordingFlow( { withMic: false } );
			else if ( act === 'preview' ) this.startPlayback( { record: false } );
			else if ( act === 'pause' ) {
				this.paused = !this.paused;
				if ( this.paused ) this._pauseStartedWall = performance.now();
				else if ( this._pauseStartedWall ) {
					this._pausedWallMs = ( this._pausedWallMs || 0 ) + ( performance.now() - this._pauseStartedWall );
					this._pauseStartedWall = 0;
				}
				btn.textContent = this.paused ? '▶ 继续' : '⏸ 暂停';
				if ( this._recorder ) {
					if ( this.paused && this._recorder.state === 'recording' ) this._recorder.pause();
					else if ( !this.paused && this._recorder.state === 'paused' ) this._recorder.resume();
				}
			} else if ( act === 'stop' ) {
				this.stopAll( true );
			} else if ( act === 'bgm-test' ) {
				if ( this.bgm.playing && !this.playing ) {
					this.bgm.stop();
					btn.textContent = '🔊 试听配乐';
				} else {
					this.bgm.start();
					btn.textContent = '🔇 停止试听';
				}
			} else if ( act === 'prompter' ) {
				this.showPrompter = !this.showPrompter;
				this.prompter.hidden = !this.showPrompter;
				btn.textContent = `提词器: ${ this.showPrompter ? '开' : '关' }`;
			} else if ( act === 'hide' ) {
				this.dock.hidden = true;
				if ( !this.playing ) this.prompter.hidden = true;
			}
		} );

		this.dock.querySelector( '[data-act="vol"]' ).addEventListener( 'input', e => {
			this.bgm.setVolume( Number( e.target.value ) / 100 );
		} );
		this.dock.querySelector( '[data-act="mp3"]' ).addEventListener( 'change', async e => {
			const file = e.target.files?.[ 0 ];
			if ( !file ) return;
			this._setStatus( `正在载入本地配乐 ${ file.name }…` );
			if ( await this.bgm.loadCustomAudioFile( file ) ) {
				this._setStatus( `✓ 已切换为本地配乐：${ file.name }（录制时将自动混入视频）` );
			}
		} );

		window.addEventListener( 'keydown', e => {
			if ( e.code === 'F9' ) {
				e.preventDefault();
				this.pill.click();
			}
		} );
	}

	_setStatus( text ) {
		const el = this.dock?.querySelector( '[data-demo-status]' );
		if ( el ) el.textContent = text;
	}

	async preloadAllModels() {
		const app = this.app;
		const tasks = [];
		if ( app.hunt?.bosses ) {
			for ( const b of app.hunt.bosses.entities.values() ) {
				tasks.push( app.hunt.bosses.loadDetailed( b ).catch( () => {} ) );
			}
		}
		if ( app.hunt?.abyss ) {
			tasks.push( app.hunt.abyss.ensureAssets().catch( () => {} ) );
		}
		const eco = app.landAdventure?.ecologyV74;
		if ( eco ) {
			for ( const k of [ 'ptero', 'wolf', 'ray' ] ) {
				if ( !eco.actors.some( a => a.key === k ) && !eco.loading.has( k ) ) {
					tasks.push( eco.load( k ).catch( () => {} ) );
				}
			}
		}
		this._setStatus( '正在预载 14 幕全部 3D 模型（大帆船/水龙卷/幽灵舰队/鲨/龟/大王乌贼/三首利维坦/深海潜艇/暴龙/地下三厅）…' );
		await Promise.race( [
			Promise.allSettled( tasks ),
			new Promise( r => setTimeout( r, 55000 ) ),
		] );
	}

	async startRecordingFlow( { withMic = true } = {} ) {
		if ( this.playing ) this.stopAll( false );
		const startOverlay = document.querySelector( '.start-overlay, #start-overlay, [data-start-overlay]' );
		if ( startOverlay && !startOverlay.hidden ) startOverlay.click();
		if ( document.pointerLockElement ) document.exitPointerLock?.();

		let micStream = null;
		if ( withMic ) {
			try {
				this._setStatus( '正在请求麦克风权限…' );
				micStream = await navigator.mediaDevices.getUserMedia( {
					audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
					video: false,
				} );
				this._micStream = micStream;
			} catch {
				this._setStatus( '⚠ 未检测到可用麦克风，已自动切换为「纯净实机画面 + 海盗主题曲」录制（可导去剪映配音）' );
			}
		}

		await this.preloadAllModels();

		const cd = document.createElement( 'div' );
		cd.className = 'sw-demo-countdown';
		document.body.appendChild( cd );
		for ( let n = 3; n >= 1; n -- ) {
			cd.innerHTML = `${ n }<small>${ micStream ? '🎙️ 麦克风已就绪 · 准备按下方隐形提词器自然讲解' : '🎬 即将开始录制 14 幕高清实机画面 + 加勒比海盗主题曲' }</small>`;
			await new Promise( r => setTimeout( r, 900 ) );
		}
		cd.remove();

		this._setupCompositorAndRecorder( micStream );
		this.startPlayback( { record: true } );
	}

	_setupCompositorAndRecorder( micStream ) {
		const srcCanvas = this.app.engine?.canvas;
		if ( !srcCanvas ) return;
		const w = Math.min( 1920, Math.max( 1280, srcCanvas.width || 1280 ) );
		const h = Math.round( w * ( ( srcCanvas.height || 720 ) / Math.max( 1, srcCanvas.width || 1280 ) ) );
		const comp = this._compCanvas = document.createElement( 'canvas' );
		comp.width = w - ( w % 2 );
		comp.height = h - ( h % 2 );
		this._compCtx = comp.getContext( '2d', { alpha: false } );

		const videoStream = comp.captureStream( 60 );
		this.bgm.ensureContext();
		if ( micStream ) this.bgm.attachMicrophoneStream( micStream );
		const audioStream = this.bgm.getMixedAudioStream();

		const tracks = [ ...videoStream.getVideoTracks() ];
		if ( audioStream ) tracks.push( ...audioStream.getAudioTracks() );
		const combined = new MediaStream( tracks );

		const mimeCandidates = [
			'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
			'video/mp4',
			'video/webm;codecs=vp9,opus',
			'video/webm;codecs=vp8,opus',
			'video/webm',
		];
		const mimeType = mimeCandidates.find( m => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported( m ) ) || '';
		this._recordedChunks = [];
		const rec = this._recorder = new MediaRecorder( combined, {
			...( mimeType ? { mimeType } : {} ),
			videoBitsPerSecond: 8_500_000,
			audioBitsPerSecond: 160_000,
		} );
		this._recordExt = mimeType.includes( 'mp4' ) ? 'mp4' : 'webm';
		rec.ondataavailable = e => {
			if ( e.data && e.data.size > 0 ) this._recordedChunks.push( e.data );
		};
		rec.onstop = () => this._downloadRecording();
		rec.start( 1000 );
		this.recording = true;
	}

	async _downloadRecording() {
		if ( !this._recordedChunks.length ) return;
		const mime = this._recordExt === 'mp4' ? 'video/mp4' : 'video/webm';
		const blob = new Blob( this._recordedChunks, { type: mime } );
		window.__lastDemoVideoBlob = blob;
		const mb = ( blob.size / ( 1024 * 1024 ) ).toFixed( 1 );
		this._setStatus( `正在写入成品视频文件（${ mb } MB）…` );
		if ( typeof fetch !== 'undefined' && location.hostname === '127.0.0.1' ) {
			try {
				await fetch( `/api/save-demo-video?ext=${ this._recordExt }`, { method: 'POST', body: blob } );
			} catch {}
		}
		const url = URL.createObjectURL( blob );
		const a = document.createElement( 'a' );
		a.href = url;
		a.download = `STORMWAKE_14幕全模型答辩实机演示.${ this._recordExt }`;
		document.body.appendChild( a );
		a.click();
		a.remove();
		setTimeout( () => URL.revokeObjectURL( url ), 25000 );
		this._setStatus( `✓ 视频已自动导出并保存至本地：STORMWAKE_14幕全模型答辩演示视频(含加勒比海盗配乐).${ this._recordExt }（${ mb } MB）！` );
	}

	startPlayback( { record = false } = {} ) {
		if ( document.pointerLockElement ) document.exitPointerLock?.();
		this.app.playState = 'playing';
		this.app.input.enabled = true;
		this.playing = true;
		this.paused = false;
		this.recording = record;
		this.elapsed = 0;
		this._playStartWall = performance.now();
		this._pausedWallMs = 0;
		this._pauseStartedWall = 0;
		this.currentActId = 0;
		this._triggered.clear();
		this.bgm.start();
		this.prompter.hidden = !this.showPrompter;

		const pauseBtn = this.dock?.querySelector( '[data-act="pause"]' );
		const stopBtn = this.dock?.querySelector( '[data-act="stop"]' );
		if ( pauseBtn ) { pauseBtn.hidden = false; pauseBtn.textContent = '⏸ 暂停'; }
		if ( stopBtn ) {
			stopBtn.hidden = false;
			stopBtn.textContent = record ? '⏹ 结束并下载视频' : '⏹ 停止预览';
		}
		this._setStatus( record ? '🔴 正在全自动运镜录制 14 幕大片中… 请对照底部隐形提词器讲解' : '▶ 正在全自动预览 14 幕全模型与海洋巨兽演示…' );
	}

	stopAll( saveVideo = true ) {
		this.playing = false;
		this.paused = false;
		this._cameraOverride = null;
		this.bgm.stop();
		this._closeTransientModals();
		if ( this.app.hunt?.ink ) this.app.hunt.ink.hidden = true;
		if ( this.app.hunt?.abyss?.active ) this.app.hunt.abyss.exit();
		if ( this.app.landAdventure?.deepRealmV86?.active ) this.app.landAdventure.deepRealmV86.detach();

		if ( this._recorder && this._recorder.state !== 'inactive' ) {
			if ( !saveVideo ) this._recordedChunks = [];
			this._recorder.stop();
		}
		this.recording = false;
		if ( this._micStream ) {
			for ( const t of this._micStream.getTracks() ) t.stop();
			this._micStream = null;
		}
		const pauseBtn = this.dock?.querySelector( '[data-act="pause"]' );
		const stopBtn = this.dock?.querySelector( '[data-act="stop"]' );
		if ( pauseBtn ) pauseBtn.hidden = true;
		if ( stopBtn ) stopBtn.hidden = true;
	}

	jumpToAct( actId ) {
		const act = DEFENSE_DEMO_ACTS.find( a => a.id === actId );
		if ( !act ) return;
		if ( !this.playing ) this.startPlayback( { record: false } );
		this._closeTransientModals();
		if ( this.app.hunt?.ink ) this.app.hunt.ink.hidden = true;
		if ( this.app.hunt?.abyss?.active && actId !== 9 ) this.app.hunt.abyss.exit();
		if ( this.app.landAdventure?.deepRealmV86?.active && actId !== 14 ) this.app.landAdventure.deepRealmV86.detach();
		this.elapsed = act.start + 0.01;
		this._playStartWall = performance.now() - this.elapsed * 1000;
		this._pausedWallMs = 0;
		this._pauseStartedWall = this.paused ? performance.now() : 0;
		this.currentActId = 0;
		for ( const key of [ ...this._triggered ] ) {
			if ( key.startsWith( `act${ actId }:` ) ) this._triggered.delete( key );
		}
	}

	_once( key, fn ) {
		if ( this._triggered.has( key ) ) return;
		this._triggered.add( key );
		try { fn(); } catch ( err ) { console.warn( '[DemoDirector]', key, err ); }
	}

	_closeTransientModals() {
		const app = this.app;
		try {
			if ( app.oceanChart?.opened ) app.oceanChart.close();
			if ( app.hunt?.opened ) app.hunt.close();
			if ( app.shipyard?.opened ) app.shipyard.close();
			if ( app.expedition?.isOpen ) app.expedition.close?.();
			if ( app.islandLife?.ui?.isOpen ) app.islandLife.ui.close?.();
		} catch {}
	}

	_setDroneCam( px, py, pz, lx, ly, lz ) {
		this._cameraOverride = {
			pos: _pos.set( px, py, pz ),
			look: _look.set( lx, ly, lz ),
		};
	}

	_placePlayerWalk( x, z, lookX, lookZ, pitch = -0.05, yOverride = null ) {
		const app = this.app;
		const p = app.player;
		app.freeCam = false;
		const groundY = yOverride ?? Math.max(
			app.terrainData.heightAt( x, z ),
			app.colliders.groundHeightAt( x, z, 20 ),
		);
		const y = Number.isFinite( groundY ) ? groundY : app.terrainData.heightAt( x, z );
		p.mode = 'walk';
		p.stationId = null;
		p.position.set( x, y, z );
		p.velocity.set( 0, 0, 0 );
		p.grounded = true;
		p.yaw = Math.atan2( x - lookX, z - lookZ );
		p.pitch = pitch;
		p._camY = null;
		p.camOff = 0;
		p.camOffV = 0;
		p._lastSafeLand = p.position.clone();
	}

	// Stage 1 of frame: advance clock using exact real wall-clock time so MediaRecorder video, Pirates BGM, and 14-act teleprompter never drift!
	beforeSim( dt ) {
		if ( !this.playing || this.paused ) return;
		if ( this._playStartWall ) {
			this.elapsed = Math.max( 0, ( performance.now() - this._playStartWall - ( this._pausedWallMs || 0 ) ) / 1000 );
		} else {
			this.elapsed += Math.min( dt, 0.05 );
		}
		if ( this.elapsed >= TOTAL_DEMO_SECONDS ) {
			this.stopAll( true );
			return;
		}
		const act = DEFENSE_DEMO_ACTS.find( a => this.elapsed >= a.start && this.elapsed < a.end ) || DEFENSE_DEMO_ACTS[ DEFENSE_DEMO_ACTS.length - 1 ];
		const localT = this.elapsed - act.start;
		if ( this.currentActId !== act.id ) {
			this.currentActId = act.id;
			this._onEnterAct( act.id );
		}
		this._simAct( act.id, localT, dt );
	}

	// Stage 2 of frame: runs at App.js:729 RIGHT AFTER player/hunt/voyage control and BEFORE atmosphere, clouds, shadows, water query & underwater medium!
	// Ensures atmosphere, volumetric clouds, shadow cascades, ocean LOD, and underwater medium ALL use the exact director camera!
	afterControl( dt ) {
		if ( !this.playing || this.paused || this.elapsed >= TOTAL_DEMO_SECONDS ) return;
		const act = DEFENSE_DEMO_ACTS.find( a => this.elapsed >= a.start && this.elapsed < a.end ) || DEFENSE_DEMO_ACTS[ DEFENSE_DEMO_ACTS.length - 1 ];
		const localT = this.elapsed - act.start;

		this._cameraOverride = null;
		this._renderAct( act.id, localT, dt );

		// Only treat camera as enclosed dry hold during Act 2 interior cabin tour (12s..23s)!
		if ( this.app.player && !( act.id === 2 && localT >= 12 && localT < 23 ) ) {
			if ( this.app.player.deckLayer === 'hold' || this.app.player.deckLayer === 'lowerHold' ) {
				this.app.player.deckLayer = 'deck';
			}
		}

		if ( this._cameraOverride ) {
			this._applyCameraOverride();
		}
		this._updateHUDAndPrompter( act, localT );
	}

	// Stage 3 of frame: runs AFTER SeaBosses.update(dt) & Boat.update(dt) and RIGHT BEFORE WebGPU render!
	// Locks exact surfaced Sea Titan positions so SeaBosses.update(dt) never pushes them underwater.
	beforeRender() {
		if ( !this.playing || this.paused || this.elapsed >= TOTAL_DEMO_SECONDS ) return;
		const act = DEFENSE_DEMO_ACTS.find( a => this.elapsed >= a.start && this.elapsed < a.end ) || DEFENSE_DEMO_ACTS[ DEFENSE_DEMO_ACTS.length - 1 ];
		const id = act.id;
		const localT = this.elapsed - act.start;
		if ( id >= 5 && id <= 8 && !( id === 6 && localT < 11 ) ) {
			const titanId = [ 'shark', 'turtle', 'squid', 'leviathan' ][ id - 5 ];
			const surfY = titanId === 'leviathan' ? 1.85 : titanId === 'squid' ? 1.15 : titanId === 'turtle' ? 0.45 : 0.35;
			const boss = this.app.hunt?.bosses?.get( titanId );
			if ( boss ) {
				boss.brain.y = surfY;
				boss.pos.set( boss.brain.x, surfY, boss.brain.z );
				boss.root.position.copy( boss.pos );
				boss.root.visible = true;
			}
		} else if ( id === 6 && localT < 11 && this.app.whale?.group ) {
			const b = this.app.boatCtl;
			this.app.whale.group.position.set( b.position.x + 24, 0.25, b.position.z + 26 );
			this.app.whale.group.visible = true;
		}
	}

	_applyCameraOverride() {
		if ( !this._cameraOverride ) return;
		const cam = this.app.camera;
		cam.position.copy( this._cameraOverride.pos );
		const dx = this._cameraOverride.look.x - cam.position.x;
		const dy = this._cameraOverride.look.y - cam.position.y;
		const dz = this._cameraOverride.look.z - cam.position.z;
		const horiz = Math.hypot( dx, dz ) || 1e-5;
		_euler.set( Math.atan2( dy, horiz ), Math.atan2( -dx, -dz ), 0, 'YXZ' );
		cam.quaternion.setFromEuler( _euler );
		cam.updateMatrixWorld?.( true );
	}

	_onEnterAct( id ) {
		const app = this.app;
		const la = app.landAdventure;
		const b = app.boatCtl;
		if ( id >= 2 && id <= 8 ) this._stabilizeShip();
		this._closeTransientModals();
		if ( app.hunt?.ink ) app.hunt.ink.hidden = true;
		if ( id !== 9 && app.hunt?.abyss?.active ) app.hunt.abyss.exit();
		if ( id !== 14 && la?.deepRealmV86?.active ) la.deepRealmV86.detach();
		if ( la?.stance && id < 10 ) la.sheathe?.( true );
		if ( app.game?.rod?.equipped && id !== 1 ) app.game.rod.equip?.( false );
		if ( app.player && id !== 2 ) app.player.deckLayer = 'deck';
		if ( id >= 9 && b ) {
			this._resetShipPose( WORLD.boatDock.position.x, WORLD.boatDock.position.z, WORLD.boatDock.heading, { moored: true, speed: 0 } );
		}

		const btns = this.dock?.querySelectorAll( '[data-jump-act]' ) || [];
		for ( const bEl of btns ) bEl.classList.toggle( 'is-on', Number( bEl.dataset.jumpAct ) === id );
	}

	_resetShipPose( x, z, yaw = 0, { moored = false, speed = 0 } = {} ) {
		const app = this.app, b = app.boatCtl, v = app.voyageM1;
		if ( !b ) return;
		b.position.set( x, 0, z );
		b.quaternion.setFromAxisAngle( _upAxis, yaw );
		b.velocity.set( Math.sin( yaw ) * speed, 0, Math.cos( yaw ) * speed );
		b.angular.set( 0, 0, 0 );
		b.moored = moored;
		b.voyageAnchor = moored;
		if ( moored && b.mooring ) {
			b.mooring.anchor.set( x, 0, z );
			b.mooring.heading = yaw;
		}
		if ( v ) {
			v.stations.anchorDown = moored;
			v.stations.sail = moored ? 0 : 0.85;
			if ( v.damage ) { v.damage.integrity = 100; v.damage.water = 0; }
		}
		if ( app.hunt?.bosses ) app.hunt.bosses.integrity = 100;
	}

	_stabilizeShip() {
		const app = this.app, b = app.boatCtl, v = app.voyageM1;
		if ( !b ) return;
		if ( v?.damage ) {
			v.damage.integrity = 100;
			v.damage.water = 0;
		}
		if ( app.hunt?.bosses ) app.hunt.bosses.integrity = 100;
		if ( b.angular ) {
			b.angular.x = clamp( b.angular.x, -0.24, 0.24 );
			b.angular.z = clamp( b.angular.z, -0.24, 0.24 );
		}
		if ( b.quaternion ) {
			_euler.setFromQuaternion( b.quaternion, 'YXZ' );
			const maxTilt = 0.18;
			if ( Math.abs( _euler.x ) > maxTilt || Math.abs( _euler.z ) > maxTilt ) {
				_euler.x = clamp( _euler.x, -maxTilt, maxTilt );
				_euler.z = clamp( _euler.z, -maxTilt, maxTilt );
				b.quaternion.setFromEuler( _euler );
			}
		}
	}

	_fireDeckCannonToward( targetPos ) {
		const app = this.app;
		const v = app.voyageM1, b = app.boatCtl;
		if ( !v || !b ) return;
		const muzzle = b.position.clone().add( new Vector3( 0, 2.6, 0 ) );
		const dir = targetPos.clone().sub( muzzle );
		const dist = Math.max( 1, Math.hypot( dir.x, dir.z ) );
		dir.normalize();
		const speed = 56;
		const flight = dist / speed;
		v._spawnBall( {
			x: muzzle.x, y: muzzle.y, z: muzzle.z,
			vx: dir.x * speed,
			vy: clamp( ( targetPos.y - muzzle.y ) / flight + 0.5 * 9.81 * flight, 2.5, 16 ),
			vz: dir.z * speed,
			source: 'player', ammoType: 'cannonball',
		} );
		v.cannonRecoil = v.cannonRecoil || {};
		v.cannonRecoil.cannon_starboard = 0.48;
		v.cannonRecoil.cannon_port = 0.48;
	}

	_simAct( id, t ) {
		const app = this.app;
		const b = app.boatCtl;
		if ( id >= 2 && id <= 8 ) this._stabilizeShip();
		const v = app.voyageM1;

		if ( id === 2 && t >= 23 ) {
			this._once( 'act2:sailStart', () => {
				app.player.mode = 'deck';
				app.player.deckLayer = 'deck';
				// Deep open turquoise ocean (60, 0, 460) well clear of shallow seagrass shoals, upright heading +Z!
				this._resetShipPose( 60, 460, 0, { moored: false, speed: 6.4 } );
				if ( v ) v.stations.sail = 1.0;
			} );
		} else if ( id === 3 ) {
			// Act 3: Level-5 Storm Zone & 235m Volumetric Waterspout Vortex!
			const vc = vortexCenter( G.time.value );
			this._once( 'act3:stormWarp', () => {
				app.player.mode = 'deck';
				app.player.deckLayer = 'deck';
				const sx = vc.x - 75, sz = vc.z - 168;
				const yaw = Math.atan2( vc.x - sx, vc.z - sz );
				this._resetShipPose( sx, sz, yaw, { moored: false, speed: 4.5 } );
			} );
		} else if ( id === 4 ) {
			// Act 4: 10-Ship 3D Ghost Fleet Broadside Battle!
			this._once( 'act4:ghostWarp', () => {
				app.player.mode = 'deck';
				app.player.deckLayer = 'deck';
				this._resetShipPose( -610, 2365, 0, { moored: false, speed: 4.5 } );
				if ( v ) {
					// Arrange 6 Ghost Fleet warships in a dramatic 55..135m crescent engagement around our ship!
					const gf = v.ghostFleet?.ships || [];
					const offsets = [ [ 52, 24 ], [ -56, 32 ], [ 78, 68 ], [ -82, 74 ], [ 36, 98 ], [ -38, 108 ] ];
					for ( let i = 0; i < Math.min( offsets.length, gf.length ); i ++ ) {
						const s = gf[ i ];
						s.down = false;
						if ( s.controller ) {
							s.controller.hp = 160;
							s.controller.state = 'engage';
							s.controller.x = b.position.x + offsets[ i ][ 0 ];
							s.controller.z = b.position.z + offsets[ i ][ 1 ];
							s.controller.yaw = Math.atan2( -offsets[ i ][ 0 ], -offsets[ i ][ 1 ] ) + Math.PI * 0.42;
						}
						s.x = b.position.x + offsets[ i ][ 0 ];
						s.z = b.position.z + offsets[ i ][ 1 ];
					}
				}
			} );
		} else if ( id >= 5 && id <= 8 ) {
			// Acts 5..8: All 4 Offshore Sea Titans (5=shark, 6=turtle, 7=squid Kraken, 8=leviathan 3-Headed Hydra)
			const titanId = [ 'shark', 'turtle', 'squid', 'leviathan' ][ id - 5 ];
			const boss = app.hunt?.bosses?.get( titanId );
			if ( id === 6 && t < 11 ) {
				this._once( 'act6:whale', () => {
					app.player.mode = 'deck';
					app.player.deckLayer = 'deck';
					this._resetShipPose( 320, 560, 0, { moored: false, speed: 2.8 } );
				} );
				return;
			}
			this._once( `act${ id }:tp:${ titanId }`, () => {
				app.hunt?.close?.();
				app.player.mode = 'deck';
				app.player.deckLayer = 'deck';
				app.hunt?.teleportToBoss?.( titanId );
				this._resetShipPose( b.position.x, b.position.z, 0, { moored: false, speed: 1.5 } );
				if ( boss ) {
					app.hunt.bosses.loadDetailed( boss ).catch( () => {} );
					if ( boss.health <= 0 || boss.deadUntil ) app.hunt.bosses.respawn( boss );
					provokeTitan( boss.brain, 'local' );
				}
			} );
			// Keep Titan near the ship & provoked in beforeSim so updateTitanSkeleton animates tentacles/heads onto our hull!
			if ( boss ) {
				const dist = titanId === 'squid' ? 24 : titanId === 'leviathan' ? 42 : 26;
				const orb = t * 0.16;
				boss.brain.x = b.position.x + Math.cos( orb ) * dist;
				boss.brain.z = b.position.z + Math.sin( orb ) * dist;
				boss.brain.y = titanId === 'leviathan' ? 1.85 : titanId === 'squid' ? 1.15 : titanId === 'turtle' ? 0.45 : 0.35;
				boss.brain.heading = Math.atan2( b.position.x - boss.brain.x, b.position.z - boss.brain.z );
				provokeTitan( boss.brain, 'local' );
			}
		} else if ( id === 9 ) {
			// Ensure Submarine Raid enters reliably even if ensureAssets() just finished!
			const abyss = app.hunt?.abyss;
			if ( abyss && !abyss.active && !abyss.loading && !this._abyssEntering && t < 40 ) {
				this._abyssEntering = true;
				abyss.enter().finally( () => { this._abyssEntering = false; } );
			}
			if ( abyss?.active && t >= 11 && t <= 42.5 ) {
				abyss.bossLock = true;
				abyss.lampsOn = true;
				abyss.throttleHold = 0.55;
				abyss.throttle = 0.55;
			}
		}
	}

	_renderAct( id, t ) {
		const app = this.app;
		const la = app.landAdventure;
		const td = app.terrainData;
		const b = app.boatCtl;
		if ( id >= 2 && id <= 8 ) this._stabilizeShip();

		if ( id === 1 ) {
			app.settings.timeSpeed = 0;
			if ( t < 11 ) {
				const u = smooth( t / 11 );
				app.settings.timeOfDay = lerp( 15.4, 17.65, u );
				const angle = lerp( 0.55, -0.25, u );
				const rad = lerp( 72, 34, u );
				this._setDroneCam( 42 + Math.sin( angle ) * rad, lerp( 24, 7.5, u ), 18 - Math.cos( angle ) * rad, 45, 2.2, 26 );
			} else if ( t < 22 ) {
				app.settings.timeOfDay = 10.6;
				this._once( 'act1:xiaoxi', () => {
					const comp = app.companionActor;
					if ( comp ) {
						const py = td.heightAt( 44, -6 );
						comp.group.position.set( 44, py, -6 );
						comp.group.rotation.y = 0;
						comp.command( 'wave' );
					}
					this._placePlayerWalk( 44, -2.6, 44, -6, -0.08 );
				} );
				if ( t > 15 && t < 18.5 ) this._once( 'act1:dance', () => app.companionActor?.command?.( 'dance' ) );
				const a = ( t - 11 ) * 0.22;
				const py = td.heightAt( 44, -6 );
				this._setDroneCam( 44 + Math.sin( a ) * 3.4, py + 1.55, -2.5 + Math.cos( a ) * 0.6, 44, py + 0.85, -6.2 );
			} else {
				this._once( 'act1:fish', () => {
					this._placePlayerWalk( WORLD.pier.x, WORLD.pier.zEnd - 3, WORLD.pier.x, WORLD.pier.zEnd + 18, -0.05 );
					app.game?.rod?.equip?.( true );
				} );
				const u = smooth( ( t - 22 ) / 10 );
				this._setDroneCam(
					WORLD.pier.x + lerp( 3.2, -4.5, u ),
					lerp( 3.4, 5.8, u ),
					WORLD.pier.zEnd - lerp( 6.5, 14.0, u ),
					WORLD.pier.x, 1.8, WORLD.pier.zEnd + 12,
				);
			}
		} else if ( id === 2 ) {
			// Act 2: 22m 3D Dutch Ship Exterior -> Walk-in 3D Captain's Cabin & Lower Hold -> Weighing Anchor & Sailing Out
			app.settings.timeOfDay = 10.8;
			if ( t < 12 ) {
				this._once( 'act2:dockShip', () => {
					this._resetShipPose( WORLD.boatDock.position.x, WORLD.boatDock.position.z, WORLD.boatDock.heading, { moored: true, speed: 0 } );
				} );
				const a = lerp( -0.95, 1.45, smooth( t / 12 ) );
				const sp = b.position;
				this._setDroneCam( sp.x + Math.cos( a ) * 23, sp.y + lerp( 5.2, 9.8, smooth( t / 12 ) ), sp.z + Math.sin( a ) * 23, sp.x, sp.y + 3.8, sp.z );
			} else if ( t < 23 ) {
				this._once( 'act2:cabinDock', () => {
					this._resetShipPose( WORLD.boatDock.position.x, WORLD.boatDock.position.z, WORLD.boatDock.heading, { moored: true, speed: 0 } );
				} );
				const inLower = t >= 18.2;
				app.player.mode = 'deck';
				app.player.deckLayer = inLower ? 'lowerHold' : 'hold';
				// Exact metric bounds: CAPTAIN_ROOM (floorY=-0.37, roof<1.55, z=-9.86..-7.03); LOWER_HOLD (floorY=-0.63, deckY=0.84, z=-4.95..3.48)
				const localPos = inLower
					? new Vector3( 0.15, 0.18, lerp( -3.2, 1.4, smooth( ( t - 18.2 ) / 4.8 ) ) )
					: new Vector3( Math.sin( ( t - 12 ) * 0.45 ) * 0.38, 0.88, lerp( -7.35, -8.65, smooth( ( t - 12 ) / 6.2 ) ) );
				const localLook = inLower ? new Vector3( 0, 0.06, 3.1 ) : new Vector3( -0.25, 0.62, -9.65 );
				if ( app.player.deckPos ) app.player.deckPos.copy( localPos );
				const wp = b.toWorld( localPos, new Vector3() );
				const wl = b.toWorld( localLook, new Vector3() );
				this._setDroneCam( wp.x, wp.y, wp.z, wl.x, wl.y, wl.z );
			} else {
				const sp = b.position;
				const u = smooth( ( t - 23 ) / 11 );
				this._setDroneCam( sp.x - 18 + u * 8, sp.y + 7.5, sp.z - 20 + u * 12, sp.x, sp.y + 4.2, sp.z + 10 );
			}
		} else if ( id === 3 ) {
			// Act 3: Level-5 Storm Zone & 235m Volumetric Ray-Marched Waterspout Vortex!
			app.settings.timeOfDay = 16.4;
			const vc = vortexCenter( G.time.value );
			app.voyageM1?.vortexVisuals?.update?.( G.time.value, b.position );
			const sp = b.position;
			const u = smooth( t / 32 );
			// Dramatic camera behind & beside our 22m Dutch Ship looking directly past our rigging at the towering 235m Waterspout Tornado!
			const dirX = vc.x - sp.x, dirZ = vc.z - sp.z;
			const len = Math.hypot( dirX, dirZ ) || 1;
			const nx = dirX / len, nz = dirZ / len;
			const sideX = -nz, sideZ = nx;
			const sway = Math.sin( t * 0.25 ) * 14;
			this._setDroneCam(
				sp.x - nx * 24 + sideX * ( 10 + sway ),
				sp.y + lerp( 8.5, 16.0, u ),
				sp.z - nz * 24 + sideZ * ( 10 + sway ),
				vc.x, lerp( 38, 72, u ), vc.z,
			);
		} else if ( id === 4 ) {
			// Act 4: Golden-Dusk Twilight 10-Ship 3D Ghost Fleet Broadside Cannon Battle!
			app.settings.timeOfDay = 18.45;
			const sp = b.position;
			const gf = app.voyageM1?.ghostFleet?.ships || [];
			const targetShip = gf[ 0 ] || { x: sp.x + 52, z: sp.z + 24 };
			const shotIdx = Math.floor( t / 3.2 );
			this._once( `act4:shot:${ shotIdx }`, () => {
				this._fireDeckCannonToward( new Vector3( targetShip.x, 1.5, targetShip.z ) );
			} );
			const a = ( t / 32 ) * 1.1 - 0.35;
			this._setDroneCam(
				sp.x - 19 * Math.cos( a ),
				sp.y + 8.2,
				sp.z - 19 * Math.sin( a ) - 10,
				targetShip.x, 3.2, targetShip.z,
			);
		} else if ( id === 5 ) {
			// Act 5: Sea Titan #1 — 3D Foredeck Hunt Armory + Great White Shark ('charge' 深蓝破浪冲锋)!
			app.settings.timeOfDay = 11.2;
			const shark = app.hunt?.bosses?.get( 'shark' );
			if ( shark ) {
				// Force surface visibility AFTER SeaBosses.update(dt) so the 27m 3D Great White Shark breaches clearly above the waterline!
				shark.brain.y = 0.35;
				shark.pos.set( shark.brain.x, 0.35, shark.brain.z );
				shark.root.position.copy( shark.pos );
				shark.root.visible = true;
				if ( t > 6.5 ) this._once( 'act5:sharkCharge1', () => app.hunt?.previewBossAttack?.( 'shark', 'charge' ) );
				if ( t > 14.5 ) this._once( 'act5:sharkCharge2', () => {
					app.hunt?.previewBossAttack?.( 'shark', 'charge' );
					this._fireDeckCannonToward( shark.pos );
				} );
				if ( t > 22.0 ) this._once( 'act5:sharkCharge3', () => {
					app.hunt?.previewBossAttack?.( 'shark', 'charge' );
					this._fireDeckCannonToward( shark.pos );
				} );
				const midX = ( b.position.x + shark.pos.x ) * 0.5;
				const midZ = ( b.position.z + shark.pos.z ) * 0.5;
				const dx = shark.pos.x - b.position.x, dz = shark.pos.z - b.position.z, L = Math.hypot( dx, dz ) || 1;
				const nx = dx / L, nz = dz / L;
				// Side-elevated framing looking across open water between our 22m Dutch Ship and the charging 27m Great White Shark (never blocked by sails!)
				this._setDroneCam( midX - nz * 19 + nx * 4, 7.6, midZ + nx * 19 + nz * 4, midX + nx * 4, 0.8, midZ + nz * 4 );
			}
		} else if ( id === 6 ) {
			// Act 6: Sea Titan #2 — Humpback Whale Ecology + Ancient Sea Turtle ('vortex' 旋涡壁垒)!
			app.settings.timeOfDay = 11.4;
			if ( t < 11 ) {
				if ( app.whale?.group ) {
					app.whale.group.position.set( b.position.x + 24, 0.25, b.position.z + 26 );
					app.whale.group.rotation.y = t * 0.15;
					app.whale.group.visible = true;
				}
				this._setDroneCam( b.position.x - 10, 7.2, b.position.z - 10, b.position.x + 22, 0.8, b.position.z + 24 );
			} else {
				const turtle = app.hunt?.bosses?.get( 'turtle' );
				if ( turtle ) {
					turtle.brain.y = 0.45;
					turtle.pos.set( turtle.brain.x, 0.45, turtle.brain.z );
					turtle.root.position.copy( turtle.pos );
					turtle.root.visible = true;
					if ( t > 13.5 ) this._once( 'act6:turtleVortex1', () => app.hunt?.previewBossAttack?.( 'turtle', 'vortex' ) );
					if ( t > 21.5 ) this._once( 'act6:turtleVortex2', () => {
						app.hunt?.previewBossAttack?.( 'turtle', 'vortex' );
						this._fireDeckCannonToward( turtle.pos );
					} );
					const midX = ( b.position.x + turtle.pos.x ) * 0.5, midZ = ( b.position.z + turtle.pos.z ) * 0.5;
					const dx = turtle.pos.x - b.position.x, dz = turtle.pos.z - b.position.z, L = Math.hypot( dx, dz ) || 1;
					const nx = dx / L, nz = dz / L;
					this._setDroneCam( midX - nz * 20 + nx * 3, 8.6, midZ + nx * 20 + nz * 3, turtle.pos.x - nx * 4, 1.0, turtle.pos.z - nz * 4 );
				}
			}
		} else if ( id === 7 ) {
			// Act 7: Sea Titan #3 — Giant Squid / Kraken ('grapple' 深渊腕足绞杀 + 'ink' 黑潮喷墨)!
			app.settings.timeOfDay = 11.6;
			const squid = app.hunt?.bosses?.get( 'squid' );
			if ( squid ) {
				squid.brain.y = 1.15;
				squid.pos.set( squid.brain.x, 1.15, squid.brain.z );
				squid.root.position.copy( squid.pos );
				squid.root.visible = true;
				if ( t > 2.5 ) this._once( 'act7:grapple1', () => app.hunt?.previewBossAttack?.( 'squid', 'grapple' ) );
				if ( t > 9.5 ) this._once( 'act7:fire1', () => this._fireDeckCannonToward( squid.pos.clone().add( new Vector3( 0, 3.5, 0 ) ) ) );
				if ( t > 17.5 ) this._once( 'act7:ink1', () => {
					app.hunt?.previewBossAttack?.( 'squid', 'ink' );
					if ( app.hunt?.ink ) setTimeout( () => { if ( app.hunt?.ink ) app.hunt.ink.hidden = true; }, 1600 );
				} );
				if ( t > 24.5 ) this._once( 'act7:grapple2', () => {
					app.hunt?.previewBossAttack?.( 'squid', 'grapple' );
					this._fireDeckCannonToward( squid.pos.clone().add( new Vector3( 0, 3.5, 0 ) ) );
				} );
				const midX = ( b.position.x + squid.pos.x ) * 0.5, midZ = ( b.position.z + squid.pos.z ) * 0.5;
				const dx = squid.pos.x - b.position.x, dz = squid.pos.z - b.position.z, L = Math.hypot( dx, dz ) || 1;
				const nx = dx / L, nz = dz / L;
				const sway = Math.sin( t * 0.28 ) * 6;
				this._setDroneCam(
					midX - nz * ( 22 + sway ) + nx * 2,
					9.8,
					midZ + nx * ( 22 + sway ) + nz * 2,
					midX + nx * 4, 3.5, midZ + nz * 4,
				);
			}
		} else if ( id === 8 ) {
			// Act 8: Sea Titan #4 — Three-Headed Abyssal Hydra / Leviathan ('triple_bite' 三首狂噬 + 'maelstrom' 灭港海啸)!
			app.settings.timeOfDay = 15.8;
			if ( app.hunt?.ink ) app.hunt.ink.hidden = true;
			const lev = app.hunt?.bosses?.get( 'leviathan' );
			if ( lev ) {
				lev.brain.y = 1.85;
				lev.pos.set( lev.brain.x, 1.85, lev.brain.z );
				lev.root.position.copy( lev.pos );
				lev.root.visible = true;
				if ( t > 2.5 ) this._once( 'act8:bite1', () => app.hunt?.previewBossAttack?.( 'leviathan', 'triple_bite' ) );
				if ( t > 10.5 ) this._once( 'act8:fireLev', () => this._fireDeckCannonToward( lev.pos.clone().add( new Vector3( 0, 6, 0 ) ) ) );
				if ( t > 18.0 ) this._once( 'act8:maelstrom', () => app.hunt?.previewBossAttack?.( 'leviathan', 'maelstrom' ) );
				if ( t > 26.0 ) this._once( 'act8:bite2', () => {
					app.hunt?.previewBossAttack?.( 'leviathan', 'triple_bite' );
					this._fireDeckCannonToward( lev.pos.clone().add( new Vector3( 0, 6, 0 ) ) );
				} );
				const midX = ( b.position.x + lev.pos.x ) * 0.5, midZ = ( b.position.z + lev.pos.z ) * 0.5;
				const dx = lev.pos.x - b.position.x, dz = lev.pos.z - b.position.z, L = Math.hypot( dx, dz ) || 1;
				const nx = dx / L, nz = dz / L;
				const u = smooth( t / 34 );
				this._setDroneCam(
					midX - nz * lerp( 28, -24, u ) - nx * 6,
					lerp( 12.0, 16.5, u ),
					midZ + nx * lerp( 28, -24, u ) - nz * 6,
					lev.pos.x - nx * 6, 5.5, lev.pos.z - nz * 6,
				);
			}
		} else if ( id === 9 ) {
			// Act 9: Deep-Sea Demon Whale Submarine Battle vs 250m Colossal Abyssal Leviathan Sea-God!
			const abyss = app.hunt?.abyss;
			if ( abyss?.active ) {
				if ( t < 11 ) {
					abyss.setCabin?.( true );
					abyss.cameraMode = 'interior';
					if ( abyss.interior?.p ) abyss.interior.p.yaw = Math.sin( t * 0.45 ) * 0.55;
				} else if ( t <= 42.5 ) {
					this._once( 'act9:chaseMode', () => {
						abyss.setCabin?.( false );
						abyss.cameraMode = 'chase';
						abyss.bossLock = true;
						abyss.lampsOn = true;
					} );
					abyss.setCabin?.( false );
					abyss.cameraMode = 'chase';
					abyss.sub.visible = true;
					const fwdX = Math.sin( abyss.yaw ), fwdZ = Math.cos( abyss.yaw );
					const rightX = fwdZ, rightZ = -fwdX;
					const sway = Math.sin( t * 0.48 ) * 18;
					// Stage AFTER AbyssRaid.stepGod(dt) so the 250m Sea-God Leviathan sits right in front of the 160,000-lumen searchlight!
					abyss.godPos.set(
						abyss.pos.x + fwdX * 155 + rightX * sway,
						abyss.pos.y + 3 + Math.sin( t * 0.65 ) * 4,
						abyss.pos.z + fwdZ * 155 + rightZ * sway,
					);
					abyss.godYaw = Math.atan2( abyss.pos.x - abyss.godPos.x, abyss.pos.z - abyss.godPos.z );
					abyss.jawOpen = ( ( t > 26.5 && t < 31.5 ) || t > 34.0 ) ? 0.92 : 0.30;
					if ( abyss.god ) {
						abyss.god.visible = true;
						abyss.god.position.copy( abyss.godPos );
						abyss.god.rotation.set( 0, abyss.godYaw, 0, 'YXZ' );
					}
					if ( abyss.godAsset?.root ) abyss.godAsset.root.visible = true;
					abyss.updateDiveLights?.();
					const fl = app.localLights?.flashlight;
					if ( fl ) {
						fl.on = true;
						fl.alwaysOn = true;
						fl.intensity = 165000;
						fl.range = 340;
						fl.cosInner = Math.cos( 0.34 );
						fl.cosOuter = Math.cos( 0.88 );
						if ( fl.overridePosition ) fl.overridePosition.copy( abyss.pos ).add( new Vector3( fwdX * 15, 2, fwdZ * 15 ) );
						if ( fl.overrideDir ) fl.overrideDir.copy( abyss.godPos ).sub( abyss.pos ).normalize();
					}
					this._setDroneCam(
						abyss.pos.x - fwdX * 34 + rightX * 13,
						abyss.pos.y + 10.5,
						abyss.pos.z - fwdZ * 34 + rightZ * 13,
						abyss.godPos.x, abyss.godPos.y + 2, abyss.godPos.z,
					);
					if ( t > 12.5 ) this._once( 'act9:sonar1', () => { abyss.pingCooldown = 0; abyss.sonarPing?.(); abyss.fireCooldown = 0; abyss.fire?.(); } );
					if ( t > 16.8 ) this._once( 'act9:harp1', () => { abyss.harpoonCooldown = 0; abyss.fireHarpoon?.(); } );
					if ( t > 21.5 ) this._once( 'act9:depth1', () => { abyss.chargeCooldown = 0; abyss.dropDepthCharge?.(); abyss.fireCooldown = 0; abyss.fire?.(); } );
					if ( t > 27.2 ) this._once( 'act9:bossJet', () => { abyss.launchWaterJet?.( 2 ); abyss.emitSonicWave?.( 2 ); } );
					if ( t > 29.0 ) this._once( 'act9:counterPulse', () => { abyss.counterPulseCooldown = 0; abyss.counterPulse?.(); } );
					if ( t > 35.0 ) this._once( 'act9:torp2', () => { abyss.fireCooldown = 0; abyss.fire?.(); abyss.harpoonCooldown = 0; abyss.fireHarpoon?.(); } );
				}
				if ( t > 42.5 ) {
					this._once( 'act9:exitAbyss', () => {
						abyss.exit();
						b.position.copy( WORLD.boatDock.position );
						b.velocity.set( 0, 0, 0 );
						b.moored = true;
					} );
				}
			}
		} else if ( id === 10 ) {
			// Act 10: All Land Wildlife + Expedition Captain -> Moss Brown Bear Swipe -> 12m T-Rex Jaw Bite Duel!
			app.settings.timeOfDay = 10.4;
			if ( t < 12 ) {
				if ( t < 4.0 ) {
					const a0 = la?.animals?.[ 0 ];
					if ( a0 ) {
						const ay = td.heightAt( a0.x, a0.z );
						this._setDroneCam( a0.x + 3.6, ay + 1.5, a0.z + 3.6, a0.x, ay + 0.8, a0.z );
					}
				} else if ( t < 8.0 ) {
					const cap = la?.artistSites?.captain;
					if ( cap ) this._setDroneCam( cap.p.x - 3.2, cap.p.y + 1.65, cap.p.z + 3.2, cap.p.x, cap.p.y + 1.1, cap.p.z );
					else {
						const hy = td.heightAt( 175, -187 );
						this._setDroneCam( 171, hy + 2.2, -183, 190, hy + 3.0, -190 );
					}
				} else {
					const ptero = la?.ecologyV74?.actors?.find( x => x.key === 'ptero' );
					const wolf = la?.ecologyV74?.actors?.find( x => x.key === 'wolf' );
					const focus = wolf || ptero;
					if ( focus ) {
						focus.root.visible = true;
						this._setDroneCam( focus.e.x + 4.2, focus.e.y + 1.8, focus.e.z + 4.2, focus.e.x, focus.e.y + 0.8, focus.e.z );
					} else {
						const cy = td.heightAt( 349, -625 );
						this._setDroneCam( 345, cy + 16, -615, 349, cy + 12, -630 );
					}
				}
			} else if ( t < 23 ) {
				const bear = la?.enemies?.find( e => e.type === 'bear' );
				this._once( 'act10:bear', () => {
					if ( bear ) { bear.dead = false; bear.hp = bear.maxHp; bear.x = BEAR_HOME.x; bear.z = BEAR_HOME.z; bear.alert = 8; }
					this._placePlayerWalk( BEAR_HOME.x, BEAR_HOME.z + 3.1, BEAR_HOME.x, BEAR_HOME.z, -0.05 );
					la?.selectWeapon?.( 'cutlass' );
				} );
				if ( bear ) this._placePlayerWalk( bear.x + Math.sin( t * 0.6 ) * 1.4, bear.z + 2.55, bear.x, bear.z, -0.06 );
				if ( t > 15.5 ) this._once( 'act10:bearSwing', () => { la.hp = 100; la.stamina = 100; la?._swing?.( false ); } );
				if ( t > 19.5 ) this._once( 'act10:bearHeavy', () => { la.hp = 100; la.stamina = 100; la?._swing?.( true ); } );
			} else {
				const rex = la?.rex;
				this._once( 'act10:rex', () => {
					if ( rex?.e ) { rex.e.dead = false; rex.e.hp = REX.hp; rex.e.x = REX.home.x; rex.e.z = REX.home.z; rex.e.alert = 10; }
					this._placePlayerWalk( REX.home.x, REX.home.z + 7.2, REX.home.x, REX.home.z, 0.08 );
					la?.selectWeapon?.( 'polearm' );
				} );
				if ( rex?.e ) {
					la.hp = 100; la.stamina = 100;
					const d = lerp( 7.5, 4.9, smooth( ( t - 23 ) / 10 ) );
					const ang = ( t - 23 ) * 0.22;
					this._placePlayerWalk( rex.e.x + Math.sin( ang ) * d, rex.e.z + Math.cos( ang ) * d, rex.e.x, rex.e.z, 0.10 );
					if ( t > 30.0 ) this._once( 'act10:rexHit', () => la?._swing?.( true ) );
				}
			}
		} else if ( id === 11 ) {
			// Act 11: Optical Lighthouse 3 Mirrors + Warden Boss -> Tidal Night Wraith/Hound/Crab/Skeleton Rear-Blindspot FOV Stealth!
			if ( t < 13 ) {
				app.settings.timeOfDay = 17.8;
				this._once( 'act11:lighthouse', () => {
					if ( la ) {
						la.progress.stage = 3;
						la.progress.mirrors = [ 2, 1, 3 ];
						la._syncQuestVisuals?.();
						const warden = la.enemies.find( e => e.type === 'warden' );
						if ( warden ) { warden.dead = false; warden.hp = warden.maxHp; warden.x = -143; warden.z = -271; warden.alert = 8; warden.model.group.visible = true; }
					}
				} );
				const warden = la?.enemies?.find( e => e.type === 'warden' );
				if ( t < 5.5 ) {
					const ly = td.heightAt( -140, -260 );
					this._setDroneCam( -122, ly + 12, -240, -140, ly + 11, -260 );
				} else if ( warden ) {
					la.hp = 100;
					this._placePlayerWalk( warden.x + 2.2, warden.z + 4.4, warden.x, warden.z, 0.06 );
					if ( t > 8.5 ) this._once( 'act11:wardenSwing', () => { la?.selectWeapon?.( 'cutlass' ); la?._swing?.( false ); } );
				}
			} else {
				app.settings.timeOfDay = 18.65;
				this._once( 'act11:nightSquad', () => {
					if ( app.localLights?.flashlight ) app.localLights.flashlight.on = true;
					la?.selectWeapon?.( 'cutlass' );
					let sk = la?.enemies?.find( e => e.id === 'demo-stealth-skeleton' );
					if ( !sk && la ) sk = la._addEnemy( 'demo-stealth-skeleton', 'skeleton', 74, -84, {} );
					if ( sk ) { sk.dead = false; sk.hp = sk.maxHp; sk.x = 74; sk.z = -84; sk.yaw = Math.PI; sk.yawRate = 0; sk.alert = 0; sk.state = 'idle'; }
					const wr = la?.enemies?.find( e => e.type === 'wraith' );
					if ( wr ) { wr.dead = false; wr.x = 70.5; wr.z = -87.5; wr.model.group.visible = true; }
					const cr = la?.enemies?.find( e => e.type === 'crab' );
					if ( cr ) { cr.dead = false; cr.x = 77.5; cr.z = -86.8; cr.model.group.visible = true; }
				} );
				const sk = la?.enemies?.find( e => e.id === 'demo-stealth-skeleton' );
				if ( sk ) {
					const d = lerp( 8.2, 2.4, smooth( ( t - 13 ) / 11 ) );
					this._placePlayerWalk( sk.x, sk.z + d, sk.x, sk.z, -0.05 );
					if ( t > 25.5 ) this._once( 'act11:backstab', () => la?._swing?.( true ) );
				}
			}
		} else if ( id === 12 ) {
			// Act 12: Sunken Cave Pirate Camp, Empty-Hand -> 3D Cutlass -> 3D Spear, Captain Barbarossa Phase 1 & 2 + Golden Plunder Chest!
			app.settings.timeOfDay = 11.0;
			if ( app.localLights?.flashlight ) app.localLights.flashlight.on = false;
			if ( t < 9 ) {
				this._once( 'act12:camp', () => {
					la?.sheathe?.( true );
					la.progress.corsairDefeated = false;
					let cor = la.enemies.find( e => e.type === 'corsair' );
					if ( !cor ) cor = la._addEnemy( 'island-corsair', 'corsair', CORSAIR.arena.x, CORSAIR.arena.z, { persistent: true } );
					cor.dead = false; cor.hp = cor.maxHp; cor.x = CORSAIR.arena.x; cor.z = CORSAIR.arena.z; cor.summonedGuards = false;
					this._placePlayerWalk( 390, -450, 390, -464, -0.04 );
				} );
				this._placePlayerWalk( 390, lerp( -449, -462, smooth( t / 9 ) ), 390, -475, -0.04 );
				if ( t > 3.0 ) this._once( 'act12:draw1', () => la?.selectWeapon?.( 'cutlass' ) );
				if ( t > 6.0 ) this._once( 'act12:draw2', () => la?.selectWeapon?.( 'polearm' ) );
			} else if ( t < 25 ) {
				const cor = la?.enemies?.find( e => e.type === 'corsair' );
				this._once( 'act12:duelStart', () => { la?.selectWeapon?.( 'cutlass' ); if ( cor ) cor.alert = 10; } );
				if ( cor && !cor.dead ) {
					la.hp = 100; la.stamina = 100;
					const ang = ( t - 9 ) * 0.35;
					this._placePlayerWalk( cor.x + Math.sin( ang ) * 2.55, cor.z + Math.cos( ang ) * 2.55, cor.x, cor.z, -0.05 );
					if ( t > 11.5 ) this._once( 'act12:hit1', () => la?._swing?.( false ) );
					if ( t > 14.8 ) this._once( 'act12:phase2', () => { cor.hp = Math.min( cor.hp, Math.floor( cor.maxHp * 0.36 ) ); la?._swing?.( true ); } );
					if ( t > 18.8 ) this._once( 'act12:guardBlock', () => { app.input.rightDown = true; la.guardPressedAt = la.time; } );
					if ( t > 20.8 ) this._once( 'act12:guardRelease', () => { app.input.rightDown = false; la?._swing?.( true ); } );
					if ( t > 23.5 ) this._once( 'act12:finishBoss', () => {
						cor.hp = 10; la.attackCooldown = 0; la?._swing?.( true );
						if ( !cor.dead ) { cor.hp = 0; cor.dead = true; la._defeated( cor ); }
					} );
				}
			} else {
				this._once( 'act12:faceChest', () => {
					app.input.rightDown = false;
					if ( la?.corsairChest ) {
						la.corsairChest.opened = false;
						if ( la.corsairChest.lid ) la.corsairChest.lid.rotation.z = 0;
						const cp = la.corsairChest.pos;
						this._placePlayerWalk( cp.x - 1.7, cp.z + 1.7, cp.x, cp.z, -0.18 );
					}
				} );
				if ( t > 27.2 ) this._once( 'act12:openChest', () => {
					if ( la?.corsairChest ) {
						la.sheathe?.( true );
						la.corsairChest.opened = true;
						if ( la.corsairChest.lid ) la.corsairChest.lid.rotation.z = 1.02;
						la._message( '✦ 开启荒潮船长秘宝箱！获得 120 金币，生命与体力已完全恢复！', 5 );
					}
				} );
			}
		} else if ( id === 13 ) {
			// Act 13: Mine Shaft Lift + West Crystal Lake Emerald Serpent + Cave Raptor Lurker Ambush!
			app.settings.timeOfDay = 15.6;
			if ( t < 11 ) {
				const ug = la?.undergroundV85;
				this._once( 'act13:serpent', () => {
					const w = app.game?.state;
					if ( w ) {
						for ( const r of [ 'relic1', 'relic2', 'relic3' ] ) collectDeposit( w, r );
						const gi = w.underground?.collected?.indexOf( 'guardian' );
						if ( gi >= 0 ) w.underground.collected.splice( gi, 1 );
					}
					if ( ug?.guard ) { ug.guard.hp = ug.guard.maxHp; ug.guard.g.visible = true; ug.guard.alert = 8; }
					la?.selectWeapon?.( 'polearm' );
				} );
				if ( t < 3.8 ) {
					const lift = la?.expeditionCave?.lift;
					if ( lift ) this._placePlayerWalk( lift.upper.x + 2.8, lift.upper.z + 2.8, lift.upper.x, lift.upper.z, -0.12 );
				} else if ( ug?.guard ) {
					la.hp = 100;
					this._placePlayerWalk( GUARDIAN.x - 2.6, GUARDIAN.z - 2.6, GUARDIAN.x, GUARDIAN.z, -0.08 );
					if ( t > 7.8 ) this._once( 'act13:serpHit', () => la?._swing?.( true ) );
				}
			} else {
				this._once( 'act13:lurker', () => {
					const rec = app.game?.state?.rewardReceipts;
					if ( rec ) {
						if ( !rec.includes( LURKER.prerequisite ) ) rec.push( LURKER.prerequisite );
						const li = rec.indexOf( LURKER.receipt );
						if ( li >= 0 ) rec.splice( li, 1 );
					}
					if ( la?.lurker ) { la.lurker.dead = false; la.lurker.hp = LURKER.hp; la.lurker.alert = 8; }
					la?.selectWeapon?.( 'cutlass' );
				} );
				la.hp = 100;
				this._placePlayerWalk( LURKER.x + Math.sin( ( t - 11 ) * 0.5 ) * 1.1, LURKER.z + 3.2, LURKER.x, LURKER.z, -0.10 );
				if ( t > 17.5 ) this._once( 'act13:lurkHit', () => la?._swing?.( true ) );
			}
		} else if ( id === 14 ) {
			// Act 14: Deep Underground Kingdom 3 Halls + WGSL Crystal Veins + Sunrise Finale!
			const realm = la?.deepRealmV86;
			if ( t < 27 && realm ) {
				this._once( 'act14:enterRealm', () => {
					la.battleTimer = 0; la.hp = 100; la.stamina = 100;
					this._placePlayerWalk( 350, -585.5, 350, -586, 0 );
					realm.transition( true );
					la?.selectWeapon?.( 'cutlass' );
				} );
				la.hp = 100; la.stamina = 100;
				const placeInRealm = ( xOff, d, lookX, lookD, pitch = -0.05 ) => {
					this._placePlayerWalk( REALM.x + xOff, REALM.z - d, REALM.x + lookX, REALM.z - lookD, pitch, realmProfile( d ).y );
				};
				if ( t < 9 ) {
					placeInRealm( Math.sin( t * 0.5 ) * 1.2, lerp( 8.5, 19.5, smooth( t / 9 ) ), 0, 23.5, -0.05 );
					if ( t > 5.5 ) this._once( 'act14:h1Hit', () => la?._swing?.( true ) );
				} else if ( t < 18 ) {
					if ( t < 12 ) {
						placeInRealm( -0.8, 33.8, -2.3, 35.5, -0.10 );
						this._once( 'act14:elixir', () => {
							if ( realm.elixirs?.[ 0 ] ) realm.elixirs[ 0 ].usedAt = realm.time;
							la._message( '✦ 饮下深渊灵药：生命恢复 +65，体力已回满！', 3.5 );
						} );
					} else {
						placeInRealm( Math.cos( t * 0.6 ) * 1.4, lerp( 47, 60.5, smooth( ( t - 12 ) / 6 ) ), 0, 64, -0.05 );
						if ( t > 15.5 ) this._once( 'act14:h2Hit', () => { la?.selectWeapon?.( 'polearm' ); la?._swing?.( true ); } );
					}
				} else {
					if ( t < 21 ) {
						placeInRealm( 0, 125.8, 0, 129, -0.06 );
						this._once( 'act14:throne', () => {
							realm.blessingTimer = 180;
							la._message( '✦ 古王战意觉醒：180秒内深渊近战伤害提升 25%！', 4 );
						} );
					} else {
						placeInRealm( Math.sin( t * 0.5 ) * 2.0, 113.5, 0, 120, 0.04 );
						if ( t > 23.5 ) this._once( 'act14:h3Hit', () => {
							la?._swing?.( true );
							if ( realm.chests?.[ 2 ]?.lid ) realm.chests[ 2 ].lid.rotation.z = 1.02;
						} );
					}
				}
			} else {
				this._once( 'act14:sunrise', () => {
					if ( realm?.active ) realm.detach();
					la?.sheathe?.( true );
					this._resetShipPose( WORLD.boatDock.position.x, WORLD.boatDock.position.z, WORLD.boatDock.heading, { moored: true, speed: 0 } );
					if ( app.voyageM1?.damage ) { app.voyageM1.damage.sinking = false; app.voyageM1.damage.sunk = false; }
				} );
				const u = smooth( ( t - 27 ) / 7 );
				app.settings.timeOfDay = lerp( 6.35, 7.15, u );
				const sp = b.position;
				this._setDroneCam( sp.x - lerp( 18, 42, u ), lerp( 8, 22, u ), sp.z - lerp( 16, 36, u ), sp.x + 6, 4.0, sp.z + 4 );
			}
		}
	}

	_updateHUDAndPrompter( act, localT ) {
		const fmt = s => `${ String( Math.floor( s / 60 ) ).padStart( 2, '0' ) }:${ String( Math.floor( s % 60 ) ).padStart( 2, '0' ) }`;
		const bar = this.dock?.querySelector( '[data-demo-bar]' );
		if ( bar ) bar.style.width = `${ clamp( ( this.elapsed / TOTAL_DEMO_SECONDS ) * 100, 0, 100 ).toFixed( 1 ) }%`;
		const clk = this.dock?.querySelector( '[data-demo-clock]' );
		if ( clk ) clk.textContent = `${ fmt( this.elapsed ) } / ${ fmt( TOTAL_DEMO_SECONDS ) }`;

		let curIdx = act.lines.findIndex( l => localT >= l[ 0 ] && localT < l[ 1 ] );
		if ( curIdx < 0 ) curIdx = act.lines.length - 1;
		const curLine = act.lines[ curIdx ];
		const nextLine = act.lines[ curIdx + 1 ] || DEFENSE_DEMO_ACTS[ act.id ]?.lines?.[ 0 ];

		const tagEl = this.prompter?.querySelector( '[data-prompter-act]' );
		const remEl = this.prompter?.querySelector( '[data-prompter-remain]' );
		const curEl = this.prompter?.querySelector( '[data-prompter-cur]' );
		const nxtEl = this.prompter?.querySelector( '[data-prompter-next]' );

		if ( tagEl ) tagEl.textContent = `${ act.title }（提词框仅自己可见，不会录进视频）`;
		if ( remEl ) remEl.textContent = `本句剩余 ${ Math.max( 1, Math.ceil( curLine[ 1 ] - localT ) ) }s · 总进度 ${ fmt( this.elapsed ) } / ${ fmt( TOTAL_DEMO_SECONDS ) }`;
		if ( curEl ) curEl.textContent = `🎙️ “${ curLine[ 2 ] }”`;
		if ( nxtEl ) nxtEl.textContent = nextLine ? `下一句预告：${ nextLine[ 2 ] }` : '（最后一幕收尾致谢）';
	}

	afterSubmit( dt ) {
		if ( !this.recording || !this._compCtx || !this._compCanvas || this.paused ) return;
		const src = this.app.engine?.canvas;
		if ( !src || !src.width || !src.height ) return;

		if ( dt > 0.001 && dt < 0.5 ) {
			this._smoothFps = this._smoothFps ? lerp( this._smoothFps, 1 / dt, 0.08 ) : 1 / dt;
		}
		const ctx = this._compCtx;
		const w = this._compCanvas.width;
		const h = this._compCanvas.height;
		ctx.drawImage( src, 0, 0, w, h );

		const act = DEFENSE_DEMO_ACTS.find( a => this.elapsed >= a.start && this.elapsed < a.end ) || DEFENSE_DEMO_ACTS[ DEFENSE_DEMO_ACTS.length - 1 ];
		const scale = w / 1280;

		ctx.save();
		ctx.fillStyle = 'rgba(6, 20, 30, 0.78)';
		ctx.strokeStyle = 'rgba(89, 227, 207, 0.65)';
		ctx.lineWidth = 1.2 * scale;
		const pillW = 315 * scale, pillH = 30 * scale, px = 20 * scale, py = 18 * scale;
		ctx.beginPath();
		ctx.roundRect( px, py, pillW, pillH, 15 * scale );
		ctx.fill();
		ctx.stroke();
		ctx.fillStyle = '#7ef2df';
		ctx.font = `600 ${ Math.round( 12.5 * scale ) }px "Microsoft YaHei", system-ui, sans-serif`;
		const fps = clamp( Math.round( this._smoothFps || 60 ), 24, 240 );
		ctx.fillText( `STORMWAKE · WebGPU 实时渲染 · ${ fps } FPS`, px + 14 * scale, py + 19.5 * scale );

		const titleFont = `700 ${ Math.round( 14.5 * scale ) }px "Microsoft YaHei", system-ui, sans-serif`;
		const subFont = `500 ${ Math.round( 11.2 * scale ) }px "Microsoft YaHei", system-ui, sans-serif`;
		ctx.font = titleFont;
		const tw = ctx.measureText( act.title ).width;
		ctx.font = subFont;
		const sw = ctx.measureText( act.subtitle ).width;
		const cardW = Math.min( w - 40 * scale, Math.max( 580 * scale, Math.max( tw, sw ) + 34 * scale ) );
		const cardH = 56 * scale, cx = 20 * scale, cy = h - cardH - 20 * scale;
		ctx.fillStyle = 'rgba(5, 17, 27, 0.84)';
		ctx.beginPath();
		ctx.roundRect( cx, cy, cardW, cardH, 10 * scale );
		ctx.fill();
		ctx.stroke();

		ctx.fillStyle = '#4ad8c5';
		ctx.fillRect( cx, cy + 8 * scale, 4 * scale, cardH - 16 * scale );

		ctx.fillStyle = '#ffffff';
		ctx.font = titleFont;
		ctx.fillText( act.title, cx + 14 * scale, cy + 24 * scale );

		ctx.fillStyle = '#a8dcd4';
		ctx.font = subFont;
		ctx.fillText( act.subtitle, cx + 14 * scale, cy + 44 * scale );
		ctx.restore();
	}
}

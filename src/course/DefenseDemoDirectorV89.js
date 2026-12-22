// V89: 5m48s (348s) 10-Act Full-Model & Full-System Automated Defense Demo Director
// + Invisible On-Screen Karaoke Teleprompter (never burned into exported video!)
// + Built-in 60fps WebGPU Compositor Video + Microphone + Pirates-of-the-Caribbean BGM Recorder.

import { Euler, Quaternion, Vector3 } from '../engine/index.js';
import { WORLD } from '../world/WorldLayout.js';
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
const _euler = new Euler( 0, 0, 0, 'YXZ' );
const clamp = ( v, a, b ) => Math.max( a, Math.min( b, v ) );
const lerp = ( a, b, t ) => a + ( b - a ) * t;
const smooth = t => { t = clamp( t, 0, 1 ); return t * t * ( 3 - 2 * t ); };

// Complete 10-Act Timeline (348 seconds = 5 min 48 sec) with synchronized team-leader script
export const DEFENSE_DEMO_ACTS = Object.freeze( [
	{
		id: 1, start: 0, end: 32,
		title: '第一幕 · WebGPU 频谱海洋引擎、海风镇居民与 AI 伙伴小汐',
		subtitle: 'WGSL 海洋频谱 / 浅滩碎浪 / 大气散射 / 村庄 NPC / 智能伙伴与海钓经济',
		lines: [
			[ 0, 11, '各位老师好！下面由我作为组长，为大家演示我们小组基于 Three.js 架构思想与原生 WebGPU 开发的 3D 海洋冒险项目《STORMWAKE 怒潮航迹》。' ],
			[ 11, 22, '大家现在看到的是实时渲染的潮汐港与海风镇：海面采用 GPU FFT 频谱海浪与浅滩碎浪模拟，镇上有按昼夜作息巡逻的居民模型，以及具备状态记忆的 AI 伙伴小汐。' ],
			[ 22, 32, '玩家可以在码头抛竿海钓、打开航海图与海岛背包形成经济闭环；我的两位队友也重点参与了这套生活交互与新手引导体验的测试优化。' ],
		],
	},
	{
		id: 2, start: 32, end: 70,
		title: '第二幕 · 22 米真实 3D 荷兰大帆船、船长室内舱与幽灵舰队海战',
		subtitle: '高精度帆船模型 / 干舱水密遮罩 / 底舱结构 / 起锚扬帆与 3D 舷炮齐射',
		lines: [
			[ 0, 12, '停泊在码头的是我们集成的 22 米高精度 3D 大帆船模型，包含双桅瞭望台、索具绳梯、船锚绞盘以及甲板船员系统。' ],
			[ 12, 22, '推门步入 3D 船长室内舱与下层货舱，我们实现了船体水密遮罩渲染与移动表面碰撞，即使外海波浪起伏，海水也不会穿模进船舱。' ],
			[ 22, 38, '现在起锚扬帆驶向外海！面对远洋水龙卷与十艘 3D 幽灵战船组成的幽灵舰队，我们可以操控船舷两侧的可动 3D 火炮进行抛物线弹道齐射。' ],
		],
	},
	{
		id: 3, start: 70, end: 102,
		title: '第三幕 · 海洋生态巡礼：座头鲸、大白鲨冲锋与远古巨龟旋涡攻击',
		subtitle: '猎兽军械台 / 远洋座头鲸 / 大白鲨「深蓝破浪冲锋」/ 玄武巨龟「旋涡壁垒」',
		lines: [
			[ 0, 10, '在远洋生态设计上，海面有巡游喷水的座头鲸，甲板还设有猎兽军械台，用于锻造鱼叉与风暴重炮。' ],
			[ 10, 21, '所有海洋巨兽都拥有独立的领地巡航物理。大家看这头大白鲨模型，它会压低身姿发动招牌的「深蓝破浪冲锋」高速突袭船舷！' ],
			[ 21, 32, '而远古玄武巨龟则会蓄力掀起大范围的「旋涡壁垒」水旋涡攻击，迫使玩家及时转向机动规避。' ],
		],
	},
	{
		id: 4, start: 102, end: 142,
		title: '第四幕 · 大王乌贼（Kraken）触手喷墨演出 & 三首海龙·利维坦决战',
		subtitle: '大王乌贼「腕足绞杀 + 黑潮喷墨」/ 三首利维坦「三首狂噬 + 灭港海啸」',
		lines: [
			[ 0, 20, '进入核心海怪战！眼前破浪而出的是带骨骼驱动的大王乌贼 Kraken：它既能挥舞巨型触手发动「深渊腕足绞杀」，也会释放「黑潮喷墨」遮蔽视野，我们可用甲板重武器反击。' ],
			[ 20, 40, '继续深入禁区，便是海上霸主三首海龙·利维坦！它的三颗头颅会协同发动「三首狂噬」，并在狂暴阶段掀起百米级的「灭港海啸」元素巨浪。' ],
		],
	},
	{
		id: 5, start: 142, end: 186,
		title: '第五幕 · 深海魔鲸号潜艇大战终极深渊利维坦海神',
		subtitle: '潜艇内舱驾驶台与水压损管 / 六自由度深潜 / 声呐制导鱼雷 vs 深渊利维坦水炮',
		lines: [
			[ 0, 12, '除了海面航行，我们还设计了完整的深海潜艇副本！这是潜艇第一人称驾驶舱内部，包含声呐台、分舱水压监测与气闸舱门。' ],
			[ 12, 28, '切到深海追尾视角，探照灯前方正是终极深渊利维坦巨兽！我们锁定目标连续发射声呐制导鱼雷、电磁鱼叉与深水炸弹。' ],
			[ 28, 44, '当深渊利维坦张开巨口喷射高压水炮攻击时，潜艇可以释放反相声波脉冲环将其精准拦截，实现立体水下空战般的交互体验。' ],
		],
	},
	{
		id: 6, start: 186, end: 224,
		title: '第六幕 · 海岛陆地野生动物全图鉴、灰苔棕熊扑击与 12 米暴龙撕咬战',
		subtitle: '鹿/狐/野猪/灰狼/翼龙/魔鬼鱼/远征会馆 / 灰苔棕熊立姿扑击 / 化石谷暴龙撕咬',
		lines: [
			[ 0, 13, '返航登陆海岛东部古道，陆地上分布着梅花鹿、赤狐、野猪、灰狼群、高空盘旋的无齿翼龙、近海魔鬼鱼以及古道远征会馆与船长 NPC。' ],
			[ 13, 24, '在灰苔密林中，灰苔棕熊模型会人立而起发动凶猛的拍击；它的转向与加减速完全遵循惯性运动规律。' ],
			[ 24, 38, '抵达北部化石谷，12 米长的巨型暴龙正在领地巡逻！可以看到它转弯半径随速度自然变化，并蓄力发动真实的颌骨撕咬攻击。' ],
		],
	},
	{
		id: 7, start: 224, end: 256,
		title: '第七幕 · 断崖光学灯塔解谜、守望者震荡波与「潮蚀之夜」视野潜行',
		subtitle: '三面反光镜光路校准 / 灯塔守望者 Boss / 幽魂·猎犬·寄居兽·骸骨水手与盲区潜行',
		lines: [
			[ 0, 13, '来到西北断崖的 27 米砌石灯塔，通过旋转三面光学反光镜接力折射光束点亮灯塔，即可唤醒灯塔守望者，演示横扫与范围震荡波攻击。' ],
			[ 13, 32, '当夜幕降临进入「潮蚀之夜」，海岸会出现幽魂水手、夜影猎犬、潮蚀寄居兽与持刀骸骨水手。我们为所有生物设计了真实前向视野锥与背后盲区，潜行到身后不会凭空触发瞬转闪现。' ],
		],
	},
	{
		id: 8, start: 256, end: 290,
		title: '第八幕 · 沉岩洞海盗营地、第一人称 3D 刀枪弹反与荒潮船长二阶段战',
		subtitle: '空手无遮挡视野 / 3D 弯刀与骑士长枪切换 / 荒潮船长旋风斩·冲刺·二阶段召唤与开秘宝箱',
		lines: [
			[ 0, 10, '深入沉岩洞海盗走私营地，第一人称空手视野清爽无遮挡，按 1、2 键可丝滑拔出真实 3D 海盗弯刀与骑士长枪。' ],
			[ 10, 27, '迎战头戴三角帽、肩停鹦鹉的荒潮船长·巴尔博萨！他会施展旋风斩与钟形加减速突刺，我们用完美弹反化解，将其打入二阶段后，外侧长廊会有两名骷髅亲卫冲入增援。' ],
			[ 27, 34, '击败船长后，洞内封印解除，上前按 E 即可掀开 3D 黄金秘宝箱盖领取赏金并恢复状态。' ],
		],
	},
	{
		id: 9, start: 290, end: 314,
		title: '第九幕 · 矿井升降梯、地下晶岩湖采矿潜泳与晶岩巨蛇 / 岩湖潜伏者',
		subtitle: '机械矿井升降梯 / 矿脉采掘与水下遗物 / 晶岩巨蛇突刺 & 洞穴潜伏者扇形伏击',
		lines: [
			[ 0, 12, '穿过船长营地后方，可以搭乘机械矿井升降梯深入西侧晶岩湖，敲击矿脉、潜入湖底回收遗物，并迎战翡翠鳞片的晶岩巨蛇 Boss！' ],
			[ 12, 24, '在西侧灯火照亮的干燥洞穴巢穴中，还盘踞着洞穴掠食兽「岩湖潜伏者」，攻击前会投射清晰的扇形蓄力预警区。' ],
		],
	},
	{
		id: 10, start: 314, end: 348,
		title: '第十幕 · 深层地下王国三大厅全首领、WGSL 晶脉着色器与朝霞收官',
		subtitle: 'WGSL 分形发光晶脉岩壁 / 织影蛛后 / 灵药圣坛 / 晶甲蝎王 / 王座战意与深渊岩王',
		lines: [
			[ 0, 10, '最后进入三层递进的「深层地下王国」！洞壁采用纯 WGSL 编写的三维分形岩层与发光晶脉着色器，第一厅由织影巨蛛群与织影蛛后镇守。' ],
			[ 10, 19, '沿坡道在深渊灵药祭坛饮药续航后，进入第二厅迎战青色发光甲壳的晶甲毒蝎与晶甲蝎王震荡重击。' ],
			[ 19, 28, '抵达终焉失落王庭，在古王座铭刻深渊战意提升伤害，对决持长枪的失落石卫与 4.7 米巨型双翼深渊岩王，开启终极黄金秘宝箱！' ],
			[ 28, 34, '以上就是《STORMWAKE》全部 3D 模型、物理系统与海陆深海四维玩法的实机演示，感谢各位老师指导！' ],
		],
	},
] );

export const TOTAL_DEMO_SECONDS = 348;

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
		this.showDock = true;
		this._cameraOverride = null; // { pos: Vector3, look: Vector3, fov?: number }
		this._triggered = new Set();
		this._recorder = null;
		this._recordedChunks = [];
		this._compCanvas = null;
		this._compCtx = null;
		this._micStream = null;
		this._abyssEntering = false;

		if ( typeof document !== 'undefined' ) {
			this._buildUI();
			// Auto-open dock whenever ?demo=1 or via top-right pill button
			const autoOpen = new URLSearchParams( location.search ).has( 'demo' );
			this.dock.hidden = !autoOpen;
			this.prompter.hidden = !autoOpen;
		}
	}

	_buildUI() {
		const style = document.createElement( 'style' );
		style.textContent = `
			.sw-demo-pill { position:fixed; top:10px; right:215px; z-index:99998; background:linear-gradient(135deg,#123d4a,#1b5b6c); color:#ecfffc; border:1px solid #59e3cf; border-radius:999px; padding:5px 13px; font:600 12px/1.2 system-ui,sans-serif; cursor:pointer; box-shadow:0 4px 14px rgba(0,0,0,.38); }
			.sw-demo-pill:hover { filter:brightness(1.12); }
			.sw-demo-dock { position:fixed; top:44px; left:50%; transform:translateX(-50%); z-index:99998; width:min(940px,95vw); background:rgba(6,18,28,.92); backdrop-filter:blur(12px); border:1px solid rgba(89,227,207,.55); border-radius:14px; padding:10px 14px; color:#e6fffb; font:12px/1.4 system-ui,sans-serif; box-shadow:0 12px 36px rgba(0,0,0,.55); }
			.sw-demo-row { display:flex; flex-wrap:wrap; gap:7px; align-items:center; justify-content:space-between; }
			.sw-demo-btns { display:flex; flex-wrap:wrap; gap:6px; align-items:center; }
			.sw-demo-btn { background:#133e4c; color:#ebfffc; border:1px solid #44bba9; border-radius:8px; padding:5px 10px; font:600 12px system-ui,sans-serif; cursor:pointer; }
			.sw-demo-btn:hover { background:#1b5568; }
			.sw-demo-btn.is-rec { background:linear-gradient(135deg,#9b1c31,#d6324a); border-color:#ff8a9b; }
			.sw-demo-btn.is-gold { background:linear-gradient(135deg,#6b4c12,#9c711c); border-color:#f5cc73; color:#fff8e6; }
			.sw-demo-acts { display:flex; flex-wrap:wrap; gap:4px; margin-top:7px; }
			.sw-demo-act { background:rgba(18,52,66,.78); color:#bcebe4; border:1px solid rgba(75,180,166,.35); border-radius:6px; padding:3px 7px; font:11px system-ui,sans-serif; cursor:pointer; }
			.sw-demo-act.is-on { background:#1f7282; color:#fff; border-color:#7bf7e4; font-weight:700; }
			.sw-demo-prog { width:100%; height:5px; background:rgba(255,255,255,.12); border-radius:4px; margin-top:7px; overflow:hidden; }
			.sw-demo-prog > i { display:block; height:100%; width:0%; background:linear-gradient(90deg,#47dec9,#f5c76b); transition:width .2s linear; }
			.sw-demo-prompter { position:fixed; bottom:18px; left:50%; transform:translateX(-50%); z-index:99998; width:min(880px,93vw); background:rgba(4,14,22,.90); backdrop-filter:blur(10px); border:1.5px solid rgba(104,238,218,.62); border-radius:14px; padding:12px 18px; color:#f2fffd; box-shadow:0 10px 32px rgba(0,0,0,.55); pointer-events:none; }
			.sw-demo-prompter-tag { display:flex; justify-content:space-between; font:600 12px system-ui,sans-serif; color:#7ef2df; margin-bottom:5px; }
			.sw-demo-prompter-line { font:600 18px/1.55 "Microsoft YaHei",system-ui,sans-serif; color:#ffffff; letter-spacing:.3px; text-shadow:0 1px 3px rgba(0,0,0,.7); }
			.sw-demo-prompter-next { font:13px/1.4 system-ui,sans-serif; color:#9ec7c0; margin-top:5px; }
			.sw-demo-countdown { position:fixed; inset:0; z-index:99999; display:flex; flex-direction:column; align-items:center; justify-content:center; background:rgba(3,12,20,.68); backdrop-filter:blur(5px); color:#fff; font:700 64px/1.2 system-ui,sans-serif; }
			.sw-demo-countdown small { font:500 18px/1.5 system-ui,sans-serif; color:#8ef5e4; margin-top:12px; }
		`;
		document.head.appendChild( style );

		// Top-right toggle pill
		this.pill = document.createElement( 'button' );
		this.pill.type = 'button';
		this.pill.className = 'sw-demo-pill';
		this.pill.textContent = '🎬 答辩全模型演示录制';
		this.pill.onclick = () => {
			const show = this.dock.hidden;
			this.dock.hidden = !show;
			this.prompter.hidden = !( show && this.showPrompter );
		};
		document.body.appendChild( this.pill );

		// Director Dock
		this.dock = document.createElement( 'section' );
		this.dock.className = 'sw-demo-dock';
		this.dock.innerHTML = `
			<div class="sw-demo-row">
				<div class="sw-demo-btns">
					<b style="color:#7ef2df;font-size:13px">🎬 答辩全模型导演台（5:48）</b>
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
				<span data-demo-status>提示：内置隐形提词器仅在你屏幕上显示，不会录进导出的视频文件！</span>
				<span data-demo-clock>00:00 / 05:48</span>
			</div>
		`;
		document.body.appendChild( this.dock );

		const actsWrap = this.dock.querySelector( '[data-demo-acts]' );
		for ( const act of DEFENSE_DEMO_ACTS ) {
			const b = document.createElement( 'button' );
			b.type = 'button';
			b.className = 'sw-demo-act';
			b.dataset.jumpAct = String( act.id );
			b.textContent = `${ act.id }幕·${ act.title.split( '·' )[ 1 ]?.trim().slice( 0, 7 ) || '' }`;
			b.onclick = () => this.jumpToAct( act.id );
			actsWrap.appendChild( b );
		}

		// Invisible-to-Video Karaoke Teleprompter
		this.prompter = document.createElement( 'aside' );
		this.prompter.className = 'sw-demo-prompter';
		this.prompter.innerHTML = `
			<div class="sw-demo-prompter-tag">
				<span data-prompter-act>准备就绪 · 点击上方按钮一键开拍（本提词框不会录进导出视频）</span>
				<span data-prompter-remain>共 10 幕 · 05:48</span>
			</div>
			<div class="sw-demo-prompter-line" data-prompter-cur>「各位老师好！下面由我作为组长，为大家演示我们基于 WebGPU 开发的 3D 海洋冒险项目《STORMWAKE 怒潮航迹》……」</div>
			<div class="sw-demo-prompter-next" data-prompter-next>下一句提示将在此同步滚动显示，语速自然即可。</div>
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
		// 1. Preload all 4 offshore Sea Titans (Shark, Turtle, Giant Squid Kraken, 3-Headed Leviathan)
		if ( app.hunt?.bosses ) {
			for ( const b of app.hunt.bosses.entities.values() ) {
				tasks.push( app.hunt.bosses.loadDetailed( b ).catch( () => {} ) );
			}
		}
		// 2. Preload Deep-Sea Submarine + Sea-God Leviathan
		if ( app.hunt?.abyss ) {
			tasks.push( app.hunt.abyss.ensureAssets().catch( () => {} ) );
		}
		// 3. Preload Eastern Expedition Wildlife (Pteranodon, Wolf, Manta Ray, Grotto)
		const eco = app.landAdventure?.ecologyV74;
		if ( eco ) {
			for ( const k of [ 'ptero', 'wolf', 'ray' ] ) {
				if ( !eco.actors.some( a => a.key === k ) && !eco.loading.has( k ) ) {
					tasks.push( eco.load( k ).catch( () => {} ) );
				}
			}
		}
		this._setStatus( '正在预载全图鉴 3D 模型（大帆船/四大海怪/深海潜艇/利维坦/暴龙/地下城）…' );
		await Promise.race( [
			Promise.allSettled( tasks ),
			new Promise( r => setTimeout( r, 14000 ) ),
		] );
	}

	async startRecordingFlow( { withMic = true } = {} ) {
		if ( this.playing ) this.stopAll( false );
		// Dismiss start overlay if still on title screen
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
			} catch ( err ) {
				this._setStatus( '⚠ 未检测到可用麦克风，已自动切换为「纯净实机画面 + 海盗主题曲」录制（可导去剪映配音）' );
			}
		}

		await this.preloadAllModels();

		// 3-2-1 visual countdown before rolling camera & recorder
		const cd = document.createElement( 'div' );
		cd.className = 'sw-demo-countdown';
		document.body.appendChild( cd );
		for ( let n = 3; n >= 1; n -- ) {
			cd.innerHTML = `${ n }<small>${ micStream ? '🎙️ 麦克风已就绪 · 准备按下方提词器自然讲解' : '🎬 即将开始录制高清实机画面 + 加勒比海盗配乐' }（提词器不会录进视频）</small>`;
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

	_downloadRecording() {
		if ( !this._recordedChunks.length ) return;
		const mime = this._recordExt === 'mp4' ? 'video/mp4' : 'video/webm';
		const blob = new Blob( this._recordedChunks, { type: mime } );
		const url = URL.createObjectURL( blob );
		const a = document.createElement( 'a' );
		a.href = url;
		a.download = `STORMWAKE_答辩全模型实机演示.${ this._recordExt }`;
		document.body.appendChild( a );
		a.click();
		a.remove();
		setTimeout( () => URL.revokeObjectURL( url ), 25000 );
		const mb = ( blob.size / ( 1024 * 1024 ) ).toFixed( 1 );
		this._setStatus( `✓ 视频已自动导出下载：STORMWAKE_答辩全模型实机演示.${ this._recordExt }（${ mb } MB）！` );
	}

	startPlayback( { record = false } = {} ) {
		if ( document.pointerLockElement ) document.exitPointerLock?.();
		this.app.playState = 'playing';
		this.app.input.enabled = true;
		this.playing = true;
		this.paused = false;
		this.recording = record;
		this.elapsed = 0;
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
		this._setStatus( record ? '🔴 正在全自动运镜录制中… 请对照底部提词器自然讲解' : '▶ 正在全自动预览十幕全模型演示…' );
	}

	stopAll( saveVideo = true ) {
		this.playing = false;
		this.paused = false;
		this._cameraOverride = null;
		this.bgm.stop();
		this._closeTransientModals();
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
		if ( this.app.hunt?.abyss?.active && actId !== 5 ) this.app.hunt.abyss.exit();
		if ( this.app.landAdventure?.deepRealmV86?.active && actId !== 10 ) this.app.landAdventure.deepRealmV86.detach();
		this.elapsed = act.start + 0.01;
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

	beforeRender( dt ) {
		if ( !this.playing || this.paused ) return;
		this.elapsed += Math.min( dt, 0.05 );
		if ( this.elapsed >= TOTAL_DEMO_SECONDS ) {
			this.stopAll( true );
			return;
		}

		const act = DEFENSE_DEMO_ACTS.find( a => this.elapsed >= a.start && this.elapsed < a.end ) || DEFENSE_DEMO_ACTS[ DEFENSE_DEMO_ACTS.length - 1 ];
		const localT = this.elapsed - act.start;
		const actDur = act.end - act.start;

		if ( this.currentActId !== act.id ) {
			this.currentActId = act.id;
			this._onEnterAct( act.id );
		}

		this._cameraOverride = null;
		this._stepAct( act.id, localT, actDur, dt );

		if ( this._cameraOverride ) {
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

		this._updateHUDAndPrompter( act, localT );
	}

	_onEnterAct( id ) {
		const app = this.app;
		const la = app.landAdventure;
		this._closeTransientModals();
		if ( id !== 5 && app.hunt?.abyss?.active ) app.hunt.abyss.exit();
		if ( id !== 10 && la?.deepRealmV86?.active ) la.deepRealmV86.detach();
		if ( la?.stance && id < 6 ) la.sheathe?.( true );
		if ( app.game?.rod?.equipped && id !== 1 ) app.game.rod.equip?.( false );

		// Highlight current act button
		const btns = this.dock?.querySelectorAll( '[data-jump-act]' ) || [];
		for ( const b of btns ) b.classList.toggle( 'is-on', Number( b.dataset.jumpAct ) === id );
	}

	_stepAct( id, t, dur, dt ) {
		const app = this.app;
		const la = app.landAdventure;
		const td = app.terrainData;

		if ( id === 1 ) {
			// Act 1: WebGPU Ocean & Sunset Scattering -> Village Residents & Xiaoxi -> Fishing & OceanChart
			app.settings.timeSpeed = 0;
			if ( t < 11 ) {
				const u = smooth( t / 11 );
				app.settings.timeOfDay = lerp( 15.4, 17.65, u );
				const angle = lerp( 0.55, -0.25, u );
				const rad = lerp( 72, 34, u );
				const cx = 42 + Math.sin( angle ) * rad;
				const cz = 18 - Math.cos( angle ) * rad;
				this._setDroneCam( cx, lerp( 24, 7.5, u ), cz, 45, 2.2, 26 );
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
				if ( t > 26 && t < 29.5 ) {
					this._once( 'act1:chartOpen', () => app.oceanChart?.open?.() );
				} else if ( t >= 29.5 ) {
					this._once( 'act1:chartClose', () => app.oceanChart?.close?.() );
				}
			}
		} else if ( id === 2 ) {
			// Act 2: 22m 3D Dutch Ship Exterior -> Walk-in 3D Captain's Cabin & Lower Hold -> Sailing & 3D Cannon Broadside vs Ghost Fleet
			app.settings.timeOfDay = 10.8;
			const b = app.boatCtl;
			if ( t < 12 ) {
				this._once( 'act2:dockShip', () => {
					b.position.copy( WORLD.boatDock.position );
					b.velocity.set( 0, 0, 0 );
					b.moored = true;
					if ( app.voyageM1 ) app.voyageM1.stations.anchorDown = true;
				} );
				const a = lerp( -0.9, 1.35, smooth( t / 12 ) );
				const shipP = b.position;
				this._setDroneCam(
					shipP.x + Math.cos( a ) * 23,
					shipP.y + lerp( 5.5, 9.5, smooth( t / 12 ) ),
					shipP.z + Math.sin( a ) * 23,
					shipP.x, shipP.y + 3.8, shipP.z,
				);
			} else if ( t < 22 ) {
				// Inside the 3D Captain's Cabin (12..18s) & Lower Hold (18..22s)
				const inLower = t >= 18;
				app.player.mode = 'deck';
				app.player.deckLayer = inLower ? 'lowerHold' : 'hold';
				const localPos = inLower
					? new Vector3( 0, -1.35, lerp( -1.5, 2.2, smooth( ( t - 18 ) / 4 ) ) )
					: new Vector3( Math.sin( ( t - 12 ) * 0.4 ) * 0.65, 1.55, lerp( -4.6, -6.4, smooth( ( t - 12 ) / 6 ) ) );
				const localLook = inLower
					? new Vector3( 0, -1.45, 4.8 )
					: new Vector3( 0, 1.32, -7.8 );
				const wp = b.toWorld( localPos, new Vector3() );
				const wl = b.toWorld( localLook, new Vector3() );
				this._setDroneCam( wp.x, wp.y, wp.z, wl.x, wl.y, wl.z );
			} else {
				// Offshore Sailing + Ghost Fleet + Broadside 3D Cannons!
				this._once( 'act2:sailOffshore', () => {
					app.player.mode = 'deck';
					app.player.deckLayer = 'deck';
					b.moored = false;
					b.position.set( -480, 0, 2180 );
					b.velocity.set( 0, 0, 5.8 );
					if ( app.voyageM1 ) {
						app.voyageM1.stations.anchorDown = false;
						app.voyageM1.stations.sail = 1.0;
						// Bring 3 Ghost Ships into dramatic broadside range so their 3D spectral hulls are crystal clear!
						const gf = app.voyageM1.ghostFleet?.ships || [];
						for ( let i = 0; i < Math.min( 3, gf.length ); i ++ ) {
							gf[ i ].x = b.position.x + 52 + i * 24;
							gf[ i ].z = b.position.z + 18 + i * 32;
							gf[ i ].model.position.set( gf[ i ].x, 0, gf[ i ].z );
							gf[ i ].model.visible = true;
						}
					}
				} );
				// Fire broadside cannon volleys every 3.2s!
				const shotIdx = Math.floor( ( t - 22 ) / 3.0 );
				this._once( `act2:cannon:${ shotIdx }`, () => {
					const v = app.voyageM1;
					if ( !v ) return;
					const muzzle = b.toWorld( new Vector3( 1.9, 1.45, 0.5 ), new Vector3() );
					const dir = b.toWorld( new Vector3( 12, 1.8, 2.5 ), new Vector3() ).sub( muzzle ).normalize();
					v._spawnBall( { x: muzzle.x, y: muzzle.y, z: muzzle.z, vx: dir.x * 54, vy: 5.5, vz: dir.z * 54, source: 'player', ammoType: 'cannonball' } );
					v.cannonRecoil = v.cannonRecoil || {};
					v.cannonRecoil.cannon_starboard = 0.48;
					app.audio?.thunder?.( 0.4 );
				} );
				const shipP = b.position;
				const u = smooth( ( t - 22 ) / 16 );
				this._setDroneCam(
					shipP.x - 16 + u * 6,
					shipP.y + 6.8,
					shipP.z - 18 + u * 14,
					shipP.x + 36, shipP.y + 2.6, shipP.z + 16,
				);
			}
		} else if ( id === 3 ) {
			// Act 3: Whale + Armory F3 + Great White Shark ('charge') + Ancient Sea Turtle ('vortex')
			app.settings.timeOfDay = 11.2;
			const b = app.boatCtl;
			if ( t < 10 ) {
				this._once( 'act3:whale', () => {
					b.position.set( 260, 0, 420 );
					b.velocity.set( 0, 0, 2.5 );
					if ( app.whale?.group ) {
						app.whale.group.position.set( 286, -0.6, 448 );
						app.whale.group.visible = true;
					}
				} );
				if ( t > 5.2 && t < 8.6 ) this._once( 'act3:armoryOpen', () => app.hunt?.open?.() );
				else if ( t >= 8.6 ) this._once( 'act3:armoryClose', () => app.hunt?.close?.() );
				this._setDroneCam( b.position.x - 10, 7.2, b.position.z - 12, b.position.x + 24, 0.5, b.position.z + 26 );
			} else if ( t < 21 ) {
				const shark = app.hunt?.bosses?.get( 'shark' );
				this._once( 'act3:sharkTp', () => {
					app.hunt?.close?.();
					app.hunt?.teleportToBoss?.( 'shark' );
				} );
				if ( shark ) {
					shark.root.visible = true;
					shark.brain.x = b.position.x + 24 - ( t - 10 ) * 1.1;
					shark.brain.z = b.position.z + 26 - ( t - 10 ) * 1.2;
					shark.brain.y = -0.75;
					shark.brain.heading = Math.atan2( b.position.x - shark.brain.x, b.position.z - shark.brain.z );
					shark.pos.set( shark.brain.x, shark.brain.y, shark.brain.z );
				}
				if ( t > 12.2 ) this._once( 'act3:sharkAtk', () => app.hunt?.previewBossAttack?.( 'shark', 'charge' ) );
				if ( t > 16.5 ) this._once( 'act3:sharkAtk2', () => app.hunt?.previewBossAttack?.( 'shark', 'charge' ) );
				this._setDroneCam( b.position.x - 9, 6.4, b.position.z - 8, b.position.x + 16, -0.2, b.position.z + 18 );
			} else {
				const turtle = app.hunt?.bosses?.get( 'turtle' );
				this._once( 'act3:turtleTp', () => app.hunt?.teleportToBoss?.( 'turtle' ) );
				if ( turtle ) {
					turtle.root.visible = true;
					turtle.brain.x = b.position.x + 28;
					turtle.brain.z = b.position.z + 30;
					turtle.brain.y = -0.9;
					turtle.pos.set( turtle.brain.x, turtle.brain.y, turtle.brain.z );
				}
				if ( t > 23.0 ) this._once( 'act3:turtleVortex', () => app.hunt?.previewBossAttack?.( 'turtle', 'vortex' ) );
				const a = ( t - 21 ) * 0.18;
				this._setDroneCam( b.position.x - 10 + Math.sin( a ) * 6, 8.5, b.position.z - 10, b.position.x + 26, 0.2, b.position.z + 28 );
			}
		} else if ( id === 4 ) {
			// Act 4: Giant Squid Kraken ('grapple' + 'ink') & Three-Headed Leviathan ('triple_bite' + 'maelstrom')
			app.settings.timeOfDay = 11.5;
			const b = app.boatCtl;
			if ( t < 20 ) {
				const squid = app.hunt?.bosses?.get( 'squid' );
				this._once( 'act4:squidTp', () => app.hunt?.teleportToBoss?.( 'squid' ) );
				if ( squid ) {
					squid.root.visible = true;
					squid.brain.x = b.position.x + 32;
					squid.brain.z = b.position.z + 34;
					squid.brain.y = -0.8;
					squid.brain.heading = Math.atan2( b.position.x - squid.brain.x, b.position.z - squid.brain.z );
					squid.pos.set( squid.brain.x, squid.brain.y, squid.brain.z );
				}
				if ( t > 2.2 ) this._once( 'act4:squidGrapple', () => app.hunt?.previewBossAttack?.( 'squid', 'grapple' ) );
				if ( t > 10.5 ) this._once( 'act4:squidInk', () => {
					app.hunt?.previewBossAttack?.( 'squid', 'ink' );
					if ( app.hunt?.ink ) setTimeout( () => { if ( app.hunt?.ink ) app.hunt.ink.hidden = true; }, 2400 );
				} );
				if ( t > 6.5 ) this._once( 'act4:fireKraken', () => {
					if ( squid && app.voyageM1 ) {
						const m = b.position.clone().add( new Vector3( 0, 3, 0 ) );
						const d = squid.pos.clone().sub( m ).normalize();
						app.voyageM1._spawnBall( { x: m.x, y: m.y, z: m.z, vx: d.x * 55, vy: 4.5, vz: d.z * 55, source: 'player', ammoType: 'cannonball' } );
					}
				} );
				const a = ( t / 20 ) * 0.75;
				this._setDroneCam( b.position.x - 8 + Math.sin( a ) * 12, 8.2, b.position.z - 6 + Math.cos( a ) * 4, b.position.x + 30, 2.5, b.position.z + 32 );
			} else {
				const lev = app.hunt?.bosses?.get( 'leviathan' );
				this._once( 'act4:levTp', () => {
					if ( app.hunt?.ink ) app.hunt.ink.hidden = true;
					app.hunt?.teleportToBoss?.( 'leviathan' );
				} );
				if ( lev ) {
					lev.root.visible = true;
					lev.brain.x = b.position.x + 44;
					lev.brain.z = b.position.z + 46;
					lev.brain.y = -1.1;
					lev.brain.heading = Math.atan2( b.position.x - lev.brain.x, b.position.z - lev.brain.z );
					lev.pos.set( lev.brain.x, lev.brain.y, lev.brain.z );
				}
				if ( t > 22.5 ) this._once( 'act4:levBite', () => app.hunt?.previewBossAttack?.( 'leviathan', 'triple_bite' ) );
				if ( t > 30.5 ) this._once( 'act4:levTsunami', () => app.hunt?.previewBossAttack?.( 'leviathan', 'maelstrom' ) );
				const u = smooth( ( t - 20 ) / 20 );
				this._setDroneCam( b.position.x - 10 + u * 12, lerp( 9.5, 13.5, u ), b.position.z - 8 + u * 8, b.position.x + 42, 4.0, b.position.z + 44 );
			}
		} else if ( id === 5 ) {
			// Act 5: Deep-Sea Demon Whale Submarine Battle vs Colossal Abyssal Leviathan Sea-God!
			const abyss = app.hunt?.abyss;
			this._once( 'act5:enterAbyss', () => {
				if ( abyss && !abyss.active && !this._abyssEntering ) {
					this._abyssEntering = true;
					abyss.enter().finally( () => { this._abyssEntering = false; } );
				}
			} );
			if ( abyss?.active ) {
				if ( t < 11 ) {
					// First-person submarine interior bridge & pressure gauges!
					abyss.setCabin?.( true );
					abyss.cameraMode = 'interior';
					if ( abyss.interior?.p ) {
						abyss.interior.p.yaw = Math.sin( t * 0.45 ) * 0.55;
					}
				} else {
					// Exterior Deep-Sea Submarine vs Colossal Leviathan Boss Battle!
					this._once( 'act5:chaseMode', () => {
						abyss.setCabin?.( false );
						abyss.cameraMode = 'chase';
						abyss.bossLock = true;
						abyss.lampsOn = true;
					} );
					abyss.bossLock = true;
					abyss.throttleHold = 0.65;
					// Keep Colossal Sea-God Leviathan dramatically lit in the submarine's 64,000-lumen spotlight!
					const fwdX = Math.sin( abyss.yaw ), fwdZ = Math.cos( abyss.yaw );
					const sway = Math.sin( t * 0.55 ) * 16;
					abyss.godPos.set(
						abyss.pos.x + fwdX * 74 - fwdZ * sway,
						abyss.pos.y - 4 + Math.sin( t * 0.7 ) * 5,
						abyss.pos.z + fwdZ * 74 + fwdX * sway,
					);
					abyss.godYaw = Math.atan2( abyss.pos.x - abyss.godPos.x, abyss.pos.z - abyss.godPos.z );
					if ( abyss.god ) {
						abyss.god.visible = true;
						abyss.god.position.copy( abyss.godPos );
					}
					// Automated Torpedo, Rail Harpoon, Depth Charge, Boss Hydro-Jet Attack & Counter-Sonar Intercept!
					if ( t > 13.5 ) this._once( 'act5:torp1', () => { abyss.fireCooldown = 0; abyss.fire?.(); } );
					if ( t > 17.5 ) this._once( 'act5:harp1', () => { abyss.harpoonCooldown = 0; abyss.fireHarpoon?.(); } );
					if ( t > 22.0 ) this._once( 'act5:depth1', () => { abyss.chargeCooldown = 0; abyss.dropDepthCharge?.(); abyss.fireCooldown = 0; abyss.fire?.(); } );
					if ( t > 27.5 ) this._once( 'act5:bossJet', () => { abyss.launchWaterJet?.( 2 ); abyss.launchWaterJet?.( 3 ); } );
					if ( t > 29.2 ) this._once( 'act5:counterPulse', () => { abyss.counterPulseCooldown = 0; abyss.counterPulse?.(); } );
					if ( t > 34.5 ) this._once( 'act5:torp2', () => { abyss.fireCooldown = 0; abyss.fire?.(); abyss.harpoonCooldown = 0; abyss.fireHarpoon?.(); } );
				}
				if ( t > 42.5 ) {
					this._once( 'act5:exitAbyss', () => {
						abyss.exit();
						app.boatCtl.position.copy( WORLD.boatDock.position );
						app.boatCtl.velocity.set( 0, 0, 0 );
						app.boatCtl.moored = true;
					} );
				}
			}
		} else if ( id === 6 ) {
			// Act 6: Land Wildlife Montage (Deer, Fox, Boar, Wolf, Pteranodon, Manta Ray, Expedition Captain) -> Bear Claw Attack -> 12m T-Rex Jaw Bite Duel!
			app.settings.timeOfDay = 10.4;
			if ( t < 13 ) {
				if ( t < 4.5 ) {
					// Deer, Fox, Boar grazing/trotting together on emerald meadow
					const a0 = la?.animals?.[ 0 ];
					if ( a0 ) {
						const ay = td.heightAt( a0.x, a0.z );
						this._setDroneCam( a0.x + 3.6, ay + 1.5, a0.z + 3.6, a0.x, ay + 0.8, a0.z );
					}
				} else if ( t < 9.0 ) {
					// Expedition Guild Hall & Expedition Captain + soaring Pteranodon overhead
					const cap = la?.artistSites?.captain;
					if ( cap ) {
						this._setDroneCam( cap.p.x - 3.2, cap.p.y + 1.65, cap.p.z + 3.2, cap.p.x, cap.p.y + 1.1, cap.p.z );
					} else {
						const hy = td.heightAt( 175, -187 );
						this._setDroneCam( 171, hy + 2.2, -183, 190, hy + 3.0, -190 );
					}
				} else {
					// Wolf pack / Pteranodon canyon flyover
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
			} else if ( t < 24 ) {
				// Moss Brown Bear Close Encounter & Stand-Angry Swipe Attack!
				const bear = la?.enemies?.find( e => e.type === 'bear' );
				this._once( 'act6:bear', () => {
					if ( bear ) {
						bear.dead = false;
						bear.hp = bear.maxHp;
						bear.x = BEAR_HOME.x;
						bear.z = BEAR_HOME.z;
						bear.alert = 8;
					}
					this._placePlayerWalk( BEAR_HOME.x, BEAR_HOME.z + 3.1, BEAR_HOME.x, BEAR_HOME.z, -0.05 );
					la?.selectWeapon?.( 'cutlass' );
				} );
				if ( bear ) {
					this._placePlayerWalk( bear.x + Math.sin( t * 0.6 ) * 1.4, bear.z + 2.55, bear.x, bear.z, -0.06 );
				}
				if ( t > 16.5 ) this._once( 'act6:bearSwing', () => { la.hp = 100; la.stamina = 100; la?._swing?.( false ); } );
				if ( t > 20.5 ) this._once( 'act6:bearHeavy', () => { la.hp = 100; la.stamina = 100; la?._swing?.( true ); } );
			} else {
				// 12-Meter Tyrannosaurus Rex Duel & Authored Jaw Bite Attack in Fossil Valley!
				const rex = la?.rex;
				this._once( 'act6:rex', () => {
					if ( rex?.e ) {
						rex.e.dead = false;
						rex.e.hp = REX.hp;
						rex.e.x = REX.home.x;
						rex.e.z = REX.home.z;
						rex.e.alert = 10;
					}
					this._placePlayerWalk( REX.home.x, REX.home.z + 7.2, REX.home.x, REX.home.z, 0.08 );
					la?.selectWeapon?.( 'polearm' );
				} );
				if ( rex?.e ) {
					la.hp = 100;
					la.stamina = 100;
					const d = lerp( 7.5, 4.9, smooth( ( t - 24 ) / 10 ) );
					const ang = ( t - 24 ) * 0.22;
					this._placePlayerWalk( rex.e.x + Math.sin( ang ) * d, rex.e.z + Math.cos( ang ) * d, rex.e.x, rex.e.z, 0.10 );
					if ( t > 31.0 ) this._once( 'act6:rexHit', () => la?._swing?.( true ) );
				}
			}
		} else if ( id === 7 ) {
			// Act 7: 27m Optical Lighthouse Mirrors & Warden Shockwave Boss -> Tidal Night Wraith/Hound/Crab/Skeleton Stealth FOV Cone!
			if ( t < 13 ) {
				app.settings.timeOfDay = 17.8;
				this._once( 'act7:lighthouse', () => {
					if ( la ) {
						la.progress.stage = 3;
						la.progress.mirrors = [ 2, 1, 3 ];
						la._syncQuestVisuals?.();
						const warden = la.enemies.find( e => e.type === 'warden' );
						if ( warden ) {
							warden.dead = false;
							warden.hp = warden.maxHp;
							warden.x = -143;
							warden.z = -271;
							warden.alert = 8;
							warden.model.group.visible = true;
						}
					}
				} );
				const warden = la?.enemies?.find( e => e.type === 'warden' );
				if ( t < 5.5 ) {
					const ly = td.heightAt( -140, -260 );
					this._setDroneCam( -122, ly + 12, -240, -140, ly + 11, -260 );
				} else if ( warden ) {
					la.hp = 100;
					this._placePlayerWalk( warden.x + 2.2, warden.z + 4.4, warden.x, warden.z, 0.06 );
					if ( t > 8.5 ) this._once( 'act7:wardenSwing', () => { la?.selectWeapon?.( 'cutlass' ); la?._swing?.( false ); } );
				}
			} else {
				// Tidal Night: Flashlight Wraith + Hound + Coastal Carapace Crab + Skeleton Rear-Blindspot Stealth & Smooth Inertial Turn!
				app.settings.timeOfDay = 21.4;
				this._once( 'act7:nightSquad', () => {
					if ( app.localLights?.flashlight ) app.localLights.flashlight.on = true;
					la?.selectWeapon?.( 'cutlass' );
					let sk = la?.enemies?.find( e => e.id === 'demo-stealth-skeleton' );
					if ( !sk && la ) sk = la._addEnemy( 'demo-stealth-skeleton', 'skeleton', 74, -84, {} );
					if ( sk ) {
						sk.dead = false; sk.hp = sk.maxHp;
						sk.x = 74; sk.z = -84; sk.yaw = Math.PI; sk.yawRate = 0; sk.alert = 0; sk.state = 'idle';
					}
					const wr = la?.enemies?.find( e => e.type === 'wraith' );
					if ( wr ) { wr.dead = false; wr.x = 70.5; wr.z = -87.5; wr.model.group.visible = true; }
					const cr = la?.enemies?.find( e => e.type === 'crab' );
					if ( cr ) { cr.dead = false; cr.x = 77.5; cr.z = -86.8; cr.model.group.visible = true; }
				} );
				const sk = la?.enemies?.find( e => e.id === 'demo-stealth-skeleton' );
				if ( sk ) {
					// Sneak smoothly behind Skeleton's rear blindspot (-Z -> +Z) from 8.5m down to 2.6m so he hears footsteps at ~t=23s and turns smoothly!
					const d = lerp( 8.2, 2.4, smooth( ( t - 13 ) / 12 ) );
					this._placePlayerWalk( sk.x, sk.z + d, sk.x, sk.z, -0.05 );
					if ( t > 26.5 ) this._once( 'act7:backstab', () => la?._swing?.( true ) );
				}
			}
		} else if ( id === 8 ) {
			// Act 8: Sunken Cave Pirate Camp, Empty-Hand -> 3D Cutlass -> 3D Spear, Captain Barbarossa Phase 1 & Phase 2 Guards + Golden Plunder Chest!
			app.settings.timeOfDay = 11.0;
			if ( app.localLights?.flashlight ) app.localLights.flashlight.on = false;
			if ( t < 9 ) {
				this._once( 'act8:camp', () => {
					la?.sheathe?.( true );
					la.progress.corsairDefeated = false;
					let cor = la.enemies.find( e => e.type === 'corsair' );
					if ( !cor ) cor = la._addEnemy( 'island-corsair', 'corsair', CORSAIR.arena.x, CORSAIR.arena.z, { persistent: true } );
					cor.dead = false; cor.hp = cor.maxHp; cor.x = CORSAIR.arena.x; cor.z = CORSAIR.arena.z; cor.summonedGuards = false;
					this._placePlayerWalk( 390, -450, 390, -464, -0.04 );
				} );
				const zWalk = lerp( -449, -462, smooth( t / 9 ) );
				this._placePlayerWalk( 390, zWalk, 390, -475, -0.04 );
				if ( t > 3.0 ) this._once( 'act8:draw1', () => la?.selectWeapon?.( 'cutlass' ) );
				if ( t > 6.0 ) this._once( 'act8:draw2', () => la?.selectWeapon?.( 'polearm' ) );
			} else if ( t < 27 ) {
				const cor = la?.enemies?.find( e => e.type === 'corsair' );
				this._once( 'act8:duelStart', () => {
					la?.selectWeapon?.( 'cutlass' );
					if ( cor ) { cor.alert = 10; }
				} );
				if ( cor && !cor.dead ) {
					la.hp = 100; la.stamina = 100;
					const ang = ( t - 9 ) * 0.35;
					this._placePlayerWalk( cor.x + Math.sin( ang ) * 2.55, cor.z + Math.cos( ang ) * 2.55, cor.x, cor.z, -0.05 );
					if ( t > 12.0 ) this._once( 'act8:hit1', () => la?._swing?.( false ) );
					if ( t > 15.5 ) this._once( 'act8:phase2', () => {
						cor.hp = Math.min( cor.hp, Math.floor( cor.maxHp * 0.36 ) ); // Triggers Phase-2 outer corridor Skeleton Guards!
						la?._swing?.( true );
					} );
					if ( t > 20.0 ) this._once( 'act8:guardBlock', () => { app.input.rightDown = true; la.guardPressedAt = la.time; } );
					if ( t > 22.2 ) this._once( 'act8:guardRelease', () => { app.input.rightDown = false; la?._swing?.( true ); } );
					if ( t > 25.2 ) this._once( 'act8:finishBoss', () => {
						cor.hp = 10;
						la.attackCooldown = 0;
						la?._swing?.( true );
						if ( !cor.dead ) { cor.hp = 0; cor.dead = true; la._defeated( cor ); }
					} );
				}
			} else {
				// Open Captain Barbarossa's 3D Golden Plunder Chest!
				this._once( 'act8:faceChest', () => {
					app.input.rightDown = false;
					if ( la?.corsairChest ) {
						la.corsairChest.opened = false;
						if ( la.corsairChest.lid ) la.corsairChest.lid.rotation.z = 0;
						const cp = la.corsairChest.pos;
						this._placePlayerWalk( cp.x - 1.7, cp.z + 1.7, cp.x, cp.z, -0.18 );
					}
				} );
				if ( t > 29.2 ) this._once( 'act8:openChest', () => {
					if ( la?.corsairChest ) {
						la.sheathe?.( true );
						la.corsairChest.opened = true;
						if ( la.corsairChest.lid ) la.corsairChest.lid.rotation.z = 1.02;
						la._message( '✦ 开启荒潮船长秘宝箱！获得 120 金币，生命与体力已完全恢复！', 5 );
					}
				} );
			}
		} else if ( id === 9 ) {
			// Act 9: Mine Shaft Lift + West Crystal Lake Emerald Serpent Attack + Cave Raptor Lurker Ambush Attack!
			app.settings.timeOfDay = 20.8;
			if ( t < 12 ) {
				const ug = la?.undergroundV85;
				this._once( 'act9:serpent', () => {
					const w = app.game?.state;
					if ( w ) {
						for ( const r of [ 'relic1', 'relic2', 'relic3' ] ) collectDeposit( w, r );
						const gi = w.underground?.collected?.indexOf( 'guardian' );
						if ( gi >= 0 ) w.underground.collected.splice( gi, 1 );
					}
					if ( ug?.guard ) {
						ug.guard.hp = ug.guard.maxHp;
						ug.guard.g.visible = true;
						ug.guard.alert = 8;
					}
					la?.selectWeapon?.( 'polearm' );
				} );
				if ( t < 4.2 ) {
					// Show Mine Shaft Lift & subterranean cavern vista
					const lift = la?.expeditionCave?.lift;
					if ( lift ) {
						this._placePlayerWalk( lift.upper.x + 2.8, lift.upper.z + 2.8, lift.upper.x, lift.upper.z, -0.12 );
					}
				} else if ( ug?.guard ) {
					la.hp = 100;
					this._placePlayerWalk( GUARDIAN.x - 2.6, GUARDIAN.z - 2.6, GUARDIAN.x, GUARDIAN.z, -0.08 );
					if ( t > 8.5 ) this._once( 'act9:serpHit', () => la?._swing?.( true ) );
				}
			} else {
				// West Cave Nest: Cave Raptor Lurker Boss with Orange Directional Telegraph Sector!
				this._once( 'act9:lurker', () => {
					const rec = app.game?.state?.rewardReceipts;
					if ( rec ) {
						if ( !rec.includes( LURKER.prerequisite ) ) rec.push( LURKER.prerequisite );
						const li = rec.indexOf( LURKER.receipt );
						if ( li >= 0 ) rec.splice( li, 1 );
					}
					if ( la?.lurker ) {
						la.lurker.dead = false;
						la.lurker.hp = LURKER.hp;
						la.lurker.alert = 8;
					}
					la?.selectWeapon?.( 'cutlass' );
				} );
				la.hp = 100;
				const sway = Math.sin( ( t - 12 ) * 0.5 ) * 1.1;
				this._placePlayerWalk( LURKER.x + sway, LURKER.z + 3.2, LURKER.x, LURKER.z, -0.10 );
				if ( t > 18.5 ) this._once( 'act9:lurkHit', () => la?._swing?.( true ) );
			}
		} else if ( id === 10 ) {
			// Act 10: Deep Underground Kingdom 3 Halls (Spiders/Matriarch -> Elixir -> Scorpions/King -> Throne Blessing + Spear Sentinels & 4.7m Abyssal Titan) -> Sunrise Finale!
			const realm = la?.deepRealmV86;
			if ( t < 28 && realm ) {
				this._once( 'act10:enterRealm', () => {
					la.battleTimer = 0; la.hp = 100; la.stamina = 100;
					this._placePlayerWalk( 350, -585.5, 350, -586, 0 );
					realm.transition( true );
					la?.selectWeapon?.( 'cutlass' );
				} );
				la.hp = 100; la.stamina = 100;
				const placeInRealm = ( xOff, d, lookX, lookD, pitch = -0.05 ) => {
					const py = realmProfile( d ).y;
					this._placePlayerWalk( REALM.x + xOff, REALM.z - d, REALM.x + lookX, REALM.z - lookD, pitch, py );
				};
				if ( t < 9 ) {
					// Hall 1: WGSL Crystal Vein Cavern, 3D Stone Arch, Shadow Spiders & Spider Matriarch
					const d = lerp( 8.5, 19.5, smooth( t / 9 ) );
					placeInRealm( Math.sin( t * 0.5 ) * 1.2, d, 0, 23.5, -0.05 );
					if ( t > 5.5 ) this._once( 'act10:h1Hit', () => la?._swing?.( true ) );
				} else if ( t < 18 ) {
					// Ramp Elixir Shrine Drink (9..12s) -> Hall 2: Crystal Scorpions & Scorpion King (12..18s)
					if ( t < 12 ) {
						placeInRealm( -0.8, 33.8, -2.3, 35.5, -0.10 );
						this._once( 'act10:elixir', () => {
							if ( realm.elixirs?.[ 0 ] ) realm.elixirs[ 0 ].usedAt = realm.time;
							la._message( '✦ 饮下深渊灵药：生命恢复 +65，体力已回满！', 3.5 );
						} );
					} else {
						const d = lerp( 47, 60.5, smooth( ( t - 12 ) / 6 ) );
						placeInRealm( Math.cos( t * 0.6 ) * 1.4, d, 0, 64, -0.05 );
						if ( t > 15.5 ) this._once( 'act10:h2Hit', () => { la?.selectWeapon?.( 'polearm' ); la?._swing?.( true ); } );
					}
				} else {
					// Hall 3: Royal Throne Blessing + Skeleton Spear Sentinels & 4.7m Winged Abyssal Rock King + Golden Boss Chest!
					if ( t < 21.5 ) {
						placeInRealm( 0, 125.8, 0, 129, -0.06 );
						this._once( 'act10:throne', () => {
							realm.blessingTimer = 180;
							la._message( '✦ 古王战意觉醒：180秒内深渊近战伤害提升 25%！', 4 );
						} );
					} else {
						placeInRealm( Math.sin( t * 0.5 ) * 2.0, 113.5, 0, 120, 0.04 );
						if ( t > 24.0 ) this._once( 'act10:h3Hit', () => {
							la?._swing?.( true );
							if ( realm.chests?.[ 2 ]?.lid ) realm.chests[ 2 ].lid.rotation.z = 1.02;
						} );
					}
				}
			} else {
				// 28..34s: Grand Golden Sunrise Aerial Finale over the 22m 3D Dutch Ship & Tidewater Harbor!
				this._once( 'act10:sunrise', () => {
					if ( realm?.active ) realm.detach();
					la?.sheathe?.( true );
					app.boatCtl.position.copy( WORLD.boatDock.position );
					app.boatCtl.moored = true;
				} );
				const u = smooth( ( t - 28 ) / 6 );
				app.settings.timeOfDay = lerp( 6.35, 7.15, u );
				const shipP = app.boatCtl.position;
				this._setDroneCam(
					shipP.x - lerp( 18, 42, u ),
					lerp( 8, 22, u ),
					shipP.z - lerp( 16, 36, u ),
					shipP.x + 6, 4.0, shipP.z + 4,
				);
			}
		}
	}

	_updateHUDAndPrompter( act, localT ) {
		const fmt = s => `${ String( Math.floor( s / 60 ) ).padStart( 2, '0' ) }:${ String( Math.floor( s % 60 ) ).padStart( 2, '0' ) }`;
		const bar = this.dock?.querySelector( '[data-demo-bar]' );
		if ( bar ) bar.style.width = `${ clamp( ( this.elapsed / TOTAL_DEMO_SECONDS ) * 100, 0, 100 ).toFixed( 1 ) }%`;
		const clk = this.dock?.querySelector( '[data-demo-clock]' );
		if ( clk ) clk.textContent = `${ fmt( this.elapsed ) } / ${ fmt( TOTAL_DEMO_SECONDS ) }`;

		// Find active & next spoken sentence in act.lines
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

	// Runs synchronously right after GPU.submit() while the WebGPU swapchain frame is fresh!
	afterSubmit() {
		if ( !this.recording || !this._compCtx || !this._compCanvas || this.paused ) return;
		const src = this.app.engine?.canvas;
		if ( !src || !src.width || !src.height ) return;

		const ctx = this._compCtx;
		const w = this._compCanvas.width;
		const h = this._compCanvas.height;
		ctx.drawImage( src, 0, 0, w, h );

		// Broadcast-clean top-left tech pill & bottom-left chapter card burned into exported video (NO teleprompter!)
		const act = DEFENSE_DEMO_ACTS.find( a => this.elapsed >= a.start && this.elapsed < a.end ) || DEFENSE_DEMO_ACTS[ DEFENSE_DEMO_ACTS.length - 1 ];
		const scale = w / 1280;

		// Top-left WebGPU badge
		ctx.save();
		ctx.fillStyle = 'rgba(6, 20, 30, 0.76)';
		ctx.strokeStyle = 'rgba(89, 227, 207, 0.65)';
		ctx.lineWidth = 1.2 * scale;
		const pillW = 290 * scale, pillH = 30 * scale, px = 20 * scale, py = 18 * scale;
		ctx.beginPath();
		ctx.roundRect( px, py, pillW, pillH, 15 * scale );
		ctx.fill();
		ctx.stroke();
		ctx.fillStyle = '#7ef2df';
		ctx.font = `600 ${ Math.round( 12.5 * scale ) }px "Microsoft YaHei", system-ui, sans-serif`;
		const fps = Math.round( this.app.fps || 60 );
		ctx.fillText( `STORMWAKE · WebGPU 实时渲染 · ${ fps } FPS`, px + 14 * scale, py + 19.5 * scale );

		// Bottom-left Chapter Lower-Third Banner
		const cardW = 540 * scale, cardH = 56 * scale, cx = 20 * scale, cy = h - cardH - 20 * scale;
		ctx.fillStyle = 'rgba(5, 17, 27, 0.80)';
		ctx.beginPath();
		ctx.roundRect( cx, cy, cardW, cardH, 10 * scale );
		ctx.fill();
		ctx.stroke();

		ctx.fillStyle = '#4ad8c5';
		ctx.fillRect( cx, cy + 8 * scale, 4 * scale, cardH - 16 * scale );

		ctx.fillStyle = '#ffffff';
		ctx.font = `700 ${ Math.round( 15 * scale ) }px "Microsoft YaHei", system-ui, sans-serif`;
		ctx.fillText( act.title, cx + 14 * scale, cy + 24 * scale );

		ctx.fillStyle = '#a8dcd4';
		ctx.font = `500 ${ Math.round( 11.5 * scale ) }px "Microsoft YaHei", system-ui, sans-serif`;
		ctx.fillText( act.subtitle, cx + 14 * scale, cy + 44 * scale );
		ctx.restore();
	}
}

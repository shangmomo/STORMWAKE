// Declarative definitions for all 7 STORMWAKE voyages.
// Replaces the monolithic 99 KB VoyageM1.js with clean, testable quest data.

export const VOYAGE_QUESTS = [
	{
		id: 'gold_moss',
		zh: '金潮 · 灰苔藏宝',
		en: 'Gold Tide · Moss Treasure',
		descZh: '驶向西南方的灰苔礁屿，沿绿色石碑挖掘古代海盗宝箱并带回港湾。',
		descEn: 'Sail southwest to Moss Islet, unearth the buried chest by the green monolith and return to harbour.',
		reward: 140,
		rep: 1,
		stages: [
			{
				type: 'interact',
				x: - 420, z: 420, radius: 14,
				zh: '航行至灰苔礁屿 (-420, 420) 并挖掘藏宝箱',
				en: 'Sail to Moss Islet (-420, 420) and dig up the chest',
				actionZh: '挖掘灰苔宝箱', actionEn: 'dig up treasure chest',
				prop: 'chest',
			},
			{
				type: 'interact',
				x: 58.5, z: - 58, radius: 6,
				zh: '返航并向港湾航程告示牌交付宝箱',
				en: 'Return to harbour and deliver the chest at the Voyage Board',
				actionZh: '交付灰苔宝箱', actionEn: 'turn in treasure chest',
				prop: 'board',
			},
		],
	},
	{
		id: 'harbor_trade',
		zh: '港湾商运 · 补给快航',
		en: 'Harbor Trade · Supply Run',
		descZh: '在码头装运补给木箱，送往东南部海域的海上贸易浮标。',
		descEn: 'Load supply crates at the pier and deliver them to the southeast offshore trade buoy.',
		reward: 150,
		rep: 1,
		stages: [
			{
				type: 'interact',
				x: 55, z: 24, radius: 6,
				zh: '前往码头中段 (55, 24) 装载商运补给箱',
				en: 'Pick up supply crates on the harbour pier (55, 24)',
				actionZh: '装载商运货物', actionEn: 'load trade cargo',
				prop: 'cargo',
			},
			{
				type: 'reach',
				x: 190, z: 265, radius: 22,
				zh: '扬帆驶至海上贸易浮标 (190, 265) 完成交货',
				en: 'Sail to the offshore trade buoy (190, 265) to deliver cargo',
				prop: 'buoy',
			},
		],
	},
	{
		id: 'cartographer',
		zh: '制图师礁屿 · 勘测海图',
		en: 'Cartographer Islet · Sea Survey',
		descZh: '登临制图师礁屿，测定两处礁石勘测点，完善远海海图。',
		descEn: 'Land on Cartographer Islet and survey two cairn markers to chart the outer sea.',
		reward: 180,
		rep: 1,
		stages: [
			{
				type: 'interact',
				x: - 445, z: 410, radius: 12,
				zh: '勘测礁屿北侧石堆 (-445, 410)',
				en: 'Survey the northern cairn (-445, 410)',
				actionZh: '测绘北石堆', actionEn: 'survey north cairn',
				prop: 'cairn',
			},
			{
				type: 'interact',
				x: - 408, z: 448, radius: 12,
				zh: '勘测礁屿南侧石堆 (-408, 448)',
				en: 'Survey the southern cairn (-408, 448)',
				actionZh: '测绘南石堆', actionEn: 'survey south cairn',
				prop: 'cairn',
			},
		],
	},
	{
		id: 'ghost_lantern',
		zh: '幽灵提灯 · 迷雾寻光',
		en: 'Ghost Lantern · Spectral Flame',
		descZh: '东南暗礁常有翠绿鬼火徘徊，靠近并收缴幽灵提灯，小心幽灵战舰！',
		descEn: 'Emerald ghost fire drifts over the southeast reef. Claim the spectral lantern and beware the ghost ship.',
		reward: 220,
		rep: 2,
		stages: [
			{
				type: 'reach',
				x: 245, z: 385, radius: 24,
				zh: '航行至幽灵海域 (245, 385) 收取幽灵提灯',
				en: 'Sail to the spectral waters (245, 385) to claim the Ghost Lantern',
				prop: 'lantern',
			},
		],
	},
	{
		id: 'storm_beacon',
		zh: '风暴信标 · 破浪点火',
		en: 'Storm Beacon · Flame in the Gale',
		descZh: '暴风雨即将席卷东海，驶向风暴礁柱并点燃导航火盆。',
		descEn: 'A gale is rolling in across the eastern sea. Reach the storm spire and ignite the navigation beacon.',
		reward: 240,
		rep: 2,
		weather: 'storm',
		stages: [
			{
				type: 'reach',
				x: 345, z: 185, radius: 24,
				zh: '顶风破浪抵达风暴信标 (345, 185) 点燃火盆',
				en: 'Brave the storm to ignite the Storm Beacon (345, 185)',
				prop: 'beacon',
			},
		],
	},
	{
		id: 'merchant_rescue',
		zh: '商船救援 · 突出重围',
		en: 'Merchant Rescue · Distress Flare',
		descZh: '西侧航道升起红色求救信号弹，速往救援遇险商船并护送脱困。',
		descEn: 'Red distress flares rise to the west. Sail out to assist the stranded merchant vessel.',
		reward: 260,
		rep: 2,
		stages: [
			{
				type: 'reach',
				x: - 275, z: 225, radius: 26,
				zh: '前往西海求救信号处 (-275, 225) 救援商船',
				en: 'Reach the distress flare (-275, 225) to rescue the merchant ship',
				prop: 'flare',
			},
			{
				type: 'reach',
				x: 70, z: 65, radius: 36,
				zh: '护送商船安全返回港湾入口 (70, 65)',
				en: 'Escort the merchant safely back to the harbour mouth (70, 65)',
				prop: 'buoy',
			},
		],
	},
	{
		id: 'deep_echo',
		zh: '深海回响 · 海沟测深',
		en: 'Deep Echo · Trench Resonance',
		descZh: '南方的无底海沟传来低频脉冲，前往外海定位声呐回响源头。',
		descEn: 'Low-frequency pulses echo from the southern trench. Sail offshore to triangulate the abyssal signal.',
		reward: 320,
		rep: 3,
		stages: [
			{
				type: 'reach',
				x: - 540, z: 610, radius: 30,
				zh: '航行至海沟外缘 (-540, 610) 记录深海声呐回响',
				en: 'Sail to the trench rim (-540, 610) to record the deep sonar echo',
				prop: 'echo',
			},
		],
	},
];

export function getQuest( id ) {

	return VOYAGE_QUESTS.find( ( q ) => q.id === id ) || null;

}

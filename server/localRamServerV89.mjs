import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { createGuideMiddleware } from 'file:///d:/3D%E5%BC%80%E5%8F%91/repo/server/guideProxy.js';
import { remuxFaststartMp4 } from 'file:///d:/3D%E5%BC%80%E5%8F%91/repo/server/remuxFaststartMp4.mjs';

const REPO = 'd:/3D开发/repo';
const OUT_DIR = 'd:/3D开发';
const PUBLIC_DIR = path.join(REPO, 'public');
const COMMIT = '1c4f19d';
const memCache = new Map();
const guideHandler = createGuideMiddleware({ apiKey: process.env.DEEPSEEK_API_KEY || '' });

// Large (>15 MB) GLBs go straight to 16-stream parallel HTTP 206 Range download in pure RAM (zero jsDelivr 403 delay!)
const RAW_ONLY_RE = /^models\/(stormwake_v64\/dutch_ship_lower_hold\.glb|stormwake_v50\/captains_quarters_access\.glb|land\/v73\/house\.glb|expedition\/v74\/ptero\.glb|expedition\/v76\/|titans\/(great-white-shark|sea-turtle|kraken|abyssal-hydra|leviathan)\.glb|titans\/external\/|abyss\/external\/)/i;

const MIME = {
	'.html': 'text/html; charset=utf-8',
	'.js': 'application/javascript; charset=utf-8',
	'.mjs': 'application/javascript; charset=utf-8',
	'.css': 'text/css; charset=utf-8',
	'.json': 'application/json; charset=utf-8',
	'.glb': 'model/gltf-binary',
	'.gltf': 'model/gltf+json',
	'.bin': 'application/octet-stream',
	'.png': 'image/png',
	'.jpg': 'image/jpeg',
	'.jpeg': 'image/jpeg',
	'.webp': 'image/webp',
	'.svg': 'image/svg+xml',
	'.mp3': 'audio/mpeg',
	'.ogg': 'audio/ogg',
	'.wav': 'audio/wav',
	'.webm': 'video/webm',
	'.mp4': 'video/mp4',
	'.hdr': 'application/octet-stream',
	'.ktx2': 'application/octet-stream',
};

function transformJS(code) {
	const envShim = `import.meta.env={BASE_URL:'/',DEV:true,PROD:false,MODE:'development'};`;
	const rewritten = code.replace(
		/^\s*import\s+['"]([^'"]+\.css)['"]\s*;?/gm,
		(_m, cssRel) => `{const l=document.createElement('link');l.rel='stylesheet';l.href=new URL(${JSON.stringify(cssRel)},import.meta.url).href;document.head.appendChild(l);}`
	);
	return envShim + rewritten;
}

let activeFetches = 0;
const waitQueue = [];
function acquireSlot() {
	if (activeFetches < 12) { activeFetches++; return Promise.resolve(); }
	return new Promise(r => waitQueue.push(r));
}
function releaseSlot() {
	activeFetches--;
	const next = waitQueue.shift();
	if (next) { activeFetches++; next(); }
}

function isValidPayload(relPath, buf) {
	if (!buf || buf.length === 0) return false;
	if (relPath.toLowerCase().endsWith('.glb')) {
		if (buf.length < 20) return false;
		if (buf.readUInt32LE(0) !== 0x46546C67) return false;
		if (buf.readUInt32LE(8) !== buf.length) return false;
	}
	return true;
}

function gitLocalBlob(relPath) {
	return new Promise(resolve => {
		execFile('git', ['--no-lazy-fetch', 'cat-file', 'blob', `HEAD:public/${relPath}`], { cwd: REPO, encoding: 'buffer', maxBuffer: 95 * 1024 * 1024 }, (err, stdout) => {
			if (!err && isValidPayload(relPath, stdout)) resolve(stdout);
			else resolve(null);
		});
	});
}

function curlFetchOnce(url, relPath, timeoutSec = 38) {
	return new Promise(resolve => {
		execFile('curl.exe', ['-sfL', '--max-time', String(timeoutSec), url], { encoding: 'buffer', maxBuffer: 80 * 1024 * 1024 }, (err, stdout) => {
			if (!err && isValidPayload(relPath, stdout)) resolve(stdout);
			else resolve(null);
		});
	});
}

function curlHeadLength(url) {
	return new Promise(resolve => {
		execFile('curl.exe', ['-sfLI', '--max-time', '25', url], { encoding: 'utf8' }, (err, stdout) => {
			if (err || !stdout) return resolve(0);
			const matches = [...stdout.matchAll(/content-length:\s*(\d+)/gi)];
			const last = matches.at(-1);
			resolve(last ? Number(last[1]) : 0);
		});
	});
}

function curlRangeChunk(url, start, end, timeoutSec = 45) {
	const expected = end - start + 1;
	return new Promise(resolve => {
		execFile('curl.exe', ['-sfL', '--max-time', String(timeoutSec), '-r', `${start}-${end}`, url], { encoding: 'buffer', maxBuffer: expected + 65536 }, (err, stdout) => {
			if (!err && stdout && stdout.length === expected) resolve(stdout);
			else resolve(null);
		});
	});
}

// 16-way parallel HTTP 206 Range download in pure RAM (0 bytes written to local disk!)
async function fetchChunkedRawInRAM(rawUrl, relPath) {
	let total = await curlHeadLength(rawUrl);
	if (!total) total = await curlHeadLength(rawUrl);
	if (!(total > 0)) return null;
	if (total <= 1536 * 1024) {
		return await curlFetchOnce(rawUrl, relPath, 25);
	}
	const CHUNK = 1536 * 1024;
	const specs = [];
	for (let s = 0; s < total; s += CHUNK) {
		specs.push([s, Math.min(total - 1, s + CHUNK - 1)]);
	}
	const out = new Array(specs.length);
	let cursor = 0;
	const workers = Array.from({ length: Math.min(16, specs.length) }, async () => {
		while (cursor < specs.length) {
			const idx = cursor++;
			const [s, e] = specs[idx];
			let part = null;
			for (let attempt = 0; attempt < 4 && !part; attempt++) {
				part = await curlRangeChunk(rawUrl, s, e, 35 + attempt * 15);
			}
			if (!part) throw new Error(`Range chunk ${idx} failed`);
			out[idx] = part;
		}
	});
	try {
		await Promise.all(workers);
		const full = Buffer.concat(out, total);
		return isValidPayload(relPath, full) ? full : null;
	} catch {
		return null;
	}
}

function encodeRelPath(relPath) {
	return relPath.split('/').map(encodeURIComponent).join('/');
}

function fetchSparsePublic(relPath) {
	if (memCache.has(relPath)) return memCache.get(relPath);
	const p = (async () => {
		// Tier 0: Read existing local .git/objects blob in 1ms (0 network, 0 disk writes!)
		const localGitBuf = await gitLocalBlob(relPath);
		if (localGitBuf) return localGitBuf;

		const encoded = encodeRelPath(relPath);
		const rawUrl = `https://raw.githubusercontent.com/shangmomo/STORMWAKE/${COMMIT}/public/${encoded}`;
		if (RAW_ONLY_RE.test(relPath)) {
			return await fetchChunkedRawInRAM(rawUrl, relPath);
		}
		await acquireSlot();
		try {
			const cfUrl = `https://testingcf.jsdelivr.net/gh/shangmomo/STORMWAKE@${COMMIT}/public/${encoded}`;
			const cdnUrl = `https://cdn.jsdelivr.net/gh/shangmomo/STORMWAKE@${COMMIT}/public/${encoded}`;
			let buf = await fetchChunkedRawInRAM(cfUrl, relPath);
			if (!buf) buf = await fetchChunkedRawInRAM(cdnUrl, relPath);
			if (!buf) buf = await curlFetchOnce(cfUrl, relPath, 40);
			if (!buf) buf = await fetchChunkedRawInRAM(rawUrl, relPath);
			return buf;
		} finally {
			releaseSlot();
		}
	})().then(buf => {
		if (!buf) memCache.delete(relPath);
		return buf;
	});
	memCache.set(relPath, p);
	return p;
}

async function handleRequest(req, res) {
	try {
		const rawUrl = req.url || '/';
		const [rawPath, query = ''] = rawUrl.split('?');
		const pathname = decodeURIComponent(rawPath);

		if (req.method === 'POST' && pathname === '/api/put-ram-cache') {
			const qs = new URLSearchParams(query);
			const rel = (qs.get('path') || '').replace(/^\/+/, '');
			const chunks = [];
			req.on('data', c => chunks.push(c));
			req.on('end', () => {
				const full = Buffer.concat(chunks);
				if (rel && isValidPayload(rel, full)) {
					memCache.set(rel, Promise.resolve(full));
					console.log('SEEDED_RAM_CACHE', rel, full.length);
					res.writeHead(200, { 'Content-Type': 'application/json' });
					res.end(JSON.stringify({ ok: true, bytes: full.length }));
				} else {
					res.writeHead(400, { 'Content-Type': 'application/json' });
					res.end(JSON.stringify({ ok: false }));
				}
			});
			return;
		}

		if (req.method === 'POST' && pathname === '/api/save-demo-video') {
			const qs = new URLSearchParams(query);
			const ext = qs.get('ext') === 'mp4' ? 'mp4' : 'webm';
			const tag = (qs.get('tag') || '').replace(/[^a-zA-Z0-9_\u4e00-\u9fa5()-]/g, '');
			const filename = tag
				? `STORMWAKE_${tag}.${ext}`
				: `STORMWAKE_14幕全模型答辩演示视频(含加勒比海盗配乐).${ext}`;
			const dest = path.join(OUT_DIR, filename);
			const chunks = [];
			req.on('data', c => chunks.push(c));
			req.on('end', () => {
				try {
					const full = Buffer.concat(chunks);
					fs.writeFileSync(dest, full);
					if (ext === 'mp4') {
						try { remuxFaststartMp4(dest, dest); } catch (re) { console.warn('Remux warning:', re); }
					}
					console.log('SAVED_DEMO_VIDEO', dest, full.length);
					res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Access-Control-Allow-Origin': '*' });
					res.end(JSON.stringify({ ok: true, path: dest, bytes: full.length }));
				} catch (e) {
					res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
					res.end(JSON.stringify({ ok: false, error: String(e) }));
				}
			});
			return;
		}

		if (pathname === '/api/guide/status') {
			res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
			res.end(JSON.stringify({ configured: !!process.env.DEEPSEEK_API_KEY, model: 'deepseek-flash' }));
			return;
		}
		if (pathname.startsWith('/api/guide')) {
			guideHandler(req, res);
			return;
		}
		if (pathname === '/favicon.ico') {
			res.writeHead(204);
			res.end();
			return;
		}

		// Serve recorded video or dubbing studio from OUT_DIR with full HTTP 206 Range seeking support!
		if (pathname.startsWith('/out/')) {
			const outRel = pathname.slice(5);
			const outFile = path.resolve(OUT_DIR, outRel);
			if (outFile.startsWith(path.resolve(OUT_DIR)) && fs.existsSync(outFile) && fs.statSync(outFile).isFile()) {
				const ext = path.extname(outFile).toLowerCase();
				const stat = fs.statSync(outFile);
				const mime = MIME[ext] || 'application/octet-stream';
				const range = req.headers.range;
				if (range) {
					const m = /^bytes=(\d*)-(\d*)$/.exec(range);
					if (m) {
						const start = m[1] ? parseInt(m[1], 10) : 0;
						const end = m[2] ? Math.min(stat.size - 1, parseInt(m[2], 10)) : stat.size - 1;
						if (start <= end && start < stat.size) {
							res.writeHead(206, {
								'Content-Type': mime,
								'Content-Range': `bytes ${start}-${end}/${stat.size}`,
								'Accept-Ranges': 'bytes',
								'Content-Length': end - start + 1,
								'Cache-Control': 'no-store',
							});
							const rs = fs.createReadStream(outFile, { start, end });
							req.on('close', () => rs.destroy());
							rs.pipe(res);
							return;
						}
					}
				}
				res.writeHead(200, {
					'Content-Type': mime,
					'Accept-Ranges': 'bytes',
					'Content-Length': stat.size,
					'Cache-Control': 'no-store',
				});
				const rs = fs.createReadStream(outFile);
				req.on('close', () => rs.destroy());
				rs.pipe(res);
				return;
			}
		}

		if (pathname === '/' || pathname === '/index.html') {
			const html = fs.readFileSync(path.join(REPO, 'index.html'), 'utf8');
			res.writeHead(200, { 'Content-Type': MIME['.html'], 'Cache-Control': 'no-store' });
			res.end(html);
			return;
		}

		const rel = pathname.replace(/^\/+/, '');
		const repoCandidate = path.resolve(REPO, rel);
		if (repoCandidate.startsWith(path.resolve(REPO)) && fs.existsSync(repoCandidate) && fs.statSync(repoCandidate).isFile()) {
			const ext = path.extname(repoCandidate).toLowerCase();
			if (query.split('&').includes('raw')) {
				const rawText = fs.readFileSync(repoCandidate, 'utf8');
				res.writeHead(200, { 'Content-Type': MIME['.js'], 'Cache-Control': 'no-store' });
				res.end(`export default ${JSON.stringify(rawText)};`);
				return;
			}
			if (ext === '.js' || ext === '.mjs') {
				const body = transformJS(fs.readFileSync(repoCandidate, 'utf8'));
				res.writeHead(200, { 'Content-Type': MIME[ext], 'Cache-Control': 'no-store' });
				res.end(body);
				return;
			}
			const buf = fs.readFileSync(repoCandidate);
			res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream', 'Cache-Control': 'no-store' });
			res.end(buf);
			return;
		}

		const pubCandidate = path.resolve(PUBLIC_DIR, rel);
		if (pubCandidate.startsWith(path.resolve(PUBLIC_DIR)) && fs.existsSync(pubCandidate) && fs.statSync(pubCandidate).isFile()) {
			const ext = path.extname(pubCandidate).toLowerCase();
			const buf = fs.readFileSync(pubCandidate);
			res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream', 'Cache-Control': 'public, max-age=300' });
			res.end(buf);
			return;
		}

		const sparseBuf = await fetchSparsePublic(rel);
		if (sparseBuf) {
			const ext = path.extname(rel).toLowerCase();
			res.writeHead(200, {
				'Content-Type': MIME[ext] || 'application/octet-stream',
				'Content-Length': sparseBuf.length,
				'Cache-Control': 'public, max-age=3600',
			});
			res.end(sparseBuf);
			return;
		}

		res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
		res.end('Not found: ' + pathname);
	} catch (err) {
		res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
		res.end(String(err?.stack || err));
	}
}

const server5179 = http.createServer(handleRequest);
server5179.listen(5179, '127.0.0.1', () => {
	console.log('DEV_SERVER_READY http://127.0.0.1:5179');
});

const server5173 = http.createServer(handleRequest);
server5173.on('error', () => {});
server5173.listen(5173, '127.0.0.1', () => {
	console.log('DEV_SERVER_READY http://127.0.0.1:5173');
});

const PREWARM_LIST = [
	'models/stormwake_v64/dutch_ship_lower_hold.glb',
	'models/stormwake_v50/captains_quarters_access.glb',
	'models/stormwake_v50/captain_sea_chart.glb',
	'models/stormwake_v63/cannon_articulated.glb',
	'models/stormwake_v63/ghost_ship_separated.glb',
	'models/titans/rigged/shark-skeleton.glb',
	'models/titans/rigged/turtle-skeleton.glb',
	'models/titans/rigged/kraken-skeleton.glb',
	'models/titans/rigged/downloaded-hydra-skeleton.glb',
	'models/titans/external/leviathan-monster.glb',
	'models/titans/rigged/sea-god-skeleton.glb',
	'models/abyss/external/nautilus-sdc.glb',
	'models/abyss/deepsea-demon-whale.glb',
	'models/land/trex-v71.glb',
	'models/land/v73/bear.glb',
	'models/land/v73/captain.glb',
	'models/land/v73/house.glb',
	'models/expedition/v74/ptero.glb',
	'models/expedition/v74/wolf.glb',
	'models/expedition/v74/ray.glb',
	'models/underground/spider.glb',
	'models/underground/scorpion.glb',
	'models/underground/spear.glb',
	'models/underground/serpent.glb',
	'models/underground/lurker.glb',
	'models/underground/chest_gold.glb',
];

(async () => {
	let idx = 0;
	const workers = Array.from({ length: 6 }, async () => {
		while (idx < PREWARM_LIST.length) {
			const f = PREWARM_LIST[idx++];
			const b = await fetchSparsePublic(f);
			console.log('WARMED', f, b ? b.length : 'MISS');
		}
	});
	await Promise.all(workers);
	console.log('ALL_WARM_COMPLETE');
})();

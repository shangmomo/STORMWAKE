import fs from 'node:fs';

function box(type, ...payloads) {
	let len = 8;
	for (const p of payloads) len += p.length;
	const out = Buffer.allocUnsafe(len);
	out.writeUInt32BE(len, 0);
	out.write(type, 4, 4, 'ascii');
	let off = 8;
	for (const p of payloads) {
		p.copy(out, off);
		off += p.length;
	}
	return out;
}

function parseChildren(buf, start = 0, end = buf.length) {
	const list = [];
	let p = start;
	while (p + 8 <= end) {
		let sz = buf.readUInt32BE(p);
		const type = buf.toString('ascii', p + 4, p + 8);
		let hdr = 8;
		if (sz === 1) {
			sz = Number(buf.readBigUInt64BE(p + 8));
			hdr = 16;
		} else if (sz === 0) {
			sz = end - p;
		}
		if (sz < hdr || p + sz > end) break;
		list.push({ type, start: p, size: sz, hdr, data: buf.subarray(p + hdr, p + sz), raw: buf.subarray(p, p + sz) });
		p += sz;
	}
	return list;
}

export function remuxFaststartMp4(inputPath, outputPath = inputPath) {
	const src = fs.readFileSync(inputPath);
	const top = parseChildren(src, 0, src.length);
	const moovBox = top.find(b => b.type === 'moov');
	if (!moovBox) throw new Error('No moov box found');

	const moovKids = parseChildren(moovBox.data);
	if (!moovKids.some(b => b.type === 'mvex')) {
		// Already non-fragmented MP4
		if (outputPath !== inputPath) fs.copyFileSync(inputPath, outputPath);
		return { remuxed: false };
	}

	const mvhdBox = moovKids.find(b => b.type === 'mvhd');
	const mvhdVer = mvhdBox.data[0];
	const mvhdTimescale = mvhdVer === 1 ? mvhdBox.data.readUInt32BE(20) : mvhdBox.data.readUInt32BE(12);

	const trexDefaults = new Map();
	const mvexBox = moovKids.find(b => b.type === 'mvex');
	for (const c of parseChildren(mvexBox.data)) {
		if (c.type === 'trex') {
			const trackId = c.data.readUInt32BE(4);
			trexDefaults.set(trackId, {
				dur: c.data.readUInt32BE(12),
				size: c.data.readUInt32BE(16),
				flags: c.data.readUInt32BE(20),
			});
		}
	}

	const tracks = new Map();
	for (const tk of moovKids.filter(b => b.type === 'trak')) {
		const tkKids = parseChildren(tk.data);
		const tkhd = tkKids.find(b => b.type === 'tkhd');
		const tkVer = tkhd.data[0];
		const trackId = tkVer === 1 ? tkhd.data.readUInt32BE(20) : tkhd.data.readUInt32BE(12);
		const mdia = tkKids.find(b => b.type === 'mdia');
		const mdKids = parseChildren(mdia.data);
		const mdhd = mdKids.find(b => b.type === 'mdhd');
		const mdVer = mdhd.data[0];
		const timescale = mdVer === 1 ? mdhd.data.readUInt32BE(20) : mdhd.data.readUInt32BE(12);
		const hdlr = mdKids.find(b => b.type === 'hdlr');
		const handlerType = hdlr.data.toString('ascii', 8, 12); // 'vide' or 'soun'
		const minf = mdKids.find(b => b.type === 'minf');
		const minfKids = parseChildren(minf.data);
		const stbl = minfKids.find(b => b.type === 'stbl');
		const stsd = parseChildren(stbl.data).find(b => b.type === 'stsd');

		tracks.set(trackId, {
			trackId,
			handlerType,
			timescale,
			tkKids,
			mdKids,
			minfKids,
			stsdRaw: stsd.raw,
			chunks: [], // { srcStart, byteLen, sampleCount }
			durations: [],
			sizes: [],
			ctos: [],
			hasCto: false,
			syncSamples: [],
			totalSamples: 0,
			totalDuration: 0n,
		});
	}

	// Parse every moof fragment
	for (let i = 0; i < top.length; i++) {
		const b = top[i];
		if (b.type !== 'moof') continue;
		const moofStart = b.start;
		const moofKids = parseChildren(b.data);

		for (const traf of moofKids.filter(x => x.type === 'traf')) {
			const trafKids = parseChildren(traf.data);
			const tfhd = trafKids.find(x => x.type === 'tfhd');
			if (!tfhd) continue;
			const tfFlags = tfhd.data.readUInt32BE(0) & 0xffffff;
			const trackId = tfhd.data.readUInt32BE(4);
			const trk = tracks.get(trackId);
			if (!trk) continue;
			const def = trexDefaults.get(trackId) || { dur: 0, size: 0, flags: 0 };

			let pos = 8;
			let baseDataOffset = moofStart;
			if (tfFlags & 0x000001) { baseDataOffset = Number(tfhd.data.readBigUInt64BE(pos)); pos += 8; }
			if (tfFlags & 0x000002) { pos += 4; }
			const defSampleDur = (tfFlags & 0x000008) ? (pos += 4, tfhd.data.readUInt32BE(pos - 4)) : def.dur;
			const defSampleSize = (tfFlags & 0x000010) ? (pos += 4, tfhd.data.readUInt32BE(pos - 4)) : def.size;
			const defSampleFlags = (tfFlags & 0x000020) ? (pos += 4, tfhd.data.readUInt32BE(pos - 4)) : def.flags;

			let cursorOffset = baseDataOffset;
			for (const trun of trafKids.filter(x => x.type === 'trun')) {
				const trVer = trun.data[0];
				const trFlags = trun.data.readUInt32BE(0) & 0xffffff;
				const sampleCount = trun.data.readUInt32BE(4);
				let tp = 8;
				if (trFlags & 0x000001) {
					const dataOffset = trun.data.readInt32BE(tp); tp += 4;
					cursorOffset = baseDataOffset + dataOffset;
				}
				let firstSampleFlags = defSampleFlags;
				if (trFlags & 0x000004) {
					firstSampleFlags = trun.data.readUInt32BE(tp); tp += 4;
				}

				const chunkStart = cursorOffset;
				let chunkBytes = 0;
				for (let s = 0; s < sampleCount; s++) {
					const dur = (trFlags & 0x000100) ? (tp += 4, trun.data.readUInt32BE(tp - 4)) : defSampleDur;
					const sz = (trFlags & 0x000200) ? (tp += 4, trun.data.readUInt32BE(tp - 4)) : defSampleSize;
					const flg = (trFlags & 0x000400)
						? (tp += 4, trun.data.readUInt32BE(tp - 4))
						: (s === 0 ? firstSampleFlags : defSampleFlags);
					let cto = 0;
					if (trFlags & 0x000800) {
						cto = trVer === 0 ? trun.data.readUInt32BE(tp) : trun.data.readInt32BE(tp);
						tp += 4;
						if (cto !== 0) trk.hasCto = true;
					}
					trk.totalSamples++;
					trk.durations.push(dur);
					trk.sizes.push(sz);
					trk.ctos.push(cto);
					trk.totalDuration += BigInt(dur);
					// ISO 14496-12: sample_is_non_sync_sample is bit 16 (0x00010000)
					if (trk.handlerType === 'vide' && (flg & 0x00010000) === 0) {
						trk.syncSamples.push(trk.totalSamples);
					}
					chunkBytes += sz;
				}
				if (sampleCount > 0 && chunkBytes > 0) {
					trk.chunks.push({ srcStart: chunkStart, byteLen: chunkBytes, sampleCount });
					cursorOffset = chunkStart + chunkBytes;
				}
			}
		}
	}

	// Compute total mdat payload size and relative chunk offsets inside mdat payload
	let totalMdatPayload = 0;
	const orderedChunks = [];
	for (const trk of tracks.values()) {
		for (const ch of trk.chunks) {
			ch.relMdatOffset = totalMdatPayload;
			totalMdatPayload += ch.byteLen;
			orderedChunks.push(ch);
		}
	}

	function buildTrackBox(trk, mdatDataFileStart) {
		// RLE stts
		const sttsRuns = [];
		for (const d of trk.durations) {
			const last = sttsRuns[sttsRuns.length - 1];
			if (last && last[1] === d) last[0]++;
			else sttsRuns.push([1, d]);
		}
		const sttsPayload = Buffer.allocUnsafe(8 + sttsRuns.length * 8);
		sttsPayload.writeUInt32BE(0, 0);
		sttsPayload.writeUInt32BE(sttsRuns.length, 4);
		for (let i = 0; i < sttsRuns.length; i++) {
			sttsPayload.writeUInt32BE(sttsRuns[i][0], 8 + i * 8);
			sttsPayload.writeUInt32BE(sttsRuns[i][1], 12 + i * 8);
		}
		const stts = box('stts', sttsPayload);

		// Optional ctts
		let ctts = null;
		if (trk.hasCto) {
			const cttsRuns = [];
			for (const c of trk.ctos) {
				const last = cttsRuns[cttsRuns.length - 1];
				if (last && last[1] === c) last[0]++;
				else cttsRuns.push([1, c]);
			}
			const cp = Buffer.allocUnsafe(8 + cttsRuns.length * 8);
			cp.writeUInt32BE(0x01000000, 0); // version 1 signed
			cp.writeUInt32BE(cttsRuns.length, 4);
			for (let i = 0; i < cttsRuns.length; i++) {
				cp.writeUInt32BE(cttsRuns[i][0], 8 + i * 8);
				cp.writeInt32BE(cttsRuns[i][1], 12 + i * 8);
			}
			ctts = box('ctts', cp);
		}

		// stsc
		const stscRuns = [];
		for (let i = 0; i < trk.chunks.length; i++) {
			const sc = trk.chunks[i].sampleCount;
			const last = stscRuns[stscRuns.length - 1];
			if (!last || last[1] !== sc) stscRuns.push([i + 1, sc, 1]);
		}
		const stscPayload = Buffer.allocUnsafe(8 + stscRuns.length * 12);
		stscPayload.writeUInt32BE(0, 0);
		stscPayload.writeUInt32BE(stscRuns.length, 4);
		for (let i = 0; i < stscRuns.length; i++) {
			stscPayload.writeUInt32BE(stscRuns[i][0], 8 + i * 12);
			stscPayload.writeUInt32BE(stscRuns[i][1], 12 + i * 12);
			stscPayload.writeUInt32BE(stscRuns[i][2], 16 + i * 12);
		}
		const stsc = box('stsc', stscPayload);

		// stsz
		const stszPayload = Buffer.allocUnsafe(12 + trk.sizes.length * 4);
		stszPayload.writeUInt32BE(0, 0);
		stszPayload.writeUInt32BE(0, 4);
		stszPayload.writeUInt32BE(trk.sizes.length, 8);
		for (let i = 0; i < trk.sizes.length; i++) {
			stszPayload.writeUInt32BE(trk.sizes[i], 12 + i * 4);
		}
		const stsz = box('stsz', stszPayload);

		// co64 (64-bit chunk offsets so moov byte size is fixed regardless of offset magnitude!)
		const co64Payload = Buffer.allocUnsafe(8 + trk.chunks.length * 8);
		co64Payload.writeUInt32BE(0, 0);
		co64Payload.writeUInt32BE(trk.chunks.length, 4);
		for (let i = 0; i < trk.chunks.length; i++) {
			co64Payload.writeBigUInt64BE(BigInt(mdatDataFileStart + trk.chunks[i].relMdatOffset), 8 + i * 8);
		}
		const co64 = box('co64', co64Payload);

		// stss for video keyframes
		let stss = null;
		if (trk.handlerType === 'vide' && trk.syncSamples.length > 0) {
			const sp = Buffer.allocUnsafe(8 + trk.syncSamples.length * 4);
			sp.writeUInt32BE(0, 0);
			sp.writeUInt32BE(trk.syncSamples.length, 4);
			for (let i = 0; i < trk.syncSamples.length; i++) {
				sp.writeUInt32BE(trk.syncSamples[i], 8 + i * 4);
			}
			stss = box('stss', sp);
		}

		const stblParts = [trk.stsdRaw, stts];
		if (ctts) stblParts.push(ctts);
		if (stss) stblParts.push(stss);
		stblParts.push(stsc, stsz, co64);
		const newStbl = box('stbl', ...stblParts);

		const newMinf = box('minf', ...trk.minfKids.map(k => (k.type === 'stbl' ? newStbl : k.raw)));

		const newMdKids = trk.mdKids.map(k => {
			if (k.type === 'minf') return newMinf;
			if (k.type === 'mdhd') {
				const d = Buffer.from(k.data);
				if (d[0] === 1) d.writeBigUInt64BE(trk.totalDuration, 24);
				else d.writeUInt32BE(Number(trk.totalDuration), 16);
				return box('mdhd', d);
			}
			return k.raw;
		});
		const newMdia = box('mdia', ...newMdKids);

		const tkDurInMvhd = (trk.totalDuration * BigInt(mvhdTimescale)) / BigInt(trk.timescale);
		const newTkKids = trk.tkKids.map(k => {
			if (k.type === 'mdia') return newMdia;
			if (k.type === 'tkhd') {
				const d = Buffer.from(k.data);
				if (d[0] === 1) d.writeBigUInt64BE(tkDurInMvhd, 28);
				else d.writeUInt32BE(Number(tkDurInMvhd), 20);
				return box('tkhd', d);
			}
			return k.raw;
		});
		return { trakBox: box('trak', ...newTkKids), tkDurInMvhd };
	}

	const ftypPayload = Buffer.allocUnsafe(20);
	ftypPayload.write('isom', 0, 4, 'ascii');
	ftypPayload.writeUInt32BE(0x200, 4);
	ftypPayload.write('isomiso2avc1mp41', 8, 16, 'ascii');
	const newFtyp = box('ftyp', ftypPayload);

	function buildMoov(mdatDataFileStart) {
		let maxDur = 0n;
		const builtTraks = [];
		for (const trk of tracks.values()) {
			const { trakBox, tkDurInMvhd } = buildTrackBox(trk, mdatDataFileStart);
			if (tkDurInMvhd > maxDur) maxDur = tkDurInMvhd;
			builtTraks.push(trakBox);
		}
		const mvhdData = Buffer.from(mvhdBox.data);
		if (mvhdData[0] === 1) mvhdData.writeBigUInt64BE(maxDur, 24);
		else mvhdData.writeUInt32BE(Number(maxDur), 16);
		const newMvhd = box('mvhd', mvhdData);
		return { moov: box('moov', newMvhd, ...builtTraks), durationSec: Number(maxDur) / mvhdTimescale };
	}

	// Pass 1 with dummy offset to get exact moov byte size (co64 size is invariant!)
	const pass1 = buildMoov(0);
	const mdatHeaderSize = (totalMdatPayload + 8 > 0xffffffff) ? 16 : 8;
	const exactMdatDataStart = newFtyp.length + pass1.moov.length + mdatHeaderSize;
	const pass2 = buildMoov(exactMdatDataStart);

	const tmpOut = outputPath + '.faststart.tmp';
	const fd = fs.openSync(tmpOut, 'w');
	fs.writeSync(fd, newFtyp);
	fs.writeSync(fd, pass2.moov);
	if (mdatHeaderSize === 8) {
		const mh = Buffer.allocUnsafe(8);
		mh.writeUInt32BE(totalMdatPayload + 8, 0);
		mh.write('mdat', 4, 4, 'ascii');
		fs.writeSync(fd, mh);
	} else {
		const mh = Buffer.allocUnsafe(16);
		mh.writeUInt32BE(1, 0);
		mh.write('mdat', 4, 4, 'ascii');
		mh.writeBigUInt64BE(BigInt(totalMdatPayload + 16), 8);
		fs.writeSync(fd, mh);
	}
	for (const ch of orderedChunks) {
		fs.writeSync(fd, src, ch.srcStart, ch.byteLen);
	}
	fs.closeSync(fd);
	fs.renameSync(tmpOut, outputPath);

	return {
		remuxed: true,
		durationSec: pass2.durationSec,
		tracks: [...tracks.values()].map(t => ({
			id: t.trackId,
			type: t.handlerType,
			samples: t.totalSamples,
			keyframes: t.syncSamples.length,
			sec: Number(t.totalDuration) / t.timescale,
		})),
	};
}

if (process.argv[2]) {
	const res = remuxFaststartMp4(process.argv[2], process.argv[3] || process.argv[2]);
	console.log('REMUX_RESULT', JSON.stringify(res));
}

(window.built ??= []).music = '2.14.2';
// Nhạc nền. Không có tệp ghi âm nào: máy tự tạo tiếng đàn từ các nốt dưới đây, nguồn gốc ghi ở NHAC.md.
const Music = (() => {
  const RATE = 24000, TAU = 2 * Math.PI;
  const KEYS = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  // 'F#4' thành tần số
  const freq = n => { const m = /^([A-G])([#b]?)(\d)$/.exec(n); return 440 * 2 ** ((KEYS[m[1]] + (m[2] === '#') - (m[2] === 'b') + 12 * (+m[3] + 1) - 69) / 12); };
  // 'E4 1 G4 .5 - 2': nốt rồi số phách, dấu - là nghỉ
  const line = (text, from = 0, vol = 1) => {
    const w = text.trim().split(/\s+/), out = []; let t = from;
    for (let i = 0; i < w.length; i += 2) { if (w[i] !== '-') out.push([t, w[i], +w[i + 1], vol]); t += +w[i + 1]; }
    return out;
  };
  // Mỗi nhịp một hợp âm, rải theo thứ tự order với bước step phách
  const roll = (chords, beats, step, order, vol) => chords.trim().split(/\s*\|\s*/).flatMap((c, bar) => {
    const n = c.split(' '); return order.map((k, i) => [bar * beats + i * step, n[k % n.length], step * 2.5, vol]);
  });

  const TUNES = {
    // Tự sáng tác
    piano: { bpm: 66, beats: 32, voice: 'piano', notes: () => [
      ...roll('F2 C3 A3 E4 | C3 G3 C4 E4 | D3 A3 C4 F4 | Bb2 F3 D4 F4 | A2 F3 C4 F4 | Bb2 F3 D4 G4 | C3 G3 Bb3 E4 | F2 C3 A3 C4', 4, .5, [0, 1, 2, 3, 2, 3, 2, 1], .42),
      ...line('A4 1.5 C5 .5 A4 2 G4 1.5 E4 .5 G4 2 F4 1 A4 1 C5 1 E5 1 D5 3 - 1 C5 1.5 D5 .5 C5 1 A4 1 Bb4 1.5 A4 .5 G4 2 E4 1 G4 1 Bb4 1 G4 1 A4 3 - 1')] },
    // Tự sáng tác
    dan: { bpm: 80, beats: 32, voice: 'string', notes: () => [
      ...roll('G2 D3 G3 B3 | F#2 D3 A3 D4 | E2 B2 G3 B3 | C3 E3 G3 C4 | B2 D3 G3 B3 | A2 E3 A3 C4 | D3 A3 C4 F#4 | G2 D3 G3 B3', 4, .5, [0, 2, 1, 3, 0, 2, 1, 3], .6),
      ...line('- 1 D5 1 B4 1 G4 1 A4 2 F#4 1 A4 1 G4 1.5 A4 .5 B4 2 C5 1 B4 1 G4 2 - 1 B4 1 D5 1 E5 1 C5 2 B4 1 A4 1 F#4 1 A4 1 C5 1 A4 1 G4 3 - 1', 0, .8)] },
    // J. Brahms, Wiegenlied Op. 49 số 4 (1868)
    hop: { bpm: 84, beats: 48, voice: 'box', notes: () => [
      ...line(`G5 1.5 E5 .5 E5 1 G5 2 E5 .5 G5 .5 C6 1 B5 1.5 A5 .5 A5 1 G5 1 D5 .5 E5 .5 F5 1 D5 1 D5 .5 E5 .5 F5 2 D5 .5 F5 .5 B5 .5 A5 .5 G5 1 B5 1 C6 2 C5 .5 C5 .5
        C6 2 A5 .5 F5 .5 G5 2 E5 .5 C5 .5 F5 1 G5 1 A5 1 G5 2 C5 .5 C5 .5 C6 2 A5 .5 F5 .5 G5 2 E5 .5 C5 .5 F5 1 E5 1 D5 1 C5 2 E5 .5 E5 .5`),
      ...roll('C4 E4 G4 | C4 E4 G4 | C4 E4 G4 | C4 E4 G4 | G3 D4 F4 | G3 D4 F4 | G3 D4 F4 | C4 E4 G4 | F3 C4 A4 | C4 E4 G4 | F3 C4 A4 | C4 E4 G4 | F3 C4 A4 | C4 E4 G4 | G3 D4 F4 | C4 E4 G4', 3, 1, [0, 1, 2], .38)] },
    // Tự sáng tác, theo thang năm âm
    tet: { bpm: 112, beats: 64, voice: 'zither', notes: () => [
      ...line(`D5 1 E5 .5 F#5 .5 A5 1 F#5 1 E5 .5 F#5 .5 E5 .5 D5 .5 B4 2 A4 1 B4 .5 D5 .5 E5 1 F#5 1 E5 3 - 1
        F#5 1 A5 .5 B5 .5 A5 1 F#5 1 E5 .5 D5 .5 E5 .5 F#5 .5 D5 2 B4 .5 D5 .5 E5 .5 D5 .5 B4 1 A4 1 D5 3 - 1
        B5 1 A5 .5 F#5 .5 A5 2 F#5 1 E5 .5 D5 .5 E5 2 F#5 .5 A5 .5 F#5 .5 E5 .5 D5 1 B4 1 A4 1 B4 1 E5 2
        D5 1 E5 .5 F#5 .5 A5 1 B5 1 A5 .5 F#5 .5 E5 .5 F#5 .5 A5 2 F#5 .5 E5 .5 D5 .5 B4 .5 E5 1 F#5 1 D5 3 - 1`),
      ...roll('D3 A3 D4 F#4 | B2 F#3 B3 D4 | A2 E3 A3 E4 | A2 E3 A3 E4 | D3 A3 D4 F#4 | B2 F#3 B3 D4 | E3 B3 E4 B3 | D3 A3 D4 A3 | B2 F#3 B3 D4 | A2 E3 A3 E4 | B2 F#3 B3 D4 | A2 E3 A3 E4 | D3 A3 D4 F#4 | D3 A3 D4 F#4 | A2 E3 A3 E4 | D3 A3 D4 A3', 4, 1, [0, 2, 1, 3], .4)] },
    // Giai điệu "Good Morning to All" (1893) của Mildred và Patty Hill
    sinh: { bpm: 116, beats: 48, voice: 'box', notes: () => {
      const air = `A4 1 G4 1 C5 1 B4 2 G4 .75 G4 .25 A4 1 G4 1 D5 1 C5 2 G4 .75 G4 .25 G5 1 E5 1 C5 1 B4 1 A4 1 F5 .75 F5 .25 E5 1 C5 1 D5 1 C5 2 G4 .75 G4 .25`;
      return [...line(air), ...line(air.replace(/([A-G])(\d) /g, (m, n, o) => n + (+o + 1) + ' '), 24, .7), ...line(air, 24, .5),
        ...roll('C3 E4 G4 | G3 D4 F4 | G3 D4 F4 | C3 E4 G4 | C3 E4 G4 | F3 C4 A4 | C4 E4 G3 | C3 E4 G4 | C3 E4 G4 | G3 D4 F4 | G3 D4 F4 | C3 E4 G4 | C3 E4 G4 | F3 C4 A4 | C4 E4 G3 | C3 E4 G4', 3, 1, [0, 1, 2], .4)];
    } },
  };

  // [bội số, độ to, tốc độ tắt] của từng họa âm
  const VOICES = {
    piano: { rise: .006, parts: [[1, 1, 1.5], [2, .38, 2.2], [3, .14, 3.2], [4, .06, 4.5]] },
    box: { rise: .002, parts: [[1, 1, 2.4], [3.01, .22, 5], [5.4, .1, 9]] },
  };
  // Dây gảy: một vòng nhiễu ngắn được lọc dần (Karplus-Strong)
  const pluck = (out, at, f, vol, soft, keep) => {
    const size = out.length, period = RATE / f - .5, n = Math.ceil(period) - 1, frac = n + 1 - period, ring = new Float32Array(n + 1);
    let seed = Math.round(f * 97) | 1, last = 0, prev = 0;
    for (let i = 0; i <= n; i++) { seed = Math.imul(seed, 1103515245) + 12345 | 0; last += ((seed >>> 16 & 0x7fff) / 16384 - 1 - last) * soft; ring[i] = last; }
    const mean = ring.reduce((a, b) => a + b, 0) / (n + 1), top = ring.reduce((a, b) => Math.max(a, Math.abs(b - mean)), 1e-6);
    for (let i = 0; i <= n; i++) ring[i] = (ring[i] - mean) / top;
    const count = Math.floor(RATE * 2.6), k = keep ** (1 / f), cut = count - RATE * .3;
    for (let i = 0, p = 0; i < count; i++) {
      const a = ring[p], b = ring[(p + 1) % (n + 1)], v = a * (1 - frac) + b * frac;
      out[(at + i) % size] += a * vol * (i > cut ? (count - i) / (count - cut) : 1) * Math.min(1, i / 30);
      ring[p] = (v + prev) * .5 * k; prev = v; p = (p + 1) % (n + 1);
    }
  };
  const tone = (out, at, f, long, vol, { rise, parts }) => {
    const size = out.length, up = RATE * rise, hold = Math.floor(RATE * Math.min(4, long + 1.2)), off = RATE * .25;
    for (const [mult, amp, fall] of parts) {
      if (f * mult > RATE * .45) continue;
      const w = TAU * f * mult / RATE, c = 2 * Math.cos(w), d = Math.exp(-fall / RATE);
      let a = 0, b = -Math.sin(w), e = amp * vol;
      for (let i = 0; i < hold; i++) {
        out[(at + i) % size] += a * e * Math.min(1, i / up) * Math.min(1, (hold - i) / off);
        const s = c * a - b; b = a; a = s; e *= d;
      }
    }
  };
  // Tính cả bản nhạc thành một vòng khép kín: đuôi của nốt cuối tràn về đầu nên lặp lại không nghe chỗ nối.
  // Nghỉ giữa chừng để cảnh 3D không bị khựng.
  async function render(kind, rest = () => new Promise(r => setTimeout(r))) {
    const { bpm, beats, voice, notes } = TUNES[kind], beat = 60 / bpm, dry = new Float32Array(Math.round(beats * beat * RATE));
    let since = Date.now();
    for (const [t, n, long, vol] of notes()) {
      const at = Math.round(t * beat * RATE) % dry.length, f = freq(n);
      if (voice === 'string') pluck(dry, at, f, vol, .35, .12); else if (voice === 'zither') pluck(dry, at, f, vol, .8, .2);
      else tone(dry, at, f, long * beat, vol, VOICES[voice]);
      if (Date.now() - since > 7) { await rest(); since = Date.now(); }
    }
    // vang nhẹ
    const wet = Float32Array.from(dry);
    for (const [sec, g] of [[.083, .2], [.131, .16], [.197, .12], [.293, .08], [.419, .05]]) {
      const d = Math.round(sec * RATE); for (let i = 0; i < wet.length; i++) wet[i] += dry[(i - d + dry.length) % dry.length] * g;
      await rest();
    }
    let top = 0; for (const v of wet) top = Math.max(top, Math.abs(v));
    for (let i = 0; i < wet.length; i++) wet[i] *= .7 / top;
    return wet;
  }

  // ---------- Phát ----------
  let ctx = null, bed = null, gain = null, source = null, want = '', playing = '';
  const made = new Map();
  // Nhạc của người viết: load trả về {parts, size}: các phần của tệp nhạc (có thể còn đang tải) và tổng độ dài
  let load = null, heard = () => {};
  const own = f => { load = f; made.delete('rieng'); if (playing === 'rieng') hush(); };
  async function clip() {
    const from = await load(), one = await from.parts[0], song = await import('/song.js'), meta = song.info(one, from.size ?? one.length);
    if (meta) return { start: out => stream(song, meta, from, one, out) };
    const bytes = new Uint8Array(await new Blob(await Promise.all(from.parts)).arrayBuffer()), m = await import('/clip.js');
    let parts = [], rate = m.RATE;
    if (m.kind(bytes) === 'audio/wav') parts = [m.decode(bytes)];
    else { const b = await ctx.decodeAudioData(bytes.slice().buffer); rate = b.sampleRate; for (let i = 0; i < Math.min(2, b.numberOfChannels); i++) parts.push(b.getChannelData(i).slice()); }
    // cuối đoạn tan dần vào đầu đoạn để lặp lại êm; âm lượng đưa về ngang các bài có sẵn
    const n = parts[0].length, x = Math.min(Math.round(rate * 1.5), n >> 2);
    let top = 1e-4, sum = 1e-6;
    for (const p of parts) for (let i = 0; i < n; i++) { top = Math.max(top, Math.abs(p[i])); sum += p[i] * p[i]; }
    const k = Math.min(.7 / top, .14 / Math.sqrt(sum / n / parts.length));
    return { rate, parts: parts.map(p => {
      const o = p.slice(0, n - x);
      for (let i = 0; i < x; i++) { const t = i / x * Math.PI / 2; o[i] = p[i] * Math.sin(t) + p[n - x + i] * Math.cos(t); }
      for (let i = 0; i < o.length; i++) o[i] *= k;
      return o;
    }) };
  }
  // Vừa tải vừa giải mã vừa phát, chỉ làm trước vài giây nên không chiếm nhiều bộ nhớ.
  // Mỗi mẩu dài đúng 32768 mẫu và chồng lên mẩu sau một chút để không nghe chỗ nối.
  function stream(song, meta, from, one, out) {
    const LEN = 32768, LAP = 640, rest = ms => new Promise(r => setTimeout(r, ms)), d = song.decoder(meta), bytes = new Uint8Array(from.size ?? one.length), nodes = new Set();
    let have = 0, part = 0, dead = false, kept = null, when = 0;
    const piece = async () => {
      while (!kept || kept[0].length < LEN + LAP) {
        while (have < d.need) { const p = await from.parts[part++]; if (!p || have + p.length > bytes.length) throw new Error('Thiếu nhạc'); bytes.set(p, have); have += p.length; }
        const more = d.next(bytes); kept = kept ? kept.map((a, i) => { const j = new Float32Array(a.length + more[i].length); j.set(a); j.set(more[i], a.length); return j; }) : more;
      }
      const now = kept.map(a => a.slice(0, LEN + LAP)); kept = kept.map(a => a.subarray(LEN));
      for (const a of now) for (let i = 0; i < LAP; i++) { a[i] *= i / LAP; a[LEN + i] *= 1 - i / LAP; }
      return now;
    };
    (async () => {
      while (!dead) {
        const p = await piece(); if (dead) return;
        // mạng chậm thì im một lát rồi phát tiếp từ chỗ đang dở
        if (when < ctx.currentTime + .03) when = ctx.currentTime + .15;
        const b = ctx.createBuffer(p.length, LEN + LAP, song.RATE), s = ctx.createBufferSource(); p.forEach((a, i) => b.getChannelData(i).set(a));
        s.buffer = b; s.connect(out); s.start(when); nodes.add(s); s.onended = () => { nodes.delete(s); s.disconnect(); }; when += LEN / song.RATE;
        do await rest(when - ctx.currentTime > 4 ? 400 : 40); while (!dead && when - ctx.currentTime > 4);
      }
    })().catch(() => {});
    return { stop: t => { dead = true; for (const s of nodes) s.stop(t); } };
  }
  const prepare = async kind => kind === 'rieng' ? clip() : { rate: RATE, parts: [await render(kind)] };
  const hush = () => { if (!source) return; const s = source; source = null; playing = ''; gain.gain.cancelScheduledValues(0); gain.gain.setTargetAtTime(0, ctx.currentTime, .12); s.stop(ctx.currentTime + .6); };
  // iPhone đang gạt im lặng vẫn nghe được nhạc và voice; xong thì trả lại như cũ để micro còn dùng được
  const session = () => { const s = navigator.audioSession; if (s) try { s.type = want || talk ? 'playback' : 'auto'; } catch {} };
  const wake = () => { session(); if (ctx && (want || talk) && !document.hidden && ctx.state !== 'running') ctx.resume().catch(() => {}); };
  const setup = () => {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (ctx || !Ctx) return !!ctx;
    ctx = new Ctx(); bed = ctx.createGain(); bed.connect(ctx.destination); ctx.onstatechange = () => heard();
    // rời trang hay khóa màn hình thì im
    document.addEventListener('visibilitychange', () => { if (document.hidden) ctx.suspend().catch(() => {}); else wake(); });
    addEventListener('pagehide', () => ctx.suspend().catch(() => {}));
    return true;
  };

  // ---------- Voice dưới ảnh ----------
  // Mỗi lúc chỉ một voice. Đang nói thì nhạc nền nhỏ lại. voice là {load, seconds, bars}, load trả về các byte.
  let talk = null, heardLast = null;
  const calmDown = () => { if (!talk) return; const t = talk; talk = null; try { t.source?.stop(); } catch {} bed.gain.cancelScheduledValues(0); bed.gain.setTargetAtTime(1, ctx.currentTime, .35); session(); t.change(); };
  // Phải gọi ngay trong lúc người dùng chạm. change được gọi mỗi khi trạng thái đổi; trả về false nếu không tải được.
  async function speak(voice, change = () => {}) {
    calmDown(); if (!setup()) return false;
    if (heardLast !== voice) { if (heardLast) heardLast.sound = null; heardLast = voice; } // chỉ giữ một voice đã giải mã
    const me = talk = { voice, change, source: null, at: 0 }; wake(); change();
    try {
      if (!voice.sound) {
        const bytes = await voice.load(), song = await import('/song.js'), meta = song.info(bytes); if (!meta) throw new Error('Voice hỏng');
        const d = song.decoder(meta), b = ctx.createBuffer(1, meta.samples, song.RATE), out = b.getChannelData(0); let at = 0;
        for (let i = 0; i < meta.blocks; i++) { const [p] = d.next(bytes); out.set(p, at); at += p.length; if (i % 4 === 3) await new Promise(r => setTimeout(r)); }
        voice.sound = b;
      }
    } catch { if (talk === me) calmDown(); return false; }
    if (talk !== me) return true;
    const s = me.source = ctx.createBufferSource(); s.buffer = voice.sound; s.connect(ctx.destination); s.onended = () => { if (talk === me) calmDown(); };
    bed.gain.cancelScheduledValues(0); bed.gain.setTargetAtTime(.15, ctx.currentTime, .15);
    me.at = ctx.currentTime + .1; s.start(me.at); change(); return true;
  }
  // Phải gọi ngay trong lúc người dùng chạm, nếu không trình duyệt sẽ chặn tiếng
  async function play(kind) {
    if (!(TUNES[kind] || (kind === 'rieng' && load)) || !setup()) return stop();
    want = kind;
    wake();
    if (playing === kind) return;
    hush();
    if (!made.has(kind)) made.set(kind, prepare(kind));
    const job = made.get(kind);
    let data;
    try { data = await job; } catch { if (made.get(kind) === job) made.delete(kind); return; }
    if (made.get(kind) !== job || want !== kind || playing === kind) return;
    hush();
    gain = ctx.createGain(); gain.gain.setValueAtTime(0, ctx.currentTime); gain.gain.linearRampToValueAtTime(.5, ctx.currentTime + .8); gain.connect(bed); playing = kind;
    if (data.start) { source = data.start(gain); return; }
    const b = ctx.createBuffer(data.parts.length, data.parts[0].length, data.rate); data.parts.forEach((p, i) => b.getChannelData(i).set(p));
    source = ctx.createBufferSource(); source.buffer = b; source.loop = true;
    source.connect(gain); source.start();
  }
  const stop = () => { want = ''; hush(); session(); };
  return { play, stop, own, watch: f => { heard = f; }, render, speak, quiet: calmDown,
    // voice đang phát và phần đã nghe, từ 0 tới 1
    get talking() { return talk && { voice: talk.voice, part: talk.source ? Math.max(0, Math.min(1, (ctx.currentTime - talk.at) / talk.source.buffer.duration)) : 0 }; }, RATE, TUNES, get playing() { return playing; }, get state() { return ctx?.state; } };
})();

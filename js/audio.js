// 音を出す・マイクを聴く。手順は音あわ音（タップ直後に許可と再開を同時に始める）、
// 時計は Beat Paradise（実際に鳴っている時刻を getOutputTimestamp で読む）の考え方を引き継ぐ。
globalThis.SJ = globalThis.SJ || {};
(() => {
  let ctx = null, master = null, stream = null, source = null, analyser = null, buf = null, wave = null, pad = null, live = new Set(), pending = null, wanted = false, nap = 0, asleep = false, heardAt = -99, latest = null;
  // 使い終わったら音の出口を閉じる（開いたままだと、無音でもスマホの音声回路が動き続ける）。次に使うとき ready() が開ける。
  function rest() { clearTimeout(nap); nap = setTimeout(() => { if (A.held() || stream || pending) return; if (live.size) return rest(); if (ctx?.state === 'running') { asleep = true; ctx.suspend().catch(() => {}); } }, 2000); }
  // 楽器 → [録音, 選ぶ音のずれ]。録音のない楽器は同じ仲間の録音を使い、管の長さの違いだけずらす（テナーの音はアルトの5半音上を下げて作る）
  SJ.VOICES = { piccolo: ['flute', -12], flute: ['flute', 0], oboe: ['oboe', 0], bassoon: ['bassoon', 0], 'eb-clarinet': ['ebcl', 0], 'bb-clarinet': ['bbcl', 0], 'bass-clarinet': ['bcl', 0], 'soprano-sax': ['ssax', 0], 'alto-sax': ['asax', 0], 'tenor-sax': ['asax', 5], 'baritone-sax': ['asax', 12], 'bb-trumpet': ['tpt', 0], 'f-horn': ['horn', 0], trombone: ['tbn', 0], euphonium: ['tuba', -7], 'euphonium-tc': ['tuba', -7], tuba: ['tuba', 0], 'double-bass': ['bass', 0] };
  // 圧縮した音の頭には、作りかたで変わるすき間が入る。先頭の目印（0.05秒の所の短い音）で位置を合わせる
  const gaps = new WeakMap(), gapOf = b => { if (!gaps.has(b)) { const d = b.getChannelData(0), n = Math.min(d.length, Math.round(.19 * b.sampleRate)); let k = 0; for (let i = 0; i < n; i++) if (Math.abs(d[i]) > Math.abs(d[k])) k = i; gaps.set(b, k / b.sampleRate - .05); } return gaps.get(b); };
  // 1音ぶん。拍の頭で音が立ち上がって聞こえるよう、立ち上がりの時間だけ早く（長すぎる所は飛ばして）始める
  SJ.hornNote = (c, buffer, notes, midi, lean, t, dur, vol, a4 = 442) => {
    const n = notes.reduce((a, b) => Math.abs(b[0] - midi - lean) < Math.abs(a[0] - midi - lean) ? b : a), rate = 2 ** ((midi - n[0]) / 12) * a4 / 440, gap = gapOf(buffer), rise = n[5] / rate, ahead = Math.min(rise, .05, Math.max(0, t - c.currentTime)), at = t - ahead, o = c.createBufferSource(), g = c.createGain(), end = t + dur;
    o.buffer = buffer; o.playbackRate.value = rate; o.loop = true; o.loopStart = n[2] + gap; o.loopEnd = n[2] + n[3] + gap;
    g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(vol, at + .008); g.gain.setTargetAtTime(0, Math.max(at + .01, end - .04), .022); o.connect(g); o.start(at, n[1] + gap + (rise - ahead) * rate); o.stop(end + .12); return [o, g];
  };
  const A = {
    a4: 442,
    held: () => false, // 練習やゲームの途中かどうか。app.js が差し替える
    get ctx() { return ctx; }, get micOn() { return !!stream; },
    async ready() {
      if (!ctx || ctx.state === 'closed') {
        const C = window.AudioContext || window.webkitAudioContext; if (!C) throw Error('このブラウザは音を出す機能に対応していません。');
        ctx = new C({ latencyHint: 'interactive' });
        master = ctx.createGain(); master.gain.value = .55; const comp = ctx.createDynamicsCompressor(); master.connect(comp); comp.connect(ctx.destination);
        // 倍音を少し入れると、小さなスピーカーでも低い音が聞き取れる。
        const r = new Float32Array(9), i = new Float32Array([0, 1, .55, .38, .2, .12, .07, .04, .02]); wave = ctx.createPeriodicWave(r, i); pad = null;
      }
      rest(); if (asleep || ctx.state !== 'running') await Promise.race([ctx.resume(), new Promise((_, j) => setTimeout(() => j(Error('音声を開始できませんでした。もう一度押してください。')), 3000))]);
      asleep = false; return ctx;
    },
    tone(midi, t, dur, vol = .5) {
      const o = ctx.createOscillator(), g = ctx.createGain(); o.setPeriodicWave(wave); o.frequency.value = SJ.toHz(midi, A.a4);
      const end = t + dur, a = .018; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + a); g.gain.setTargetAtTime(vol * .72, t + a, .18); g.gain.setTargetAtTime(0, Math.max(t + a, end - .05), .022);
      o.connect(g); g.connect(master); o.start(t); o.stop(end + .12); live.add(o); o.onended = () => { live.delete(o); g.disconnect(); };
    },
    click(t, strong) {
      const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'square'; o.frequency.value = strong ? 2600 : 1900; g.gain.setValueAtTime(strong ? .16 : .09, t); g.gain.exponentialRampToValueAtTime(.0005, t + .035);
      o.connect(g); g.connect(master); o.start(t); o.stop(t + .05); live.add(o); o.onended = () => { live.delete(o); g.disconnect(); };
    },
    // 木質クリック（otoawane の練習用クリックと同じ作り）。短く打って、音程の聴き取りをじゃましない
    wood(t, strong) {
      if (A.knock?.sampleRate !== ctx.sampleRate) { const sr = ctx.sampleRate, n = Math.ceil(sr * .05); A.knock = ctx.createBuffer(1, n, sr); const d = A.knock.getChannelData(0); let top = 0;
        for (let i = 0; i < n; i++) { const t = i / sr; d[i] = (Math.sin(2 * Math.PI * 900 * t) * Math.exp(-t / .015) + .055 * Math.sin(2 * Math.PI * 1350 * t) * Math.exp(-t / .009)) * Math.sin(Math.PI / 2 * Math.min(1, t / .0025)) ** 2 * Math.exp(-Math.max(0, t - .003) / .006); top = Math.max(top, Math.abs(d[i])); } for (let i = 0; i < n; i++) d[i] /= top; }
      const o = ctx.createBufferSource(), g = ctx.createGain(); o.buffer = A.knock; g.gain.value = strong ? .8 : .4; o.connect(g); g.connect(master); o.start(t); live.add(o); o.onended = () => { live.delete(o); g.disconnect(); };
    },
    // 楽器の音。録音を1回だけ読み込んで覚えておく。返す関数は tone と同じ使いかた
    async horn(id) {
      const v = SJ.VOICES[id]; if (!v) return null; await A.ready(); const own = ctx, [file, lean] = v;
      const buffer = await (own.horns ||= {})[file]?.catch(() => null) || await (own.horns[file] = (async () => { const r = await fetch(`assets/tones/${file}.mp3`); if (!r.ok) throw Error('楽器の音を読み込めませんでした。'); const raw = await r.arrayBuffer(); return new Promise((ok, no) => own.decodeAudioData(raw, ok, no)); })());
      return (midi, t, dur, vol = 1) => { const [o, g] = SJ.hornNote(own, buffer, SJ.HORNS[file], midi, lean, t, dur, vol, A.a4); g.connect(master); live.add(o); o.onended = () => { live.delete(o); g.disconnect(); }; };
    },
    drum(t, kind) {
      if (!A.noise) { A.noise = ctx.createBuffer(1, ctx.sampleRate * .2, ctx.sampleRate); const d = A.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
      const g = ctx.createGain(), [v, len] = { kick: [.5, .07], snare: [.2, .09], hat: [.07, .03] }[kind]; let o; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0005, t + len); g.connect(master);
      if (kind === 'kick') { o = ctx.createOscillator(); o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(48, t + len); o.connect(g); } else { o = ctx.createBufferSource(); o.buffer = A.noise; const f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = kind === 'hat' ? 7000 : 1800; o.connect(f); f.connect(g); }
      o.start(t); o.stop(t + len + .02); live.add(o); o.onended = () => { live.delete(o); g.disconnect(); };
    },
    sfx(kind, pc = 0) { // 正解・不正解の短い合図。pc＝土台にする音（続けて鳴る音とぶつからないように）
      const t = ctx.currentTime + .01, seq = { hana: [84, 88, 91, 96], double: [84, 91], maru: [84], miss: [55] }[kind] || [];
      seq.forEach((m, i) => A.tone(m + (pc > 6 ? pc - 12 : pc), t + i * .07, .12, kind === 'miss' ? .25 : .2));
    },
    // 和音の伴奏。chords の t0/t1 は zero からの秒。track と同じく、音量の割合を変える関数を返す。
    chords(chords, zero, vol) {
      const bus = ctx.createGain(); bus.gain.value = vol; const duck = ctx.createGain(); bus.connect(duck); duck.connect(master); let left = 0;
      pad ||= ctx.createPeriodicWave(new Float32Array(7), new Float32Array(A.PAD));
      for (const c of chords) for (const [m, v] of [[c.bass, A.BASS], ...c.notes.map(m => [m, 1])]) { const o = ctx.createOscillator(), g = ctx.createGain(), t = zero + c.t0, e = zero + c.t1; o.setPeriodicWave(pad); o.frequency.value = SJ.toHz(m, A.a4);
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .03); g.gain.setTargetAtTime(v * .7, t + .03, .35); g.gain.setTargetAtTime(0, Math.max(t + .03, e - .07), .03); o.connect(g); g.connect(bus); o.start(t); o.stop(e + .12); live.add(o); left++; o.onended = () => { live.delete(o); g.disconnect(); if (!--left) duck.disconnect(); }; }
      return v => duck.gain.setTargetAtTime(v, ctx.currentTime, .035);
    },
    // ビート用のバンド（js/band.js）。打楽器の粒立ちをつぶさないよう、出口は専用のゆるい圧縮にする
    async band() { const set = await SJ.band.samples(), c = ctx.createDynamicsCompressor(); c.threshold.value = -12; c.knee.value = 8; c.ratio.value = 6; c.attack.value = .006; c.release.value = .14; c.connect(ctx.destination);
      return new SJ.band.Band(ctx, c, set, { a4: A.a4, keep: (o, g) => { live.add(o); o.onended = () => { live.delete(o); g.disconnect(); }; }, gone: () => c.disconnect() }); },
    PAD: [0, 1, .5, .3, .14, .08, .04], BASS: 1.25, CHORD: .15,
    silence() { for (const o of live) { try { o.stop(); } catch {} } live.clear(); rest(); },
    // 耳に届いている時刻
    heard() { try { const s = ctx.getOutputTimestamp?.(); if (s && s.performanceTime > 0 && Math.abs(performance.now() - s.performanceTime) < 500) return s.contextTime + (performance.now() - s.performanceTime) / 1000; } catch {} return ctx.currentTime - (ctx.baseLatency || 0) - (ctx.outputLatency || 0); },
    // 返り値の関数で、鳴らしながら音量の割合を変えられる
    track(buffer, t, dur, vol) { const o = ctx.createBufferSource(), g = ctx.createGain(), duck = ctx.createGain(); o.buffer = buffer; g.gain.setValueAtTime(vol, t); g.gain.setValueAtTime(vol, t + dur - 1.5); g.gain.linearRampToValueAtTime(0, t + dur); o.connect(g); g.connect(duck); duck.connect(master); o.start(t); o.stop(t + dur + .05); live.add(o); o.onended = () => { live.delete(o); duck.disconnect(); }; return v => duck.gain.setTargetAtTime(v, ctx.currentTime, .035); },
    // echo=true：スピーカーの伴奏がマイクに入るのを、ブラウザーの機能で抑える。
    async mic(echo = false) {
      wanted = true;
      if (stream && A.echo !== echo) A.micOff(); A.echo = echo;
      if (stream && stream.getAudioTracks().some(t => t.readyState === 'live')) { await A.ready(); return; }
      if (pending) return pending;
      if (!navigator.mediaDevices?.getUserMedia) throw Error('マイクは https:// のページか localhost で使えます。');
      try { if (navigator.audioSession) navigator.audioSession.type = 'play-and-record'; } catch {}
      const want = { echoCancellation: echo, noiseSuppression: false, autoGainControl: false };
      const got = navigator.mediaDevices.getUserMedia({ audio: want }).catch(e => ['OverconstrainedError', 'TypeError'].includes(e.name) ? navigator.mediaDevices.getUserMedia({ audio: true }) : Promise.reject(e));
      const up = A.ready(); up.catch(() => {});
      pending = (async () => { try {
        stream = await got; await up; if (!wanted) return A.micOff();
        source = ctx.createMediaStreamSource(stream); analyser = ctx.createAnalyser(); analyser.fftSize = 4096; analyser.smoothingTimeConstant = 0; source.connect(analyser); buf = new Float32Array(4096);
      } catch (e) { A.micOff(); throw Error(({ NotAllowedError: 'マイクの使用が許可されていません。ブラウザのサイト設定でマイクを「許可」にしてください。', NotFoundError: 'マイクが見つかりません。', NotReadableError: 'ほかのアプリがマイクを使っているようです。閉じてからもう一度押してください。' })[e.name] || e.message); } finally { pending = null; } })();
      return pending;
    },
    micOff() { wanted = false; A.floor = 0; A.filter = null; stream?.getTracks().forEach(t => t.stop()); source?.disconnect(); stream = source = analyser = latest = null; rest(); try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch {} },
    // いまの高さ。声でなければ midi は null。t は窓の中央の時刻。
    listen() {
      if (!analyser) return { midi: null, rms: 0, t: 0 };
      // 120Hzの画面でも、聴くのは1秒に約60回まで（窓は0.085秒あるので、それ以上は同じ答えになる）
      const now = performance.now(); if (latest && now - heardAt < 10) return latest; heardAt = now;
      // 声に数えない小ささなら、高さは計算しない
      const gate = Math.max(.0025, A.floor || 0); analyser.getFloatTimeDomainData(buf); A.filter?.(buf); const r = SJ.detect(buf, ctx.sampleRate, 38, 2100, gate), ok = r.conf > .82 && r.rms > gate;
      return latest = { midi: ok ? SJ.toMidi(r.f, A.a4) : null, rms: r.rms, t: ctx.currentTime - 2048 / ctx.sampleRate };
    },
  };
  SJ.audio = A;
})();

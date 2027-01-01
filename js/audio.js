// 音を出す・マイクを聴く。手順は音あわ音（タップ直後に許可と再開を同時に始める）、
// 時計は Beat Paradise（実際に鳴っている時刻を getOutputTimestamp で読む）の考え方を引き継ぐ。
globalThis.SJ = globalThis.SJ || {};
(() => {
  let ctx = null, master = null, stream = null, source = null, analyser = null, buf = null, wave = null, live = new Set(), pending = null;
  const A = {
    a4: 442,
    get ctx() { return ctx; }, get micOn() { return !!stream; },
    async ready() {
      if (!ctx || ctx.state === 'closed') {
        const C = window.AudioContext || window.webkitAudioContext; if (!C) throw Error('このブラウザは音を出す機能に対応していません。');
        ctx = new C({ latencyHint: 'interactive' });
        master = ctx.createGain(); master.gain.value = .55; const comp = ctx.createDynamicsCompressor(); master.connect(comp); comp.connect(ctx.destination);
        // 倍音を少し入れると、小さなスピーカーでも低い音が聞き取れる。
        const r = new Float32Array(9), i = new Float32Array([0, 1, .55, .38, .2, .12, .07, .04, .02]); wave = ctx.createPeriodicWave(r, i);
      }
      if (ctx.state !== 'running') await Promise.race([ctx.resume(), new Promise((_, j) => setTimeout(() => j(Error('音声を開始できませんでした。もう一度押してください。')), 3000))]);
      return ctx;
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
    sfx(kind) { // 正解・不正解の短い合図
      const t = ctx.currentTime + .01, seq = { hana: [84, 88, 91, 96], double: [84, 91], maru: [84], miss: [55] }[kind] || [];
      seq.forEach((m, i) => A.tone(m, t + i * .07, .12, kind === 'miss' ? .25 : .2));
    },
    silence() { for (const o of live) { try { o.stop(); } catch {} } live.clear(); },
    // 耳に届いている時刻
    heard() { try { const s = ctx.getOutputTimestamp?.(); if (s && s.performanceTime > 0 && Math.abs(performance.now() - s.performanceTime) < 500) return s.contextTime + (performance.now() - s.performanceTime) / 1000; } catch {} return ctx.currentTime - (ctx.baseLatency || 0) - (ctx.outputLatency || 0); },
    async mic() {
      if (stream && stream.getAudioTracks().some(t => t.readyState === 'live')) { await A.ready(); return; }
      if (pending) return pending;
      if (!navigator.mediaDevices?.getUserMedia) throw Error('マイクは https:// のページか localhost で使えます。');
      try { if (navigator.audioSession) navigator.audioSession.type = 'play-and-record'; } catch {}
      const want = { echoCancellation: false, noiseSuppression: false, autoGainControl: false };
      const got = navigator.mediaDevices.getUserMedia({ audio: want }).catch(e => ['OverconstrainedError', 'TypeError'].includes(e.name) ? navigator.mediaDevices.getUserMedia({ audio: true }) : Promise.reject(e));
      const up = A.ready();
      pending = (async () => { try {
        stream = await got; await up;
        source = ctx.createMediaStreamSource(stream); analyser = ctx.createAnalyser(); analyser.fftSize = 4096; analyser.smoothingTimeConstant = 0; source.connect(analyser); buf = new Float32Array(4096);
      } catch (e) { A.micOff(); throw Error(({ NotAllowedError: 'マイクの使用が許可されていません。ブラウザのサイト設定でマイクを「許可」にしてください。', NotFoundError: 'マイクが見つかりません。', NotReadableError: 'ほかのアプリがマイクを使っているようです。閉じてからもう一度押してください。' })[e.name] || e.message); } finally { pending = null; } })();
      return pending;
    },
    micOff() { stream?.getTracks().forEach(t => t.stop()); source?.disconnect(); stream = source = analyser = null; try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch {} },
    // いまの高さ。声でなければ midi は null。t は窓の中央の時刻。
    listen() {
      if (!analyser) return { midi: null, rms: 0, t: 0 };
      analyser.getFloatTimeDomainData(buf); const r = SJ.detect(buf, ctx.sampleRate), ok = r.conf > .82 && r.rms > .0025;
      return { midi: ok ? SJ.toMidi(r.f, A.a4) : null, rms: r.rms, t: ctx.currentTime - 2048 / ctx.sampleRate };
    },
  };
  SJ.audio = A;
})();

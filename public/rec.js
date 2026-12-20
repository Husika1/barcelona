// Glasovne poruke: snima mikrofon i odmah kodira u MP3 (32 kbit/s, mono), koji puštaju i Android i iPhone.
export const MAX_SEC = 180;
let lameP;
const loadLame = () => lameP ??= new Promise((ok, no) => {
  if (window.lamejs) return ok();
  const s = document.createElement('script'); s.src = '/vendor/lame.min.js'; s.onload = ok;
  s.onerror = () => { lameP = null; no(new Error('Snimanje se nije učitalo. Provjeri internet.')); }; document.head.append(s);
});

export async function startRec() {
  if (!navigator.mediaDevices?.getUserMedia) throw new Error('Ovaj preglednik ne može snimati zvuk.');
  const ctx = new (window.AudioContext || window.webkitAudioContext)(); ctx.resume?.(); // mora odmah, dok traje dodir
  let stream;
  try { [stream] = await Promise.all([navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } }), loadLame()]); }
  catch (e) { ctx.close?.(); throw e.name === 'NotAllowedError' || e.name === 'SecurityError' ? new Error('Dozvoli mikrofon za ovu aplikaciju u postavkama telefona.') : e.name === 'NotFoundError' ? new Error('Telefon nema dostupan mikrofon.') : e; }
  await ctx.resume?.();
  const sr = ctx.sampleRate, out = sr >= 24000 ? 24000 : sr, ratio = sr / out;
  const enc = new window.lamejs.Mp3Encoder(1, out, 32), parts = [];
  const src = ctx.createMediaStreamSource(stream), proc = ctx.createScriptProcessor(4096, 1, 1), mute = ctx.createGain(); mute.gain.value = 0;
  let carry = new Float32Array(0), off = 0, n = 0, level = 0, acc = 0, accN = 0; const rms = [];
  proc.onaudioprocess = e => {
    const ch = e.inputBuffer.getChannelData(0); n += ch.length;
    const inp = new Float32Array(carry.length + ch.length); inp.set(carry); inp.set(ch, carry.length);
    const pcm = new Int16Array(Math.ceil(inp.length / ratio) + 1); let k = 0, t = off;
    while (t + ratio <= inp.length) { const a = Math.floor(t), b = Math.max(a + 1, Math.floor(t + ratio)); let s = 0; for (let j = a; j < b; j++) s += inp[j]; const v = Math.max(-1, Math.min(1, s / (b - a))); pcm[k++] = v * 32767; acc += v * v; accN++; t += ratio; }
    const c = Math.floor(t); carry = inp.slice(c); off = t - c;
    if (k) { const mp3 = enc.encodeBuffer(pcm.subarray(0, k)); if (mp3.length) parts.push(new Uint8Array(mp3)); }
    if (accN >= out / 10) { const r = Math.sqrt(acc / accN); rms.push(r); level = Math.min(1, r * 9); acc = 0; accN = 0; } // svakih 0,1 s
  };
  src.connect(proc); proc.connect(mute); mute.connect(ctx.destination);
  const end = () => { proc.onaudioprocess = null; try { src.disconnect(); proc.disconnect(); mute.disconnect(); } catch {} stream.getTracks().forEach(t => t.stop()); ctx.close?.().catch(() => {}); };
  return {
    get sec() { return n / sr; }, get level() { return level; },
    cancel: end,
    async stop() {
      end(); const last = enc.flush(); if (last.length) parts.push(new Uint8Array(last));
      const blob = new Blob(parts, { type: 'audio/mpeg' }), dur = Math.round(n / sr * 10) / 10;
      const max = Math.max(...rms, 0.01), B = 32, peaks = Array.from({ length: B }, (_, i) => { const sl = rms.slice(Math.floor(i * rms.length / B), Math.max(Math.floor(i * rms.length / B) + 1, Math.floor((i + 1) * rms.length / B))); return Math.round(Math.min(1, Math.max(0, ...sl) / max) * 9); });
      const b64 = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1]); r.onerror = no; r.readAsDataURL(blob); });
      return { blob, b64, dur, peaks };
    },
  };
}

// Microphone capture and transcription for Sara. One short utterance per turn.
// The microphone is always released before Sara speaks.

export class AudioError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'AudioError';
    this.code = code;
  }
}

export function microphoneSupported() {
  return Boolean(navigator.mediaDevices?.getUserMedia && window.MediaRecorder && window.AudioContext);
}

function recorderMime() {
  if (!window.MediaRecorder?.isTypeSupported) return '';
  for (const type of ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4']) {
    if (MediaRecorder.isTypeSupported(type)) return type;
  }
  return '';
}

/**
 * Record one utterance. Resolves with a Blob or rejects with AudioError.
 * Options: onStart(), signal (AbortSignal), maxMs, silenceMs.
 */
export async function recordTurn(onStart, signal, options = {}) {
  const maxMs = options.maxMs ?? 14000;
  const silenceMs = options.silenceMs ?? 950;
  const noSpeechMs = options.noSpeechMs ?? 8000;

  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }
    });
  } catch (error) {
    const denied = error?.name === 'NotAllowedError' || error?.name === 'SecurityError';
    throw new AudioError(denied ? 'denied' : 'microphone',
      denied ? 'Microphone permission was denied. Allow it in the browser, or use the text box.' : 'The microphone could not start.');
  }

  if (signal?.aborted) {
    stream.getTracks().forEach(track => track.stop());
    throw new AudioError('aborted', 'Cancelled');
  }

  let ctx;
  let recorder;
  let timer;
  try {
    ctx = new AudioContext();
    await ctx.resume();
    const source = ctx.createMediaStreamSource(stream);
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 512;
    source.connect(analyser);
    const values = new Float32Array(analyser.fftSize);
    const mimeType = recorderMime();
    recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
    const parts = [];
    let heard = false;
    let loudFrames = 0;
    let lastLoud = 0;
    const started = performance.now();

    return await new Promise((resolve, reject) => {
      const finish = () => {
        if (recorder.state === 'recording') recorder.stop();
      };
      const onAbort = () => finish();
      signal?.addEventListener('abort', onAbort, { once: true });

      recorder.ondataavailable = event => { if (event.data?.size) parts.push(event.data); };
      recorder.onerror = () => reject(new AudioError('recording', 'Recording failed. Please try again.'));
      recorder.onstop = () => {
        signal?.removeEventListener('abort', onAbort);
        if (signal?.aborted) return reject(new AudioError('aborted', 'Cancelled'));
        if (!heard || loudFrames < 2) {
          return reject(new AudioError('silent', 'I did not hear speech. Please try again.'));
        }
        resolve(new Blob(parts, { type: recorder.mimeType || 'audio/webm' }));
      };

      recorder.start();
      onStart?.();
      timer = setInterval(() => {
        analyser.getFloatTimeDomainData(values);
        let sum = 0;
        for (let i = 0; i < values.length; i++) sum += values[i] * values[i];
        const rms = Math.sqrt(sum / values.length);
        const now = performance.now();
        if (rms > 0.012) {
          heard = true;
          loudFrames += 1;
          lastLoud = now;
        }
        if ((heard && loudFrames >= 2 && now - lastLoud > silenceMs) ||
            (!heard && now - started > noSpeechMs) ||
            now - started > maxMs) {
          finish();
        }
      }, 80);
    });
  } finally {
    clearInterval(timer);
    stream.getTracks().forEach(track => track.stop());
    if (ctx) await ctx.close().catch(() => {});
  }
}

/** POST one clip to Sara's local transcription endpoint. */
export async function transcribe(blob, lang, signal) {
  let response;
  try {
    response = await fetch('/api/transcribe?lang=' + encodeURIComponent(String(lang).slice(0, 2)), {
      method: 'POST',
      body: blob,
      headers: { 'Content-Type': blob.type || 'application/octet-stream' },
      signal
    });
  } catch (error) {
    if (signal?.aborted) throw new AudioError('aborted', 'Cancelled');
    throw new AudioError('network', 'The voice service could not be reached. Please try again or type.');
  }
  let result = null;
  try { result = await response.json(); } catch { /* handled below */ }
  if (!response.ok) {
    throw new AudioError(response.status === 429 ? 'busy' : 'service',
      result?.error || 'The voice service is unavailable. Please try again or type.');
  }
  const text = typeof result?.text === 'string' ? result.text.trim() : '';
  if (!/[\p{L}\p{N}]/u.test(text)) throw new AudioError('empty', 'I did not catch that. Please say it again.');
  if (text.length > 400) throw new AudioError('long', 'That was too long. Please use a short phrase.');
  return text;
}

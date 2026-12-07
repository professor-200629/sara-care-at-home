"""Sara's local speech service.

Transcribes one short, consented microphone clip at a time on the CPU.
Audio is decoded in memory and is never written to disk.
"""
import hmac
import io
import json
import os
import threading
import time
import wave
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlsplit

BIND = os.environ.get("SARA_SPEECH_BIND", "127.0.0.1")
PORT = int(os.environ.get("SARA_SPEECH_PORT", "3031"))
TOKEN = os.environ.get("SARA_SPEECH_TOKEN", "").strip()
MODEL_NAME = os.environ.get("SARA_MODEL", "base")
MAX_BYTES = 1024 * 1024
MAX_SECONDS = 18
STARTED = time.time()

TELUGU_MODEL = "ukta-app/whisper-telugu-ct2"
TELUGU_REVISION = "bbe04dab5f753b0fb572b2ce783ea07d8fd93cb0"
models = {}
statuses = {"en": "loading", "te": "loading"}
lock = threading.Lock()

# Natural reply voices (Piper, local, free). Override with SARA_VOICE_EN / SARA_VOICE_TE.
VOICE_REPO = "rhasspy/piper-voices"
VOICE_REVISION = os.environ.get("SARA_VOICE_REVISION", "main")
VOICE_FILES = {
    "te": os.environ.get("SARA_VOICE_TE", "te/te_IN/padmavathi/medium/te_IN-padmavathi-medium"),
    "en": os.environ.get("SARA_VOICE_EN", "en/en_US/lessac/medium/en_US-lessac-medium"),
}
# Slightly slower than default so older listeners can follow.
VOICE_PACE = float(os.environ.get("SARA_VOICE_PACE", "1.12"))
MAX_SPEAK_CHARS = 1200
voices = {}
voice_statuses = {"en": "loading", "te": "loading"}
voice_lock = threading.Lock()


try:
    from faster_whisper import WhisperModel
    from huggingface_hub import snapshot_download
    import av
except Exception as error:  # missing optional local dependencies
    WhisperModel = None
    av = None
    statuses = dict.fromkeys(statuses, "unavailable")
    print(f"Sara speech dependency error: {type(error).__name__}", flush=True)

try:
    try:
        from piper_tts import PiperVoice, SynthesisConfig
    except ImportError:
        from piper import PiperVoice, SynthesisConfig
except Exception as error:  # optional: replies fall back to eSpeak NG
    PiperVoice = None
    voice_statuses = dict.fromkeys(voice_statuses, "unavailable")
    print(f"Sara voice dependency error: {type(error).__name__}", flush=True)


def load_voice(language):
    if PiperVoice is None:
        return
    try:
        base = VOICE_FILES[language]
        root = snapshot_download(
            VOICE_REPO, revision=VOICE_REVISION,
            allow_patterns=[base + ".onnx", base + ".onnx.json"],
        )
        voices[language] = PiperVoice.load(os.path.join(root, base + ".onnx"))
        voice_statuses[language] = "ready"
        print(f"Sara voice ready ({language}).", flush=True)
    except Exception as error:
        voice_statuses[language] = "unavailable"
        print(f"Sara {language} voice error: {type(error).__name__}", flush=True)


def synthesize(language, text):
    """Return WAV bytes for one short reply. Text is never stored."""
    buffer = io.BytesIO()
    with wave.open(buffer, "wb") as out:
        voices[language].synthesize_wav(text, out, syn_config=SynthesisConfig(length_scale=VOICE_PACE))
    return buffer.getvalue()


def load_model(language):
    if WhisperModel is None:
        return
    try:
        path = MODEL_NAME
        if language == "te":
            path = snapshot_download(
                TELUGU_MODEL, revision=TELUGU_REVISION,
                allow_patterns=["model.bin", "*.json"],
            )
        models[language] = WhisperModel(path, device="cpu", compute_type="int8", cpu_threads=2, num_workers=1)
        statuses[language] = "ready"
        print(f"Sara speech ready ({language}).", flush=True)
    except Exception as error:
        statuses[language] = "unavailable"
        print(f"Sara {language} speech model error: {type(error).__name__}", flush=True)


def requested_language(path):
    return "te" if parse_qs(urlsplit(path).query).get("lang") == ["te"] else "en"


class Handler(BaseHTTPRequestHandler):
    timeout = 20
    server_version = "SaraSpeech/1.0"

    def reply(self, code, data):
        content = json.dumps(data, ensure_ascii=False).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(content)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Content-Security-Policy", "default-src 'none'")
        self.end_headers()
        self.wfile.write(content)

    def authorized(self):
        if not TOKEN:
            return True
        supplied = self.headers.get("X-Sara-Token", "")
        return hmac.compare_digest(supplied, TOKEN)

    def do_GET(self):
        path = urlsplit(self.path).path
        if path not in ("/status", "/health"):
            return self.reply(404, {"error": "Not found."})
        if not self.authorized():
            return self.reply(401, {"error": "Unauthorized."})
        language = requested_language(self.path)
        status = statuses[language]
        body = {
            "status": status,
            "detail": f"Local {language} speech: {status}.",
            "model": TELUGU_MODEL if language == "te" else MODEL_NAME,
            "voice": voice_statuses[language],
            "uptime": int(time.time() - STARTED),
        }
        if path == "/health":
            body["ok"] = status == "ready"
        self.reply(200, body)

    def do_POST(self):
        request = urlsplit(self.path)
        if request.path == "/speak":
            return self.speak()
        if request.path != "/transcribe":
            return self.reply(404, {"error": "Not found."})
        if not self.authorized():
            return self.reply(401, {"error": "Unauthorized."})
        language = requested_language(self.path)
        if statuses[language] != "ready":
            return self.reply(503, {"error": "Speech engine is still starting. Please wait."})
        try:
            size = int(self.headers.get("Content-Length", 0))
        except ValueError:
            size = 0
        if not 0 < size <= MAX_BYTES:
            return self.reply(413, {"error": "Please use a short phrase."})
        content_type = self.headers.get("Content-Type", "")
        if not (content_type.startswith("audio/") or content_type == "application/octet-stream"):
            return self.reply(415, {"error": "Unsupported audio format."})
        if not lock.acquire(blocking=False):
            return self.reply(429, {"error": "Sara is listening to another request. Please retry."})
        try:
            data = self.rfile.read(size)
            samples = []
            count = 0
            with av.open(io.BytesIO(data)) as container:
                resampler = av.AudioResampler(format="fltp", layout="mono", rate=16000)
                for frame in container.decode(audio=0):
                    for part in resampler.resample(frame):
                        count += part.samples
                        if count > 16000 * MAX_SECONDS:
                            return self.reply(413, {"error": "Please use a shorter phrase."})
                        samples.append(part.to_ndarray().reshape(-1))
            if not samples or count < 1600:
                return self.reply(400, {"error": "No speech detected. Please try again."})
            import numpy as np
            segments, info = models[language].transcribe(
                np.concatenate(samples),
                language=language,
                beam_size=3,
                max_new_tokens=96,
                initial_prompt="నమస్కారం. తెలుగులో సంభాషణ." if language == "te" else None,
                condition_on_previous_text=False,
                temperature=0,
                vad_filter=True,
                vad_parameters={"min_speech_duration_ms": 160},
            )
            transcript = " ".join(
                segment.text.strip() for segment in segments
                if segment.no_speech_prob < 0.8
            ).strip()
            self.reply(200, {"text": transcript, "lang": language, "model": TELUGU_MODEL if language == "te" else MODEL_NAME})
        except Exception:
            self.reply(422, {"error": "I could not hear that clearly. Please repeat."})
        finally:
            lock.release()

    def speak(self):
        if not self.authorized():
            return self.reply(401, {"error": "Unauthorized."})
        language = requested_language(self.path)
        if voice_statuses[language] != "ready":
            return self.reply(503, {"error": "Natural voice is not ready."})
        try:
            size = int(self.headers.get("Content-Length", 0))
        except ValueError:
            size = 0
        if not 0 < size <= 8192:
            return self.reply(413, {"error": "Use a shorter reply."})
        text = self.rfile.read(size).decode("utf-8", "replace").strip()
        if not text or len(text) > MAX_SPEAK_CHARS:
            return self.reply(413, {"error": "Use a shorter reply."})
        if not voice_lock.acquire(timeout=6):
            return self.reply(429, {"error": "Voice busy."})
        try:
            wav = synthesize(language, text)
        except Exception:
            return self.reply(500, {"error": "Voice failed."})
        finally:
            voice_lock.release()
        self.send_response(200)
        self.send_header("Content-Type", "audio/wav")
        self.send_header("Content-Length", str(len(wav)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.end_headers()
        self.wfile.write(wav)

    def log_message(self, format, *args):
        pass


class Server(ThreadingHTTPServer):
    daemon_threads = True
    allow_reuse_address = True


if __name__ == "__main__":
    for language in statuses:
        threading.Thread(target=load_model, args=(language,), daemon=True).start()
        threading.Thread(target=load_voice, args=(language,), daemon=True).start()
    print(f"Sara speech service on http://{BIND}:{PORT}", flush=True)
    Server((BIND, PORT), Handler).serve_forever()

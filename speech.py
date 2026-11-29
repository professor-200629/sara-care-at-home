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
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlsplit

BIND = os.environ.get("SARA_SPEECH_BIND", "127.0.0.1")
PORT = int(os.environ.get("SARA_SPEECH_PORT", "3031"))
TOKEN = os.environ.get("SARA_SPEECH_TOKEN", "").strip()
MODEL_NAME = os.environ.get("SARA_MODEL", "base")
MAX_BYTES = 1024 * 1024
MAX_SECONDS = 18
STARTED = time.time()

model = None
lock = threading.Lock()
status = "loading"
detail = "Starting the local speech model."

try:
    from faster_whisper import WhisperModel
    import av
except Exception as error:  # missing optional local dependencies
    WhisperModel = None
    av = None
    status = "unavailable"
    detail = "Speech dependencies are not installed."
    print(f"Sara speech dependency error: {type(error).__name__}", flush=True)


def load_model():
    global model, status, detail
    if WhisperModel is None:
        return
    try:
        model = WhisperModel(
            MODEL_NAME,
            device="cpu",
            compute_type="int8",
            cpu_threads=2,
            num_workers=1,
        )
        status = "ready"
        detail = f"Local {MODEL_NAME} model ready."
        print(f"Sara speech ready ({MODEL_NAME}).", flush=True)
    except Exception as error:
        status = "unavailable"
        detail = "The local speech model could not load."
        print(f"Sara speech model error: {type(error).__name__}", flush=True)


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
        body = {
            "status": status,
            "detail": detail,
            "model": MODEL_NAME,
            "uptime": int(time.time() - STARTED),
        }
        if path == "/health":
            body["ok"] = status == "ready"
        self.reply(200, body)

    def do_POST(self):
        request = urlsplit(self.path)
        if request.path != "/transcribe":
            return self.reply(404, {"error": "Not found."})
        if not self.authorized():
            return self.reply(401, {"error": "Unauthorized."})
        if status != "ready":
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
            language = parse_qs(request.query).get("lang", ["en"])[0]
            language = "te" if language == "te" else "en"
            segments, info = model.transcribe(
                np.concatenate(samples),
                language=language,
                beam_size=3,
                condition_on_previous_text=False,
                temperature=0,
                vad_filter=False,
            )
            transcript = " ".join(
                segment.text.strip() for segment in segments
                if segment.no_speech_prob < 0.8
            ).strip()
            self.reply(200, {"text": transcript, "lang": language, "model": MODEL_NAME})
        except Exception:
            self.reply(422, {"error": "I could not hear that clearly. Please repeat."})
        finally:
            lock.release()

    def log_message(self, format, *args):
        pass


class Server(ThreadingHTTPServer):
    daemon_threads = True
    allow_reuse_address = True


if __name__ == "__main__":
    threading.Thread(target=load_model, daemon=True).start()
    print(f"Sara speech service on http://{BIND}:{PORT}", flush=True)
    Server((BIND, PORT), Handler).serve_forever()

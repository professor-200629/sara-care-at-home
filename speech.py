"""CPU speech recognition for short, consented microphone clips. No audio is stored."""
import io
import json
import os
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlsplit, parse_qs

from faster_whisper import WhisperModel
import av

model = None
lock = threading.Lock()
status = "loading"

def load_model():
    global model, status
    try:
        model = WhisperModel(os.environ.get("SARA_MODEL", "base"), device="cpu",
                             compute_type="int8", cpu_threads=2, num_workers=1)
        status = "ready"
    except Exception:
        status = "unavailable"

class Handler(BaseHTTPRequestHandler):
    def reply(self, code, data):
        content = json.dumps(data, ensure_ascii=False).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(content)))
        self.end_headers()
        self.wfile.write(content)

    def do_GET(self):
        self.reply(200, {"status": status})

    def do_POST(self):
        request = urlsplit(self.path)
        if request.path != "/transcribe" or status != "ready":
            return self.reply(503, {"error": "Speech engine unavailable."})
        try:
            size = int(self.headers.get("Content-Length", 0))
        except ValueError:
            size = 0
        if not 0 < size <= 1024 * 1024:
            return self.reply(413, {"error": "Please use a short phrase."})
        if not lock.acquire(blocking=False):
            return self.reply(429, {"error": "Sara is listening to another request. Please retry."})
        try:
            data = self.rfile.read(size)
            # Bound decoded audio as well as uploaded bytes.
            samples = []
            count = 0
            with av.open(io.BytesIO(data)) as container:
                resampler = av.AudioResampler(format="fltp", layout="mono", rate=16000)
                for frame in container.decode(audio=0):
                    for part in resampler.resample(frame):
                        count += part.samples
                        if count > 16000 * 18:
                            return self.reply(413, {"error":"Please use a shorter phrase."})
                        samples.append(part.to_ndarray().reshape(-1))
            if not samples:
                return self.reply(400, {"error": "No audio detected."})
            import numpy as np
            language = parse_qs(request.query).get("lang", ["en"])[0]
            segments, _ = model.transcribe(np.concatenate(samples), language="te" if language=="te" else "en",
                                           beam_size=3, condition_on_previous_text=False,
                                           temperature=0, vad_filter=False)
            transcript = " ".join(s.text.strip() for s in segments if s.no_speech_prob < 0.8).strip()
            self.reply(200, {"text":transcript})
        except Exception:
            self.reply(422, {"error":"I could not hear that clearly. Please repeat."})
        finally:
            lock.release()

    def log_message(self, format, *args):
        pass

if __name__ == "__main__":
    threading.Thread(target=load_model, daemon=True).start()
    ThreadingHTTPServer(("0.0.0.0", 3031), Handler).serve_forever()

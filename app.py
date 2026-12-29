from pathlib import Path
from copy import deepcopy

import requests
from dotenv import load_dotenv
from flask import Flask, request, send_file
from flask_limiter import Limiter
from flask_limiter.util import get_remote_address

from routing import TOPICS, REASONS, route
from intake import intake
from accounts import register

BASE_DIR = Path(__file__).resolve().parent
load_dotenv(BASE_DIR / ".env", override=True)

app = Flask(__name__)
register(app)
app.config["MAX_CONTENT_LENGTH"] = 12 * 1024 * 1024
app.post("/extract")(intake)

limiter = Limiter(
    get_remote_address,
    app=app,
    storage_uri="memory://",
    default_limits=["120/minute"],
)


@app.before_request
def secure():
    if request.path.startswith("/api/") and request.content_length:
        if request.content_length > 1500000:
            return {"error": "Version too large. Export it and use smaller inputs."}, 413

    if request.path in ("/extract", "/analyze"):
        if not app.valid_session():
            return {"error": "Sign in first."}, 401
        if request.headers.get("X-Brief") != "1":
            return {"error": "Invalid request."}, 403


@app.errorhandler(413)
def too_large(e):
    return {"error": "Maximum upload is 11 MB."}, 413


@app.get("/health")
def health():
    return {"status": "ok"}


@app.get("/")
def home():
    return send_file(BASE_DIR / "BriefReady.html")


HINT_SCHEMA = {
    "type": "object",
    "properties": {
        "hints": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {
                    "id": {"type": "integer"},
                    "category": {"type": "string", "enum": list(TOPICS)},
                    "unclear": {"type": "boolean"},
                    "reason": {"type": "string", "enum": ["", *REASONS]},
                },
                "required": ["id", "category", "unclear", "reason"],
            },
        }
    },
    "required": ["hints"],
}


def generate(provider, model, key, prompt, diagnostic=False):
    if provider == "Gemini":
        model = model.removeprefix("models/")
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"

        response = requests.post(
            url,
            headers={"x-goog-api-key": key},
            json={
                "contents": [{"parts": [{"text": prompt}]}],
                "systemInstruction": {
                    "parts": [{
                        "text": (
                            "Classify each actual input fragment. "
                            "A requested website or app is a Deliverable. "
                            "A requested function is a Feature. "
                            "Tentative functions remain Features but are unclear. "
                            "Use integer input IDs. The JSON example only illustrates the format."
                        )
                    }]
                },
                "generationConfig": {
                    "temperature": 0,
                    "responseMimeType": "application/json",
                    "responseJsonSchema": HINT_SCHEMA,
                },
            },
            timeout=(3, 45 if diagnostic else 12),
        )
        response.raise_for_status()

        candidates = response.json().get("candidates") or []
        if not candidates:
            raise ValueError("Gemini returned no candidate")

        parts = candidates[0].get("content", {}).get("parts", [])
        text = "".join(
            part.get("text", "")
            for part in parts
            if not part.get("thought", False)
            and isinstance(part.get("text"), str)
        ).strip()

        if not text:
            raise ValueError("Gemini returned no final text")

        return text

    if provider == "Groq":
        schema = deepcopy(HINT_SCHEMA)
        schema["additionalProperties"] = False
        schema["properties"]["hints"]["items"]["additionalProperties"] = False

        response = requests.post(
            "https://api.groq.com/openai/v1/chat/completions",
            headers={"Authorization": "Bearer " + key},
            json={
                "model": model,
                "messages": [{"role": "user", "content": prompt}],
                "temperature": 0,
                "response_format": {
                    "type": "json_schema",
                    "json_schema": {
                        "name": "briefready_hints",
                        "strict": True,
                        "schema": schema,
                    },
                },
            },
            timeout=(3, 45 if diagnostic else 8),
        )
        response.raise_for_status()
        return response.json()["choices"][0]["message"]["content"]

    if provider == "Ollama":
        response = requests.post(
            "http://127.0.0.1:11434/api/generate",
            json={
                "model": model,
                "prompt": prompt,
                "stream": False,
                "format": "json",
                "options": {"temperature": 0},
            },
            timeout=(2, 60 if diagnostic else 45),
        )
        response.raise_for_status()
        return response.json()["response"]

    raise ValueError("Unsupported provider")


@app.post("/analyze")
def analyze():
    data = request.get_json(silent=True)
    parts = data.get("parts") if isinstance(data, dict) else None

    if (
        not isinstance(parts, list)
        or not parts
        or len(parts) > 600
        or not all(isinstance(p, str) and p.strip() for p in parts)
        or sum(map(len, parts)) > 24000
    ):
        return {"error": "Invalid request"}, 400

    return route(parts, generate)


if __name__ == "__main__":
    app.run(port=5050)

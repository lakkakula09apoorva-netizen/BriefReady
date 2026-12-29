"""Check local setup and optionally test configured AI providers."""
import importlib.util
import json
import os
import shutil
import subprocess
import sys
import time
from pathlib import Path

from dotenv import load_dotenv

load_dotenv(Path(__file__).resolve().parent / ".env", override=True)

print("BriefReady setup check")

for dep in ("flask", "requests", "flask_limiter", "pypdfium2", "docx", "PIL"):
    if not importlib.util.find_spec(dep):
        print("Missing dependency:", dep, "Run Start-BriefReady.bat first.")
        sys.exit(1)

print("Core packages installed. Local analysis requires no cloud key.")

cmd = (
    os.getenv("TESSERACT_CMD")
    or shutil.which("tesseract")
    or r"C:\Program Files\Tesseract-OCR\tesseract.exe"
)

try:
    langs = subprocess.check_output(
        [cmd, "--list-langs"], timeout=6,
        stderr=subprocess.STDOUT, text=True,
    )
    print("OCR:", "English ready" if "eng" in langs.split() else "Install English language data")
except (OSError, subprocess.SubprocessError):
    print("OCR unavailable. Install Tesseract and set TESSERACT_CMD in .env.")

speech = os.getenv("WHISPER_MODEL") and importlib.util.find_spec("faster_whisper")
print("Local speech:", "configured, model not loaded" if speech else "off")
print("Groq audio:", "key present, consent required" if os.getenv("GROQ_API_KEY") else "off")

from routing import configs, discover_gemini, prompt_for, validate

providers = {name: (model, key) for name, model, key in configs()}
parts = ["Build a website", "Maybe add payments later"]

for name in ("Gemini", "Groq", "Ollama"):
    print("\n---", name, "---")

    if name not in providers:
        print("Not enabled for text")
        continue

    model, key = providers[name]

    if "--live" not in sys.argv:
        print("Configured, untested. Model:", model)
        continue

    from app import generate

    try:
        if name == "Gemini":
            model = discover_gemini(key) if model == "auto" else model.removeprefix("models/")

        print("Model:", model)
        start = time.monotonic()

        raw = generate(name, model, key, prompt_for(parts), diagnostic=True)
        print("Response time:", round(time.monotonic() - start, 2), "seconds")
        print("Raw synthetic response:", raw)

        hints = validate(raw, parts)
        print("Validated hints:", json.dumps(hints, indent=2, ensure_ascii=False))
        print("Matched fragments:", len(hints), "/", len(parts))

        first = hints.get(0, {})
        second = hints.get(1, {})
        ok = (
            len(hints) == len(parts)
            and first.get("category") == "Deliverables"
            and first.get("unclear") is False
            and second.get("category") == "Features"
            and second.get("unclear") is True
        )

        if ok:
            print(name, "passed classification check")
        else:
            print(name, "response needs review")
            print("Expected: 0 Deliverables/confirmed, 1 Features/unclear")

    except Exception as e:
        status = getattr(getattr(e, "response", None), "status_code", None)
        print(name, "failed:", status or type(e).__name__)
        if status == 503:
            print("Provider temporarily unavailable.")
        elif status == 429:
            print("Rate limit or quota reached.")
        else:
            print("Check model, server, key and quota.")

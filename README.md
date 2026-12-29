# BriefReady

A client says, **“We need a bakery website by June. Maybe add online payments later.”** Should the developer include payments in the quote?

BriefReady keeps payments open until the client decides. It puts the website in confirmed scope, flags the missing launch date and shows the exact words behind each decision. Freelancers, agencies and project teams can review the result, ask follow-up questions and share a brief with the client.

[Live product](https://briefready-ldbr.onrender.com) · [Download the project](https://github.com/abhinavg0002-cpu/BriefReady/archive/refs/heads/main.zip) · [Run locally](#run-locally) · [Try a request](#try-a-request) · [Architecture](#architecture) · [Testing](#testing) · [Team](#team)

## Product videos

- [Full product demo — BriefReady](https://drive.google.com/file/d/1E0rWSaK540C1hh_86Qm3HL0LoauNDwbw/view?usp=drivesdk) — Walkthrough of the workflow and key features.
- [Launch video — BriefReady](https://drive.google.com/file/d/1XCTsgvmZ9pXm6ISnpd802HxS9oE9CEYS/view?usp=drivesdk) — A short product overview.

## Run locally

Download and extract the ZIP, or clone the repository. Open the folder containing `app.py`. The web interface is already built. You need Python 3.12 or 3.13 and an internet connection for the first installation. The basic workflow runs without an API key.

**Windows** — Open PowerShell in the project folder and run

```powershell
.\Start-BriefReady.bat
```

**macOS or Linux** — Run these commands in a terminal

```bash
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
python -m waitress --listen=127.0.0.1:5050 app:app
```

**Docker** — With Docker Compose installed, run `docker compose up --build`. The named volume keeps accounts and briefs between runs. This installation has its own database and includes English OCR.

Keep the server running and open **[BriefReady on this computer](http://127.0.0.1:5050)**. Choose **Lights on**, then **Sign up**. Use a password of 10–128 characters. Opening the HTML file directly skips the server that handles accounts and uploads.

## Try a request

Paste this message and select **Build brief**.

> We need a modern website for our bakery. Customers must browse the menu and order cakes. Maybe add online payments later. Our team will provide photos. Budget is ₹40,000. Launch by 10 June.

| Where to go | What to try |
| --- | --- |
| **Evidence** | Select a quote to find it in the original message. Check which requirements are confirmed, unclear or excluded. Ask what “modern” means before committing to a style. |
| **Priority** | Mark the menu as a must-have. Leave payments open. Priority tells the team how important a feature is. Confirmation records whether the client agreed to it. |
| **Questions** | Open **Draft a client message** and choose WhatsApp or email. Copy the draft to send it yourself. Use **Review reply** to enter “No online payments” and check the exclusion before applying it. |
| **Brief** | Add a title, open **Delivery progress** and tick a task. Check that excluded work stays off the checklist. Choose **Team** for the evidence appendix or **Client** for a shorter brief. Copy, save Markdown or use **Print / PDF**. |
| **Saved briefs** | After autosave, reopen a version to check progress. Search, rename or delete a saved version. Use **New brief** for a separate project. |
| **Edit message** | Add “Include a shopping cart” and rebuild. Open **Compare scope with a saved version** and choose the earlier bakery brief. Review the extra work against the original budget and deadline. |

For a conflict check, enter both “Launch by 10 June” and “Launch by 20 June” in a fresh request. Review the competing dates together before applying the client's reply. Wording changes can also appear in comparisons, so the reviewer makes the final call.

Use the theme switch to change between light and dark modes. Account settings include reduced motion, display name, password changes and account deletion. Log out and sign back in to return to saved work.

### Documents, screenshots and voice

Attach one file at a time. Use **Expand** to check and correct the extracted wording before building the brief. Page numbers and transcript times help locate the source.

| Input | Requirements |
| --- | --- |
| TXT, DOCX, PDF | UTF-8 text, Word paragraphs and tables, or PDFs up to 12 pages. Pages with embedded text use the text layer. |
| JPG, PNG, WebP and scanned PDFs | Install Tesseract with English data. Set `TESSERACT_CMD` in `.env` if needed. OCR reads printed words. |
| MP3, WAV, M4A, OGG, FLAC, WebM, MP4 or microphone | Use a short clip of up to three minutes. Configure transcription below. Recording requires microphone permission and localhost or HTTPS. |

Keep each file under 11 MB and the combined request within 24,000 characters and 600 fragments.

## Architecture

```mermaid
flowchart LR
    A[Client text or file] --> B[Review extracted text]
    B --> C[Split into numbered fragments]
    C --> D[Flask analysis API]
    D --> E[Optional model routing]
    E --> F[Validate IDs and categories]
    C --> G[Browser rules and evidence]
    F --> G
    G --> H[Review scope and client replies]
    H --> I[(Database versions)]
    H --> J[Client or team brief]
```

- **Traceable evidence.** The model returns classifications against numbered fragments. The server checks IDs, types, allowed categories and any supplied quotes. The interface takes the wording from the source and highlights it. A correct quote can still be misclassified, so each decision is editable.
- **Automatic fallback.** Flask tries enabled providers in order and keeps the most complete valid result. Local rules check uncertainty, exclusions and possible conflicts even when no provider responds. The coverage indicator measures available information. The client still decides scope.
- **Version history.** SQLite keeps accounts and snapshots together in a local installation. PostgreSQL is available through DATABASE_URL for persistent cloud storage. Each comparison uses an earlier version selected by the reviewer. Both exports use the same reviewed requirements.

### APIs, models and libraries

| Component | Technology and purpose |
| --- | --- |
| Interface | React, JavaScript, CSS and esbuild. Space Grotesk and Archivo Black are bundled with the page. |
| Server | Python, Flask, Waitress, Flask-Limiter, Werkzeug, Requests and python-dotenv. SQLite stores accounts and briefs locally. PostgreSQL stores them on the hosted service when configured. |
| Application API | `POST /extract` reads attachments. `POST /analyze` classifies fragments. `/api/*` manages accounts and versions. `GET /health` checks the server. |
| Text models | Google Gemini GenerateContent with `gemini-3.5-flash-lite`, Groq Chat Completions with `openai/gpt-oss-20b`, and local Ollama with `qwen2.5:3b`. These are the team's tested configurations. Available models vary by account. |
| Extraction | pypdfium2, python-docx, Pillow and Tesseract. Optional local faster-whisper or Groq Audio Transcriptions with `whisper-large-v3-turbo`. |
| Data and templates | User-supplied requests and replies, synthetic test cases, hand-written classification rules and project-specific brief and message templates. No external training dataset or custom model training. |

### Enable optional services

On Windows, after the first launch, run `.\Configure-AI.bat` in the project folder. On other platforms, run `python configure_ai.py` in the active environment. Alternatively, copy `.env.example` to `.env` and fill in only the settings you need.

- **Cloud text** — Set the matching `GEMINI_API_KEY` and `GEMINI_MODEL`, or `GROQ_API_KEY` and `GROQ_MODEL`. Each enabled provider may receive the complete reviewed text during fallback. Only enable services approved for that data.
- **Local text** — Start Ollama, run `ollama pull qwen2.5:3b` and set `OLLAMA_MODEL=qwen2.5:3b`. The native server connects to port 11434 on the same machine.
- **Audio** — Install `faster-whisper` in the project environment and set `WHISPER_MODEL=base` for local transcription. The first run downloads the model. Alternatively, configure a Groq key and check the audio consent box before uploading or recording.

Restart after configuration. Run `python check_setup.py` in the project environment to inspect setup. Add `--live` to send a synthetic classification request to each enabled provider. This uses provider quota and tests text only.

## Hosting

The root `render.yaml` defines a Render Docker web service in Singapore and a PostgreSQL database, both on the free plan. The database connection is injected by Render. The following setup uses a fresh hosted database; it does not copy local accounts or briefs.

1. Connect the repository to Render and create a Blueprint from the root `render.yaml`.
2. Review the plan and confirm both resources are free. Wait for the web service deployment to finish.
3. Check the service's HTTPS URL and `/health`, then create a test account, save a brief and sign in again.
4. The baseline requirements workflow works with local rules. If authorised, add provider keys through the web service's Environment settings, never through GitHub. Audio transcription requires an enabled speech provider. Local Ollama is not included in the hosted container.

Run a private-window test before sharing the URL. The free web service may sleep after inactivity and take about a minute to wake. The free PostgreSQL database expires after 30 days. Export important briefs and arrange continued storage before expiry.

For other hosts, use the Dockerfile and set `HTTPS_ONLY=1`. Configure `DATABASE_URL` to a PostgreSQL connection string using the host's private environment variables, or mount persistent writable storage at `/data` for SQLite. Supabase PostgreSQL is an optional alternative when long-lived managed storage is needed; it is not required for this configuration. The supplied Compose service uses cloud provider settings from the environment. Host Ollama and local speech require separate container setup.

## Testing

During internal prototype reviews, the team recorded these issues and changes.

| Feedback | Change | How to check |
| --- | --- | --- |
| Extracted text was hard to review in a small box. | Added an expanded editor. | Attach a text file, expand it and correct one sentence. |
| A client correction required starting over. | Added message editing and version comparison. | Change a deadline, rebuild and compare the versions. |
| The change log moved while scrolling. | Kept the log in the normal page layout. | Scroll a long brief and check that the log moves with the page. |
| The analysis provider label distracted from the scope. | Moved provider details under the source. | Open the analysis details when checking fallback. |

The local engine passed 21 baseline examples and 30 targeted regression cases, including conflicting dates, exclusions and compound questions. These are development cases used to improve the rules. Independent user testing and a broader accuracy study are still pending.

<details>
<summary>Reproduce the checks or rebuild the frontend</summary>

Use a fresh checkout with no provider credentials. Install the Python requirements first. The OCR fixture requires English Tesseract and DejaVu Sans. Browser tests use Playwright Chromium.

```bash
npm test
python -m pip install reportlab playwright
python -m playwright install chromium
python test.py
python test_routing.py
python test_storage.py
python flow.py
python review_flow.py
```

The API tests cover documents, OCR and simulated audio. Routing tests simulate provider failures. Browser tests cover signup, saved briefs, mobile upload, replies, scope changes, progress and exports. Use a real recording to check the configured speech service. The storage regression test covers restart persistence, account isolation, rename and deletion. To test PostgreSQL as well, set BRIEF_TEST_DATABASE_URL to a disposable test database; never use the deployed database.

To edit the frontend, run `npm ci`, change the source files and run `npm run build` to regenerate `BriefReady.html`.

</details>

## Team

| Team member | Role and contribution |
| --- | --- |
| **Apoorva Lakkakula** | **Team Leader & AI Developer** — Leads development of the core AI engine, Gemini integration, requirement analysis, classification, ambiguity detection and question generation. |
| **Abhinav Gunda** | **Backend Developer** — Handles Flask, API endpoints, evidence verification and response validation. |
| **Shrujana Katkuri** | **Frontend & UI/UX Developer** — Builds the React dashboard, input review and editable brief interface. |
| **Yamini Koritala** | **Architecture & Integration** — Designs the system architecture, connects the components and manages deployment configuration and documentation. |

## Future enhancements

- Let clients answer open questions and sign off on a specific brief through a shared link.
- Distinguish wording changes from additional work when comparing versions.
- Evaluate classification on anonymised requests labelled by independent reviewers.
- Support multilingual voice notes and mixed-language client messages.

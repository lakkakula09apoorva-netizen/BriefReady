FROM python:3.12-slim
RUN apt-get update && apt-get install -y --no-install-recommends tesseract-ocr tesseract-ocr-eng && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt && useradd -m studio && mkdir /data && chown studio /data
COPY app.py routing.py accounts.py intake.py BriefReady.html ./
RUN mkdir instance && chown studio instance
ENV BRIEF_DB=/data/brief.sqlite
USER studio
EXPOSE 5050
CMD ["sh","-c","exec waitress-serve --port=${PORT:-5050} app:app"]

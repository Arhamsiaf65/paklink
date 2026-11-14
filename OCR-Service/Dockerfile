# syntax=docker/dockerfile:1
FROM python:3.10-slim

# OpenCV / PaddleOCR runtime libraries
RUN apt-get update \
    && apt-get install -y --no-install-recommends libgl1 libglib2.0-0 libgomp1 \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY requirements.txt .
# Cache mount: rebuilds reuse the ~200 MB of Paddle wheels instead of re-downloading them.
RUN --mount=type=cache,target=/root/.cache/pip pip install --retries 10 --timeout 120 -r requirements.txt

COPY main.py plates.py evaluate_video.py ./

EXPOSE 8000
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000"]

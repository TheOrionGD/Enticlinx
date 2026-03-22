FROM python:3.11-slim

WORKDIR /app

# ✅ Install system dependencies (REQUIRED for healthcheck + stability)
RUN apt-get update && apt-get install -y \
    curl \
    build-essential \
    && rm -rf /var/lib/apt/lists/*

# ✅ Copy and install dependencies
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# ✅ Copy app
COPY . .

# ✅ Environment
ENV PYTHONPATH=/app

EXPOSE 8000

# ✅ Start API
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000"]
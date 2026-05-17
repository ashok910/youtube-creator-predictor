FROM python:3.11-slim

WORKDIR /app

# system deps for LightGBM
RUN apt-get update && apt-get install -y --no-install-recommends \
    libgomp1 gcc g++ && \
    rm -rf /var/lib/apt/lists/*

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# download textblob corpora
RUN python -m textblob.download_corpora

COPY . .

# create dirs
RUN mkdir -p models data

EXPOSE 5000

CMD ["gunicorn", "--bind", "0.0.0.0:5000", "--workers", "2", "--timeout", "120", "wsgi:app"]

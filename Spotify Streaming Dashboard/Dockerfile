# Pake base image Python yang ringan
FROM python:3.9-slim

# Bikin directory kerja di dalem container
WORKDIR /app

# Copy file requirements dulu buat di-install
COPY requirements.txt .

# Install semua dependencies
RUN pip install --no-cache-dir -r requirements.txt

# Copy semua sisa file project lu ke dalem container
COPY . .

# Expose port yang dipake Streamlit (default 8501)
EXPOSE 8501

# Command buat nge-run aplikasinya
CMD ["streamlit", "run", "app.py", "--server.port=8501", "--server.address=0.0.0.0"]

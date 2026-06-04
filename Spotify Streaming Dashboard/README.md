# Audio Analytics Archive
A comprehensive, elegant data exploration dashboard for personal streaming history, designed with a premium minimalist aesthetic.

---

## Overview
**Audio Analytics Archive** adalah instrumen analisis data yang dirancang untuk membedah pola mendengarkan musik secara personal. Proyek ini memproses data arsip streaming mentah menjadi visualisasi interaktif yang memberikan wawasan kuantitatif mengenai preferensi audiens dan karakteristik audio dalam antarmuka yang profesional dan *clean*.

## Preview Dashboard
<p align="center">
  <img src="./Assets/Screenshots1.png" width="45%" />
  <img src="./Assets/Screenshots2.png" width="45%" />
</p>
*(Catatan: Anda dapat memperbarui screenshot ini dengan tampilan UI yang baru).*

## Core Features
- **Clean Minimalist UI:** Antarmuka bergaya *dark mode* elegan, terinspirasi dari *dashboard* analitik tingkat enterprise (tanpa *sidebar* yang mengganggu).
- **Temporal Engagement & Trends:** Analisis deret waktu (time-series) untuk frekuensi pemutaran harian dan komparasi garis waktu untuk artis-artis teratas (*Multi-line chart*).
- **Audio Profile Distribution:** Audit karakteristik audio mendalam menggunakan *Box Plot* (sebaran Energy, Danceability, Valence) dan *Radar Chart*.
- **Listening Hierarchy:** Eksplorasi hierarki dari Genre ke Artis menggunakan *Sunburst Chart* interaktif.
- **Behavioral Heatmap:** Pemetaan kebiasaan mendengarkan berdasarkan Hari vs Jam.
- **Dynamic Control Panel:** Filter navigasi (*Time Horizon, Genre, Artists*) yang tersembunyi rapi di dalam *collapsible expander*.

## Tech Stack
- **Language:** Python 3.9+
- **Framework:** Streamlit
- **Visualization:** Plotly Express & Plotly Graph Objects
- **Data Manipulation:** Pandas, NumPy

## Local Setup

1. **Clone Repository**
   ```bash
   git clone https://github.com/reithvxz/sonic-identity-archive.git
   cd sonic-identity-archive
   ```

2. **Install Dependencies**
   ```bash
   pip install -r requirements.txt
   ```

3. **Run Application**
   ```bash
   streamlit run app.py
   ```

## Dataset Schema

Aplikasi ini mensimulasikan dan memproses data dengan atribut lanjutan:
- `timestamp`: Waktu pemutaran lagu.
- `track`: Judul lagu yang diputar.
- `artist`: Nama artis/musisi.
- `genre`: Kategori genre musik.
- `energy`: Intensitas audio (0.0 - 1.0).
- `danceability`: Tingkat kecocokan untuk menari (0.0 - 1.0).
- `valence`: Sifat musikal / *mood* (positif/negatif).
- `acousticness`: Metrik akustik (0.0 - 1.0).
- `liveness`: Kehadiran penonton (0.0 - 1.0).

---
Developed by **Okan Athallah Maredith** | Technology & Data Science Student @ Universitas Airlangga
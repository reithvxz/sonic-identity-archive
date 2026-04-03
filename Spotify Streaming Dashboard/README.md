# SONIC IDENTITY: DIGITAL STREAMING ARCHIVE
A comprehensive data exploration dashboard for personal streaming history.

---

## Overview
**Sonic Identity** adalah instrumen analisis data yang dirancang untuk membedah pola mendengarkan musik secara personal. Proyek ini memproses data arsip streaming mentah menjadi visualisasi interaktif yang memberikan wawasan kuantitatif mengenai preferensi audiens dan karakteristik audio.

## Preview Dashboard
<p align="center">
  <img src="./Assets/Screenshots1.png" width="45%" />
  <img src="./Assets/Screenshots2.png" width="45%" />
</p>

## Core Features
- **Temporal Engagement:** Analisis deret waktu (time-series) untuk melacak frekuensi pemutaran harian.
- **Genre Composition:** Visualisasi distribusi kategori musik menggunakan Donut Chart.
- **Audio Profile Audit:** Pemetaan korelasi antara *Energy Index* dan *Popularity Score* melalui Scatter Plot.
- **Dynamic Filtering:** Kontrol parameter data melalui pemilihan multi-genre secara real-time.

## Tech Stack
- **Language:** Python 3.9+
- **Framework:** Streamlit
- **Visualization:** Plotly Express
- **Data Manipulation:** Pandas, NumPy

## Local Setup

1. **Clone Repository**
   ```bash
   git clone [https://github.com/reithvxz/sonic-identity-archive.git](https://github.com/reithvxz/sonic-identity-archive.git)
   cd sonic-identity-archive

2. **Install Dependencies**
   ```bash
   pip install -r requirements.txt

3. **Run Application**
   ```bash
   streamlit run app.py

## Dataset Schema

Aplikasi ini memproses data dengan atribut sebagai berikut:
timestamp: Waktu pemutaran lagu.
track: Judul lagu yang diputar.
artist: Nama artis/musisi.
genre: Kategori genre musik.
energy: Indeks energi audio (0.0 - 1.0).
popularity: Skor popularitas lagu berdasarkan database.

Developed by Okan Athallah Maredith Technology & Data Science Student @ Universitas Airlangga
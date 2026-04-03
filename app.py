import streamlit as st
import pandas as pd
import numpy as np
import plotly.express as px

# --- 1. PAGE CONFIGURATION ---
st.set_page_config(
    page_title="Sonic Identity | Digital Archive",
    page_icon="🧊",
    layout="wide"
)

# --- 2. APPLE GLASSMORPHISM STYLING ---
st.markdown("""
    <style>
    @import url('https://fonts.googleapis.com/css2?family=SF+Pro+Display:wght@400;600&family=Inter:wght@400;700&display=swap');
    
    /* Background Utama: Soft Gradient */
    .stApp {
        background: radial-gradient(circle at top right, #1e1e1e, #121212);
        color: #FFFFFF;
    }

    /* Glassmorphism Effect for Cards */
    div[data-testid="stMetric"] {
        background: rgba(255, 255, 255, 0.03);
        backdrop-filter: blur(20px);
        -webkit-backdrop-filter: blur(20px);
        border: 1px solid rgba(255, 255, 255, 0.1);
        border-radius: 16px;
        padding: 20px;
        box-shadow: 0 8px 32px 0 rgba(0, 0, 0, 0.37);
    }

    /* Sidebar Glass Effect */
    section[data-testid="stSidebar"] {
        background: rgba(0, 0, 0, 0.4) !important;
        backdrop-filter: blur(30px);
        -webkit-backdrop-filter: blur(30px);
        border-right: 1px solid rgba(255, 255, 255, 0.05);
    }

    /* Typography */
    h1, h2, h3 {
        font-family: 'SF Pro Display', 'Inter', sans-serif;
        font-weight: 600;
        letter-spacing: -0.02em;
    }

    div[data-testid="stMetricValue"] {
        color: #1DB954; /* Spotify Green tetap jadi aksen */
        font-weight: 700;
    }

    /* Filter Styling */
    .stMultiSelect div[data-baseweb="select"] {
        background-color: rgba(255, 255, 255, 0.05);
        border: 1px solid rgba(255, 255, 255, 0.1);
        border-radius: 8px;
    }
    </style>
    """, unsafe_allow_html=True)

# --- 3. CLEAN DATA ENGINE ---
@st.cache_data
def load_archive_data():
    """Generates a clean synthetic dataset for streaming analysis."""
    np.random.seed(42)
    tracks = ["Midnight City", "Starboy", "Nightcall", "Blinding Lights", "After Hours", "Genesis", "Resonance", "Telephones", "Pink + White", "Nights"]
    artists = ["M83", "The Weeknd", "Kavinsky", "The Weeknd", "The Weeknd", "Grimes", "HOME", "Vacations", "Frank Ocean", "Frank Ocean"]
    genres = ["Electronic", "R&B", "Synthwave", "Pop", "R&B", "Art Pop", "Indie", "Indie", "R&B", "R&B"]
    
    data_list = []
    for _ in range(400):
        idx = np.random.randint(0, len(tracks))
        data_list.append({
            "timestamp": pd.to_datetime(f"2026-03-{np.random.randint(1,31)} {np.random.randint(0,23)}:00"),
            "track": tracks[idx],
            "artist": artists[idx],
            "genre": genres[idx],
            "energy": np.random.uniform(0.3, 0.9),
            "popularity": np.random.randint(40, 100),
            "duration_ms": np.random.randint(180000, 250000)
        })
    return pd.DataFrame(data_list)

df_raw = load_archive_data()

# --- 4. SIDEBAR: MULTI-SELECT INTERFACE ---
with st.sidebar:
    st.image("https://upload.wikimedia.org/wikipedia/commons/1/19/Spotify_logo_without_text.svg", width=40)
    st.markdown("### Data Control")
    
    # Update: Multiselect untuk fleksibilitas lebih tinggi
    available_genres = sorted(df_raw['genre'].unique())
    selected_genres = st.multiselect(
        "Select Genres to Analyze",
        options=available_genres,
        default=available_genres
    )
    
    st.markdown("---")
    st.caption("Okan Athallah Maredith | TSD UNAIR")

# Filtering logic
if not selected_genres:
    st.warning("Please select at least one genre to display the dashboard.")
    st.stop()

df = df_raw[df_raw['genre'].isin(selected_genres)]

# --- 5. DASHBOARD LAYOUT ---
st.title("Sonic Identity Dashboard")
st.write("A quantitative exploration of personal auditory archives.")

# Key Performance Indicators (KPIs)
m1, m2, m3, m4 = st.columns(4)
with m1:
    st.metric("Total Plays", f"{len(df):,}")
with m2:
    st.metric("Unique Artists", df['artist'].nunique())
with m3:
    st.metric("Mean Energy", f"{df['energy'].mean():.2f}")
with m4:
    st.metric("Top Genre", df['genre'].mode()[0])

st.write("")

# Main Visualization Grid
col_left, col_right = st.columns([1.5, 1])

with col_left:
    st.markdown("### Temporal Engagement")
    # Time-series analysis
    ts_data = df.resample('D', on='timestamp').size().reset_index(name='count')
    fig_ts = px.area(ts_data, x='timestamp', y='count', color_discrete_sequence=['#1DB954'])
    fig_ts.update_layout(
        plot_bgcolor='rgba(0,0,0,0)',
        paper_bgcolor='rgba(0,0,0,0)',
        xaxis=dict(showgrid=False, title=None),
        yaxis=dict(gridcolor='rgba(255,255,255,0.05)', title="Daily Plays"),
        margin=dict(t=10, b=10, l=0, r=0),
        height=320
    )
    st.plotly_chart(fig_ts, use_container_width=True, config={'displayModeBar': False})

with col_right:
    st.markdown("### Distribution Matrix")
    genre_dist = df['genre'].value_counts().reset_index()
    fig_donut = px.pie(genre_dist, values='count', names='genre', hole=0.75,
                       color_discrete_sequence=px.colors.sequential.Greens_r)
    fig_donut.update_traces(textinfo='none')
    fig_donut.update_layout(
        showlegend=True,
        paper_bgcolor='rgba(0,0,0,0)',
        margin=dict(t=10, b=10, l=0, r=0),
        height=320,
        legend=dict(font=dict(color="rgba(255,255,255,0.7)", size=10))
    )
    st.plotly_chart(fig_donut, use_container_width=True, config={'displayModeBar': False})

# Detailed Analysis Section
st.write("---")
st.markdown("### Audio Profile Audit")
fig_scatter = px.scatter(
    df, x="energy", y="popularity", 
    color="genre", size="duration_ms",
    hover_name="track",
    color_discrete_sequence=px.colors.qualitative.Safe
)
fig_scatter.update_layout(
    plot_bgcolor='rgba(255,255,255,0.02)',
    paper_bgcolor='rgba(0,0,0,0)',
    margin=dict(t=20, b=20, l=0, r=0),
    xaxis=dict(title="Energy Index", gridcolor='rgba(255,255,255,0.05)'),
    yaxis=dict(title="Popularity Score", gridcolor='rgba(255,255,255,0.05)'),
    legend=dict(font=dict(color="white"))
)
st.plotly_chart(fig_scatter, use_container_width=True, config={'displayModeBar': False})

# Footer Data Table
with st.expander("Inspection: Raw Data Archive"):
    st.dataframe(
        df[["timestamp", "track", "artist", "genre", "energy"]].sort_values(by="timestamp", ascending=False),
        use_container_width=True,
        hide_index=True
    )
import streamlit as st
import pandas as pd
import numpy as np
import plotly.express as px
import plotly.graph_objects as go
from datetime import timedelta

# --- 1. PAGE CONFIGURATION ---
st.set_page_config(
    page_title="Audio Analytics",
    page_icon="📊",
    layout="wide",
    initial_sidebar_state="collapsed"
)

# --- 2. CLEAN MINIMALIST STYLING ---
st.markdown("""
    <style>
    @import url('https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&display=swap');
    
    /* Background & Typography */
    .stApp {
        background-color: #0E1117;
        color: #C9D1D9;
        font-family: 'Inter', sans-serif;
    }

    [data-testid="collapsedControl"] { display: none; }

    /* Headers */
    h1, h2, h3, h4, h5 {
        font-family: 'Inter', sans-serif;
        font-weight: 600;
        color: #F0F6FC;
        letter-spacing: -0.01em;
        margin-bottom: 0.2rem;
    }

    /* KPI Cards */
    div[data-testid="stMetric"] {
        background-color: #161B22;
        border: 1px solid #30363D;
        border-radius: 8px;
        padding: 16px 20px;
        box-shadow: 0 1px 3px rgba(0,0,0,0.12), 0 1px 2px rgba(0,0,0,0.24);
        transition: all 0.2s ease-in-out;
    }
    
    div[data-testid="stMetric"]:hover {
        border-color: #58A6FF;
    }

    div[data-testid="stMetricValue"] {
        color: #FFFFFF !important;
        font-weight: 600;
        font-size: 1.8rem !important;
    }
    
    div[data-testid="stMetricLabel"] {
        color: #8B949E !important;
        font-size: 0.85rem !important;
        font-weight: 500;
        text-transform: uppercase;
        letter-spacing: 0.05em;
    }

    /* Expander / Filters */
    .streamlit-expanderHeader {
        background-color: #161B22;
        border-radius: 8px;
        border: 1px solid #30363D;
        color: #C9D1D9;
        font-weight: 500;
    }
    
    .streamlit-expanderContent {
        border: 1px solid #30363D;
        border-top: none;
        border-radius: 0 0 8px 8px;
        background-color: #0D1117;
    }

    /* Input Widgets */
    .stMultiSelect div[data-baseweb="select"], .stDateInput > div {
        background-color: #0D1117 !important;
        border: 1px solid #30363D !important;
        border-radius: 6px !important;
        color: #C9D1D9 !important;
    }

    /* Scrollbar */
    ::-webkit-scrollbar { width: 6px; height: 6px; }
    ::-webkit-scrollbar-track { background: transparent; }
    ::-webkit-scrollbar-thumb { background: #30363D; border-radius: 3px; }
    ::-webkit-scrollbar-thumb:hover { background: #58A6FF; }

    /* Plotly margin adjustment */
    .stPlotlyChart { margin-bottom: -15px; }
    
    /* Horizontal rule */
    hr {
        border: 0;
        height: 1px;
        background: #30363D;
        margin: 1.5rem 0;
    }
    </style>
    """, unsafe_allow_html=True)

# --- 3. DATA ENGINE ---
@st.cache_data
def load_data():
    np.random.seed(42)
    artists_catalog = {
        "The Weeknd": {"genre": "R&B", "energy_base": 0.6, "dance_base": 0.7, "valence_base": 0.5},
        "Daft Punk": {"genre": "Electronic", "energy_base": 0.8, "dance_base": 0.8, "valence_base": 0.6},
        "Frank Ocean": {"genre": "Alternative R&B", "energy_base": 0.4, "dance_base": 0.5, "valence_base": 0.4},
        "Kendrick Lamar": {"genre": "Hip Hop", "energy_base": 0.7, "dance_base": 0.7, "valence_base": 0.5},
        "Tame Impala": {"genre": "Psychedelic Pop", "energy_base": 0.6, "dance_base": 0.6, "valence_base": 0.6},
        "Arctic Monkeys": {"genre": "Indie Rock", "energy_base": 0.8, "dance_base": 0.5, "valence_base": 0.5},
        "Kavinsky": {"genre": "Synthwave", "energy_base": 0.7, "dance_base": 0.6, "valence_base": 0.3},
        "M83": {"genre": "Electronic", "energy_base": 0.7, "dance_base": 0.5, "valence_base": 0.4},
        "Tyler, The Creator": {"genre": "Hip Hop", "energy_base": 0.6, "dance_base": 0.6, "valence_base": 0.5},
        "Beach House": {"genre": "Dream Pop", "energy_base": 0.4, "dance_base": 0.4, "valence_base": 0.3}
    }
    tracks_per_artist = {
        "The Weeknd": ["Blinding Lights", "Starboy", "Save Your Tears", "Die For You", "The Hills"],
        "Daft Punk": ["Get Lucky", "One More Time", "Harder Better", "Around the World"],
        "Frank Ocean": ["Pink + White", "Nights", "Thinkin Bout You", "Chanel"],
        "Kendrick Lamar": ["HUMBLE.", "DNA.", "Alright", "Money Trees"],
        "Tame Impala": ["The Less I Know", "Let It Happen", "Borderline"],
        "Arctic Monkeys": ["Do I Wanna Know?", "505", "R U Mine?", "Fluorescent"],
        "Kavinsky": ["Nightcall", "Wayfarer", "Pacific Coast"],
        "M83": ["Midnight City", "Wait", "Outro"],
        "Tyler, The Creator": ["EARFQUAKE", "See You Again", "NEW MAGIC WAND"],
        "Beach House": ["Space Song", "Myth", "Lazuli"]
    }

    data_list = []
    start_date = pd.to_datetime("2026-01-01")
    for _ in range(2000):
        artist = np.random.choice(list(artists_catalog.keys()))
        track = np.random.choice(tracks_per_artist[artist])
        props = artists_catalog[artist]
        energy = np.clip(np.random.normal(props["energy_base"], 0.1), 0, 1)
        danceability = np.clip(np.random.normal(props["dance_base"], 0.1), 0, 1)
        valence = np.clip(np.random.normal(props["valence_base"], 0.15), 0, 1)
        acousticness = np.clip(1.0 - energy + np.random.normal(0, 0.1), 0, 1)
        liveness = np.clip(np.random.normal(0.2, 0.1), 0, 1)
        timestamp = start_date + timedelta(days=np.random.randint(0, 90), hours=np.random.normal(15, 5))
        data_list.append({
            "timestamp": timestamp, "track": track, "artist": artist, "genre": props["genre"],
            "energy": energy, "danceability": danceability, "valence": valence,
            "acousticness": acousticness, "liveness": liveness,
            "popularity": np.random.randint(50, 100), "duration_ms": np.random.randint(150000, 300000)
        })
        
    df = pd.DataFrame(data_list)
    df['day_of_week'] = df['timestamp'].dt.day_name()
    df['hour'] = df['timestamp'].dt.hour
    df['date'] = df['timestamp'].dt.date
    df['week'] = df['timestamp'].dt.to_period('W').apply(lambda r: r.start_time)
    return df

df_raw = load_data()

# --- 4. HEADER & CLEAN FILTERS ---
st.title("Audio Analytics Archive")
st.markdown("<p style='color: #8B949E; margin-top:-10px; font-size: 0.95rem;'>Quantitative exploration of listening patterns and auditory features.</p>", unsafe_allow_html=True)

with st.expander("🛠️ Filters & Controls", expanded=False):
    f_col1, f_col2, f_col3 = st.columns(3)
    with f_col1:
        min_date = df_raw['date'].min()
        max_date = df_raw['date'].max()
        date_range = st.date_input("Time Horizon", [min_date, max_date], min_value=min_date, max_value=max_date)
    with f_col2:
        available_genres = sorted(df_raw['genre'].unique())
        selected_genres = st.multiselect("Genres", options=available_genres, default=available_genres)
    with f_col3:
        available_artists = sorted(df_raw[df_raw['genre'].isin(selected_genres)]['artist'].unique())
        selected_artists = st.multiselect("Artists", options=available_artists, default=available_artists)

if len(date_range) != 2:
    st.warning("Please select a valid time horizon.")
    st.stop()
    
start_date, end_date = date_range
mask = (
    (df_raw['date'] >= start_date) & 
    (df_raw['date'] <= end_date) &
    (df_raw['genre'].isin(selected_genres)) &
    (df_raw['artist'].isin(selected_artists))
)
df = df_raw[mask]

if df.empty:
    st.error("No records found for the selected filters.")
    st.stop()

# --- 5. MAIN DASHBOARD LAYOUT ---
# KPIs
kpi1, kpi2, kpi3, kpi4, kpi5 = st.columns(5)
with kpi1: st.metric("Total Streams", f"{len(df):,}")
with kpi2: st.metric("Unique Artists", df['artist'].nunique())
with kpi3: st.metric("Listening Time", f"{(df['duration_ms'].sum() / 60000):,.0f} min")
with kpi4: st.metric("Top Genre", df['genre'].mode()[0] if not df.empty else "N/A")
with kpi5: st.metric("Avg Danceability", f"{df['danceability'].mean():.2f}")

st.write("") 

# Base Plotly styling for minimalist theme
clean_layout = dict(
    plot_bgcolor='rgba(0,0,0,0)', 
    paper_bgcolor='rgba(22, 27, 34, 0.5)', # Match metric background slightly
    margin=dict(t=50, b=30, l=30, r=30),
    font=dict(color="#8B949E", family="Inter"),
    title_font=dict(color="#F0F6FC", size=16, family="Inter", weight="bold"),
    hoverlabel=dict(bgcolor="#161B22", font_size=13, font_family="Inter", bordercolor="#30363D"),
    colorway=['#58A6FF', '#3FB950', '#A371F7', '#D29922', '#F85149']
)

# ROW 1: Trends
col_ts, col_line = st.columns(2)

with col_ts:
    ts_data = df.groupby('date').size().reset_index(name='Streams')
    fig_ts = px.area(ts_data, x='date', y='Streams', title="Stream Activity Over Time")
    fig_ts.update_layout(**clean_layout, height=320, hovermode="x unified")
    fig_ts.update_traces(fillcolor='rgba(88, 166, 255, 0.2)', line=dict(color='#58A6FF', width=2))
    fig_ts.update_xaxes(showgrid=False, title="")
    fig_ts.update_yaxes(gridcolor='#30363D', title="")
    st.plotly_chart(fig_ts, use_container_width=True, config={'displayModeBar': False})

with col_line:
    top_3_artists = df['artist'].value_counts().head(3).index.tolist()
    line_data = df[df['artist'].isin(top_3_artists)].groupby(['week', 'artist']).size().reset_index(name='Streams')
    fig_line = px.line(line_data, x='week', y='Streams', color='artist', title="Top 3 Artists Trend")
    fig_line.update_layout(**clean_layout, height=320, hovermode="x unified", legend_title="")
    fig_line.update_traces(line=dict(width=2.5))
    fig_line.update_xaxes(showgrid=False, title="")
    fig_line.update_yaxes(gridcolor='#30363D', title="")
    st.plotly_chart(fig_line, use_container_width=True, config={'displayModeBar': False})

# ROW 2: Distributions & Deep Analytics
col_radar, col_box, col_heat = st.columns(3)

with col_radar:
    categories = ['Energy', 'Danceability', 'Valence', 'Acousticness', 'Liveness']
    avg_features = [df['energy'].mean(), df['danceability'].mean(), df['valence'].mean(), df['acousticness'].mean(), df['liveness'].mean()]
    fig_radar = go.Figure()
    fig_radar.add_trace(go.Scatterpolar(
        r=avg_features, theta=categories, fill='toself',
        fillcolor='rgba(163, 113, 247, 0.3)', line=dict(color='#A371F7', width=2), name='Profile'
    ))
    fig_radar.update_layout(**clean_layout, height=320, title="Aggregate Sonic Profile")
    fig_radar.update_layout(polar=dict(
        radialaxis=dict(visible=True, range=[0, 1], gridcolor="#30363D", tickfont=dict(color="#8B949E")),
        angularaxis=dict(gridcolor="#30363D", linecolor="#30363D")
    ))
    st.plotly_chart(fig_radar, use_container_width=True, config={'displayModeBar': False})

with col_box:
    # Melt dataframe for box plot
    df_melted = df.melt(value_vars=['energy', 'danceability', 'valence'], var_name='Feature', value_name='Value')
    fig_box = px.box(df_melted, x='Feature', y='Value', color='Feature', title="Audio Feature Distribution")
    fig_box.update_layout(**clean_layout, height=320, showlegend=False)
    fig_box.update_xaxes(title="")
    fig_box.update_yaxes(gridcolor='#30363D', title="", range=[0, 1.1])
    st.plotly_chart(fig_box, use_container_width=True, config={'displayModeBar': False})

with col_heat:
    heatmap_data = df.groupby(['day_of_week', 'hour']).size().unstack(fill_value=0)
    days_order = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
    for h in range(24):
        if h not in heatmap_data.columns: heatmap_data[h] = 0
    heatmap_data = heatmap_data[range(24)].reindex(days_order).fillna(0)
    
    # Custom colorscale: Dark -> Blue -> Light Blue
    fig_heat = px.imshow(
        heatmap_data, 
        labels=dict(x="Hour", y="Day", color="Streams"),
        x=heatmap_data.columns, y=heatmap_data.index,
        color_continuous_scale=[[0, '#0D1117'], [0.5, '#1F6FEB'], [1, '#79C0FF']], 
        aspect="auto", title="Listening Heatmap"
    )
    fig_heat.update_layout(**clean_layout, height=320, coloraxis_showscale=False)
    fig_heat.update_xaxes(tickmode='linear', tick0=0, dtick=4)
    st.plotly_chart(fig_heat, use_container_width=True, config={'displayModeBar': False})

# ROW 3: Hierarchy and Bar
col_sun, col_bar = st.columns([1.5, 1.5])

with col_sun:
    # Sunburst: Genre -> Artist
    sun_data = df.groupby(['genre', 'artist']).size().reset_index(name='count')
    # Filter to top genres to prevent clutter
    top_genres = df['genre'].value_counts().head(5).index
    sun_data = sun_data[sun_data['genre'].isin(top_genres)]
    fig_sun = px.sunburst(sun_data, path=['genre', 'artist'], values='count', title="Listening Hierarchy")
    fig_sun.update_layout(**clean_layout, height=350)
    fig_sun.update_traces(marker=dict(colors=px.colors.qualitative.Pastel))
    st.plotly_chart(fig_sun, use_container_width=True, config={'displayModeBar': False})

with col_bar:
    top_artists = df['artist'].value_counts().head(7).reset_index()
    top_artists.columns = ['Artist', 'Streams']
    fig_bar = px.bar(top_artists, x='Streams', y='Artist', orientation='h', title="Top Artists (Volume)")
    fig_bar.update_layout(**clean_layout, height=350, coloraxis_showscale=False)
    fig_bar.update_traces(marker_color='#3FB950')
    fig_bar.update_xaxes(showgrid=False, title="")
    fig_bar.update_yaxes(autorange="reversed", title="")
    st.plotly_chart(fig_bar, use_container_width=True, config={'displayModeBar': False})

# ROW 4: Data Table
st.markdown("<hr>", unsafe_allow_html=True)
with st.expander("Raw Archive Data"):
    st.dataframe(
        df[["timestamp", "track", "artist", "genre", "energy", "danceability", "valence"]].sort_values(by="timestamp", ascending=False).head(100),
        use_container_width=True,
        hide_index=True
    )
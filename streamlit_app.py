"""Streamlit entry point for the existing nursery sampling lesson."""

from pathlib import Path
from base64 import b64encode

import streamlit as st

ROOT = Path(__file__).resolve().parent

st.set_page_config(page_title="苗床巡检记录本", layout="wide")
st.html("""
<style>
[data-testid="stMainBlockContainer"] { padding: 0; max-width: none; }
[data-testid="stAppViewContainer"] { background: #fbf8ef; }
[data-testid="stHeader"] { background: transparent; pointer-events: none; }
[data-testid="stHeader"] * { pointer-events: none !important; }
[data-testid="stHeader"] :is(button, a, [role="button"]) { pointer-events: auto !important; }
</style>
""")

page = (ROOT / "index.html").read_text(encoding="utf-8")
styles = (ROOT / "styles.css").read_text(encoding="utf-8")
for filename in ("tray.webp", "field.webp"):
    data = b64encode((ROOT / filename).read_bytes()).decode("ascii")
    styles = styles.replace(f"url({filename})", f"url(data:image/webp;base64,{data})")
math_script = (ROOT / "math.js").read_text(encoding="utf-8")
atlas_script = (ROOT / "atlas.js").read_text(encoding="utf-8")
lab_script = (ROOT / "lab.js").read_text(encoding="utf-8")

# An auto-sized iframe should track content height rather than its own viewport.
page = page.replace(
    '<link rel="stylesheet" href="styles.css">',
    f"<style>{styles}\nbody {{ min-height: 0; }} @media(min-width:1111px) {{.heading {{padding-right: 115px;}}}} @media(max-width:1110px) {{.heading {{margin-top:42px;}}}}</style>",
)
for source in ("math.js", "atlas.js", "lab.js"):
    page = page.replace(f'<script defer src="{source}"></script>', "")
page = page.replace(
    "</body>", f"<script>{math_script}</script><script>{atlas_script}</script><script>{lab_script}</script></body>",
)
st.iframe(page, height="content", alt="苗床巡检与不放回抽样实验")

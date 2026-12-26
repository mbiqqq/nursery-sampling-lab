"""Streamlit entry point for the existing nursery sampling lesson."""

from pathlib import Path

import streamlit as st

ROOT = Path(__file__).resolve().parent

st.set_page_config(page_title="苗床巡检记录本", layout="wide")
st.html("""
<style>
[data-testid="stMainBlockContainer"] { padding: 0; max-width: none; }
[data-testid="stAppViewContainer"] { background: #F7F9F4; }
[data-testid="stHeader"] { background: transparent; pointer-events: none; }
[data-testid="stHeader"] button { pointer-events: auto; }
</style>
""")

page = (ROOT / "index.html").read_text(encoding="utf-8")
styles = (ROOT / "styles.css").read_text(encoding="utf-8")
math_script = (ROOT / "math.js").read_text(encoding="utf-8")
lab_script = (ROOT / "lab.js").read_text(encoding="utf-8")

# An auto-sized iframe should track content height rather than its own viewport.
page = page.replace(
    '<link rel="stylesheet" href="styles.css">',
    f"<style>{styles}\nbody {{ min-height: 0; }}</style>",
)
for source in ("math.js", "lab.js"):
    page = page.replace(f'<script defer src="{source}"></script>', "")
page = page.replace('href="运行说明.md"', 'href="#tool-record"')
page = page.replace(
    "</footer>",
    "</footer><details id='tool-record' class='section'><summary>工具记录</summary>"
    "<p>网页、交互、教学文案及本次 Streamlit 部署适配由 OpenAI Codex（ChatGPT）辅助完成。</p></details>",
)
# Keep the visible scroll position consistent with the standalone page on reset.
embedded_navigation = """
<script>
for (const id of ["restart", "guess-start"]) {
  document.getElementById(id).addEventListener("click", () => {
    document.getElementById("tool-record").open = false;
    window.frameElement?.scrollIntoView({ block: "start" });
  });
}
</script>
"""
page = page.replace(
    "</body>",
    f"<script>{math_script}</script><script>{lab_script}</script>"
    f"{embedded_navigation}</body>",
)
st.iframe(page, height="content", alt="苗床巡检与不放回抽样实验")

# 苗床巡检记录本

这是《概率论与数理统计》的不放回抽样实验。首轮固定 16 格、4 格病株、查 4 格，先预测是否一定能查到，然后观看逐格查找并解释补事件。解锁后可调参数、模拟 200 轮及重新开始。

## 本地运行

需要 Python 3.10 或更新版本。运行以下命令。

    python -m pip install -r requirements.txt
    python -m streamlit run streamlit_app.py

本目录的 index.html 也可直接用浏览器打开。在线入口会把原网页的样式与脚本送入 Streamlit iframe，计算均在访问者的浏览器执行。

## Community Cloud 部署

选择包含这些文件的 GitHub 仓库、main 分支和 streamlit_app.py。依赖见 requirements.txt，无需 Secrets。部署与更新由 Streamlit Community Cloud 管理。

## 工具记录

初始网页、交互与教学文案，以及 Streamlit 部署适配由 OpenAI Codex（ChatGPT）辅助完成。页面上的简短署名是显示文字。运行说明包含交互测试和上一轮回归记录。

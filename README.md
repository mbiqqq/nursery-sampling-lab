# 苗床巡检记录本

[在线实验](https://nursery-sampling-lab.streamlit.app/) · 《概率论与数理统计》 · 不放回抽样与补事件

16 格里有 4 格病株。盲选 4 格，一定能查到吗？点选温室里的四格或随机抽样，先猜再逐格揭晓。锁定同样的位置，在第二盘交换病株和正常苗，构造相反的结局。点选每一步，观察正常格与总数如何同时减少。回到首轮，用两类抽法、1,820 组点阵和 200 轮模拟互相验证。用两张联动图比较命中率和多查一格带来的增量，最后解答受潮种子题，回顾个人判断和巡检方案。

## 离线教学

完整下载并解压仓库，直接打开 index.html。实验使用本地 HTML、CSS、JavaScript 与 glass.webp、tray.webp、field.webp，无需安装依赖，不需要网络。网页右上角可查看 8 分钟教学设计。详见 [运行说明](运行说明.md)。

## Streamlit 入口

使用 Python 3.10 或 3.12，安装 requirements.txt 中固定版本的 Streamlit。Community Cloud 入口为 main 分支的 streamlit_app.py，无需 Secrets。

    python -m pip install -r requirements.txt
    python -m streamlit run streamlit_app.py

## 制作记录

本项目为教学展示版本。OpenAI Codex 辅助页面、交互、教学文案和部署。设计探索使用 Product Design 与 Creative Production，温室、育苗盘及田野为 OpenAI ImageGen 生成的原创插画。工具说明见网页页脚和各区源码。

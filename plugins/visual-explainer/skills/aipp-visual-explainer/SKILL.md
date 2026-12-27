---
name: aipp-visual-explainer
description: 在 AIPP 里将流程、代码改动、数据和方案比较做成交互式图解或可复用制品。
---

# Visual Explainer · 交互图解

先提炼用户需要理解的一个问题。按因果顺序画出关键节点，或按相同维度并排比较方案。优先使用原生 HTML、CSS 和内联 SVG，标签能直接阅读，缺失的数据保留为空。区分实测数据与演示数据。用按钮逐步突出当前节点，交互要支持键盘、窄窗口和减少动画偏好。

一次性演示使用 preview_code，用户要重复使用时通过 get_artifact_workspace 写单文件入口，show_artifact 发布后用 capture_artifact_screenshot 检查。需要可编辑流程图时交付 Mermaid 或 draw.io。内容转义，避免外部依赖和上传用户资料。不能预览时说明限制并交付可打开的文件。结尾简述图解中的结论。

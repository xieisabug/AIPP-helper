---
name: aipp-godot-editor
description: 连接已打开的 Godot 编辑器，读取场景树、节点、布局和运行状态。
---

# Godot Editor MCP

需在目标项目安装并启用 2026.12.11 的 Godot Editor MCP - Addon。配套插件见 https://github.com/hybridindie/godot-mcp/releases/tag/2026.12.11 中的 godot_mcp_addon.zip。未获项目变更授权时只说明安装方式，不修改项目。无需重新下载 Godot。

服务默认使用 9080 端口。如遇 Windows 端口保留或占用，可在 AIPP 能力包连接的环境变量中填入 `{"GODOT_MCP_BRIDGE_URL":"ws://127.0.0.1:19080"}`，并在 Godot 插件中设置相同的本机地址和端口。重新连接后再核对项目。不要修改系统端口保留规则。

先运行 godot_health_check 或 godot_get_server_info，确认版本和连接的项目。多个项目时必须定位用户指定的那个。读取树、节点和关联脚本后给出节点路径和证据。修改前先预览变更，保留原值，改后重读。服务启动成功不代表项目已连接。

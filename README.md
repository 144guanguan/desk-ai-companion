# Mochi · 桌面 AI 伴侣（iPhone 11 Pro Max OLED 原型）

纯黑 `#000000` OLED 屏 + 60fps 矢量灵动眼睛 + 合成机器人音效 + 番茄钟 + 触摸眼神追踪 + 语音对话流程原型（Phase 1，零依赖可离线运行）。

## 一、 快速启动

```bash
cd /Users/admin/.gemini/antigravity/scratch/desk-ai-companion
python3 serve.py
```

如需在 iPhone Safari 里授权**麦克风**，改用 HTTPS 启动：

```bash
python3 serve.py --https
```

## 二、 在 iPhone 11 Pro Max 上变成“真·桌面硬件”

1. 手机与电脑连**同一个 Wi-Fi**。
2. Safari 打开终端打印的 `http://你的电脑IP:8765`（或 `https://` 地址）。
3. 点击底部 **分享 → 添加到主屏幕**。
4. 从桌面图标启动，横放摆在显示器旁边，点一下 **TAP TO WAKE** 即可解锁音效和屏幕常亮。

## 三、 玩法与手势

- **拖拽屏幕**：眼睛会跟着你的手指/鼠标转。
- **单击眼睛**：揉/戳它一下（Boop），会眨眼弹跳并发出音效。
- **双击屏幕**（或点右上角 `•••`）：展开/收起底部玻璃控制栏。
- **2 分钟无操作**：自动进入 `困倦 (sleepy)` 状态并飘出 `z`。
- **番茄钟**：25 分钟专注模式，底部带极细 OLED 进度条，结束会笑眼提醒。
- **模拟对话**：完整演示 `倾听 → 思考 → 说话(声波) → 切换情绪` 的交互链路。
- **电脑键盘快捷键**：`1~9/0` 切换 10 种表情，`空格` 对话，`F` 番茄钟，`M` 控制栏。

## 四、 Phase 2 接入大模型 / 语音 / Webhook

打开 `src/brain.js`，把 `BACKEND_URL` 改成你的 FastAPI / Node 服务地址，后端只需实现：

```http
POST /chat
Content-Type: application/json

{ "text": "用户说的话" }
```

返回：

```json
{
  "mood": "happy",
  "text": "1~2 句短回复",
  "audio_url": "可选 TTS 音频地址"
}
```

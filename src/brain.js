/**
 * Phase 2 Ready AI Brain Adapter.
 * Right now runs local playful demo replies so you can test the full
 * listening -> thinking -> speaking -> mood reaction loop immediately.
 * Later, point BACKEND_URL at your FastAPI / Node server returning:
 *   { "mood": "happy", "text": "短回复", "audio_url": "..." }
 */

export const BACKEND_URL = '';

const DEMO_REPLIES = [
  { mood: 'happy', text: '我在呢！今天也要一起把进度往前推一点点。' },
  { mood: 'focus', text: '专注模式已就绪，需要我开个 25 分钟番茄钟吗？' },
  { mood: 'shy', text: '嘿嘿，一直盯着我看我会不好意思的。' },
  { mood: 'shock', text: '哇，刚刚是不是听到有个 bug 飞过去了？' },
  { mood: 'happy', text: '坐久啦，顺便喝口水、活动一下脖子吧！' },
  { mood: 'thinking', text: '等我接上你的大模型后端，我就能陪你聊代码了。' },
];

let demoIdx = 0;

export async function askCompanion(userText = '') {
  if (BACKEND_URL) {
    const res = await fetch(`${BACKEND_URL}/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: userText }),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  }

  const reply = DEMO_REPLIES[demoIdx % DEMO_REPLIES.length];
  demoIdx += 1;
  return reply;
}

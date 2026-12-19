import express from 'express';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

dotenv.config();
const app = express();
const here = path.dirname(fileURLToPath(import.meta.url));
app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});
app.use(express.json({ limit: '30mb' }));
app.use(express.static(path.join(here, 'www')));
app.post('/api/chat', async (req, res) => {
  try {
    const { messages } = req.body || {};
    if (!Array.isArray(messages) || !messages.length) return res.status(400).json({ error: 'الرسائل غير صالحة.' });
    if (!process.env.AI_API_KEY || !process.env.AI_BASE_URL || !process.env.AI_MODEL) {
      return res.status(503).json({ error: 'لم يتم إعداد محرك الذكاء الاصطناعي على الخادم بعد.' });
    }
    const endpoint = process.env.AI_BASE_URL.replace(/\/+$/, '') + '/chat/completions';
    const upstream = await fetch(endpoint, {
      method: 'POST',
      headers: { Authorization: `Bearer ${process.env.AI_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: process.env.AI_MODEL,
        messages: messages.map(m => ({ role: ['system','user','assistant'].includes(m.role) ? m.role : 'user', content: Array.isArray(m.content) ? m.content : String(m.content ?? '') })),
        temperature: 0.7
      })
    });
    const result = await upstream.json().catch(() => ({}));
    if (!upstream.ok) return res.status(upstream.status).json({ error: result?.error?.message || 'تعذر على مزود الذكاء الاصطناعي تنفيذ الطلب.' });
    const reply = result?.choices?.[0]?.message?.content;
    if (typeof reply !== 'string') return res.status(502).json({ error: 'وصل رد غير مفهوم من مزود الذكاء الاصطناعي.' });
    res.json({ reply });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'حدث خطأ في الخادم.' });
  }
});
const port = process.env.PORT || 3000;
app.listen(port, () => console.log(`As2al AI server listening on ${port}`));

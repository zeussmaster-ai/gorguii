const express = require('express');
const router = express.Router();
const Anthropic = require('@anthropic-ai/sdk');
const { createClient } = require('@supabase/supabase-js');
const axios = require('axios');
const fs = require('fs');
const path = require('path');

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_ANON_KEY);

const systemPrompt = fs.readFileSync(
  path.join(__dirname, '../awa/system_prompt.md'),
  'utf-8'
);

// Vérification Meta webhook
router.get('/', (req, res) => {
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];

  if (mode === 'subscribe' && token === process.env.WHATSAPP_VERIFY_TOKEN) {
    return res.status(200).send(challenge);
  }
  res.sendStatus(403);
});

// Réception messages WhatsApp
router.post('/', async (req, res) => {
  res.sendStatus(200);

  const entry = req.body?.entry?.[0];
  const change = entry?.changes?.[0];
  const message = change?.value?.messages?.[0];

  if (!message || message.type !== 'text') return;

  const from = message.from;
  const text = message.text.body;

  try {
    const response = await callAwa(from, text);
    await sendWhatsAppMessage(from, response);
  } catch (err) {
    console.error('Erreur Awa:', err.message);
  }
});

async function callAwa(userPhone, userMessage) {
  // Récupère l'historique récent (5 derniers messages)
  const { data: history } = await supabase
    .from('messages')
    .select('role, content')
    .eq('user_phone', userPhone)
    .order('created_at', { ascending: false })
    .limit(5);

  const messages = (history || []).reverse().map((m) => ({
    role: m.role,
    content: m.content,
  }));
  messages.push({ role: 'user', content: userMessage });

  const completion = await anthropic.messages.create({
    model: 'claude-sonnet-4-6',
    max_tokens: 300,
    system: systemPrompt,
    messages,
  });

  const replyText = completion.content[0].text;

  // Sauvegarde échange
  await supabase.from('messages').insert([
    { user_phone: userPhone, role: 'user', content: userMessage },
    { user_phone: userPhone, role: 'assistant', content: replyText },
  ]);

  return replyText;
}

async function sendWhatsAppMessage(to, text) {
  await axios.post(
    `https://graph.facebook.com/v19.0/${process.env.WHATSAPP_PHONE_NUMBER_ID}/messages`,
    {
      messaging_product: 'whatsapp',
      to,
      type: 'text',
      text: { body: text },
    },
    {
      headers: {
        Authorization: `Bearer ${process.env.WHATSAPP_ACCESS_TOKEN}`,
        'Content-Type': 'application/json',
      },
    }
  );
}

module.exports = router;

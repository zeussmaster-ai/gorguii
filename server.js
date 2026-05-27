require('dotenv').config();
const express = require('express');
const webhookRouter = require('./routes/webhook');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());

app.get('/', (req, res) => {
  res.json({ status: 'Gorguii running', agent: 'Awa' });
});

app.use('/webhook', webhookRouter);

app.listen(PORT, () => {
  console.log(`Gorguii server on port ${PORT}`);
});

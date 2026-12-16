/**
 * DRIO Studio — WhatsApp OTP Verification Bot Server
 *
 * Sends real 6-digit verification codes from your WhatsApp (077 581 8552)
 * directly to the customer's +94 WhatsApp number and verifies their input!
 *
 * Run:
 *   npm install
 *   npm start
 * Scan the QR code once using WhatsApp -> Linked Devices on your phone.
 */

const crypto = require('crypto');
const express = require('express');
const cors = require('cors');
const qrcode = require('qrcode-terminal');
const { Client, LocalAuth } = require('whatsapp-web.js');

const PORT = process.env.PORT || 3001;
const OTP_EXPIRY_MS = 5 * 60 * 1000; // 5 minutes
const MAX_ATTEMPTS = 5;

const app = express();
app.use(cors());
app.use(express.json());

// In-memory OTP store: phoneDigits -> { codeHash, expiresAt, attempts }
const otpStore = new Map();
let whatsappReady = false;
let latestQr = null;

function normalizePhoneDigits(raw) {
  const digits = String(raw || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('94') && digits.length >= 11) return digits;
  if (digits.startsWith('0') && digits.length === 10) return `94${digits.slice(1)}`;
  if (digits.length === 9) return `94${digits}`;
  return digits;
}

function hashOtp(phoneDigits, code) {
  return crypto.createHash('sha256').update(`${phoneDigits}:${code}`).digest('hex');
}

// Initialize WhatsApp Web Client (Persists session in .wwebjs_auth)
const client = new Client({
  authStrategy: new LocalAuth({ clientId: 'drio-studio' }),
  puppeteer: {
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  }
});

client.on('qr', (qr) => {
  latestQr = qr;
  whatsappReady = false;
  console.log('\n=== SCAN THIS QR WITH DRIO STUDIO WHATSAPP (077 581 8552) ===');
  qrcode.generate(qr, { small: true });
});

client.on('ready', () => {
  whatsappReady = true;
  latestQr = null;
  console.log('✅ DRIO Studio WhatsApp OTP Bot is READY!');
});

client.on('disconnected', (reason) => {
  whatsappReady = false;
  console.log('⚠️ WhatsApp disconnected:', reason);
});

client.initialize().catch((err) => {
  console.error('Failed to initialize WhatsApp client:', err.message);
});

// Health Check Endpoint
app.get('/api/health', (req, res) => {
  res.json({
    ok: true,
    service: 'DRIO Studio WhatsApp OTP Bot',
    whatsappReady,
    awaitingQrScan: Boolean(latestQr)
  });
});

// Send 6-Digit Verification Code to Customer's WhatsApp
app.post('/api/otp/send', async (req, res) => {
  const phoneDigits = normalizePhoneDigits(req.body?.phone);
  if (phoneDigits.length < 11) {
    return res.status(400).json({ ok: false, error: 'Invalid Sri Lankan phone number.' });
  }

  if (!whatsappReady) {
    return res.status(503).json({
      ok: false,
      error: 'WhatsApp Bot is not connected yet. Scan the QR code in the bot terminal.'
    });
  }

  const code = String(crypto.randomInt(100000, 999999));
  otpStore.set(phoneDigits, {
    codeHash: hashOtp(phoneDigits, code),
    expiresAt: Date.now() + OTP_EXPIRY_MS,
    attempts: 0
  });

  const chatId = `${phoneDigits}@c.us`;
  const message = [
    '🔐 *DRIO Studio — Verification Code*',
    '',
    `Your verification code is: *${code}*`,
    '',
    'This code expires in 5 minutes.',
    'If you did not request this, please ignore this message.'
  ].join('\n');

  try {
    const isRegistered = await client.isRegisteredUser(chatId);
    if (!isRegistered) {
      return res.status(400).json({
        ok: false,
        error: `Number +${phoneDigits} is not registered on WhatsApp.`
      });
    }

    await client.sendMessage(chatId, message);
    return res.json({
      ok: true,
      sent: true,
      phone: `+${phoneDigits}`,
      expiresInSeconds: OTP_EXPIRY_MS / 1000
    });
  } catch (err) {
    console.error('WhatsApp send error:', err);
    return res.status(500).json({
      ok: false,
      error: 'Failed to send WhatsApp message: ' + err.message
    });
  }
});

// Verify Customer's Entered 6-Digit Code
app.post('/api/otp/verify', (req, res) => {
  const phoneDigits = normalizePhoneDigits(req.body?.phone);
  const code = String(req.body?.code || '').trim();

  const record = otpStore.get(phoneDigits);
  if (!record) {
    return res.status(400).json({ ok: false, verified: false, error: 'No verification code requested for this number.' });
  }

  if (Date.now() > record.expiresAt) {
    otpStore.delete(phoneDigits);
    return res.status(400).json({ ok: false, verified: false, error: 'Verification code expired. Please resend.' });
  }

  record.attempts += 1;
  if (record.attempts > MAX_ATTEMPTS) {
    otpStore.delete(phoneDigits);
    return res.status(429).json({ ok: false, verified: false, error: 'Too many wrong attempts. Request a new code.' });
  }

  const matches = hashOtp(phoneDigits, code) === record.codeHash;
  if (!matches) {
    return res.status(400).json({ ok: false, verified: false, error: 'Incorrect verification code.' });
  }

  otpStore.delete(phoneDigits);
  return res.json({ ok: true, verified: true, phone: `+${phoneDigits}` });
});

app.listen(PORT, () => {
  console.log(`🚀 DRIO Studio WhatsApp Bot Server running at http://localhost:${PORT}`);
});

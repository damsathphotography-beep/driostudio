# DRIO Studio — WhatsApp OTP Bot

This bot connects your **DRIO Studio WhatsApp (`077 581 8552`)** so when customers enter their `LK +94` number on your website and click **Send code via WhatsApp**, the bot automatically sends a 6-digit verification code from your WhatsApp and verifies that they typed the exact code you sent.

## How to Run on Windows / VPS / Render / Railway

1. Install **Node.js (LTS)** from https://nodejs.org (if not already installed).
2. Open a terminal inside `d:\DRIO STUDIO\whatsapp-otp-bot`:
   ```powershell
   npm install
   npm start
   ```
3. On the first run, a QR code will appear in the terminal.
4. On your phone, open **WhatsApp → Linked Devices → Link a Device** and scan the QR code.
5. Once it prints `✅ DRIO Studio WhatsApp OTP Bot is READY!`, paste `http://localhost:3001` (or your hosted bot URL like `https://drio-bot.onrender.com`) into:
   - `js/data.js` → `whatsappBotUrl`
   - OR **Owner Control Panel → 6. Sync & Bot**

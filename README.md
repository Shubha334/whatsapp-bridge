# WhatsApp Bridge Setup Guide

This Node.js bridge is required to handle QR-based WhatsApp logins for the CRM.

## Prerequisites
- Node.js (v16 or higher)
- VPS or a server that supports long-running Node.js processes.

## Installation Steps
1. Navigate to the `whatsapp-bridge` directory:
   ```bash
   cd whatsapp-bridge
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Start the bridge:
   ```bash
   npm start
   ```
   *Note: For production, use a process manager like `pm2`:*
   ```bash
   pm2 start server.js --name whatsapp-bridge
   ```

## Laravel Configuration
Ensure your `.env` file in the Laravel `core` directory has the correct bridge URL:
```env
WHATSAPP_BRIDGE_URL=http://localhost:3000
```

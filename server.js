import { makeWASocket, useMultiFileAuthState, DisconnectReason } from '@whiskeysockets/baileys';
import express from 'express';
import cors from 'cors';
import QRCode from 'qrcode';
import pino from 'pino';
import fs from 'fs';
import path from 'path';

const app = express();
app.use(cors());
app.use(express.json());

app.get('/', (req, res) => {
    res.send('WhatsApp Bridge is running!');
});

const sessions = new Map();
const logger = pino({ level: 'info' });

async function createSession(sessionId, res) {
    const authPath = `./sessions/${sessionId}`;
    const { state, saveCreds } = await useMultiFileAuthState(authPath);

    const sock = makeWASocket({
        auth: state,
        printQRInTerminal: false,
        logger: logger
    });

    sessions.set(sessionId, sock);

    sock.ev.on('creds.update', saveCreds);

    sock.ev.on('connection.update', async (update) => {
        const { connection, lastDisconnect, qr } = update;

        if (qr) {
            const qrImage = await QRCode.toDataURL(qr);
            if (res && !res.headersSent) {
                res.status(200).json({ status: 'qr', qr: qrImage });
            }
        }

        if (connection === 'close') {
            const shouldReconnect = (lastDisconnect.error)?.output?.statusCode !== DisconnectReason.loggedOut;
            console.log('connection closed due to ', lastDisconnect.error, ', reconnecting ', shouldReconnect);
            if (shouldReconnect) {
                createSession(sessionId);
            } else {
                sessions.delete(sessionId);
                fs.rmSync(authPath, { recursive: true, force: true });
            }
        } else if (connection === 'open') {
            console.log('opened connection');
            // Notify Laravel via Webhook if needed
        }
    });

    sock.ev.on('messages.upsert', async (m) => {
        // Handle incoming messages and send to Laravel Webhook
        console.log(JSON.stringify(m, undefined, 2));
    });

    return sock;
}

app.post('/session/create', async (req, res) => {
    const { sessionId } = req.body;
    if (!sessionId) return res.status(400).json({ error: 'Session ID required' });
    
    try {
        await createSession(sessionId, res);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.get('/session/status/:sessionId', (req, res) => {
    const { sessionId } = req.params;
    const sock = sessions.get(sessionId);
    if (!sock) return res.status(404).json({ status: 'not_found' });
    
    res.json({ status: sock.user ? 'connected' : 'connecting', user: sock.user });
});

app.post('/message/send', async (req, res) => {
    const { sessionId, to, text } = req.body;
    const sock = sessions.get(sessionId);
    if (!sock) return res.status(404).json({ error: 'Session not found' });

    try {
        const id = to.includes('@') ? to : `${to}@s.whatsapp.net`;
        await sock.sendMessage(id, { text });
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`WhatsApp Bridge running on port ${PORT}`);
});

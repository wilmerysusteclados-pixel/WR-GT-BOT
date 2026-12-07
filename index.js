const { default: makeWASocket, useMultiFileAuthState, DisconnectReason } = require('@whiskeysockets/baileys');
const qrcode = require('qrcode-terminal');
const MI_NUMERO = '18392320680';
const CODIGO_GRUPO = 'C6f7uMPGfI6FUN3tQtOihP';
let advertencias = {};
async function startBot() {
  const { state, saveCreds } = await useMultiFileAuthState('sesion');
  const sock = makeWASocket({ auth: state, printQRInTerminal: false });
  sock.ev.on('creds.update', saveCreds);
  sock.ev.on('connection.update', async (update) => {
    const { connection, lastDisconnect, qr } = update;
    if (qr) {
      qrcode.generate(qr, { small: true });
      try {
        const code = await sock.requestPairingCode(MI_NUMERO);
        console.log('TU CODIGO DE 8 DIGITOS ES: ' + code);
      } catch(e) { console.log('Error codigo:', e.message); }
    }
    if (connection === 'close') {
      const shouldReconnect = lastDisconnect.error.output.statusCode !== DisconnectReason.loggedOut;
      if (shouldReconnect) startBot();
    } else if (connection === 'open') {
      console.log('BOT CONECTADO BRO');
      try {
        const idGrupo = await sock.groupAcceptInvite(CODIGO_GRUPO);
        console.log('BOT ENTRO AL GRUPO, ID ES: ' + idGrupo);
      } catch(e) { console.log('Ya estaba en el grupo o error:', e.message); }
    }
  });
  sock.ev.on('messages.upsert', async ({ messages }) => {
    const msg = messages[0];
    if (!msg.message || msg.key.fromMe) return;
    const grupo = msg.key.remoteJid;
    if (!grupo.endsWith('@g.us')) return;
    const texto = msg.message.conversation || msg.message.extendedTextMessage?.text || '';
    const remitente = msg.key.participant;
    if (texto === '.id') {
      await sock.sendMessage(grupo, { text: 'ID de este grupo:\n' + grupo });
      return;
    }
    if (/(https?:\/\/|www\.|chat\.whatsapp\.com)/i.test(texto)) {
      try {
        await sock.sendMessage(grupo, { delete: msg.key });
        advertencias[remitente] = (advertencias[remitente] || 0) + 1;
        if (advertencias[remitente] >= 2) {
          await sock.groupParticipantsUpdate(grupo, [remitente], 'remove');
          await sock.sendMessage(grupo, { text: '🚫 SPAM = FUERA.' });
        } else {
          await sock.sendMessage(grupo, { text: '⚠️ NO SPAM. 1 advertencia y fuera.' });
        }
      } catch(e) { console.log(e); }
    }
  });
}
startBot();

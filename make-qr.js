// Saves join-qr.png (a QR code for the game's address on this Mac).
// Usage: npm run qr        or: npm run qr -- 192.168.1.50
import QRCode from 'qrcode';
import { lanAddress } from './lan.js';

const PORT = Number(process.env.PORT) || 3000;


const ip = process.argv[2] || process.env.BINGO_PUBLIC_HOST || (await lanAddress());
if (!ip) {
  console.error('Could not find this Mac\'s network address. Pass it in: npm run qr -- 192.168.1.50');
  process.exit(1);
}
const url = `http://${ip}:${PORT}/`;
await QRCode.toFile('join-qr.png', url, { width: 1000, margin: 2 });
console.log(`Saved join-qr.png for ${url}`);

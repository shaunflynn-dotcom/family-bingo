// Saves join-qr.png (a QR code for the game's address on this Mac).
// Usage: npm run qr        or: npm run qr -- 192.168.1.50
import os from 'node:os';
import QRCode from 'qrcode';

const PORT = Number(process.env.PORT) || 3000;

function lanAddress() {
  const ips = Object.values(os.networkInterfaces()).flat()
    .filter((n) => n && n.family === 'IPv4' && !n.internal).map((n) => n.address);
  return ips.find((a) => a.startsWith('192.168.')) || ips.find((a) => a.startsWith('10.')) || ips[0];
}

const ip = process.argv[2] || process.env.BINGO_PUBLIC_HOST || lanAddress();
if (!ip) {
  console.error('Could not find this Mac\'s network address. Pass it in: npm run qr -- 192.168.1.50');
  process.exit(1);
}
const url = `http://${ip}:${PORT}/`;
await QRCode.toFile('join-qr.png', url, { width: 1000, margin: 2 });
console.log(`Saved join-qr.png for ${url}`);

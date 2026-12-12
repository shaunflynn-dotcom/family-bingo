// Works out this computer's address on the home network, for the join link and QR code.
import os from 'node:os';
import dgram from 'node:dgram';

// Virtual adapters from VMware, VirtualBox, Hyper-V/WSL, Docker, Podman, Parallels and VPNs.
const VIRTUAL = /vmnet|vmware|virtualbox|vbox|vethernet|hyper-v|wsl|docker|podman|bridge|br-|veth|utun|tun|tap|tailscale|zerotier|wireguard|wg\d|parallels|vnic|npcap|loopback|isatap|teredo/i;
const PRIVATE = /^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/;

// Every real-looking IPv4 address, with its adapter name.
export function lanCandidates() {
  const out = [];
  for (const [name, list] of Object.entries(os.networkInterfaces())) {
    for (const net of list || []) {
      if (net.family !== 'IPv4' && net.family !== 4) continue;
      if (net.internal || net.address.startsWith('169.254.')) continue;
      out.push({ name, address: net.address, virtual: VIRTUAL.test(name) });
    }
  }
  return out;
}

// Ask the system which address it would use to reach the internet. No data is sent:
// "connecting" a UDP socket only picks a route. Resolves null if there is no route.
function routeAddress() {
  return new Promise((resolve) => {
    const sock = dgram.createSocket('udp4');
    const done = (v) => { try { sock.close(); } catch {} resolve(v); };
    sock.on('error', () => done(null));
    try {
      sock.connect(53, '1.1.1.1', () => {
        try { done(sock.address().address); } catch { done(null); }
      });
    } catch { done(null); }
    setTimeout(() => done(null), 1000);
  });
}

export async function lanAddress() {
  const all = lanCandidates();
  const real = all.filter((c) => !c.virtual);
  const routed = await routeAddress();
  if (routed && real.some((c) => c.address === routed)) return routed;
  const pick = (list) =>
    list.find((c) => c.address.startsWith('192.168.')) ||
    list.find((c) => c.address.startsWith('10.')) ||
    list.find((c) => PRIVATE.test(c.address)) ||
    list[0];
  return (pick(real) || (routed && { address: routed }) || pick(all) || { address: 'localhost' }).address;
}

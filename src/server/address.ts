import type { IncomingMessage } from 'node:http';
import { isIPv6 } from 'node:net';

/** An IPv6 subscriber holds a whole /64 at least, so limits count the network rather than the address. */
function network(address: string): string {
  if (!isIPv6(address) || address.includes('.')) return address;
  const [head, tail] = address.split('::');
  const groups = head ? head.split(':') : [];
  if (tail !== undefined) {
    const rest = tail ? tail.split(':') : [];
    while (groups.length + rest.length < 8) groups.push('0');
    groups.push(...rest);
  }
  const kept = groups.slice(0, 4).map((g) => parseInt(g, 16));
  return `${kept.map((g) => g.toString(16)).join(':')}::/64`;
}

/**
 * Who is asking. `header` names the one a proxy in front of us writes the visitor's address into; anyone can send it,
 * so only set it when that proxy is the only way in.
 */
export function visitorOf(req: IncomingMessage, header?: string): string {
  const forwarded = header ? req.headers[header.toLowerCase()] : undefined;
  return network(typeof forwarded === 'string' && forwarded ? forwarded : (req.socket.remoteAddress ?? ''));
}

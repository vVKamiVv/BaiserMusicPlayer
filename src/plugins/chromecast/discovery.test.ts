import { EventEmitter } from 'node:events';

import { expect, test } from '@playwright/test';
import Bonjour from 'bonjour-service';

import { type DiscoveredReceiver, startCastDiscovery } from './discovery';

const { Browser } = Bonjour as unknown as {
  Browser: new (
    mdns: EventEmitter,
    options: { type: string },
  ) => ReturnType<Bonjour['find']>;
};

const service = '_googlecast._tcp.local';
const fqdn = `Speaker.${service}`;

const answer = (address: string, { port = 8009, txt = ['id=abc'] } = {}) => ({
  answers: [{ type: 'PTR', name: service, ttl: 120, data: fqdn }],
  additionals: [
    {
      type: 'SRV',
      name: fqdn,
      ttl: 120,
      data: { target: 'Speaker.local', port },
    },
    ...(txt.length
      ? [
          {
            type: 'TXT',
            name: fqdn,
            ttl: 120,
            data: txt.map((it) => Buffer.from(it)),
          },
        ]
      : []),
    { type: 'A', name: 'speaker.local', ttl: 120, data: address },
  ],
});

test('a known receiver follows changes of its address, port and name', () => {
  // The real browser on a fake socket, so nothing reaches the network
  const mdns = Object.assign(new EventEmitter(), { query: () => {} });
  let list: DiscoveredReceiver[] = [];
  let changes = 0;
  const discovery = startCastDiscovery(
    (receivers) => {
      list = receivers;
      changes++;
    },
    {
      server: { mdns },
      find: (options) => new Browser(mdns, options),
      destroy: () => {},
    },
  );
  const receive = (packet: ReturnType<typeof answer>) =>
    mdns.emit('response', packet, { address: '192.168.1.99' });

  try {
    receive(answer('192.168.1.2'));
    receive(answer('192.168.1.2'));
    expect(changes).toBe(1);
    expect(list).toMatchObject([{ id: 'abc', host: '192.168.1.2' }]);

    receive(answer('192.168.1.3'));
    expect(list).toMatchObject([{ id: 'abc', host: '192.168.1.3' }]);

    receive(answer('192.168.1.3', { port: 8010 }));
    expect(list).toMatchObject([{ id: 'abc', port: 8010 }]);

    receive(answer('192.168.1.3', { port: 8010, txt: [] }));
    expect(list).toMatchObject([{ id: 'abc', port: 8010 }]);

    receive(answer('192.168.1.4', { txt: ['id=abc', 'fn=Kitchen'] }));
    expect(list).toHaveLength(1);
    expect(list).toMatchObject([
      { id: 'abc', name: 'Kitchen', host: '192.168.1.4', port: 8009 },
    ]);

    receive(answer('192.168.1.4', { txt: [] }));
    receive(answer('192.168.1.4', { txt: ['id=def'] }));
    expect(list).toHaveLength(1);
    expect(list).toMatchObject([{ id: 'def' }]);

    receive(answer('192.168.1.4', { txt: [] }));
    receive({
      answers: [{ type: 'PTR', name: service, ttl: 0, data: fqdn }],
      additionals: [],
    });
    expect(list).toEqual([]);
  } finally {
    discovery.stop();
  }
});

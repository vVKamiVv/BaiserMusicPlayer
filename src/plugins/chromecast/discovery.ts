import Bonjour from 'bonjour-service';

// Adapted from Venipa/ytmdesktop2; see THIRD_PARTY_CAST.md.
import { isSafeCastHost } from './endpoint';
import {
  normalizeReceiverId,
  sanitizeReceiverName,
  txtRecordString,
} from './receivers';

const log = console;
const QUERY_BURST_MS = [0, 150, 400, 1000];

export type DiscoveredReceiver = {
  id: string;
  name: string;
  host: string;
  port: number;
};

type CastService = {
  name?: string;
  fqdn?: string;
  host?: string;
  port?: number;
  addresses?: string[];
  referer?: { address?: string };
  txt?: Record<string, unknown>;
};

type CastBrowser = {
  on: (
    event: 'up' | 'srv-update' | 'txt-update' | 'down',
    listener: (service: CastService, previous?: CastService) => void,
  ) => void;
  start?: () => void;
  stop: () => void;
  update?: () => void;
};

type MdnsRecord = { type: string; name: string; ttl?: number; data: unknown };
type MdnsPacket = { answers: MdnsRecord[]; additionals: MdnsRecord[] };

function txtField(
  txt: Record<string, unknown> | undefined,
  key: string,
): string | null {
  if (!txt) return null;
  const direct = txtRecordString(txt[key]);
  if (direct) return direct;
  const want = key.toLowerCase();
  for (const [k, v] of Object.entries(txt)) {
    if (k.toLowerCase() === want) return txtRecordString(v);
  }
  return null;
}

function pickHost(service: CastService): string | null {
  const candidates = [
    ...(service.addresses ?? []),
    service.referer?.address,
    service.host,
  ];
  for (const value of candidates) {
    if (typeof value !== 'string' || value.length === 0) continue;
    const host = value.replace(/\.$/, '');
    if (isSafeCastHost(host)) return host;
  }
  return null;
}

function serviceId(service: CastService): string | null {
  return (
    normalizeReceiverId(txtField(service.txt, 'id')) ??
    normalizeReceiverId(service.fqdn)
  );
}

export type CastDiscovery = { search: () => void; stop: () => void };

export function startCastDiscovery(
  onChange: (list: DiscoveredReceiver[]) => void,
  bonjour: Pick<Bonjour, 'server' | 'find' | 'destroy'> = new Bonjour(),
): CastDiscovery {
  const byId = new Map<
    string,
    DiscoveredReceiver & { fqdn?: string; mdnsHost?: string }
  >();
  const browser = bonjour.find({ type: 'googlecast' }) as CastBrowser;
  const queryTimers: ReturnType<typeof setTimeout>[] = [];
  let stopped = false;

  const stop = () => {
    if (stopped) return;
    stopped = true;
    for (const timer of queryTimers) clearTimeout(timer);
    try {
      browser.stop();
    } catch {
      /* ignore */
    }
    try {
      bonjour.destroy();
    } catch {
      /* ignore */
    }
    byId.clear();
  };

  bonjour.server.mdns.on('error', (err: unknown) => {
    if (stopped) return;
    log.warn('discovery socket failed', err);
    stop();
    onChange([]);
  });

  const emit = () => {
    onChange([...byId.values()]);
  };

  const search = () => {
    if (stopped) return;
    try {
      browser.update?.();
    } catch {
      /* ignore */
    }
  };

  // The browser's own copy of a service can lack the TXT record with the ID
  const remove = (service: CastService, exceptId?: string) => {
    const fqdn = service.fqdn?.toLowerCase();
    for (const receiver of byId.values()) {
      if (receiver.fqdn === fqdn && receiver.id !== exceptId)
        byId.delete(receiver.id);
    }
  };

  const onService = (service: CastService, previous?: CastService) => {
    try {
      // An answer without TXT also counts as an update, but it has no ID or name
      if (previous && !service.txt) return;
      const host = pickHost(service);
      if (!host) return;
      const id =
        serviceId(service) ?? normalizeReceiverId(host.replace(/\./g, '-'));
      if (!id) return;
      remove(service, id);
      const name = sanitizeReceiverName(
        txtField(service.txt, 'fn') ||
          txtField(service.txt, 'md') ||
          service.name,
      );
      const port = Number(service.port) || 8009;
      const fqdn = service.fqdn?.toLowerCase();
      const mdnsHost = service.host?.toLowerCase();
      byId.set(id, { id, name, host, port, fqdn, mdnsHost });
      emit();
    } catch (err) {
      log.warn('discovery up failed', err);
    }
  };
  browser.on('up', onService);
  browser.on('srv-update', onService);
  browser.on('txt-update', onService);

  // bonjour-service reports no update when only the address changed
  bonjour.server.mdns.on('response', (packet: MdnsPacket) => {
    const records = [...packet.answers, ...packet.additionals];
    let changed = false;
    for (const receiver of byId.values()) {
      const addresses = records
        .filter(
          (record) =>
            record.type === 'A' &&
            record.ttl !== 0 &&
            record.name.toLowerCase() === receiver.mdnsHost,
        )
        .map((record) => record.data);
      const host = addresses.find(isSafeCastHost);
      if (!host || addresses.includes(receiver.host)) continue;
      byId.set(receiver.id, { ...receiver, host });
      changed = true;
    }
    if (changed) emit();
  });

  browser.on('down', (service: CastService) => {
    remove(service);
    emit();
  });

  try {
    browser.start?.();
  } catch (err) {
    log.warn('discovery start failed', err);
    stop();
  }

  if (!stopped)
    for (const delay of QUERY_BURST_MS) {
      queryTimers.push(setTimeout(search, delay));
    }

  return { search, stop };
}

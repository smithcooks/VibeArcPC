import { describe, expect, it } from 'vitest';
import { agree, Channel, generateKeyPair, pairingCode, pairingKey, sessionKeys, transcript } from './crypto';

/**
 * The protocol's own test vector. The transcript, pairing code and session
 * keys are derived from the `vibearc-connect/v1` context strings in crypto.ts,
 * so they pin that branding: a change to those strings changes every value
 * below. Change both or neither.
 */
const hex = (s: string) => Buffer.from(s, 'hex');

describe('Connect crypto', () => {
  it('matches the phone', () => {
    const client = generateKeyPair(hex('11'.repeat(32)));
    const server = generateKeyPair(hex('22'.repeat(32)));
    const clientNonce = hex('000102030405060708090a0b0c0d0e0f');
    const serverNonce = hex('101112131415161718191a1b1c1d1e1f');
    expect(client.pub.toString('hex')).toBe(
      '040217e617f0b6443928278f96999e69a23a4f2c152bdf6d6cdf66e5b80282d4ed194a7debcb97712d2dda3ca85aa8765a56f45fc758599652f2897c65306e5794',
    );
    const shared = agree(client.ecdh, server.pub);
    expect(shared.equals(agree(server.ecdh, client.pub))).toBe(true);
    expect(shared.toString('hex')).toBe('ccfc261f58193c98ca4ad4a53bbac6f0ee29bc4d48438090446908622ca79af6');

    const script = transcript('pc-1', 'phone-1', clientNonce, serverNonce, client.pub, server.pub);
    expect(script.toString('hex')).toBe('5e0c5b7d0f143aafa39a83cab2239ea4da17fde34144dbefd677103b31d22ae3');
    expect(pairingCode(shared, script)).toBe('178162');

    const key = pairingKey(shared, script);
    expect(key.toString('hex')).toBe('69156e1c9c6ac5cb6f5d5dc5ac9360b6e109ac5afc36d2df2e8083851c1a2b37');
    const [c2s, s2c] = sessionKeys(key, clientNonce, serverNonce);
    expect(c2s.toString('hex')).toBe('c9208c2136c67f5b8a3f3685e255a47a5417952fd5fde48406d96a75973a1569');
    expect(s2c.toString('hex')).toBe('58241221f5c9cde3047d834e77e95740427efd62c3d72d39b798f0baf1f74751');

    const frame = new Channel(c2s, s2c).seal(Buffer.from('{"t":"ready"}'));
    expect(frame.toString('hex')).toBe('0000000000000001a3d9086fb849f55c42b5402b875510590c05bde0b1f47ece446426d9fa');
    const phone = new Channel(s2c, c2s);
    expect(phone.open(frame)?.toString()).toBe('{"t":"ready"}');
    expect(phone.open(frame)).toBeNull();
  });
});

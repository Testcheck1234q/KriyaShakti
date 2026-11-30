// Canonical sorted-key JSON + Web Crypto SHA-256 hash chain + live verifier.

/**
 * Recursively sorts object keys alphabetically so JSON serialization is deterministic.
 */
export function canonicalSort(value) {
  if (Array.isArray(value)) {
    return value.map(canonicalSort);
  }
  if (value !== null && typeof value === 'object') {
    const sorted = {};
    for (const key of Object.keys(value).sort()) {
      if (value[key] !== undefined) {
        sorted[key] = canonicalSort(value[key]);
      }
    }
    return sorted;
  }
  return value;
}

export function canonicalStringify(value) {
  return JSON.stringify(canonicalSort(value));
}

export async function sha256Hex(input) {
  const bytes = new TextEncoder().encode(input);
  const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function computeAuditBlockHash(block) {
  const canonical = canonicalStringify({
    index: block.index,
    timestamp: block.timestamp,
    actorId: block.actorId,
    action: block.action,
    recordId: block.recordId,
    payload: block.payload ?? {},
    previousHash: block.previousHash,
  });
  return sha256Hex(canonical);
}

/**
 * Creates a new immutable audit block chained to the previous block's hash.
 */
export async function createAuditEntry(chain, { actorId, actorRole, action, recordId, payload, timestamp }) {
  const prev = Array.isArray(chain) && chain.length > 0 ? chain[chain.length - 1] : null;
  const index = prev ? prev.index + 1 : 0;
  const previousHash = prev ? prev.hash : 'GENESIS';
  const ts = timestamp || new Date().toISOString();

  const blockCore = {
    id: `AUD-${String(index + 1).padStart(4, '0')}`,
    index,
    timestamp: ts,
    actorId,
    actorRole,
    action,
    recordId,
    payload: payload ?? {},
    previousHash,
  };

  const hash = await computeAuditBlockHash(blockCore);
  return { ...blockCore, hash };
}

/**
 * Recomputes every hash sequentially from genesis (previousHash === "GENESIS").
 */
export async function verifyAuditChain(chain) {
  if (!Array.isArray(chain) || chain.length === 0) {
    return { valid: true, verifiedCount: 0, totalCount: 0, brokenIndex: null };
  }

  let expectedPrev = 'GENESIS';
  for (let i = 0; i < chain.length; i++) {
    const block = chain[i];
    if (block.index !== i || block.previousHash !== expectedPrev) {
      return {
        valid: false,
        verifiedCount: i,
        totalCount: chain.length,
        brokenIndex: i,
        reason: `Link mismatch at block #${i}`,
      };
    }
    const recomputed = await computeAuditBlockHash(block);
    if (recomputed !== block.hash) {
      return {
        valid: false,
        verifiedCount: i,
        totalCount: chain.length,
        brokenIndex: i,
        reason: `Hash mismatch at block #${i}`,
      };
    }
    expectedPrev = block.hash;
  }

  return {
    valid: true,
    verifiedCount: chain.length,
    totalCount: chain.length,
    brokenIndex: null,
  };
}

import { CivicEvent, Checkpoint, Receipt, ConsistencyProof, ZERO, Cell, GeoTree, entryHash, merkleRoot, inclusionPath,
  consistencyProof, suppress } from "./core.js";
import { Signer, makeSigner, publicKeys, SigningKey } from "./sig.js";
import { testSigningKeys } from "./testkeys.js";
import { deriveKeyHistory, checkEntryKeys, KEY_PUBLISH, KEY_REVOKE } from "./keyhistory.js";

/** Label of the replacement test-only key set published later in the mock log. */
export const REPLACEMENT_KEY_LABEL = "replacement-1";

/** A key.publish entry body listing the public halves of the given keys. */
export function publishBody(keys: SigningKey[]): Record<string, unknown> {
  return { keys: publicKeys(keys).map((k) => ({ alg: k.alg, kid: k.kid, key: k.key })) };
}
/** A key.revoke entry body naming the given keys by alg and kid. */
export function revokeBody(keys: { alg: string; kid: string }[]): Record<string, unknown> {
  return { keys: keys.map((k) => ({ alg: k.alg, kid: k.kid })) };
}

export const GEO: GeoTree = { "SD-12": "Brown County", "SD-13": "Brown County", "Brown County": "South Dakota" };

/** Append an aggregate, plus one record.suppression entry per held cell (OR.9.4). */
export async function appendAggregate(log: RecordLog, e: Omit<CivicEvent, "seq" | "prev" | "schema" | "body">,
  body: Record<string, unknown>, cells: Cell[]): Promise<CivicEvent> {
  const { cells: out, holds } = suppress(cells, GEO, 10, e.time);
  const agg = await log.append({ ...e, body: { ...body, cells: out } });
  for (const h of holds) {
    await log.append({ type: "record.suppression", time: h.time, actor: { kind: "system", id: "republic" },
      body: { ...h }, cause: { rule: h.rule, event: log.hashes[agg.seq], charter: "Article OR" } });
  }
  return agg;
}

export class RecordLog {
  events: CivicEvent[] = [];
  hashes: string[] = [];

  /**
   * With a signer, every appended entry carries a signature set over its canonical bytes. With keyChecks,
   * the append check applies the key history rule (spec §6): an entry is appended only if it passes
   * checkEntryKeys against the key history of the log with the entry added. A rejected entry is not appended.
   */
  constructor(private signer?: Signer, private keyChecks = false) {}

  /** Switch the signer, for example after a key rotation. */
  setSigner(signer: Signer): void { this.signer = signer; }

  async append(e: Omit<CivicEvent, "seq" | "prev" | "schema" | "sig">): Promise<CivicEvent> {
    const full: CivicEvent = {
      schema: "sr.record/1",
      seq: this.events.length,
      prev: this.hashes.at(-1) ?? ZERO,
      ...e,
    } as CivicEvent;
    if (this.signer) full.sig = await this.signer(full);
    if (this.keyChecks) {
      const history = await deriveKeyHistory([...this.events, full]);
      const check = await checkEntryKeys(full, history);
      if (!check.ok) throw new Error(`append rejected at seq ${full.seq} (${full.type}): ${check.reason}`);
    }
    this.events.push(full);
    this.hashes.push(await entryHash(full));
    return full;
  }
  async checkpoint(time = new Date().toISOString()): Promise<Checkpoint> {
    return { treeSize: this.events.length, root: await merkleRoot(this.hashes), time };
  }
  async checkpointAt(treeSize: number, time = new Date().toISOString()): Promise<Checkpoint> {
    if (!Number.isInteger(treeSize) || treeSize < 0 || treeSize > this.events.length) throw new Error("invalid tree size");
    return { treeSize, root: await merkleRoot(this.hashes.slice(0, treeSize)), time };
  }
  async consistency(from: number, to = this.events.length): Promise<ConsistencyProof> {
    return { from, to, proof: await consistencyProof(this.hashes, from, to) };
  }
  async receipt(index: number, treeSize = this.events.length): Promise<Receipt> {
    const hs = this.hashes.slice(0, treeSize);
    return { entryHash: hs[index], index, treeSize, path: await inclusionPath(hs, index) };
  }
}

/**
 * Mock civic events covering both views and attribution, signed with test-only keys.
 *
 * Key history in the mock log:
 * - seq 0: bootstrap key.publish of the first test-only key set, signed by those keys;
 * - the original mock events follow, signed with the first key set;
 * - key.publish of a replacement test-only key set, signed with the first key set;
 * - one entry signed with the replacement key set while the first key set is still valid;
 * - key.revoke of the first test-only key set, signed with the replacement key set;
 * - one entry signed with the replacement key set.
 */
export async function mockLog(): Promise<RecordLog> {
  const first = await testSigningKeys();
  const replacement = await testSigningKeys(REPLACEMENT_KEY_LABEL);
  const log = new RecordLog(makeSigner(first), true);
  const t = (d: number) => new Date(Date.UTC(2026, 9, 1 + d, 14)).toISOString();
  const admin = { kind: "system", id: "republic" };
  await log.append({ type: KEY_PUBLISH, time: t(0), actor: admin, body: publishBody(first), cause: null });
  const idea = await log.append({ type: "idea.create", time: t(0), actor: { kind: "system", id: "republic" },
    subject: { kind: "idea", id: "idea:7f3a" }, body: { title: "Rural broadband co-op pilot", district: "SD-12" },
    cause: { rule: "U.5", charter: "Article U" } });
  const ih = log.hashes[idea.seq];
  await appendAggregate(log, { type: "idea.aggregate", time: t(2), actor: { kind: "system", id: "republic" },
    subject: { kind: "idea", id: "idea:7f3a" }, cause: { rule: "U.6", event: ih, charter: "Article U" } }, {}, [
    { kind: "freeholder_count", geo: "SD-12", key: "sponsors", count: 312 },
    { kind: "freeholder_count", geo: "SD-13", key: "sponsors", count: 4 },
    { kind: "freeholder_count", geo: "Brown County", key: "sponsors", count: 316 },
    { kind: "money", geo: "SD-13", key: "staked_usd", count: 180 },
    { kind: "money", geo: "SD-12", key: "staked_usd", count: 15600 }]);
  await log.append({ type: "official.champion", time: t(3), actor: { kind: "office", id: "office:sd-house-12" },
    subject: { kind: "idea", id: "idea:7f3a" }, body: { text: "I am championing the broadband co-op pilot." },
    cause: { rule: "OR.7.1", event: ih, charter: "Article OR" } });
  await log.append({ type: "official.post", time: t(5), actor: { kind: "office", id: "office:sd-house-12", via: "staffer:sd-house-12/alex-m" },
    subject: { kind: "idea", id: "idea:7f3a" }, body: { text: "Progress: met with two county co-ops about broadband." },
    cause: null });
  const sig = await appendAggregate(log, { type: "signal.tally", time: t(6), actor: { kind: "system", id: "republic" },
    subject: { kind: "district", id: "SD-12" }, cause: { rule: "CS.8A", charter: "Appendix Civic Signal" } },
    { question: "Fund broadband pilot?" }, [
    { kind: "freeholder_count", geo: "SD-12", key: "support", count: 540 },
    { kind: "freeholder_count", geo: "SD-12", key: "oppose", count: 120 },
    { kind: "freeholder_count", geo: "SD-12", key: "abstain", count: 7 }]);
  await log.append({ type: "assembly.vote.result", time: t(8), actor: { kind: "body", id: "assembly" },
    subject: { kind: "idea", id: "idea:7f3a" }, body: { result: "adopted", for: 61, against: 22 },
    cause: { rule: "FP.3", event: log.hashes[sig.seq], charter: "Founding Provisions" } });
  await log.append({ type: "pause.invoke", time: t(9), actor: { kind: "body", id: "safety-pause-guardians" },
    body: { scope: "attester-network:aan-2", expires: t(16), reason: "key compromise suspected" },
    cause: { rule: "F-R.17", charter: "Appendix Identity" } });
  await log.append({ type: "official.reply", time: t(10), actor: { kind: "office", id: "office:sd-house-12" },
    subject: { kind: "idea", id: "idea:7f3a" }, body: { text: "Thanks for the signal. Bill text is next." }, cause: null });
  await log.append({ type: KEY_PUBLISH, time: t(10), actor: admin, body: publishBody(replacement), cause: null });
  log.setSigner(makeSigner(replacement));
  await log.append({ type: "official.post", time: t(10), actor: { kind: "office", id: "office:sd-house-12" },
    subject: { kind: "idea", id: "idea:7f3a" }, body: { text: "Signed with the replacement key." }, cause: null });
  await log.append({ type: KEY_REVOKE, time: t(10), actor: admin, body: revokeBody(first), cause: null });
  await log.append({ type: "official.post", time: t(10), actor: { kind: "office", id: "office:sd-house-12" },
    subject: { kind: "idea", id: "idea:7f3a" }, body: { text: "Signed after the first key was revoked." }, cause: null });
  return log;
}


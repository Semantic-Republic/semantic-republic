import { randomUUID } from "node:crypto";
import { Identity } from "@semaphore-protocol/identity";
import { id as keccakId } from "ethers";
import type {
  CredentialStorage,
  PublicCredentialView,
  SerializedCredentialRecord,
} from "./types.js";

/**
 * Wraps a citizen's Semaphore v4 Identity while keeping secret key material
 * strictly separated from public views.
 */
export class CitizenCredential {
  readonly id: string;
  readonly label?: string;
  readonly districtId?: string;
  readonly createdAt: string;
  readonly #identity: Identity;
  readonly #epochIdentities = new Map<string, Identity>();

  private constructor(
    id: string,
    identity: Identity,
    opts: {
      label?: string;
      districtId?: string;
      createdAt?: string;
      epochIdentities?: Map<string, Identity>;
    } = {},
  ) {
    this.id = id;
    this.#identity = identity;
    this.label = opts.label;
    this.districtId = opts.districtId;
    this.createdAt = opts.createdAt ?? new Date().toISOString();
    if (opts.epochIdentities) {
      for (const [k, v] of opts.epochIdentities) {
        this.#epochIdentities.set(k, v);
      }
    }
  }

  /** Creates a fresh citizen credential using cryptographically random entropy. */
  static create(opts: { id?: string; label?: string; districtId?: string } = {}): CitizenCredential {
    const identity = new Identity();
    return new CitizenCredential(opts.id ?? randomUUID(), identity, opts);
  }

  /**
   * Derives a deterministic credential from a test seed string.
   * For local development and unit tests only; never use predictable seeds in production.
   */
  static fromTestSeed(
    seed: string,
    opts: { id?: string; label?: string; districtId?: string } = {},
  ): CitizenCredential {
    if (!seed) throw new Error("seed must be non-empty");
    const identity = new Identity(keccakId(seed));
    return new CitizenCredential(opts.id ?? randomUUID(), identity, opts);
  }

  /** Restores a credential from a previously serialized local storage record. */
  static fromRecord(record: SerializedCredentialRecord): CitizenCredential {
    const identity = Identity.import(record.exportedPrivateKey);
    if (identity.commitment.toString() !== record.commitment) {
      throw new Error("serialized credential commitment does not match private key");
    }
    const epochIdentities = new Map<string, Identity>();
    for (const [epoch, exported] of Object.entries(record.epochSecrets ?? {})) {
      const epochId = Identity.import(exported);
      const expected = record.epochCommitments?.[epoch];
      if (expected && epochId.commitment.toString() !== expected) {
        throw new Error(`epoch ${epoch} commitment does not match private key`);
      }
      epochIdentities.set(epoch, epochId);
    }
    return new CitizenCredential(record.id, identity, {
      label: record.label,
      districtId: record.districtId,
      createdAt: record.createdAt,
      epochIdentities,
    });
  }

  /** Public identity commitment (Poseidon2(Ax, Ay)). Safe to share publicly. */
  get commitment(): bigint {
    return this.#identity.commitment;
  }

  /**
   * Returns the underlying Semaphore Identity for local proof generation.
   * Callers must never log or transmit this object.
   */
  get semaphoreIdentity(): Identity {
    return this.#identity;
  }

  /**
   * Returns the BN254 secret scalar for local witness generation (enrollment/heartbeat).
   * Must never leave the citizen's device.
   */
  get secretScalar(): bigint {
    return this.#identity.secretScalar;
  }

  /**
   * Creates or returns a fresh, unlinkable active-epoch identity for HeartbeatGate.
   * Enforces that the epoch identity secret differs from the enrolled identity secret.
   */
  getOrCreateEpochIdentity(epoch: bigint | number, testSeed?: string): Identity {
    const key = String(epoch);
    const existing = this.#epochIdentities.get(key);
    if (existing) return existing;
    const fresh = testSeed ? new Identity(keccakId(testSeed)) : new Identity();
    if (fresh.secretScalar === this.#identity.secretScalar) {
      throw new Error("epoch identity secret must differ from enrolled identity secret");
    }
    this.#epochIdentities.set(key, fresh);
    return fresh;
  }

  /** Returns a public-only view containing zero secret material. */
  toPublicView(): PublicCredentialView {
    const epochCommitments: Record<string, string> = {};
    for (const [epoch, ident] of this.#epochIdentities) {
      epochCommitments[epoch] = ident.commitment.toString();
    }
    return {
      id: this.id,
      ...(this.label !== undefined ? { label: this.label } : {}),
      commitment: this.#identity.commitment.toString(),
      ...(this.districtId !== undefined ? { districtId: this.districtId } : {}),
      createdAt: this.createdAt,
      epochCommitments,
    };
  }

  /** Serializes the full credential (including local secrets) for encrypted/local storage. */
  toRecord(): SerializedCredentialRecord {
    const epochSecrets: Record<string, string> = {};
    const epochCommitments: Record<string, string> = {};
    for (const [epoch, ident] of this.#epochIdentities) {
      epochSecrets[epoch] = ident.export();
      epochCommitments[epoch] = ident.commitment.toString();
    }
    return {
      id: this.id,
      ...(this.label !== undefined ? { label: this.label } : {}),
      exportedPrivateKey: this.#identity.export(),
      commitment: this.#identity.commitment.toString(),
      ...(this.districtId !== undefined ? { districtId: this.districtId } : {}),
      createdAt: this.createdAt,
      epochSecrets,
      epochCommitments,
    };
  }

  /** JSON serialization returns ONLY the public view to prevent accidental secret leaks in logs. */
  toJSON(): PublicCredentialView {
    return this.toPublicView();
  }
}

/** In-memory storage backend for tests and ephemeral sessions. */
export class InMemoryCredentialStorage implements CredentialStorage {
  readonly #records = new Map<string, SerializedCredentialRecord>();

  async get(id: string): Promise<SerializedCredentialRecord | null> {
    const rec = this.#records.get(id);
    return rec ? structuredClone(rec) : null;
  }

  async set(record: SerializedCredentialRecord): Promise<void> {
    this.#records.set(record.id, structuredClone(record));
  }

  async delete(id: string): Promise<boolean> {
    return this.#records.delete(id);
  }

  async list(): Promise<SerializedCredentialRecord[]> {
    return Array.from(this.#records.values(), (r) => structuredClone(r));
  }

  /** Serializes all records to a JSON string for local backup. */
  exportJson(): string {
    return JSON.stringify(Array.from(this.#records.values()), null, 2);
  }

  /** Hydrates an in-memory store from a JSON string created by exportJson(). */
  static importJson(json: string): InMemoryCredentialStorage {
    const parsed = JSON.parse(json) as unknown;
    if (!Array.isArray(parsed)) {
      throw new Error("expected JSON array of serialized credentials");
    }
    const store = new InMemoryCredentialStorage();
    for (const item of parsed) {
      if (!item || typeof item !== "object" || typeof (item as SerializedCredentialRecord).id !== "string") {
        throw new Error("invalid serialized credential record");
      }
      store.#records.set((item as SerializedCredentialRecord).id, structuredClone(item as SerializedCredentialRecord));
    }
    return store;
  }
}

/** High-level credential store wrapping any CredentialStorage backend. */
export class WalletKeyStore {
  constructor(private readonly storage: CredentialStorage = new InMemoryCredentialStorage()) {}

  async save(credential: CitizenCredential): Promise<void> {
    await this.storage.set(credential.toRecord());
  }

  async load(id: string): Promise<CitizenCredential | null> {
    const rec = await this.storage.get(id);
    return rec ? CitizenCredential.fromRecord(rec) : null;
  }

  async remove(id: string): Promise<boolean> {
    return this.storage.delete(id);
  }

  async listPublic(): Promise<PublicCredentialView[]> {
    const all = await this.storage.list();
    return all.map((r) => CitizenCredential.fromRecord(r).toPublicView());
  }
}

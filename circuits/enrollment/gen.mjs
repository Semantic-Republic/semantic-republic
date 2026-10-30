// Builds real Enrollment Circuit proofs for contract tests. Test-only secrets derived from public strings.
// Output: ../../contracts/test/fixtures/enrollment.json
import * as snarkjs from "snarkjs"
import { LeanIMT } from "@zk-kit/lean-imt"
import { poseidon2, poseidon3 } from "poseidon-lite"
import { derivePublicKey, signMessage } from "@zk-kit/eddsa-poseidon"
import { poseidon4 } from "poseidon-lite"
import { Identity } from "@semaphore-protocol/identity"
import { keccak256, toUtf8Bytes, id } from "ethers"
import { writeFileSync, mkdirSync } from "node:fs"

const MAX_DEPTH = 10
const WASM = "build/enrollment_js/enrollment.wasm"
const ZKEY = "build/enrollment.zkey"

const attesterKeys = ["attester-key-1", "attester-key-2", "attester-key-3"].map((s) => {
  const priv = Buffer.from(keccak256(toUtf8Bytes(s)).slice(2), "hex")
  const [Ax, Ay] = derivePublicKey(priv)
  const pqKeyHash = BigInt(id("pq-" + s)) >> 8n
  return { priv, Ax: BigInt(Ax), Ay: BigInt(Ay), pqKeyHash, leaf: poseidon3([Ax, Ay, pqKeyHash]) }
})
const newTree = () => {
  const t = new LeanIMT((a, b) => poseidon2([a, b]))
  attesterKeys.forEach((k) => t.insert(k.leaf))
  return t
}
// Keys 0 and 1 belong to network A, key 2 to network B (see EnrollmentCircuit.t.sol).
const treeA = newTree()
// Cascade: suspending network A removes keys 0 then 1 in one transaction. Record the siblings for each step.
const cut = newTree()
const cascadeSiblings = []
for (const i of [0, 1]) {
  cascadeSiblings.push(cut.generateProof(i).siblings.map(String))
  cut.update(i, 0n)
}

const districtField = (name) => BigInt(id(name)) >> 8n
const EPOCH = 202610n

async function prove(keyIdx, citizen, dun, district, tree = treeA) {
  const k = attesterKeys[keyIdx]
  const ident = new Identity(id(citizen))
  const m = poseidon4([dun, districtField(district), EPOCH, ident.commitment])
  const sig = signMessage(k.priv, m)
  const mp = tree.generateProof(keyIdx)
  const siblings = [...mp.siblings, ...Array(MAX_DEPTH - mp.siblings.length).fill(0n)]
  const input = {
    attesterRoot: tree.root, districtId: districtField(district), dun, identityCommitment: ident.commitment, epochMonth: EPOCH,
    attesterAx: k.Ax, attesterAy: k.Ay, pqKeyHash: k.pqKeyHash,
    sigR8x: BigInt(sig.R8[0]), sigR8y: BigInt(sig.R8[1]), sigS: BigInt(sig.S),
    keyDepth: mp.siblings.length, keyIndex: mp.index, keySiblings: siblings,
    identitySecret: ident.secretScalar
  }
  const { proof, publicSignals } = await snarkjs.groth16.fullProve(input, WASM, ZKEY)
  const vk = JSON.parse((await import("node:fs")).readFileSync("build/vkey.json"))
  if (!(await snarkjs.groth16.verify(vk, publicSignals, proof))) throw new Error("local verify failed")
  return {
    commitment: ident.commitment.toString(),
    dun: dun.toString(),
    a: proof.pi_a.slice(0, 2),
    b: [[proof.pi_b[0][1], proof.pi_b[0][0]], [proof.pi_b[1][1], proof.pi_b[1][0]]],
    c: proof.pi_c.slice(0, 2),
    publicSignals
  }
}

const out = {
  note: "Test fixtures only. Secrets derive from public test strings.",
  keyLeaves: attesterKeys.map((k) => k.leaf.toString()),
  attesterRoot: treeA.root.toString(),
  rootAfterSuspendA: cut.root.toString(),
  cascadeSiblings,
  citizenA: await prove(0, "test-citizen-a", 1001n, "district-1"),
  citizenB: await prove(2, "test-citizen-b", 1002n, "district-1"),
  citizenBSameDun: await prove(1, "test-citizen-b", 1001n, "district-1"),
  citizenBAfterSuspendA: await prove(2, "test-citizen-b", 1002n, "district-1", cut)
}
mkdirSync("../../contracts/test/fixtures", { recursive: true })
writeFileSync("../../contracts/test/fixtures/enrollment.json", JSON.stringify(out, null, 2))
console.log("ok root", out.attesterRoot, "after", out.rootAfterSuspendA)
process.exit(0)

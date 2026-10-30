// Generates real Semaphore v4 proof fixtures for contract tests.
// Deterministic identities (test-only secrets) and fixed scopes; output: ../../contracts/test/fixtures/semaphore.json
import { Identity, Group, generateProof } from "@semaphore-protocol/core"
import { AbiCoder, keccak256, id } from "ethers"
import { writeFileSync, mkdirSync } from "node:fs"

const coder = AbiCoder.defaultAbiCoder()
const DOMAIN = id("sr-test-domain")
const CHAIN_ID = 31337n
const scopeOf = (actionType, contextId) =>
  BigInt(keccak256(coder.encode(["bytes32", "uint256", "bytes32", "bytes32"], [DOMAIN, CHAIN_ID, actionType, contextId]))) >> 8n

const ids = ["test-citizen-1", "test-citizen-2", "test-citizen-3"].map((s) => new Identity(id(s)))
const group = new Group(ids.map((i) => i.commitment))
const VOTE = id("vote")
const POLL_A = id("poll-a")
const POLL_B = id("poll-b")
const message = BigInt(id("ballot-payload")) >> 8n

const toFix = (p) => ({
  merkleTreeDepth: p.merkleTreeDepth,
  merkleTreeRoot: p.merkleTreeRoot.toString(),
  nullifier: p.nullifier.toString(),
  message: p.message.toString(),
  scope: p.scope.toString(),
  points: p.points.map((x) => x.toString())
})

const p1a = await generateProof(ids[0], group, message, scopeOf(VOTE, POLL_A))
const p1b = await generateProof(ids[0], group, message, scopeOf(VOTE, POLL_B))
const p2a = await generateProof(ids[1], group, message, scopeOf(VOTE, POLL_A))

const out = {
  note: "Test fixtures only. Identities derive from public test strings and must never be used outside tests.",
  domain: DOMAIN,
  commitments: ids.map((i) => i.commitment.toString()),
  root: group.root.toString(),
  citizen1PollA: toFix(p1a),
  citizen1PollB: toFix(p1b),
  citizen2PollA: toFix(p2a)
}
mkdirSync("../../contracts/test/fixtures", { recursive: true })
writeFileSync("../../contracts/test/fixtures/semaphore.json", JSON.stringify(out, null, 2))
console.log("root", out.root, "depth", p1a.merkleTreeDepth)
process.exit(0)

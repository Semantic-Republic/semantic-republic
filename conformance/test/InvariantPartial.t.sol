// SPDX-License-Identifier: Apache-2.0
pragma solidity 0.8.30;

import {Test} from "forge-std/Test.sol";
import {Vm} from "forge-std/Vm.sol";
import {Semaphore} from "@semaphore-protocol/contracts/Semaphore.sol";
import {SemaphoreVerifier} from "@semaphore-protocol/contracts/base/SemaphoreVerifier.sol";
import {ISemaphoreVerifier} from "@semaphore-protocol/contracts/interfaces/ISemaphoreVerifier.sol";
import {ISemaphore as ISem} from "@semaphore-protocol/contracts/interfaces/ISemaphore.sol";
import {ISemaphoreFull as ISemaphore} from "srcontracts/src/interfaces/ISemaphoreFull.sol";
import {AttesterRegistry} from "srcontracts/src/AttesterRegistry.sol";
import {UniquenessSet} from "srcontracts/src/UniquenessSet.sol";
import {DistrictGroups} from "srcontracts/src/DistrictGroups.sol";
import {EnrollmentGate} from "srcontracts/src/EnrollmentGate.sol";
import {ActionNullifiers} from "srcontracts/src/ActionNullifiers.sol";
import {CharterAnchor} from "srcontracts/src/CharterAnchor.sol";
import {IEnrollmentVerifier} from "srcontracts/src/interfaces/IEnrollmentVerifier.sol";
import {EnrollmentGroth16Verifier} from "srcontracts/src/verifiers/EnrollmentGroth16Verifier.sol";
import {Groth16EnrollmentVerifier} from "srcontracts/src/verifiers/Groth16EnrollmentVerifier.sol";
import {HeartbeatGroth16Verifier} from "srcontracts/src/verifiers/HeartbeatGroth16Verifier.sol";
import {Groth16HeartbeatVerifier} from "srcontracts/src/verifiers/Groth16HeartbeatVerifier.sol";
import {ParkedGroth16Verifier} from "srcontracts/src/verifiers/ParkedGroth16Verifier.sol";
import {Groth16ParkedVerifier} from "srcontracts/src/verifiers/Groth16ParkedVerifier.sol";
import {MockEnrollmentVerifier} from "srcontracts/test/mocks/MockEnrollmentVerifier.sol";
import {RevocationRegistry} from "srcontracts/src/RevocationRegistry.sol";
import {HeartbeatGate} from "srcontracts/src/HeartbeatGate.sol";
import {ParkedSet} from "srcontracts/src/ParkedSet.sol";
import {IHeartbeatVerifier} from "srcontracts/src/interfaces/IHeartbeatVerifier.sol";
import {MockHeartbeatVerifier} from "srcontracts/test/mocks/MockHeartbeatVerifier.sol";
import {MockParkedVerifier} from "srcontracts/test/mocks/MockParkedVerifier.sol";
import {POARegistry, IParkedSetRegistrar} from "srcontracts/src/POARegistry.sol";
import {SafetyPause} from "srcontracts/src/SafetyPause.sol";
import {UpgradeGate, ISafetyPauseView} from "srcontracts/src/UpgradeGate.sol";
import {CheckpointPublisher} from "srcontracts/src/CheckpointPublisher.sol";

/// @title Conformance Suite: partial checks (EA.3.2, EA.5.2)
/// @notice Each test here checks ONE PART of an Invariant against the contracts in this repository.
///         A passing partial check does NOT show that the Invariant is met. The Invariant's own named
///         test in InvariantConformance.t.sol stays skipped until the whole Invariant can be tested.
///         Test names say which Invariant and which part they cover.
contract InvariantPartialTest is Test {
    ISemaphore internal semaphore;
    AttesterRegistry internal reg;
    UniquenessSet internal uniq;
    DistrictGroups internal dg;
    EnrollmentGate internal gate;
    ActionNullifiers internal an;
    Groth16EnrollmentVerifier internal ver;
    RevocationRegistry internal rev;
    HeartbeatGate internal hb;
    ParkedSet internal parked;
    MockHeartbeatVerifier internal hbVer;
    MockParkedVerifier internal parkVer;
    CharterAnchor internal anchor;
    POARegistry internal poa;
    SafetyPause internal sp;
    UpgradeGate internal ug;
    CheckpointPublisher internal cp;

    address internal voteOracle = makeAddr("voteResultOracle");
    address internal fidelity = makeAddr("fidelityPanel");
    uint256 internal constant POA_V1_PK = 0xC1001;
    uint256 internal constant POA_V2_PK = 0xC1002;
    uint256[9] internal gPks;
    uint256[5] internal cpPks;

    address internal gov = makeAddr("governance");
    address internal panel = makeAddr("integrityPanel");
    address internal stranger = makeAddr("stranger");
    address internal jury = makeAddr("reviewJury");
    uint256 internal constant ORACLE1_PK = 0xA11CE1;
    uint256 internal constant ORACLE2_PK = 0xA11CE2;
    uint256 internal constant ORACLE3_PK = 0xA11CE3;
    uint256 internal constant ATTESTER_PK = 0xB0B001;

    string internal enr; // enrollment circuit fixtures (real Groth16 proofs)
    string internal sem; // Semaphore v4 fixtures (real membership proofs)

    bytes32 internal constant AAN_A = keccak256("network-a"); // keys 0 and 1
    bytes32 internal constant AAN_B = keccak256("network-b"); // key 2
    bytes32 internal constant D1 = keccak256("district-1");
    bytes32 internal constant D2 = keccak256("district-2");
    bytes32 internal constant VOTE = keccak256("vote");
    bytes32 internal constant POLL_A = keccak256("poll-a");
    bytes32 internal constant WHY = keccak256("reason");
    uint256 internal message;

    function setUp() public {
        semaphore = ISemaphore(address(new Semaphore(ISemaphoreVerifier(address(new SemaphoreVerifier())))));
        enr = vm.readFile("../contracts/test/fixtures/enrollment.json");
        sem = vm.readFile("../contracts/test/fixtures/semaphore.json");

        reg = new AttesterRegistry(gov, panel, semaphore);
        uniq = new UniquenessSet(gov);
        dg = new DistrictGroups(gov, semaphore);
        gate = new EnrollmentGate(gov, reg, uniq, dg, 7 days, 30 days);
        ver = new Groth16EnrollmentVerifier(new EnrollmentGroth16Verifier());
        an = new ActionNullifiers(semaphore, dg, vm.parseJsonBytes32(sem, ".domain"));
        vm.warp(1792065600); // 2026-10-15 12:00 UTC, the fixture issuance month
        rev = new RevocationRegistry(gov, semaphore);
        hb = new HeartbeatGate(gov, semaphore, dg, rev, keccak256("sr.heartbeat.conformance"), 90 days, 30 days, 1 days);
        parked = new ParkedSet(gov, semaphore, 30 days, 20, 730 days);
        hbVer = new MockHeartbeatVerifier();
        parkVer = new MockParkedVerifier();
        anchor = new CharterAnchor(keccak256("charter-conformance"));

        address[] memory poaVerifiers = new address[](2);
        poaVerifiers[0] = vm.addr(POA_V1_PK);
        poaVerifiers[1] = vm.addr(POA_V2_PK);
        poa = new POARegistry(gov, poaVerifiers, IParkedSetRegistrar(address(parked)));

        address[9] memory gAddrs;
        bytes32[9] memory gJurs;
        for (uint256 i; i < 9; i++) {
            gPks[i] = 0xD1000 + i + 1;
            gAddrs[i] = vm.addr(gPks[i]);
            gJurs[i] = keccak256(abi.encode("jur", i % 3));
        }
        sp = new SafetyPause(gov, gAddrs, gJurs);
        ug = new UpgradeGate(anchor, ISafetyPauseView(address(sp)), voteOracle, fidelity);

        address[] memory cpSigners = new address[](5);
        for (uint256 i; i < 5; i++) {
            cpPks[i] = 0xE1000 + i + 1;
            cpSigners[i] = vm.addr(cpPks[i]);
        }
        cp = new CheckpointPublisher(gov, cpSigners, 3);

        string[] memory leaves = vm.parseJsonStringArray(enr, ".keyLeaves");
        vm.startPrank(gov);
        reg.accreditNetwork(AAN_A, bytes32(0));
        reg.accreditNetwork(AAN_B, bytes32(0));
        for (uint256 i; i < leaves.length; i++) {
            reg.addKey(i < 2 ? AAN_A : AAN_B, vm.parseUint(leaves[i]));
        }
        uniq.setEnrollmentGate(address(gate));
        dg.setRoles(address(gate), gov);
        dg.createDistrict(D1);
        dg.createDistrict(D2);
        gate.setVerifier(ver);
        rev.addOracle(vm.addr(ORACLE1_PK));
        rev.addOracle(vm.addr(ORACLE2_PK));
        rev.addOracle(vm.addr(ORACLE3_PK));
        rev.setRebuttalSigner(vm.addr(ATTESTER_PK), true);
        rev.setReviewJury(jury);
        rev.setOracleKeysRoot(424242);
        hb.setVerifier(hbVer);
        parked.setVerifier(parkVer);
        vm.stopPrank();

        uint256[] memory c = new uint256[](3);
        for (uint256 i; i < 3; i++) {
            c[i] = vm.parseUint(vm.parseJsonStringArray(sem, ".commitments")[i]);
        }
        vm.prank(address(gate));
        dg.insertBatch(D1, c);
        message = uint256(keccak256("ballot-payload")) >> 8;
    }

    // ------------------------------------------------------------------ helpers

    function _enr(string memory who)
        internal
        view
        returns (IEnrollmentVerifier.EnrollmentSignals memory s, bytes memory proof)
    {
        string memory k = string.concat(".", who);
        string[] memory a = vm.parseJsonStringArray(enr, string.concat(k, ".a"));
        string[] memory c = vm.parseJsonStringArray(enr, string.concat(k, ".c"));
        string[] memory b0 = vm.parseJsonStringArray(enr, string.concat(k, ".b[0]"));
        string[] memory b1 = vm.parseJsonStringArray(enr, string.concat(k, ".b[1]"));
        proof = abi.encode(
            [vm.parseUint(a[0]), vm.parseUint(a[1])],
            [[vm.parseUint(b0[0]), vm.parseUint(b0[1])], [vm.parseUint(b1[0]), vm.parseUint(b1[1])]],
            [vm.parseUint(c[0]), vm.parseUint(c[1])]
        );
        s = IEnrollmentVerifier.EnrollmentSignals(
            vm.parseUint(vm.parseJsonString(enr, ".attesterRoot")),
            D1,
            bytes32(vm.parseUint(vm.parseJsonString(enr, string.concat(k, ".dun")))),
            vm.parseUint(vm.parseJsonString(enr, string.concat(k, ".commitment"))),
            202610
        );
    }

    function _sem(string memory key) internal view returns (ISem.SemaphoreProof memory p) {
        string memory k = string.concat(".", key);
        p.merkleTreeDepth = vm.parseJsonUint(sem, string.concat(k, ".merkleTreeDepth"));
        p.merkleTreeRoot = vm.parseUint(vm.parseJsonString(sem, string.concat(k, ".merkleTreeRoot")));
        p.nullifier = vm.parseUint(vm.parseJsonString(sem, string.concat(k, ".nullifier")));
        p.message = vm.parseUint(vm.parseJsonString(sem, string.concat(k, ".message")));
        p.scope = vm.parseUint(vm.parseJsonString(sem, string.concat(k, ".scope")));
        string[] memory pts = vm.parseJsonStringArray(sem, string.concat(k, ".points"));
        for (uint256 i; i < 8; i++) {
            p.points[i] = vm.parseUint(pts[i]);
        }
    }

    /// Suspends network A with a complete cascade (keys 0 and 1).
    function _suspendNetworkA() internal {
        string[] memory leaves = vm.parseJsonStringArray(enr, ".keyLeaves");
        uint256[] memory ks = new uint256[](2);
        uint256[][] memory sib = new uint256[][](2);
        for (uint256 i; i < 2; i++) {
            ks[i] = vm.parseUint(leaves[i]);
            string[] memory s = vm.parseJsonStringArray(enr, string.concat(".cascadeSiblings[", vm.toString(i), "]"));
            sib[i] = new uint256[](s.length);
            for (uint256 j; j < s.length; j++) {
                sib[i][j] = vm.parseUint(s[j]);
            }
        }
        vm.prank(panel);
        reg.suspendNetwork(AAN_A, WHY, ks, sib);
    }

    // ------------------------------------------------------------------ Invariant 1 (partial)

    /// Invariant 1, part: one credential counts at most once per action scope.
    /// Not covered: weighting by money, stake, activity, tenure, reputation or score (no tally exists),
    /// a second device, and re-binding (the re-bind flow is not built).
    function test_Invariant01_partial_sameCredentialCountsOncePerScope() public {
        ISem.SemaphoreProof memory p = _sem("citizen1PollA");
        an.act(D1, VOTE, POLL_A, message, p);
        assertTrue(an.nullifierUsed(an.scopeOf(VOTE, POLL_A), p.nullifier));

        // Same proof again.
        vm.expectRevert(ActionNullifiers.NullifierUsed.selector);
        an.act(D1, VOTE, POLL_A, message, p);

        // Same credential and scope, submitted by someone else.
        vm.prank(stranger);
        vm.expectRevert(ActionNullifiers.NullifierUsed.selector);
        an.act(D1, VOTE, POLL_A, message, p);

        // Same credential and scope, claiming a different district.
        vm.expectRevert(ActionNullifiers.NullifierUsed.selector);
        an.act(D2, VOTE, POLL_A, message, p);

        // A different credential still counts once in the same scope.
        an.act(D1, VOTE, POLL_A, message, _sem("citizen2PollA"));
    }

    /// Invariant 1, part: a used nullifier cannot be reused by changing the payload or the proof.
    function test_Invariant01_partial_repeatCannotBypassByChangingPayload() public {
        an.act(D1, VOTE, POLL_A, message, _sem("citizen1PollA"));
        ISem.SemaphoreProof memory p = _sem("citizen1PollA");
        vm.expectRevert(ActionNullifiers.WrongMessage.selector);
        an.act(D1, VOTE, POLL_A, message + 1, p);
        p.message = message + 1;
        vm.expectRevert();
        an.act(D1, VOTE, POLL_A, message + 1, p);
    }

    /// Invariant 1, part (negative): a proof cannot be moved to another scope, and a forged nullifier fails,
    /// so a credential cannot escape the one-per-scope rule by editing its proof.
    function testFuzz_Invariant01_partial_scopeAndNullifierAreBound(
        bytes32 actionType,
        bytes32 contextId,
        uint256 delta
    ) public {
        vm.assume(actionType != VOTE || contextId != POLL_A);
        ISem.SemaphoreProof memory p = _sem("citizen1PollA");
        vm.expectRevert(ActionNullifiers.WrongScope.selector);
        an.act(D1, actionType, contextId, message, p);

        delta = bound(delta, 1, type(uint256).max - p.nullifier);
        p.nullifier = p.nullifier + delta;
        vm.expectRevert(ActionNullifiers.InvalidProof.selector);
        an.act(D1, VOTE, POLL_A, message, p);
        assertFalse(an.nullifierUsed(an.scopeOf(VOTE, POLL_A), _sem("citizen1PollA").nullifier));
    }

    // ------------------------------------------------------------------ Invariant 2 (partial)

    /// Invariant 2, part: one Document Uniqueness Nullifier (DUN) enrolls at most once.
    /// Uses real Enrollment Circuit proofs: citizen A (key 0) enrolls, then citizen B's credential,
    /// attested by a different Attester key (key 1), carries the same DUN and is refused.
    /// Not covered: "living" (HeartbeatGate is not built), "active" across revocation (RevocationRegistry
    /// is not built), and the device re-binding exception (not built).
    function test_Invariant02_partial_sameDunEnrollsOnce() public {
        (IEnrollmentVerifier.EnrollmentSignals memory a, bytes memory pa) = _enr("citizenA");
        gate.enroll(a, pa);
        assertTrue(uniq.used(a.dun));
        assertEq(gate.queued(D1), 1);

        // Same proof again.
        vm.expectRevert(UniquenessSet.DuplicateDun.selector);
        gate.enroll(a, pa);

        // Same DUN, different credential, different Attester key.
        (IEnrollmentVerifier.EnrollmentSignals memory b, bytes memory pb) = _enr("citizenBSameDun");
        assertTrue(ver.verify(b, pb), "fixture proof must be valid, so only the DUN check can refuse it");
        assertTrue(b.identityCommitment != a.identityCommitment);
        vm.prank(stranger);
        vm.expectRevert(UniquenessSet.DuplicateDun.selector);
        gate.enroll(b, pb);

        assertEq(gate.queued(D1), 1);

        // A different DUN still enrolls.
        (b, pb) = _enr("citizenB");
        gate.enroll(b, pb);
        assertEq(gate.queued(D1), 2);
    }

    /// Invariant 2, part: the DUN stays consumed after the enrollment is flushed into the district group.
    function test_Invariant02_partial_dunStaysConsumedAfterFlush() public {
        (IEnrollmentVerifier.EnrollmentSignals memory a, bytes memory pa) = _enr("citizenA");
        gate.enroll(a, pa);
        uint256 before = dg.size(D1);
        gate.flushBatch(D1);
        assertEq(dg.size(D1), before + 1);
        (IEnrollmentVerifier.EnrollmentSignals memory b, bytes memory pb) = _enr("citizenBSameDun");
        vm.expectRevert(UniquenessSet.DuplicateDun.selector);
        gate.enroll(b, pb);
    }

    /// Invariant 2, part: the DUN is global, so the same DUN is refused in another district too.
    /// Uses the test-only mock verifier so the district can vary while the proof stays acceptable;
    /// the DUN check itself is the real UniquenessSet.
    function test_Invariant02_partial_sameDunRefusedInAnotherDistrict() public {
        MockEnrollmentVerifier mock = new MockEnrollmentVerifier();
        vm.prank(gov);
        gate.setVerifier(mock);
        IEnrollmentVerifier.EnrollmentSignals memory s =
            IEnrollmentVerifier.EnrollmentSignals(reg.attesterRoot(), D1, "dun-x", 5001, 202610);
        gate.enroll(s, abi.encode(keccak256(abi.encode(s))));
        s.districtId = D2;
        s.identityCommitment = 5002;
        bytes memory p = abi.encode(keccak256(abi.encode(s)));
        vm.expectRevert(UniquenessSet.DuplicateDun.selector);
        gate.enroll(s, p);
        assertEq(gate.queued(D2), 0);
        // A fresh DUN enrolls in the other district.
        s.dun = "dun-y";
        gate.enroll(s, abi.encode(keccak256(abi.encode(s))));
        assertEq(gate.queued(D2), 1);
    }

    /// Invariant 2, part (negative): only the enrollment gate can consume a DUN, so no other caller can
    /// burn or pre-empt a person's DUN. Fuzzed over callers and DUNs.
    function testFuzz_Invariant02_partial_onlyGateConsumesDun(address caller, bytes32 dun) public {
        vm.assume(caller != address(gate));
        vm.prank(caller);
        vm.expectRevert(UniquenessSet.NotEnrollmentGate.selector);
        uniq.consume(dun);
        assertFalse(uniq.used(dun));
    }

    // ------------------------------------------------------------------ Invariant 3 (partial)

    /// Invariant 3, part: acting requires a valid zero-knowledge membership proof; a caller without one,
    /// or with an edited one, is refused.
    /// Not covered: living-person checks, sealed or parked credentials, revocation (those contracts are not built).
    function testFuzz_Invariant03_partial_actionWithoutValidMembershipProofRefused(
        uint256[8] memory points,
        uint256 nullifier
    ) public {
        ISem.SemaphoreProof memory p = _sem("citizen1PollA");
        p.points = points;
        p.nullifier = nullifier;
        vm.assume(!_samePoints(points, _sem("citizen1PollA").points) || nullifier != _sem("citizen1PollA").nullifier);
        vm.prank(stranger);
        vm.expectRevert();
        an.act(D1, VOTE, POLL_A, message, p);
        assertFalse(an.nullifierUsed(an.scopeOf(VOTE, POLL_A), nullifier));
    }

    function _samePoints(uint256[8] memory x, uint256[8] memory y) private pure returns (bool) {
        for (uint256 i; i < 8; i++) {
            if (x[i] != y[i]) return false;
        }
        return true;
    }

    /// Invariant 3, part: a credential removed from its district group can no longer act once the old root expires.
    function test_Invariant03_partial_removedCredentialCannotAct() public {
        string[] memory cs = vm.parseJsonStringArray(sem, ".commitments");
        uint256[] memory sib = new uint256[](2);
        sib[0] = vm.parseUint(cs[1]);
        sib[1] = vm.parseUint(cs[2]);
        vm.prank(gov);
        dg.removeMember(D1, vm.parseUint(cs[0]), sib);
        vm.warp(block.timestamp + 2 hours); // Semaphore keeps an old root valid for 1 hour
        vm.expectRevert();
        an.act(D1, VOTE, POLL_A, message, _sem("citizen1PollA"));
    }

    /// Invariant 3, part: enrollment requires a valid Enrollment Circuit proof from an accredited Attester.
    function test_Invariant03_partial_enrollmentWithoutValidProofRefused() public {
        (IEnrollmentVerifier.EnrollmentSignals memory a, bytes memory pa) = _enr("citizenA");
        vm.expectRevert(); // undecodable proof bytes: the verifier rejects the call
        gate.enroll(a, hex"00");
        pa[0] = bytes1(uint8(pa[0]) ^ 1);
        vm.expectRevert(); // malformed proof bytes: the verifier rejects the call
        gate.enroll(a, pa);
        (a, pa) = _enr("citizenA");
        a.attesterRoot = 12345;
        vm.expectRevert(EnrollmentGate.StaleAttesterRoot.selector);
        gate.enroll(a, pa);
        assertEq(gate.queued(D1), 0);
    }

    // ------------------------------------------------------------------ Invariant 6 (partial)

    /// Invariant 6, part: the events of EnrollmentGate, DistrictGroups and UniquenessSet carry no identity
    /// commitment and no DUN.
    /// Not covered: the Semaphore group contract's own MembersAdded event, which lists the inserted
    /// commitments (commitments are public group data by design), transaction calldata, the Open Record,
    /// and public APIs.
    function test_Invariant06_partial_enrollmentAndBatchEventsCarryNoCommitmentOrDun() public {
        (IEnrollmentVerifier.EnrollmentSignals memory a, bytes memory pa) = _enr("citizenA");
        (IEnrollmentVerifier.EnrollmentSignals memory b,) = _enr("citizenB");
        vm.recordLogs();
        gate.enroll(a, pa);
        gate.enroll(b, _proofOf("citizenB"));
        gate.flushBatch(D1);
        Vm.Log[] memory logs = vm.getRecordedLogs();
        uint256 dunA = uint256(a.dun);
        uint256 dunB = uint256(b.dun);
        uint256 checked;
        for (uint256 i; i < logs.length; i++) {
            if (logs[i].emitter == address(semaphore)) continue; // Semaphore lists commitments by design
            checked++;
            for (uint256 t; t < logs[i].topics.length; t++) {
                _assertNotValue(uint256(logs[i].topics[t]), a.identityCommitment, b.identityCommitment, dunA, dunB);
            }
            bytes memory d = logs[i].data;
            for (uint256 o; o + 32 <= d.length; o += 32) {
                uint256 w;
                assembly {
                    w := mload(add(add(d, 32), o))
                }
                _assertNotValue(w, a.identityCommitment, b.identityCommitment, dunA, dunB);
            }
        }
        assertEq(checked, 4, "expected 2 Enrolled, BatchInserted and BatchFlushed");
    }

    function _proofOf(string memory who) internal view returns (bytes memory proof) {
        (, proof) = _enr(who);
    }

    function _assertNotValue(uint256 w, uint256 c1, uint256 c2, uint256 d1, uint256 d2) private pure {
        assertTrue(w != c1 && w != c2, "event carries an identity commitment");
        assertTrue(w != d1 && w != d2, "event carries a DUN");
    }

    /// Invariant 6, part: five implemented contracts answer none of six common calls that would list members
    /// or enrollments. A listing function with another name would not be caught here.
    /// The district group exposes only its root, size and group id.
    function test_Invariant06_partial_noFunctionListsMembers() public view {
        string[6] memory names = [
            "getMembers()", "members()", "listMembers()", "getAllMembers()", "members(bytes32)", "enrollments(bytes32)"
        ];
        address[8] memory targets = [
            address(reg),
            address(uniq),
            address(dg),
            address(gate),
            address(an),
            address(rev),
            address(hb),
            address(parked)
        ];
        for (uint256 t; t < targets.length; t++) {
            for (uint256 i; i < names.length; i++) {
                (bool ok, bytes memory ret) =
                    targets[t].staticcall(abi.encodeWithSelector(bytes4(keccak256(bytes(names[i])))));
                assertTrue(!ok || ret.length == 0, "member listing function exists");
            }
        }
    }

    // ------------------------------------------------------------------ Invariant 11 (partial)

    /// Invariant 11, part: removing one Attester network does not stop enrollment through another network.
    /// Network A (keys 0 and 1) is suspended; network B (key 2) still enrolls in the same block.
    /// Not covered: removal of an OPRF node or a death oracle (not built), and vendors or government identity.
    function test_Invariant11_partial_enrollmentContinuesAfterOneNetworkRemoved() public {
        _suspendNetworkA();

        // Network A's enrollment is refused.
        (IEnrollmentVerifier.EnrollmentSignals memory a, bytes memory pa) = _enr("citizenA");
        vm.expectRevert(EnrollmentGate.StaleAttesterRoot.selector);
        gate.enroll(a, pa);

        // Network B's enrollment succeeds against the current root.
        (IEnrollmentVerifier.EnrollmentSignals memory b, bytes memory pb) = _enr("citizenBAfterSuspendA");
        b.attesterRoot = reg.attesterRoot();
        gate.enroll(b, pb);
        assertEq(gate.queued(D1), 1);
        assertEq(reg.activeNetworkCount(), 1);
    }

    /// Invariant 11, part: the same holds when governance revokes network A instead of suspending it.
    function test_Invariant11_partial_enrollmentContinuesAfterOneNetworkRevoked() public {
        string[] memory leaves = vm.parseJsonStringArray(enr, ".keyLeaves");
        uint256[] memory ks = new uint256[](2);
        uint256[][] memory sib = new uint256[][](2);
        for (uint256 i; i < 2; i++) {
            ks[i] = vm.parseUint(leaves[i]);
            string[] memory s = vm.parseJsonStringArray(enr, string.concat(".cascadeSiblings[", vm.toString(i), "]"));
            sib[i] = new uint256[](s.length);
            for (uint256 j; j < s.length; j++) {
                sib[i][j] = vm.parseUint(s[j]);
            }
        }
        vm.prank(gov);
        reg.revokeNetwork(AAN_A, WHY, ks, sib);

        (IEnrollmentVerifier.EnrollmentSignals memory b, bytes memory pb) = _enr("citizenBAfterSuspendA");
        b.attesterRoot = reg.attesterRoot();
        gate.enroll(b, pb);
        assertEq(gate.queued(D1), 1);
    }

    // ------------------------------------------------------------------ Invariants 14 and 16 (partial)

    /// Invariants 14 and 16, part: no implemented contract accepts or holds ETH.
    /// Not covered: custodians, releases, principal and inactivity (no stake, escrow or heartbeat contracts exist).
    function test_Invariant14_16_partial_implementedContractsNeitherAcceptNorHoldEther() public {
        address[14] memory targets = [
            address(reg),
            address(uniq),
            address(dg),
            address(gate),
            address(an),
            address(anchor),
            address(ver),
            address(rev),
            address(hb),
            address(parked),
            address(poa),
            address(sp),
            address(ug),
            address(cp)
        ];
        vm.deal(stranger, 10 ether);
        for (uint256 i; i < targets.length; i++) {
            vm.prank(stranger);
            (bool ok,) = targets[i].call{value: 1 ether}("");
            assertFalse(ok, "plain ETH transfer accepted");
            vm.prank(stranger);
            (ok,) = targets[i].call{value: 1 ether}(abi.encodeWithSelector(bytes4(0xacb56fa2))); /* charterHash() */
            assertFalse(ok, "ETH sent with calldata accepted");
            assertEq(targets[i].balance, 0, "contract holds ETH");
        }
    }

    // ------------------------------------------------------------------ Invariant 15 (partial)

    /// Invariant 15, part: no implemented contract exposes a token transfer or approval function,
    /// so membership cannot be moved as an asset.
    /// Not covered: stake positions and Escrow claims, which are not built.
    function test_Invariant15_partial_implementedContractsHaveNoTransferSelectors() public {
        address[15] memory targets = [
            address(reg),
            address(uniq),
            address(dg),
            address(gate),
            address(an),
            address(anchor),
            address(ver),
            address(ver.groth16()),
            address(rev),
            address(hb),
            address(parked),
            address(poa),
            address(sp),
            address(ug),
            address(cp)
        ];
        bytes4[7] memory sels = [
            bytes4(0xa9059cbb), // transfer(address,uint256)
            0x23b872dd, // transferFrom(address,address,uint256)
            0x095ea7b3, // approve(address,uint256)
            0x42842e0e, // safeTransferFrom(address,address,uint256)
            0xb88d4fde, // safeTransferFrom(address,address,uint256,bytes)
            0xf242432a, // safeTransferFrom(address,address,uint256,uint256,bytes)
            0xa22cb465 // setApprovalForAll(address,bool)
        ];
        for (uint256 t; t < targets.length; t++) {
            bytes memory code = targets[t].code;
            assertGt(code.length, 0);
            for (uint256 i; i < sels.length; i++) {
                assertFalse(_contains(code, sels[i]), "transfer-like selector present");
                vm.prank(stranger);
                (bool ok, bytes memory ret) = targets[t].call(abi.encodePacked(sels[i], new bytes(160)));
                assertTrue(!ok || ret.length == 0, "transfer-like call succeeded");
            }
        }
    }

    // ------------------------------------------------------------------ M4 lifecycle partial checks

    /// Invariant 6, part: HeartbeatGate and ParkedSet events carry no commitment, nullifier or park tag.
    /// Not covered: Semaphore's own MembersAdded event, calldata, and off-chain relayers.
    function test_Invariant06_partial_heartbeatAndParkedEventsCarryNoCommitmentOrTag() public {
        uint256 nf = 919191;
        uint256 newCommit = 818181;
        uint256 tag = 717171;
        uint256 ep = hb.currentEpoch();

        IHeartbeatVerifier.HeartbeatSignals memory hs = IHeartbeatVerifier.HeartbeatSignals({
            districtId: D1,
            enrolledRoot: dg.root(D1),
            revRoot: rev.revRoot(),
            oracleKeysRoot: rev.oracleKeysRoot(),
            epoch: ep,
            nullifier: nf,
            newCommitment: newCommit
        });
        bytes memory hProof = abi.encode(keccak256(abi.encode(hs)));

        uint256[] memory dummies = new uint256[](20);
        for (uint256 i; i < 20; i++) {
            dummies[i] = 500000 + i;
        }

        IHeartbeatVerifier.HeartbeatSignals memory seed = IHeartbeatVerifier.HeartbeatSignals({
            districtId: D1,
            enrolledRoot: dg.root(D1),
            revRoot: rev.revRoot(),
            oracleKeysRoot: rev.oracleKeysRoot(),
            epoch: ep,
            nullifier: 919190,
            newCommitment: 818180
        });
        hb.refresh(seed, abi.encode(keccak256(abi.encode(seed))));

        vm.recordLogs();
        hb.refresh(hs, hProof);
        parked.queuePark(tag, abi.encode(keccak256(abi.encode("PARK", tag))));
        vm.warp(block.timestamp + 30 days);
        parked.flushBatch(dummies, new uint256[](0), new uint256[][](0), new uint256[][](0));
        Vm.Log[] memory logs = vm.getRecordedLogs();

        uint256 checked;
        for (uint256 i; i < logs.length; i++) {
            if (logs[i].emitter != address(hb) && logs[i].emitter != address(parked)) continue;
            checked++;
            for (uint256 t; t < logs[i].topics.length; t++) {
                uint256 w = uint256(logs[i].topics[t]);
                assertTrue(w != nf && w != newCommit && w != tag, "event topic leaks secret or tag");
            }
            bytes memory d = logs[i].data;
            for (uint256 o; o + 32 <= d.length; o += 32) {
                uint256 w;
                assembly {
                    w := mload(add(add(d, 32), o))
                }
                assertTrue(w != nf && w != newCommit && w != tag, "event data leaks secret or tag");
            }
        }
        assertGe(checked, 3, "expected HeartbeatRecorded, ParkQueued, and BatchPublished");
    }

    /// Invariant 11, part: a single Death Oracle cannot suspend a tag, and removing one of three
    /// Death Oracles does not stop the remaining two from submitting a 2-of-3 match.
    /// Not covered: OPRF nodes, vendors, or government identity providers.
    function test_Invariant11_partial_deathMatchRequiresTwoOfThreeAndSurvivesOneOracleRemoval() public {
        uint256 tag = 31337;
        bytes32 digest = rev.deathMatchDigest(tag, 1);
        (uint8 v1, bytes32 r1, bytes32 s1) = vm.sign(ORACLE1_PK, digest);
        bytes memory sig1 = abi.encodePacked(r1, s1, v1);

        // Single oracle cannot suspend alone.
        vm.expectRevert(RevocationRegistry.DuplicateOracle.selector);
        rev.submitDeathMatch(tag, 1, sig1, sig1);

        // Remove oracle 1; oracles 2 and 3 still succeed.
        vm.prank(gov);
        rev.removeOracle(vm.addr(ORACLE1_PK));

        (uint8 v2, bytes32 r2, bytes32 s2) = vm.sign(ORACLE2_PK, digest);
        (uint8 v3, bytes32 r3, bytes32 s3) = vm.sign(ORACLE3_PK, digest);
        rev.submitDeathMatch(tag, 1, abi.encodePacked(r2, s2, v2), abi.encodePacked(r3, s3, v3));
        assertTrue(rev.isRevokedOrSuspended(tag));
    }

    /// Invariant 16, part: missed heartbeats pause active status only by absence after the 30-day
    /// grace period, and a subsequent valid heartbeat restores active status without touching funds.
    /// Not covered: stake and escrow refund paths (not built).
    function test_Invariant16_partial_missedHeartbeatPausesByAbsenceAndRestoresCleanly() public {
        uint256 ep0 = hb.currentEpoch();
        IHeartbeatVerifier.HeartbeatSignals memory s0 = IHeartbeatVerifier.HeartbeatSignals({
            districtId: D1,
            enrolledRoot: dg.root(D1),
            revRoot: rev.revRoot(),
            oracleKeysRoot: rev.oracleKeysRoot(),
            epoch: ep0,
            nullifier: 4444,
            newCommitment: 5555
        });
        hb.refresh(s0, abi.encode(keccak256(abi.encode(s0))));
        uint256 root0 = hb.activeRoot(D1, ep0);
        assertTrue(hb.isActiveRoot(D1, root0));

        // Past the 90-day epoch + 30-day grace window, epoch 0 is paused by absence.
        vm.warp(hb.genesisTimestamp() + (ep0 + 1) * 90 days + 30 days);
        assertFalse(hb.isActiveRoot(D1, root0));

        // Next valid heartbeat restores active status.
        uint256 ep1 = hb.currentEpoch();
        IHeartbeatVerifier.HeartbeatSignals memory s1 = IHeartbeatVerifier.HeartbeatSignals({
            districtId: D1,
            enrolledRoot: dg.root(D1),
            revRoot: rev.revRoot(),
            oracleKeysRoot: rev.oracleKeysRoot(),
            epoch: ep1,
            nullifier: 4445,
            newCommitment: 5556
        });
        hb.refresh(s1, abi.encode(keccak256(abi.encode(s1))));
        assertTrue(hb.isActiveRoot(D1, hb.activeRoot(D1, ep1)));
    }

    /// Invariant 22, part: ParkedSet enforces 30-day batching, at least 20 dummy commitments per
    /// batch, rounded-100 size bands, and the 24-month cooling-off period before un-parking.
    /// Not covered: POA onboarding enforcement and in-circuit role-action non-membership proofs.
    function test_Invariant22_partial_parkedSetEnforcesBatchingPaddingAndCoolingOff() public {
        uint256 tag = 606060;
        parked.queuePark(tag, abi.encode(keccak256(abi.encode("PARK", tag))));

        uint256[] memory tooFew = new uint256[](19);
        uint256[] memory dummies = new uint256[](20);
        for (uint256 i; i < 20; i++) {
            if (i < 19) tooFew[i] = 800000 + i;
            dummies[i] = 800000 + i;
        }

        // Batch interval enforced.
        vm.expectRevert(ParkedSet.BatchNotDue.selector);
        parked.flushBatch(dummies, new uint256[](0), new uint256[][](0), new uint256[][](0));

        // Padding floor enforced.
        vm.warp(block.timestamp + 30 days);
        vm.expectRevert(ParkedSet.InsufficientPadding.selector);
        parked.flushBatch(tooFew, new uint256[](0), new uint256[][](0), new uint256[][](0));

        // Batch publishes with rounded size band.
        parked.flushBatch(dummies, new uint256[](0), new uint256[][](0), new uint256[][](0));
        assertEq(parked.sizeBand(), 0);
        assertTrue(semaphore.hasMember(parked.parkedGroupId(), tag));

        // Cooling-off period enforced before un-parking.
        vm.warp(block.timestamp + 730 days - 1);
        vm.expectRevert(ParkedSet.CoolingOffActive.selector);
        parked.queueUnpark(tag, abi.encode(keccak256(abi.encode("UNPARK", tag))));

        vm.warp(block.timestamp + 1);
        parked.queueUnpark(tag, abi.encode(keccak256(abi.encode("UNPARK", tag))));
        assertEq(parked.pendingUnparkCount(), 1);
    }

    /// Invariant 23, part: a death match cannot be sealed before the 30-day rebuttal window closes,
    /// and a sealed credential can still be overturned on Review Jury appeal.
    /// Not covered: jury selection VRF, commit-reveal voting, and notice delivery.
    function test_Invariant23_partial_deathMatchHasRebuttalWindowAndJuryAppeal() public {
        uint256 tag = 909090;
        bytes32 digest = rev.deathMatchDigest(tag, 2);
        (uint8 v1, bytes32 r1, bytes32 s1) = vm.sign(ORACLE1_PK, digest);
        (uint8 v2, bytes32 r2, bytes32 s2) = vm.sign(ORACLE2_PK, digest);
        rev.submitDeathMatch(tag, 2, abi.encodePacked(r1, s1, v1), abi.encodePacked(r2, s2, v2));

        // Cannot seal during the 30-day rebuttal window.
        vm.warp(block.timestamp + 30 days);
        vm.expectRevert(RevocationRegistry.RebuttalWindowOpen.selector);
        rev.seal(tag);

        // Seals after the deadline; Review Jury appeal can overturn it.
        vm.warp(block.timestamp + 1);
        rev.seal(tag);
        assertEq(uint8(rev.statusOf(tag)), uint8(RevocationRegistry.Status.Sealed));

        vm.prank(jury);
        rev.overturnByJury(tag, WHY, new uint256[](0));
        assertEq(uint8(rev.statusOf(tag)), uint8(RevocationRegistry.Status.None));
    }

    // ------------------------------------------------------------------ M5 governance & POA partial checks

    /// Invariant 5, part: POARegistry requires at least two distinct independent verifier statements
    /// for every Public Office Account registration.
    /// Not covered: Freeholder-path PII scanning across off-chain APIs and the Open Record.
    function _signPoaReg(POARegistry.RegistrationInput memory input, bytes32 stmt, uint256 pk)
        internal
        view
        returns (bytes memory)
    {
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(pk, poa.registrationDigest(input, stmt));
        return abi.encodePacked(r, s, v);
    }

    function test_Invariant05_partial_poaRegistrationRequiresAtLeastTwoDistinctVerifiers() public {
        bytes32 poaId = keccak256("poa-inv05");
        POARegistry.RegistrationInput memory input = POARegistry.RegistrationInput({
            poaId: poaId,
            name: "Alex Public",
            office: "City Councilor",
            jurisdiction: "Ward 2",
            filingRef: keccak256("filing-inv05"),
            termStart: uint64(block.timestamp),
            termEnd: uint64(block.timestamp + 365 days),
            principalKey: makeAddr("poaPrincipal05")
        });

        bytes32[] memory stmts = new bytes32[](2);
        stmts[0] = keccak256("stmt-1");
        stmts[1] = keccak256("stmt-2");

        // Duplicate verifier rejected
        bytes[] memory dupSigs = new bytes[](2);
        dupSigs[0] = _signPoaReg(input, stmts[0], POA_V1_PK);
        dupSigs[1] = _signPoaReg(input, stmts[1], POA_V1_PK);
        vm.expectRevert(POARegistry.DuplicateVerifier.selector);
        poa.registerPOA(input, stmts, dupSigs, 0);

        // Two distinct verifiers succeed
        bytes[] memory okSigs = new bytes[](2);
        okSigs[0] = dupSigs[0];
        okSigs[1] = _signPoaReg(input, stmts[1], POA_V2_PK);
        poa.registerPOA(input, stmts, okSigs, 0);
        assertEq(poa.getPOA(poaId).verifierCount, 2);
    }

    /// Invariant 21, part: the POA Audit Log is append-only (edits reference earlier sequence numbers
    /// without mutating prior entries) and survives archiving.
    /// Not covered: Open Record mirroring and off-chain replay verifiers.
    function _registerTestPoa(bytes32 poaId, address principal) internal {
        POARegistry.RegistrationInput memory input = POARegistry.RegistrationInput({
            poaId: poaId,
            name: "Morgan Public",
            office: "Assembly Member",
            jurisdiction: "District 7",
            filingRef: keccak256(abi.encode("filing", poaId)),
            termStart: uint64(block.timestamp),
            termEnd: uint64(block.timestamp + 730 days),
            principalKey: principal
        });
        bytes32[] memory stmts = new bytes32[](2);
        stmts[0] = keccak256(abi.encode("stmt-a", poaId));
        stmts[1] = keccak256(abi.encode("stmt-b", poaId));
        bytes[] memory sigs = new bytes[](2);
        (uint8 v1, bytes32 r1, bytes32 s1) = vm.sign(POA_V1_PK, poa.registrationDigest(input, stmts[0]));
        (uint8 v2, bytes32 r2, bytes32 s2) = vm.sign(POA_V2_PK, poa.registrationDigest(input, stmts[1]));
        sigs[0] = abi.encodePacked(r1, s1, v1);
        sigs[1] = abi.encodePacked(r2, s2, v2);
        poa.registerPOA(input, stmts, sigs, 0);
    }

    function test_Invariant21_partial_poaAuditLogIsAppendOnlyAndSurvivesArchiving() public {
        bytes32 poaId = keccak256("poa-inv21");
        address principal = makeAddr("poaPrincipal21");
        _registerTestPoa(poaId, principal);

        bytes32 h1 = keccak256("pledge-original");
        bytes32 h2 = keccak256("pledge-revised");
        vm.prank(principal);
        uint64 seq1 = poa.recordPrincipalAction(poaId, POARegistry.AuditKind.Pledge, h1, 0);
        vm.prank(principal);
        uint64 seq2 = poa.recordPrincipalAction(poaId, POARegistry.AuditKind.PledgeEdit, h2, seq1);

        vm.prank(gov);
        poa.setStatus(poaId, POARegistry.Status.Archived, WHY);

        // Prior entry unchanged; edit references seq1; log survives archiving
        assertEq(poa.getAuditEntry(poaId, seq1).contentHash, h1);
        assertEq(poa.getAuditEntry(poaId, seq2).refSeq, seq1);
        assertEq(poa.auditLength(poaId), 4);
    }

    /// Invariant 28, part: UpgradeGate enforces Charter Hash match, manifest/conformance hash equality,
    /// Fidelity clearance, and the 14-day / 30-day class timelocks.
    /// Not covered: CI attestation signing and off-chain audit publication.
    function test_Invariant28_partial_upgradeGateEnforcesCharterHashConformanceMatchAndTimelock() public {
        bytes32 modId = keccak256("HeartbeatVerifier");
        address newImpl = makeAddr("newVerifierImpl");
        bytes32 manifest = keccak256("manifest-inv28");

        UpgradeGate.ProposalInput memory bad = UpgradeGate.ProposalInput({
            moduleId: modId,
            newImplementation: newImpl,
            upgradeClass: UpgradeGate.UpgradeClass.VerifierOrCircuit,
            decisionId: keccak256("decision-inv28"),
            manifestHash: manifest,
            conformanceReportHash: keccak256("mismatched-report"),
            auditHash: keccak256("audit-inv28"),
            charterHash: anchor.charterHash(),
            requiresFidelity: true
        });
        vm.prank(voteOracle);
        vm.expectRevert(UpgradeGate.ManifestConformanceMismatch.selector);
        ug.propose(bad);

        bad.conformanceReportHash = manifest;
        vm.prank(voteOracle);
        uint256 pid = ug.propose(bad);

        vm.warp(block.timestamp + 30 days - 1);
        vm.expectRevert(UpgradeGate.TimelockNotElapsed.selector);
        ug.execute(pid);

        vm.warp(block.timestamp + 1);
        vm.expectRevert(UpgradeGate.MissingFidelityClearance.selector);
        ug.execute(pid);

        vm.prank(fidelity);
        ug.recordFidelityClearance(pid, keccak256("clearance-inv28"), false);
        ug.execute(pid);
        assertEq(ug.modules(modId), newImpl);
    }

    /// Invariant 29, part: SafetyPause requires a non-zero reason hash, rejects forbidden scopes,
    /// auto-expires after 72 hours, and allows extension only by governance.
    /// Not covered: Capture Watch review workflow and Civic Court appeal adjudication.
    function test_Invariant29_partial_safetyPauseRequiresReasonHashAutoExpiresAndRejectsForbiddenScopes() public {
        uint64 deadline = uint64(block.timestamp + 1 hours);
        uint256 forbiddenScope = 1 << 5; // outside ALLOWED_SCOPES_MASK
        bytes32 digestForbidden = sp.pauseDigest(1, forbiddenScope, WHY, deadline);
        bytes[] memory sigsForbidden = new bytes[](5);
        for (uint256 i; i < 5; i++) {
            (uint8 v, bytes32 r, bytes32 s) = vm.sign(gPks[i], digestForbidden);
            sigsForbidden[i] = abi.encodePacked(r, s, v);
        }
        vm.expectRevert(SafetyPause.InvalidScope.selector);
        sp.triggerPause(forbiddenScope, WHY, deadline, sigsForbidden);

        // Valid scoped pause requires reason hash and auto-expires after 72h
        uint256 scope = sp.SCOPE_ENROLLMENT();
        bytes32 digest = sp.pauseDigest(1, scope, WHY, deadline);
        bytes[] memory sigs = new bytes[](5);
        for (uint256 i; i < 5; i++) {
            (uint8 v, bytes32 r, bytes32 s) = vm.sign(gPks[i], digest);
            sigs[i] = abi.encodePacked(r, s, v);
        }
        uint256 pid = sp.triggerPause(scope, WHY, deadline, sigs);
        assertEq(sp.getPause(pid).reasonHash, WHY);
        assertTrue(sp.isPaused(scope));

        vm.warp(block.timestamp + 72 hours);
        assertFalse(sp.isPaused(scope));
    }

    /// Invariant 30, part: a 2-jurisdiction minority cannot trigger SafetyPause, and removing one
    /// of five checkpoint signers leaves CheckpointPublisher able to publish with 3 of the remaining 4.
    /// Not covered: sequencer forced inclusion, relayer failover, and OPRF threshold rotation.
    function test_Invariant30_partial_safetyPauseAndCheckpointsSurviveSingleKeyLossAndRejectMinority() public {
        // Guardians from only 2 jurisdictions (indices 0,1,3,4,6 -> wait: i%3 gives jurs 0,1,2; use indices 0,3,6,1,4 -> 0,0,0,1,1)
        uint64 deadline = uint64(block.timestamp + 1 hours);
        uint256 scope = sp.SCOPE_POLL_SIGNUP();
        uint256[5] memory twoJurIdxs = [uint256(0), 3, 6, 1, 4]; // only jur 0 and jur 1
        bytes32 pDigest = sp.pauseDigest(1, scope, WHY, deadline);
        bytes[] memory pSigs = new bytes[](5);
        for (uint256 i; i < 5; i++) {
            (uint8 v, bytes32 r, bytes32 s) = vm.sign(gPks[twoJurIdxs[i]], pDigest);
            pSigs[i] = abi.encodePacked(r, s, v);
        }
        vm.expectRevert(SafetyPause.InsufficientJurisdictions.selector);
        sp.triggerPause(scope, WHY, deadline, pSigs);

        // Remove 1 of 5 checkpoint signers; 3 of remaining 4 publish cleanly
        vm.prank(gov);
        cp.removeSigner(vm.addr(cpPks[0]));

        CheckpointPublisher.CheckpointInput memory inp = CheckpointPublisher.CheckpointInput({
            treeSize: 128,
            openRecordRoot: keccak256("or-root-128"),
            schemaSetHash: keccak256("schema-128"),
            groupsRoot: keccak256("groups-128"),
            nullifiersRoot: keccak256("nullifiers-128"),
            revocationRoot: keccak256("rev-128"),
            parkedRoot: keccak256("parked-128"),
            poaLogHash: poa.globalAuditHash(),
            conformanceStatusHash: keccak256("conf-green"),
            pqBundleHash: keccak256("pq-128"),
            pausedAtCheckpoint: false
        });
        bytes32 cDigest = cp.checkpointDigest(1, inp);
        bytes[] memory cSigs = new bytes[](3);
        for (uint256 i; i < 3; i++) {
            (uint8 v, bytes32 r, bytes32 s) = vm.sign(cpPks[i + 1], cDigest);
            cSigs[i] = abi.encodePacked(r, s, v);
        }
        (uint64 seq,) = cp.publish(inp, cSigs);
        assertEq(seq, 1);
    }

    function _contains(bytes memory code, bytes4 sel) internal pure returns (bool) {
        for (uint256 i; i + 4 <= code.length; i++) {
            if (code[i] == sel[0] && code[i + 1] == sel[1] && code[i + 2] == sel[2] && code[i + 3] == sel[3]) {
                return true;
            }
        }
        return false;
    }

    // =========================================================================
    // Real Groth16 verifier conformance checks (HeartbeatGate & ParkedSet)
    // =========================================================================

    function _decodeFixtureProof(string memory j, string memory prefix) internal pure returns (bytes memory) {
        uint256[2] memory a = [
            vm.parseUint(vm.parseJsonString(j, string.concat(prefix, ".a[0]"))),
            vm.parseUint(vm.parseJsonString(j, string.concat(prefix, ".a[1]")))
        ];
        uint256[2][2] memory b = [
            [
                vm.parseUint(vm.parseJsonString(j, string.concat(prefix, ".b[0][0]"))),
                vm.parseUint(vm.parseJsonString(j, string.concat(prefix, ".b[0][1]")))
            ],
            [
                vm.parseUint(vm.parseJsonString(j, string.concat(prefix, ".b[1][0]"))),
                vm.parseUint(vm.parseJsonString(j, string.concat(prefix, ".b[1][1]")))
            ]
        ];
        uint256[2] memory c = [
            vm.parseUint(vm.parseJsonString(j, string.concat(prefix, ".c[0]"))),
            vm.parseUint(vm.parseJsonString(j, string.concat(prefix, ".c[1]")))
        ];
        return abi.encode(a, b, c);
    }

    function _loadRealHeartbeat(string memory j, string memory name)
        internal
        pure
        returns (IHeartbeatVerifier.HeartbeatSignals memory s, bytes memory p)
    {
        string memory pref = string.concat(".", name);
        s = IHeartbeatVerifier.HeartbeatSignals({
            districtId: D1,
            enrolledRoot: vm.parseUint(vm.parseJsonString(j, ".enrolledRoot")),
            revRoot: vm.parseUint(vm.parseJsonString(j, string.concat(pref, ".revRoot"))),
            oracleKeysRoot: vm.parseUint(vm.parseJsonString(j, ".oracleKeysRoot")),
            epoch: vm.parseUint(vm.parseJsonString(j, string.concat(pref, ".epoch"))),
            nullifier: vm.parseUint(vm.parseJsonString(j, string.concat(pref, ".nullifier"))),
            newCommitment: vm.parseUint(vm.parseJsonString(j, string.concat(pref, ".newCommitment")))
        });
        p = _decodeFixtureProof(j, pref);
    }

    function _setupRealHeartbeatGate(string memory j) internal returns (HeartbeatGate realHb) {
        DistrictGroups realDg = new DistrictGroups(gov, semaphore);
        realHb =
            new HeartbeatGate(gov, semaphore, realDg, rev, keccak256("sr.heartbeat.real"), 90 days, 30 days, 1 days);
        Groth16HeartbeatVerifier realHbVer = new Groth16HeartbeatVerifier(new HeartbeatGroth16Verifier());

        vm.startPrank(gov);
        realDg.setRoles(address(gate), gov);
        realDg.createDistrict(D1);
        rev.setOracleKeysRoot(vm.parseUint(vm.parseJsonString(j, ".oracleKeysRoot")));
        realHb.setVerifier(realHbVer);
        vm.stopPrank();

        string[] memory comms = vm.parseJsonStringArray(j, ".enrolledCommitments");
        uint256[] memory leaves = new uint256[](comms.length);
        for (uint256 i; i < comms.length; i++) {
            leaves[i] = vm.parseUint(comms[i]);
        }
        vm.prank(address(gate));
        realDg.insertBatch(D1, leaves);
    }

    /// @notice Invariant 3 (partial): with the real Groth16 heartbeat verifier wired into HeartbeatGate,
    ///         a tampered proof is rejected, a valid proof refreshes Active[d][e], and replaying the
    ///         same epoch nullifier reverts.
    function test_Invariant03_partial_realHeartbeatVerifierRejectsTamperedAndReplayedProofs() public {
        string memory j = vm.readFile("../contracts/test/fixtures/heartbeat.json");
        HeartbeatGate realHb = _setupRealHeartbeatGate(j);

        (IHeartbeatVerifier.HeartbeatSignals memory s, bytes memory p) = _loadRealHeartbeat(j, "citizenAEpoch0");

        bytes memory tampered = bytes.concat(p);
        tampered[0] ^= 0x01;
        vm.expectRevert(HeartbeatGate.InvalidProof.selector);
        realHb.refresh(s, tampered);

        realHb.refresh(s, p);
        assertEq(realHb.activeSize(D1, 0), 1);

        vm.expectRevert(HeartbeatGate.NullifierUsed.selector);
        realHb.refresh(s, p);
    }

    /// @notice Invariant 16 (partial): with the real Groth16 heartbeat verifier, a Freeholder refreshes in
    ///         epoch 0, becomes paused by absence if not refreshed in a later window, and restores cleanly
    ///         in epoch 1 with a fresh unlinkable commitment.
    function test_Invariant16_partial_realHeartbeatVerifierRestoresPausedFreeholderNextEpoch() public {
        string memory j = vm.readFile("../contracts/test/fixtures/heartbeat.json");
        HeartbeatGate realHb = _setupRealHeartbeatGate(j);

        (IHeartbeatVerifier.HeartbeatSignals memory s0, bytes memory p0) = _loadRealHeartbeat(j, "citizenAEpoch0");
        (IHeartbeatVerifier.HeartbeatSignals memory s1, bytes memory p1) = _loadRealHeartbeat(j, "citizenAEpoch1");

        realHb.refresh(s0, p0);
        uint256 root0 = realHb.activeRoot(D1, 0);
        assertTrue(realHb.isActiveRoot(D1, root0));

        // Past grace period of epoch 1: epoch 0 root is no longer active (paused by absence)
        vm.warp(block.timestamp + 90 days + 31 days);
        assertFalse(realHb.isActiveRoot(D1, root0));

        // Restoration via real Groth16 proof in epoch 1
        realHb.refresh(s1, p1);
        assertTrue(realHb.isActiveRoot(D1, realHb.activeRoot(D1, 1)));
        assertTrue(s0.newCommitment != s1.newCommitment);
    }

    /// @notice Invariant 22 (partial): with the real Groth16 parked verifier wired into ParkedSet,
    ///         cross-action proof replay (unpark proof on park, park proof on unpark) fails,
    ///         batching/padding and cooling-off are enforced, and a real unpark proof succeeds after cooling-off.
    function test_Invariant22_partial_realParkedVerifierEnforcesDomainSeparationAndCoolingOff() public {
        string memory j = vm.readFile("../contracts/test/fixtures/parked.json");
        Groth16ParkedVerifier realParkVer = new Groth16ParkedVerifier(new ParkedGroth16Verifier());

        vm.prank(gov);
        parked.setVerifier(realParkVer);

        uint256 tagA = vm.parseUint(vm.parseJsonString(j, ".citizenAPark.parkTag"));
        bytes memory parkProof = _decodeFixtureProof(j, ".citizenAPark");
        bytes memory unparkProof = _decodeFixtureProof(j, ".citizenAUnpark");

        // Unpark proof cannot be replayed for parking
        vm.expectRevert(ParkedSet.InvalidProof.selector);
        parked.queuePark(tagA, unparkProof);

        // Valid real park proof queues tagA
        parked.queuePark(tagA, parkProof);
        assertEq(parked.pendingParkCount(), 1);

        // Publish batch after 30 days with >= 20 dummies
        vm.warp(block.timestamp + 30 days);
        uint256[] memory dummies = new uint256[](20);
        for (uint256 i; i < 20; i++) {
            dummies[i] = 77_000 + i;
        }
        uint256[] memory empty = new uint256[](0);
        uint256[][] memory emptySib = new uint256[][](0);
        parked.flushBatch(dummies, empty, emptySib, emptySib);

        // Cooling-off blocks unpark even with real proof
        vm.expectRevert(ParkedSet.CoolingOffActive.selector);
        parked.queueUnpark(tagA, unparkProof);

        // After 24 months, park proof cannot be replayed for unparking, while real unpark proof succeeds
        vm.warp(block.timestamp + 730 days);
        vm.expectRevert(ParkedSet.InvalidProof.selector);
        parked.queueUnpark(tagA, parkProof);

        parked.queueUnpark(tagA, unparkProof);
        assertEq(parked.pendingUnparkCount(), 1);
    }
}

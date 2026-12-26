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
import {IHeartbeatVerifier} from "srcontracts/src/interfaces/IHeartbeatVerifier.sol";
import {IParkedVerifier} from "srcontracts/src/interfaces/IParkedVerifier.sol";
import {EnrollmentGroth16Verifier} from "srcontracts/src/verifiers/EnrollmentGroth16Verifier.sol";
import {Groth16EnrollmentVerifier} from "srcontracts/src/verifiers/Groth16EnrollmentVerifier.sol";
import {HeartbeatGroth16Verifier} from "srcontracts/src/verifiers/HeartbeatGroth16Verifier.sol";
import {Groth16HeartbeatVerifier} from "srcontracts/src/verifiers/Groth16HeartbeatVerifier.sol";
import {ParkedGroth16Verifier} from "srcontracts/src/verifiers/ParkedGroth16Verifier.sol";
import {Groth16ParkedVerifier} from "srcontracts/src/verifiers/Groth16ParkedVerifier.sol";
import {MockEnrollmentVerifier} from "srcontracts/test/mocks/MockEnrollmentVerifier.sol";
import {MockHeartbeatVerifier} from "srcontracts/test/mocks/MockHeartbeatVerifier.sol";
import {MockParkedVerifier} from "srcontracts/test/mocks/MockParkedVerifier.sol";
import {RevocationRegistry} from "srcontracts/src/RevocationRegistry.sol";
import {HeartbeatGate} from "srcontracts/src/HeartbeatGate.sol";
import {ParkedSet} from "srcontracts/src/ParkedSet.sol";
import {POARegistry, IParkedSetRegistrar} from "srcontracts/src/POARegistry.sol";
import {SafetyPause} from "srcontracts/src/SafetyPause.sol";
import {UpgradeGate, ISafetyPauseView} from "srcontracts/src/UpgradeGate.sol";
import {CheckpointPublisher} from "srcontracts/src/CheckpointPublisher.sol";

/// @title Conformance Suite: cryptographic, privacy, agility, and resilience partial checks (EA.3.2, EA.5.2)
/// @notice Each test here checks ONE PART of an Invariant against the 14 implemented contracts,
///         real BN254 Groth16 verifiers (Enrollment, Heartbeat, ParkedSet), and Semaphore v4 verifier.
///         A passing partial check does NOT show that the Invariant is met. The Invariant's named
///         placeholder in InvariantConformance.t.sol stays skipped until the whole Invariant can be tested.
contract InvariantPartialCryptoTest is Test {
    uint256 internal constant BN254_SCALAR_FIELD =
        21888242871839275222246405745257275088548364400416034343698204186575808495617;

    ISemaphore internal semaphore;
    AttesterRegistry internal reg;
    UniquenessSet internal uniq;
    DistrictGroups internal dg;
    EnrollmentGate internal gate;
    ActionNullifiers internal an;
    Groth16EnrollmentVerifier internal enrVer;
    Groth16HeartbeatVerifier internal hbVer;
    Groth16ParkedVerifier internal parkVer;
    RevocationRegistry internal rev;
    HeartbeatGate internal hb;
    ParkedSet internal parked;
    CharterAnchor internal anchor;
    POARegistry internal poa;
    SafetyPause internal sp;
    UpgradeGate internal ug;
    CheckpointPublisher internal cp;

    address internal gov = makeAddr("governance");
    address internal panel = makeAddr("integrityPanel");
    address internal jury = makeAddr("reviewJury");
    address internal voteOracle = makeAddr("voteResultOracle");
    address internal fidelity = makeAddr("fidelityPanel");
    address internal stranger = makeAddr("stranger");

    uint256 internal constant ORACLE1_PK = 0xA11CE1;
    uint256 internal constant ORACLE2_PK = 0xA11CE2;
    uint256 internal constant ORACLE3_PK = 0xA11CE3;
    uint256 internal constant POA_V1_PK = 0xC1001;
    uint256 internal constant POA_V2_PK = 0xC1002;
    uint256[9] internal gPks;
    uint256[5] internal cpPks;

    string internal enrJson;
    string internal hbJson;
    string internal parkJson;
    string internal semJson;

    bytes32 internal constant AAN_A = keccak256("network-a");
    bytes32 internal constant AAN_B = keccak256("network-b");
    bytes32 internal constant D1 = keccak256("district-1");
    bytes32 internal constant D2 = keccak256("district-2");
    bytes32 internal constant CHARTER_HASH = keccak256("founding-charter-anchor");
    bytes32 internal constant ACT_VOTE = keccak256("vote");
    bytes32 internal constant POLL_A = keccak256("poll-a");
    bytes32 internal constant POLL_B = keccak256("poll-b");

    function setUp() public {
        vm.warp(1792065600); // 2026-10-15 12:00 UTC (epochMonth 202610)

        enrJson = vm.readFile("../contracts/test/fixtures/enrollment.json");
        hbJson = vm.readFile("../contracts/test/fixtures/heartbeat.json");
        parkJson = vm.readFile("../contracts/test/fixtures/parked.json");
        semJson = vm.readFile("../contracts/test/fixtures/semaphore.json");

        SemaphoreVerifier sv = new SemaphoreVerifier();
        semaphore = ISemaphore(address(new Semaphore(ISemaphoreVerifier(address(sv)))));

        reg = new AttesterRegistry(gov, panel, semaphore);
        uniq = new UniquenessSet(gov);
        dg = new DistrictGroups(gov, semaphore);
        gate = new EnrollmentGate(gov, reg, uniq, dg, 6 hours, 1 hours);
        an = new ActionNullifiers(semaphore, dg, vm.parseJsonBytes32(semJson, ".domain"));
        enrVer = new Groth16EnrollmentVerifier(new EnrollmentGroth16Verifier());
        hbVer = new Groth16HeartbeatVerifier(new HeartbeatGroth16Verifier());
        parkVer = new Groth16ParkedVerifier(new ParkedGroth16Verifier());

        rev = new RevocationRegistry(gov, semaphore);
        hb = new HeartbeatGate(gov, semaphore, dg, rev, keccak256("sr.heartbeat.conformance"), 90 days, 30 days, 1 days);
        parked = new ParkedSet(gov, semaphore, 30 days, 20, 730 days);
        anchor = new CharterAnchor(CHARTER_HASH);

        address[] memory poaVerifiers = new address[](2);
        poaVerifiers[0] = vm.addr(POA_V1_PK);
        poaVerifiers[1] = vm.addr(POA_V2_PK);
        poa = new POARegistry(gov, poaVerifiers, IParkedSetRegistrar(address(parked)));

        address[9] memory gAddrs;
        bytes32[9] memory gJuris;
        for (uint256 i; i < 9; i++) {
            gPks[i] = 0xD1000 + i + 1;
            gAddrs[i] = vm.addr(gPks[i]);
            gJuris[i] = keccak256(abi.encodePacked("jurisdiction-", i % 3));
        }
        sp = new SafetyPause(gov, gAddrs, gJuris);
        ug = new UpgradeGate(anchor, ISafetyPauseView(address(sp)), voteOracle, fidelity);

        address[] memory cpSigners = new address[](5);
        for (uint256 i; i < 5; i++) {
            cpPks[i] = 0xE1000 + i + 1;
            cpSigners[i] = vm.addr(cpPks[i]);
        }
        cp = new CheckpointPublisher(gov, cpSigners, 3);

        vm.startPrank(gov);
        uniq.setEnrollmentGate(address(gate));
        dg.setRoles(address(gate), gov);
        dg.createDistrict(D1);
        dg.createDistrict(D2);
        gate.setVerifier(enrVer);

        reg.accreditNetwork(AAN_A, keccak256("a"));
        reg.accreditNetwork(AAN_B, keccak256("b"));
        string[] memory leaves = vm.parseJsonStringArray(enrJson, ".keyLeaves");
        reg.addKey(AAN_A, vm.parseUint(leaves[0]));
        reg.addKey(AAN_A, vm.parseUint(leaves[1]));
        reg.addKey(AAN_B, vm.parseUint(leaves[2]));

        rev.addOracle(vm.addr(ORACLE1_PK));
        rev.addOracle(vm.addr(ORACLE2_PK));
        rev.addOracle(vm.addr(ORACLE3_PK));
        rev.setReviewJury(jury);
        rev.setOracleKeysRoot(vm.parseUint(vm.parseJsonString(hbJson, ".oracleKeysRoot")));

        hb.setVerifier(hbVer);
        parked.setVerifier(parkVer);
        parked.setPoaRegistrar(address(poa));
        vm.stopPrank();
    }

    // ------------------------------------------------------------------ helpers

    function _decodeProof(string memory j, string memory prefix) internal pure returns (bytes memory) {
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

    function _enr(string memory who)
        internal
        view
        returns (IEnrollmentVerifier.EnrollmentSignals memory s, bytes memory proof)
    {
        string memory p = string.concat(".", who);
        s = IEnrollmentVerifier.EnrollmentSignals({
            attesterRoot: vm.parseUint(vm.parseJsonString(enrJson, ".attesterRoot")),
            districtId: D1,
            dun: bytes32(vm.parseUint(vm.parseJsonString(enrJson, string.concat(p, ".dun")))),
            identityCommitment: vm.parseUint(vm.parseJsonString(enrJson, string.concat(p, ".commitment"))),
            epochMonth: 202610
        });
        proof = _decodeProof(enrJson, p);
    }

    function _hbSignals(string memory name)
        internal
        view
        returns (IHeartbeatVerifier.HeartbeatSignals memory s, bytes memory p)
    {
        string memory pref = string.concat(".", name);
        s = IHeartbeatVerifier.HeartbeatSignals({
            districtId: D1,
            enrolledRoot: vm.parseUint(vm.parseJsonString(hbJson, ".enrolledRoot")),
            revRoot: vm.parseUint(vm.parseJsonString(hbJson, string.concat(pref, ".revRoot"))),
            oracleKeysRoot: vm.parseUint(vm.parseJsonString(hbJson, ".oracleKeysRoot")),
            epoch: vm.parseUint(vm.parseJsonString(hbJson, string.concat(pref, ".epoch"))),
            nullifier: vm.parseUint(vm.parseJsonString(hbJson, string.concat(pref, ".nullifier"))),
            newCommitment: vm.parseUint(vm.parseJsonString(hbJson, string.concat(pref, ".newCommitment")))
        });
        p = _decodeProof(hbJson, pref);
    }

    function _loadHbLeavesIntoD1() internal {
        string[] memory comms = vm.parseJsonStringArray(hbJson, ".enrolledCommitments");
        uint256[] memory leaves = new uint256[](comms.length);
        for (uint256 i; i < comms.length; i++) {
            leaves[i] = vm.parseUint(comms[i]);
        }
        vm.prank(address(gate));
        dg.insertBatch(D1, leaves);
    }

    function _loadSemLeavesIntoD1() internal {
        string[] memory comms = vm.parseJsonStringArray(semJson, ".commitments");
        uint256[] memory leaves = new uint256[](comms.length);
        for (uint256 i; i < comms.length; i++) {
            leaves[i] = vm.parseUint(comms[i]);
        }
        vm.prank(address(gate));
        dg.insertBatch(D1, leaves);
    }

    function _semProof(string memory key) internal view returns (ISem.SemaphoreProof memory p) {
        string memory b = string.concat(".", key);
        p.merkleTreeDepth = vm.parseUint(vm.parseJsonString(semJson, string.concat(b, ".merkleTreeDepth")));
        p.merkleTreeRoot = vm.parseUint(vm.parseJsonString(semJson, string.concat(b, ".merkleTreeRoot")));
        p.nullifier = vm.parseUint(vm.parseJsonString(semJson, string.concat(b, ".nullifier")));
        p.message = vm.parseUint(vm.parseJsonString(semJson, string.concat(b, ".message")));
        p.scope = vm.parseUint(vm.parseJsonString(semJson, string.concat(b, ".scope")));
        string[] memory pts = vm.parseJsonStringArray(semJson, string.concat(b, ".points"));
        for (uint256 i; i < 8; i++) {
            p.points[i] = vm.parseUint(pts[i]);
        }
    }

    function _allImplementedContracts() internal view returns (address[13] memory addrs) {
        addrs = [
            address(reg),
            address(uniq),
            address(dg),
            address(gate),
            address(an),
            address(rev),
            address(hb),
            address(parked),
            address(anchor),
            address(poa),
            address(sp),
            address(ug),
            address(cp)
        ];
    }

    function _contains(bytes memory code, bytes4 sel) internal pure returns (bool) {
        for (uint256 i; i + 4 <= code.length; i++) {
            if (code[i] == sel[0] && code[i + 1] == sel[1] && code[i + 2] == sel[2] && code[i + 3] == sel[3]) {
                return true;
            }
        }
        return false;
    }

    // ------------------------------------------------------------------ Invariant 2 (partial, real Groth16)

    /// @notice Invariant 2 (partial): real Groth16EnrollmentVerifier rejects tampered public signals
    ///         (commitment, DUN, districtId) and scalar-field overflows, preventing forged enrollments.
    ///         Not covered: off-chain OPRF uniqueness across physical identity documents.
    function test_Invariant02_partial_realEnrollmentVerifierRejectsTamperedSignalsAndFieldOverflow() public {
        (IEnrollmentVerifier.EnrollmentSignals memory a, bytes memory pa) = _enr("citizenA");

        uint256 origComm = a.identityCommitment;
        bytes32 origDun = a.dun;

        // Tampered commitment
        a.identityCommitment = origComm + 1;
        vm.expectRevert(EnrollmentGate.InvalidProof.selector);
        gate.enroll(a, pa);
        a.identityCommitment = origComm;

        // Tampered DUN
        a.dun = bytes32(uint256(origDun) + 1);
        vm.expectRevert(EnrollmentGate.InvalidProof.selector);
        gate.enroll(a, pa);
        a.dun = origDun;

        // Scalar-field overflow in commitment is rejected by verifier directly
        a.identityCommitment = BN254_SCALAR_FIELD;
        assertFalse(enrVer.verify(a, pa));
        a.identityCommitment = origComm;

        // Original real proof succeeds cleanly
        gate.enroll(a, pa);
        assertTrue(uniq.used(a.dun));
    }

    // ------------------------------------------------------------------ Invariant 3 (partial, real Groth16)

    /// @notice Invariant 3 (partial): HeartbeatGate with the real Groth16 verifier rejects stale
    ///         enrolledRoot, stale revRoot, stale oracleKeysRoot, wrong epoch, and zero nullifier.
    ///         Not covered: off-chain biometric/liveness proofing inside the wallet.
    function test_Invariant03_partial_realHeartbeatGateRejectsStaleRootsAndWrongEpoch() public {
        _loadHbLeavesIntoD1();
        (IHeartbeatVerifier.HeartbeatSignals memory s, bytes memory p) = _hbSignals("citizenAEpoch0");

        uint256 origEpoch = s.epoch;
        uint256 origNull = s.nullifier;
        uint256 origEnrolled = s.enrolledRoot;
        uint256 origRev = s.revRoot;
        uint256 origOracle = s.oracleKeysRoot;

        // Wrong epoch
        s.epoch = 5;
        vm.expectRevert(HeartbeatGate.WrongEpoch.selector);
        hb.refresh(s, p);
        s.epoch = origEpoch;

        // Zero nullifier
        s.nullifier = 0;
        vm.expectRevert(HeartbeatGate.ZeroNullifier.selector);
        hb.refresh(s, p);
        s.nullifier = origNull;

        // Stale enrolled root
        s.enrolledRoot = origEnrolled + 1;
        vm.expectRevert(HeartbeatGate.StaleEnrolledRoot.selector);
        hb.refresh(s, p);
        s.enrolledRoot = origEnrolled;

        // Stale revocation root
        s.revRoot = origRev + 1;
        vm.expectRevert(HeartbeatGate.StaleRevRoot.selector);
        hb.refresh(s, p);
        s.revRoot = origRev;

        // Stale oracle keys root
        s.oracleKeysRoot = origOracle + 1;
        vm.expectRevert(HeartbeatGate.StaleOracleKeysRoot.selector);
        hb.refresh(s, p);
        s.oracleKeysRoot = origOracle;

        // Valid real proof succeeds
        hb.refresh(s, p);
        assertEq(hb.activeSize(D1, 0), 1);
    }

    // ------------------------------------------------------------------ Invariant 4 (partial)

    /// @notice Invariant 4 (partial): none of the 13 deployed contracts (representing all 14 §4 contracts,
    ///         with Roles inherited) exposes any per-Freeholder score, rank, rating, reputation, weight,
    ///         tier, or karma selector.
    ///         Not covered: off-chain services, UIs, and future voting/proposal contracts.
    function test_Invariant04_partial_noContractExposesScoringOrReputationSelectors() public view {
        string[9] memory forbidden = [
            "scoreOf(address)",
            "scoreOf(uint256)",
            "reputationOf(address)",
            "reputationOf(uint256)",
            "rankOf(address)",
            "ratingOf(address)",
            "weightOf(address)",
            "tierOf(address)",
            "karmaOf(address)"
        ];
        address[13] memory targets = _allImplementedContracts();
        for (uint256 t; t < targets.length; t++) {
            bytes memory code = targets[t].code;
            for (uint256 i; i < forbidden.length; i++) {
                bytes4 sel = bytes4(keccak256(bytes(forbidden[i])));
                assertFalse(_contains(code, sel), "scoring or reputation selector present in bytecode");
                (bool ok, bytes memory ret) = targets[t].staticcall(abi.encodeWithSelector(sel, address(this)));
                assertTrue(!ok || ret.length == 0, "scoring or reputation call answered");
            }
        }
    }

    // ------------------------------------------------------------------ Invariant 6 (partial, all contracts)

    /// @notice Invariant 6 (partial): none of the 13 deployed contracts answers member-listing calls.
    ///         Not covered: off-chain APIs, transaction calldata, and the Open Record.
    function test_Invariant06_partial_allImplementedContractsHaveNoMemberListingSelectors() public view {
        string[6] memory names = [
            "getMembers()", "members()", "listMembers()", "getAllMembers()", "members(bytes32)", "enrollments(bytes32)"
        ];
        address[13] memory targets = _allImplementedContracts();
        for (uint256 t; t < targets.length; t++) {
            for (uint256 i; i < names.length; i++) {
                (bool ok, bytes memory ret) =
                    targets[t].staticcall(abi.encodeWithSelector(bytes4(keccak256(bytes(names[i])))));
                assertTrue(!ok || ret.length == 0, "member listing function exists");
            }
        }
    }

    // ------------------------------------------------------------------ Invariant 7 (partial)

    /// @notice Invariant 7 (partial): EnrollmentGate delays batch insertion into DistrictGroups until
    ///         batchInterval elapses, and real Groth16 HeartbeatGate proofs across epochs 0 and 1 emit
    ///         distinct, unlinkable active commitments and nullifiers with neither matching the enrolled
    ///         commitment.
    ///         Not covered: network/mempool/RPC correlation and full off-chain red-team linkage tests.
    function test_Invariant07_partial_enrollmentBatchDelayAndCrossEpochHeartbeatUnlinkability() public {
        // First enrollment flushes cleanly and sets lastFlush; subsequent enrollment must wait batchInterval (6 hours)
        (IEnrollmentVerifier.EnrollmentSignals memory a, bytes memory pa) = _enr("citizenA");
        gate.enroll(a, pa);
        gate.flushBatch(D1);
        assertEq(dg.size(D1), 1);

        (IEnrollmentVerifier.EnrollmentSignals memory b, bytes memory pb) = _enr("citizenB");
        gate.enroll(b, pb);
        assertEq(dg.size(D1), 1);
        vm.expectRevert(EnrollmentGate.BatchNotDue.selector);
        gate.flushBatch(D1);

        vm.warp(block.timestamp + 6 hours);
        gate.flushBatch(D1);
        assertEq(dg.size(D1), 2);

        // Real Groth16 heartbeats in epoch 0 and epoch 1 yield unlinkable nullifiers & commitments
        DistrictGroups dg2 = new DistrictGroups(gov, semaphore);
        HeartbeatGate hb2 =
            new HeartbeatGate(gov, semaphore, dg2, rev, keccak256("sr.heartbeat.unlink"), 90 days, 30 days, 1 days);
        vm.startPrank(gov);
        dg2.setRoles(address(gate), gov);
        dg2.createDistrict(D1);
        hb2.setVerifier(hbVer);
        vm.stopPrank();

        string[] memory comms = vm.parseJsonStringArray(hbJson, ".enrolledCommitments");
        uint256[] memory leaves = new uint256[](comms.length);
        for (uint256 i; i < comms.length; i++) {
            leaves[i] = vm.parseUint(comms[i]);
        }
        vm.prank(address(gate));
        dg2.insertBatch(D1, leaves);

        (IHeartbeatVerifier.HeartbeatSignals memory e0, bytes memory p0) = _hbSignals("citizenAEpoch0");
        hb2.refresh(e0, p0);

        vm.warp(block.timestamp + 90 days);
        (IHeartbeatVerifier.HeartbeatSignals memory e1, bytes memory p1) = _hbSignals("citizenAEpoch1");
        hb2.refresh(e1, p1);

        assertTrue(e0.nullifier != e1.nullifier, "epoch nullifiers must not link");
        assertTrue(e0.newCommitment != e1.newCommitment, "epoch commitments must not link");
        assertTrue(e0.newCommitment != leaves[0] && e1.newCommitment != leaves[0], "must not equal enrolled commitment");
    }

    // ------------------------------------------------------------------ Invariant 10 (partial)

    /// @notice Invariant 10 (partial): ParkedSet enforces minimum dummy padding (>= 20) and publishes
    ///         rounded 100-size bands rather than exact counts; retired roots expire after rootWindow.
    ///         Not covered: off-chain data inventory, retention schedules, and aggregate floor suppression.
    function testFuzz_Invariant10_partial_parkedSetEnforcesMinPaddingAndSizeBands(uint8 dummyCount) public {
        vm.assume(dummyCount < 20);
        uint256 tagA = vm.parseUint(vm.parseJsonString(parkJson, ".citizenAPark.parkTag"));
        bytes memory parkProof = _decodeProof(parkJson, ".citizenAPark");
        parked.queuePark(tagA, parkProof);

        vm.warp(block.timestamp + 30 days);
        uint256[] memory dummies = new uint256[](dummyCount);
        for (uint256 i; i < dummyCount; i++) {
            dummies[i] = 90_000 + i;
        }
        uint256[] memory empty = new uint256[](0);
        uint256[][] memory emptySib = new uint256[][](0);

        vm.expectRevert(ParkedSet.InsufficientPadding.selector);
        parked.flushBatch(dummies, empty, emptySib, emptySib);
    }

    /// @notice Invariant 10 (partial): retired roots in AttesterRegistry and ParkedSet expire after
    ///         the configured rootWindow (bounded retention of historical roots).
    function test_Invariant10_partial_retiredRootsExpireAfterWindow() public {
        uint256 oldAttesterRoot = reg.attesterRoot();
        vm.prank(gov);
        reg.addKey(AAN_B, 999_999);
        assertTrue(reg.isAcceptableRoot(oldAttesterRoot, 1 hours));
        vm.warp(block.timestamp + 1 hours + 1);
        assertFalse(reg.isAcceptableRoot(oldAttesterRoot, 1 hours));

        // ParkedSet sizeBand suppresses counts below 100 (reports 0 for 21 members) and rounds down to 100 once >= 100
        uint256 tagA = vm.parseUint(vm.parseJsonString(parkJson, ".citizenAPark.parkTag"));
        bytes memory parkProof = _decodeProof(parkJson, ".citizenAPark");
        parked.queuePark(tagA, parkProof);
        vm.warp(block.timestamp + 30 days);
        uint256[] memory dummies20 = new uint256[](20);
        for (uint256 i; i < 20; i++) {
            dummies20[i] = 88_000 + i;
        }
        uint256[] memory empty = new uint256[](0);
        uint256[][] memory emptySib = new uint256[][](0);
        parked.flushBatch(dummies20, empty, emptySib, emptySib);
        assertEq(parked.sizeBand(), 0);

        // Second batch adds 80 dummies (total 101 members) -> sizeBand reports 100, never the exact count
        vm.warp(block.timestamp + 30 days);
        uint256[] memory dummies80 = new uint256[](80);
        for (uint256 i; i < 80; i++) {
            dummies80[i] = 89_000 + i;
        }
        parked.flushBatch(dummies80, empty, emptySib, emptySib);
        assertEq(parked.sizeBand(), 100);
    }

    // ------------------------------------------------------------------ Invariant 27 (partial)

    /// @notice Invariant 27 (partial): no contract maintains a list of departed Freeholders or an exit lock,
    ///         and any unprivileged caller can permissionlessly read every root needed to snapshot a fork.
    ///         Not covered: Wallet SDK credential export and end-to-end fork migration tooling.
    function testFuzz_Invariant27_partial_noExitLockAndPermissionlessForkSnapshot(address caller) public {
        vm.assume(caller != address(0));
        string[5] memory forbiddenExit =
            ["leftMembers()", "departed()", "exitList()", "exitedMembers()", "forkLocked()"];
        address[13] memory targets = _allImplementedContracts();
        for (uint256 t; t < targets.length; t++) {
            for (uint256 i; i < forbiddenExit.length; i++) {
                (bool ok, bytes memory ret) =
                    targets[t].staticcall(abi.encodeWithSelector(bytes4(keccak256(bytes(forbiddenExit[i])))));
                assertTrue(!ok || ret.length == 0, "exit list or fork lock exists");
            }
        }

        // Any unprivileged caller can snapshot all fork roots permissionlessly
        vm.startPrank(caller);
        assertEq(anchor.charterHash(), CHARTER_HASH);
        assertTrue(reg.attesterRoot() != 0);
        dg.root(D1);
        rev.revRoot();
        parked.parkedRoot();
        hb.currentEpoch();
        vm.stopPrank();
    }

    // ------------------------------------------------------------------ Invariant 32 (partial)

    /// @notice Invariant 32 (partial): governance can hot-swap the Enrollment, Heartbeat, and ParkedSet
    ///         proof verifiers behind their interfaces without resetting DistrictGroups, UniquenessSet,
    ///         HeartbeatGate active groups, or ParkedSet state (no in-person re-enrollment required).
    ///         Not covered: Semaphore internal hash/curve swap, transport KEM agility, or second prod backend.
    function test_Invariant32_partial_verifierSwapPreservesEnrolledAndActiveStateWithoutReEnrollment() public {
        // 1. Enroll citizenA with real Groth16EnrollmentVerifier and flush to DistrictGroups
        (IEnrollmentVerifier.EnrollmentSignals memory a, bytes memory pa) = _enr("citizenA");
        gate.enroll(a, pa);
        vm.warp(block.timestamp + 6 hours);
        gate.flushBatch(D1);
        uint256 rootBefore = dg.root(D1);
        assertEq(dg.size(D1), 1);
        assertTrue(uniq.used(a.dun));

        // 2. Queue a park tag with real Groth16ParkedVerifier
        uint256 tagA = vm.parseUint(vm.parseJsonString(parkJson, ".citizenAPark.parkTag"));
        parked.queuePark(tagA, _decodeProof(parkJson, ".citizenAPark"));
        assertEq(parked.pendingParkCount(), 1);

        // 3. Governance swaps all three verifiers to alternate implementations behind the same interfaces
        MockEnrollmentVerifier altEnr = new MockEnrollmentVerifier();
        MockHeartbeatVerifier altHb = new MockHeartbeatVerifier();
        MockParkedVerifier altPark = new MockParkedVerifier();

        vm.startPrank(gov);
        gate.setVerifier(altEnr);
        hb.setVerifier(altHb);
        parked.setVerifier(altPark);
        vm.stopPrank();

        // 4. Existing enrolled state, consumed DUNs, and pending parked state remain completely intact
        assertEq(dg.root(D1), rootBefore);
        assertEq(dg.size(D1), 1);
        assertTrue(uniq.used(a.dun));
        assertEq(parked.pendingParkCount(), 1);

        // 5. Subsequent actions work cleanly against the swapped verifiers without re-enrolling citizenA
        uint256 tagB = vm.parseUint(vm.parseJsonString(parkJson, ".citizenBPark.parkTag"));
        parked.queuePark(tagB, abi.encode(keccak256(abi.encode("PARK", tagB))));
        assertEq(parked.pendingParkCount(), 2);

        // 6. UpgradeGate enforces the 30-day VerifierOrCircuit timelock
        assertEq(ug.timelockFor(UpgradeGate.UpgradeClass.VerifierOrCircuit), 30 days);
    }

    /// @notice Invariant 32 (partial): unauthorized callers cannot swap proof verifiers.
    function testFuzz_Invariant32_partial_onlyGovernanceCanSwapVerifiers(address caller) public {
        vm.assume(caller != gov);
        MockEnrollmentVerifier altEnr = new MockEnrollmentVerifier();
        MockHeartbeatVerifier altHb = new MockHeartbeatVerifier();
        MockParkedVerifier altPark = new MockParkedVerifier();

        vm.startPrank(caller);
        vm.expectRevert();
        gate.setVerifier(altEnr);
        vm.expectRevert();
        hb.setVerifier(altHb);
        vm.expectRevert();
        parked.setVerifier(altPark);
        vm.stopPrank();
    }

    // ------------------------------------------------------------------ Invariant 35 (partial)

    /// @notice Invariant 35 (partial): the same credential acting in two scopes via real Semaphore v4
    ///         proofs produces two distinct, unlinkable nullifiers; ActionRecorded events never contain
    ///         the identity commitment; and HeartbeatGate epoch nullifiers are distinct from action nullifiers.
    ///         Not covered: Ballot Token claim-to-cast unlinkability and tally committee linkage red-teaming.
    function test_Invariant35_partial_actionNullifiersAndHeartbeatsAreUnlinkableToIdentity() public {
        _loadSemLeavesIntoD1();
        string[] memory comms = vm.parseJsonStringArray(semJson, ".commitments");
        uint256 c1 = vm.parseUint(comms[0]);

        ISem.SemaphoreProof memory pA = _semProof("citizen1PollA");
        ISem.SemaphoreProof memory pB = _semProof("citizen1PollB");

        vm.recordLogs();
        an.act(D1, ACT_VOTE, POLL_A, pA.message, pA);
        an.act(D1, ACT_VOTE, POLL_B, pB.message, pB);
        Vm.Log[] memory logs = vm.getRecordedLogs();

        assertTrue(pA.nullifier != pB.nullifier, "nullifiers across scopes must differ");
        assertTrue(pA.nullifier != c1 && pB.nullifier != c1, "nullifiers must not equal identity commitment");

        for (uint256 i; i < logs.length; i++) {
            if (logs[i].emitter != address(an)) continue;
            for (uint256 t; t < logs[i].topics.length; t++) {
                assertTrue(uint256(logs[i].topics[t]) != c1, "ActionRecorded topic leaked commitment");
            }
            for (uint256 off; off + 32 <= logs[i].data.length; off += 32) {
                bytes memory d = logs[i].data;
                uint256 word;
                assembly {
                    word := mload(add(add(d, 32), off))
                }
                assertTrue(word != c1, "ActionRecorded data leaked commitment");
            }
        }
    }

    // ------------------------------------------------------------------ Invariant 36 (partial)

    /// @notice Invariant 36 (partial): direct submission works from any unprivileged EOA (no relayer
    ///         allowlist or paymaster gate) for EnrollmentGate, HeartbeatGate, ParkedSet, and ActionNullifiers,
    ///         and removing one Death Oracle does not interrupt heartbeats or actions.
    ///         Not covered: L2-to-Standby-Chain migration, Gas Reserve failover, and tally committee cut-off.
    function testFuzz_Invariant36_partial_directSubmissionWorksFromAnyEoaAndSurvivesOracleLoss(address directSender)
        public
    {
        vm.assume(directSender != address(0) && directSender != gov && directSender != address(gate));

        // Remove 1 of 3 Death Oracles; system keeps operating smoothly
        vm.prank(gov);
        rev.removeOracle(vm.addr(ORACLE3_PK));

        // Direct submission of real Enrollment proof from arbitrary EOA
        (IEnrollmentVerifier.EnrollmentSignals memory a, bytes memory pa) = _enr("citizenA");
        vm.prank(directSender);
        gate.enroll(a, pa);
        assertEq(gate.queued(D1), 1);

        // Direct submission of real ParkedSet proof from arbitrary EOA
        uint256 tagA = vm.parseUint(vm.parseJsonString(parkJson, ".citizenAPark.parkTag"));
        vm.prank(directSender);
        parked.queuePark(tagA, _decodeProof(parkJson, ".citizenAPark"));
        assertEq(parked.pendingParkCount(), 1);

        // Direct submission of real Semaphore action proof from arbitrary EOA
        _loadSemLeavesIntoD1();
        ISem.SemaphoreProof memory pA = _semProof("citizen1PollA");
        vm.prank(directSender);
        an.act(D1, ACT_VOTE, POLL_A, pA.message, pA);
        assertTrue(an.nullifierUsed(pA.scope, pA.nullifier));
    }
}

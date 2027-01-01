// SPDX-License-Identifier: Apache-2.0
pragma solidity 0.8.30;

import {Test} from "forge-std/Test.sol";
import {SNARK_SCALAR_FIELD} from "@zk-kit/lean-imt.sol/Constants.sol";
import {Semaphore} from "@semaphore-protocol/contracts/Semaphore.sol";
import {ISemaphore} from "@semaphore-protocol/contracts/interfaces/ISemaphore.sol";
import {ISemaphoreVerifier} from "@semaphore-protocol/contracts/interfaces/ISemaphoreVerifier.sol";
import {ISemaphoreFull} from "../src/interfaces/ISemaphoreFull.sol";
import {IVotingEngine} from "../src/interfaces/IVotingEngine.sol";
import {IMaciVerifier} from "../src/interfaces/IMaciVerifier.sol";
import {IHeartbeatVerifier} from "../src/interfaces/IHeartbeatVerifier.sol";
import {DistrictGroups} from "../src/DistrictGroups.sol";
import {RevocationRegistry} from "../src/RevocationRegistry.sol";
import {HeartbeatGate} from "../src/HeartbeatGate.sol";
import {SafetyPause} from "../src/SafetyPause.sol";
import {Roles} from "../src/Roles.sol";
import {TokenMaciVotingEngine} from "../src/TokenMaciVotingEngine.sol";
import {Groth16BN254} from "../src/verifiers/Groth16BN254.sol";
import {Groth16MaciVerifier} from "../src/verifiers/Groth16MaciVerifier.sol";
import {MockMaciVerifier} from "./mocks/MockMaciVerifier.sol";
import {MockSemaphoreVerifier} from "./mocks/MockSemaphoreVerifier.sol";
import {MockHeartbeatVerifier} from "./mocks/MockHeartbeatVerifier.sol";

contract TokenMaciVotingEngineTest is Test {
    ISemaphoreFull internal semaphore;
    DistrictGroups internal groups;
    RevocationRegistry internal revocations;
    HeartbeatGate internal heartbeatGate;
    SafetyPause internal safetyPause;
    MockMaciVerifier internal maciVerifier;
    TokenMaciVotingEngine internal engine;

    address internal gov = makeAddr("governance");
    address internal stranger = makeAddr("stranger");

    bytes32 internal constant DOMAIN = keccak256("SEMANTIC_REPUBLIC_TEST");
    bytes32 internal constant DISTRICT_1 = keccak256("district-1");
    bytes32 internal constant POLL_1 = keccak256("poll-charter-amendment-1");
    bytes32 internal constant PROPOSAL_1 = keccak256("proposal-hash-1");

    uint256 internal constant COORD_X = 111111111111111111;
    uint256 internal constant COORD_Y = 222222222222222222;

    uint256[9] internal guardianPks;
    address[9] internal guardians;
    bytes32[9] internal jurisdictions;

    function setUp() public {
        MockSemaphoreVerifier sv = new MockSemaphoreVerifier();
        semaphore = ISemaphoreFull(address(new Semaphore(ISemaphoreVerifier(address(sv)))));
        groups = new DistrictGroups(gov, semaphore);
        revocations = new RevocationRegistry(gov, semaphore);
        heartbeatGate = new HeartbeatGate(gov, semaphore, groups, revocations, DOMAIN, 90 days, 30 days, 1 days);

        for (uint256 i; i < 9; i++) {
            guardianPks[i] = 0x1000 + i;
            guardians[i] = vm.addr(guardianPks[i]);
            jurisdictions[i] = keccak256(abi.encodePacked("JUR_", i % 4));
        }
        safetyPause = new SafetyPause(gov, guardians, jurisdictions);

        maciVerifier = new MockMaciVerifier();
        engine = new TokenMaciVotingEngine(gov, semaphore, groups, heartbeatGate, safetyPause, maciVerifier, DOMAIN);

        vm.startPrank(gov);
        groups.setRoles(address(this), gov);
        groups.createDistrict(DISTRICT_1);
        heartbeatGate.setVerifier(new MockHeartbeatVerifier());
        revocations.setOracleKeysRoot(222);
        vm.stopPrank();

        uint256[] memory members = new uint256[](3);
        members[0] = 1001;
        members[1] = 1002;
        members[2] = 1003;
        groups.insertBatch(DISTRICT_1, members);
    }

    // ---------------------------------------------------------------- helpers

    function _defaultConfig(bytes32 pollId) internal view returns (TokenMaciVotingEngine.PollConfig memory) {
        return TokenMaciVotingEngine.PollConfig({
            pollId: pollId,
            districtId: DISTRICT_1,
            proposalHash: PROPOSAL_1,
            coordinatorPubKeyX: COORD_X,
            coordinatorPubKeyY: COORD_Y,
            signupDeadline: uint64(block.timestamp + 1 days),
            votingDeadline: uint64(block.timestamp + 3 days),
            tallyDeadline: uint64(block.timestamp + 5 days),
            requireActiveHeartbeat: false,
            activeEpoch: 0
        });
    }

    function _semaphoreProof(uint256 groupId, uint256 nullifier, uint256 message, uint256 scope)
        internal
        view
        returns (ISemaphore.SemaphoreProof memory p)
    {
        uint256 root = semaphore.getMerkleTreeRoot(groupId);
        uint256 depth = semaphore.getMerkleTreeDepth(groupId);
        uint256 hashedMsg = uint256(keccak256(abi.encodePacked(message))) >> 8;
        uint256 hashedScope = uint256(keccak256(abi.encodePacked(scope))) >> 8;
        p.merkleTreeDepth = depth;
        p.merkleTreeRoot = root;
        p.nullifier = nullifier;
        p.message = message;
        p.scope = scope;
        p.points[0] = uint256(keccak256(abi.encode(root, nullifier, hashedMsg, hashedScope)));
    }

    function _signupVoter(bytes32 pollId, uint256 nullifier, uint256 pubX, uint256 pubY)
        internal
        returns (uint256 stateIndex)
    {
        uint256 gid = groups.groupOf(DISTRICT_1);
        ISemaphore.SemaphoreProof memory proof =
            _semaphoreProof(gid, nullifier, engine.signupMessageOf(pubX, pubY), engine.signupScopeOf(pollId));
        return engine.signup(pollId, pubX, pubY, proof);
    }

    function _ciphertext(uint256 seed) internal pure returns (uint256[10] memory msgWords) {
        for (uint256 i; i < 10; i++) {
            msgWords[i] = uint256(keccak256(abi.encode(seed, i))) % SNARK_SCALAR_FIELD;
        }
    }

    function _processProof(IMaciVerifier.ProcessMessagesSignals memory s) internal pure returns (bytes memory) {
        return abi.encode(keccak256(abi.encode(s)));
    }

    function _tallyProof(IMaciVerifier.TallySignals memory s) internal pure returns (bytes memory) {
        return abi.encode(keccak256(abi.encode(s)));
    }

    function _triggerPollSignupPause() internal {
        uint256 scope = safetyPause.SCOPE_POLL_SIGNUP();
        bytes32 reason = keccak256("emergency-signup-anomaly");
        uint64 deadline = uint64(block.timestamp + 1 hours);
        bytes32 digest = safetyPause.pauseDigest(safetyPause.pauseCount() + 1, scope, reason, deadline);

        bytes[] memory sigs = new bytes[](5);
        for (uint256 i; i < 5; i++) {
            (uint8 v, bytes32 r, bytes32 s) = vm.sign(guardianPks[i], digest);
            sigs[i] = abi.encodePacked(r, s, v);
        }
        safetyPause.triggerPause(scope, reason, deadline, sigs);
    }

    // ---------------------------------------------------------------- metadata & creation

    function test_EngineMetadata() public view {
        assertEq(engine.engineId(), keccak256("TOKEN_MACI"));
        assertTrue(engine.isReceiptFree());
    }

    function test_CreatePollOnlyGovernance() public {
        TokenMaciVotingEngine.PollConfig memory cfg = _defaultConfig(POLL_1);
        vm.prank(stranger);
        vm.expectRevert(Roles.NotGovernance.selector);
        engine.createPoll(cfg);
    }

    function test_CreatePollScheduleValidation() public {
        TokenMaciVotingEngine.PollConfig memory cfg = _defaultConfig(POLL_1);
        cfg.votingDeadline = cfg.signupDeadline;
        vm.prank(gov);
        vm.expectRevert(TokenMaciVotingEngine.InvalidSchedule.selector);
        engine.createPoll(cfg);

        cfg = _defaultConfig(POLL_1);
        cfg.coordinatorPubKeyX = 0;
        cfg.coordinatorPubKeyY = 0;
        vm.prank(gov);
        vm.expectRevert(TokenMaciVotingEngine.InvalidKey.selector);
        engine.createPoll(cfg);
    }

    // ---------------------------------------------------------------- full receipt-free lifecycle

    function test_FullLifecycleWithKeyChangeAntiCoercionAndBatchTally() public {
        TokenMaciVotingEngine.PollConfig memory cfg = _defaultConfig(POLL_1);
        vm.prank(gov);
        engine.createPoll(cfg);

        assertEq(uint256(engine.pollStateOf(POLL_1)), uint256(IVotingEngine.PollState.Open));

        // 1. Two citizens sign up with initial BabyJubjub voting keys via relayer.
        vm.prank(stranger);
        uint256 idx1 = _signupVoter(POLL_1, 5001, 701, 702);
        uint256 idx2 = _signupVoter(POLL_1, 5002, 801, 802);
        assertEq(idx1, 1);
        assertEq(idx2, 2);

        // Double signup with same citizen nullifier reverts.
        {
            ISemaphore.SemaphoreProof memory dupProof = _semaphoreProof(
                groups.groupOf(DISTRICT_1), 5001, engine.signupMessageOf(901, 902), engine.signupScopeOf(POLL_1)
            );
            vm.expectRevert(TokenMaciVotingEngine.NullifierUsed.selector);
            engine.signup(POLL_1, 901, 902, dupProof);
        }

        // Advance past signup deadline into Voting phase.
        vm.warp(cfg.signupDeadline + 1);
        assertEq(uint256(engine.pollStateOf(POLL_1)), uint256(IVotingEngine.PollState.Voting));

        // Late signup reverts.
        {
            ISemaphore.SemaphoreProof memory lateProof = _semaphoreProof(
                groups.groupOf(DISTRICT_1), 5003, engine.signupMessageOf(901, 902), engine.signupScopeOf(POLL_1)
            );
            vm.expectRevert(TokenMaciVotingEngine.SignupClosed.selector);
            engine.signup(POLL_1, 901, 902, lateProof);
        }

        // 2. Coercion-resistance flow:
        //    - Message 0: Voter 1 submits coerced vote under initial key (encrypted)
        //    - Message 1: Voter 1 submits encrypted key-change message invalidating initial key
        //    - Message 2: Voter 1 submits genuine vote under new key (encrypted)
        //    - Message 3: Voter 2 submits encrypted vote
        // All 4 messages are indistinguishable ciphertexts queued into the on-chain accumulator.
        uint256 m0 = engine.publishMessage(POLL_1, _ciphertext(10), 3001, 3002);
        uint256 m1 = engine.publishMessage(POLL_1, _ciphertext(11), 3003, 3004);
        uint256 m2 = engine.publishMessage(POLL_1, _ciphertext(12), 3005, 3006);
        uint256 m3 = engine.publishMessage(POLL_1, _ciphertext(13), 3007, 3008);
        assertEq(m0, 0);
        assertEq(m1, 1);
        assertEq(m2, 2);
        assertEq(m3, 3);

        TokenMaciVotingEngine.PollData memory d = engine.getPollData(POLL_1);
        assertEq(d.signupCount, 2);
        assertEq(d.messageCount, 4);

        // Processing before voting closes reverts.
        IMaciVerifier.ProcessMessagesSignals memory earlySig = IMaciVerifier.ProcessMessagesSignals({
            pollId: POLL_1,
            coordinatorPubKeyHash: d.coordinatorPubKeyHash,
            messageRoot: d.messageRoot,
            prevStateRoot: d.currentStateRoot,
            newStateRoot: 999999,
            batchStartIndex: 0,
            batchEndIndex: 2,
            totalSignups: 2
        });
        vm.expectRevert(TokenMaciVotingEngine.VotingStillOpen.selector);
        engine.processMessages(earlySig, _processProof(earlySig));

        // 3. Advance past voting deadline into Processing phase.
        vm.warp(cfg.votingDeadline + 1);
        assertEq(uint256(engine.pollStateOf(POLL_1)), uint256(IVotingEngine.PollState.Processing));

        // Late message reverts.
        vm.expectRevert(TokenMaciVotingEngine.VotingClosed.selector);
        engine.publishMessage(POLL_1, _ciphertext(99), 4001, 4002);

        // Process messages in two verified ZK batches: [0, 2) then [2, 4).
        uint256 stateAfterBatch1 = uint256(keccak256("state-root-batch-1")) >> 8;
        uint256 stateAfterBatch2 = uint256(keccak256("state-root-batch-2")) >> 8;

        IMaciVerifier.ProcessMessagesSignals memory b1 = IMaciVerifier.ProcessMessagesSignals({
            pollId: POLL_1,
            coordinatorPubKeyHash: d.coordinatorPubKeyHash,
            messageRoot: d.messageRoot,
            prevStateRoot: d.currentStateRoot,
            newStateRoot: stateAfterBatch1,
            batchStartIndex: 0,
            batchEndIndex: 2,
            totalSignups: 2
        });
        engine.processMessages(b1, _processProof(b1));

        // Cannot finalize before all messages are processed.
        IMaciVerifier.TallySignals memory prematureTally = IMaciVerifier.TallySignals({
            pollId: POLL_1,
            coordinatorPubKeyHash: d.coordinatorPubKeyHash,
            messageRoot: d.messageRoot,
            finalStateRoot: stateAfterBatch1,
            forVotes: 2,
            againstVotes: 0,
            abstainVotes: 0,
            totalBallots: 2,
            tallyCommitment: keccak256("tally-commit-premature")
        });
        vm.expectRevert(TokenMaciVotingEngine.MessagesNotFullyProcessed.selector);
        engine.finalizeTally(prematureTally, _tallyProof(prematureTally));

        // Batch 2 completes message processing.
        IMaciVerifier.ProcessMessagesSignals memory b2 = IMaciVerifier.ProcessMessagesSignals({
            pollId: POLL_1,
            coordinatorPubKeyHash: d.coordinatorPubKeyHash,
            messageRoot: d.messageRoot,
            prevStateRoot: stateAfterBatch1,
            newStateRoot: stateAfterBatch2,
            batchStartIndex: 2,
            batchEndIndex: 4,
            totalSignups: 2
        });
        engine.processMessages(b2, _processProof(b2));

        // 4. Finalize tally with verified ZK proof.
        bytes32 commitHash = keccak256("tally-commit-final");
        IMaciVerifier.TallySignals memory tallySig = IMaciVerifier.TallySignals({
            pollId: POLL_1,
            coordinatorPubKeyHash: d.coordinatorPubKeyHash,
            messageRoot: d.messageRoot,
            finalStateRoot: stateAfterBatch2,
            forVotes: 2,
            againstVotes: 0,
            abstainVotes: 0,
            totalBallots: 2,
            tallyCommitment: commitHash
        });
        engine.finalizeTally(tallySig, _tallyProof(tallySig));

        assertTrue(engine.isPollFinalized(POLL_1));
        assertEq(uint256(engine.pollStateOf(POLL_1)), uint256(IVotingEngine.PollState.Finalized));

        IVotingEngine.TallyResult memory res = engine.getTally(POLL_1);
        assertEq(res.forVotes, 2);
        assertEq(res.againstVotes, 0);
        assertEq(res.abstainVotes, 0);
        assertEq(res.totalBallots, 2);
        assertEq(res.tallyCommitment, commitHash);
        assertTrue(res.finalized);

        // Replaying finalization reverts.
        vm.expectRevert(TokenMaciVotingEngine.PollAlreadyFinalized.selector);
        engine.finalizeTally(tallySig, _tallyProof(tallySig));
    }

    // ---------------------------------------------------------------- proof & signal binding invariants

    function test_InvalidProofsAndTamperedSignalsRevert() public {
        TokenMaciVotingEngine.PollConfig memory cfg = _defaultConfig(POLL_1);
        vm.prank(gov);
        engine.createPoll(cfg);

        _signupVoter(POLL_1, 6001, 711, 712);
        engine.publishMessage(POLL_1, _ciphertext(20), 5001, 5002);

        vm.warp(cfg.votingDeadline + 1);
        TokenMaciVotingEngine.PollData memory d = engine.getPollData(POLL_1);

        // Wrong message root.
        IMaciVerifier.ProcessMessagesSignals memory badMsgRoot = IMaciVerifier.ProcessMessagesSignals({
            pollId: POLL_1,
            coordinatorPubKeyHash: d.coordinatorPubKeyHash,
            messageRoot: d.messageRoot + 1,
            prevStateRoot: d.currentStateRoot,
            newStateRoot: 12345,
            batchStartIndex: 0,
            batchEndIndex: 1,
            totalSignups: 1
        });
        vm.expectRevert(TokenMaciVotingEngine.InvalidSignalBinding.selector);
        engine.processMessages(badMsgRoot, _processProof(badMsgRoot));

        // Invalid batch proof bytes.
        IMaciVerifier.ProcessMessagesSignals memory goodBatch = IMaciVerifier.ProcessMessagesSignals({
            pollId: POLL_1,
            coordinatorPubKeyHash: d.coordinatorPubKeyHash,
            messageRoot: d.messageRoot,
            prevStateRoot: d.currentStateRoot,
            newStateRoot: 12345,
            batchStartIndex: 0,
            batchEndIndex: 1,
            totalSignups: 1
        });
        vm.expectRevert(TokenMaciVotingEngine.InvalidProof.selector);
        engine.processMessages(goodBatch, hex"deadbeef");

        // Process validly so we can test tally invariants.
        engine.processMessages(goodBatch, _processProof(goodBatch));

        // Tally exceeds signupCount (conservation violation).
        IMaciVerifier.TallySignals memory inflatedTally = IMaciVerifier.TallySignals({
            pollId: POLL_1,
            coordinatorPubKeyHash: d.coordinatorPubKeyHash,
            messageRoot: d.messageRoot,
            finalStateRoot: 12345,
            forVotes: 2,
            againstVotes: 0,
            abstainVotes: 0,
            totalBallots: 2,
            tallyCommitment: keccak256("inflated")
        });
        vm.expectRevert(TokenMaciVotingEngine.InvalidTallyTotals.selector);
        engine.finalizeTally(inflatedTally, _tallyProof(inflatedTally));

        // Tally sum mismatch.
        IMaciVerifier.TallySignals memory mismatchTally = IMaciVerifier.TallySignals({
            pollId: POLL_1,
            coordinatorPubKeyHash: d.coordinatorPubKeyHash,
            messageRoot: d.messageRoot,
            finalStateRoot: 12345,
            forVotes: 1,
            againstVotes: 0,
            abstainVotes: 0,
            totalBallots: 0,
            tallyCommitment: keccak256("mismatch")
        });
        vm.expectRevert(TokenMaciVotingEngine.InvalidTallyTotals.selector);
        engine.finalizeTally(mismatchTally, _tallyProof(mismatchTally));

        // Invalid tally proof.
        IMaciVerifier.TallySignals memory goodTally = IMaciVerifier.TallySignals({
            pollId: POLL_1,
            coordinatorPubKeyHash: d.coordinatorPubKeyHash,
            messageRoot: d.messageRoot,
            finalStateRoot: 12345,
            forVotes: 1,
            againstVotes: 0,
            abstainVotes: 0,
            totalBallots: 1,
            tallyCommitment: keccak256("valid")
        });
        vm.expectRevert(TokenMaciVotingEngine.InvalidProof.selector);
        engine.finalizeTally(goodTally, hex"bad0");
    }

    // ---------------------------------------------------------------- coordinator liveness & timeout

    function test_CoordinatorTimeoutSafetyValve() public {
        TokenMaciVotingEngine.PollConfig memory cfg = _defaultConfig(POLL_1);
        vm.prank(gov);
        engine.createPoll(cfg);

        _signupVoter(POLL_1, 7001, 111, 222);
        engine.publishMessage(POLL_1, _ciphertext(30), 6001, 6002);

        // Cannot mark timed out before tallyDeadline.
        vm.warp(cfg.tallyDeadline);
        vm.expectRevert(TokenMaciVotingEngine.TallyDeadlineNotReached.selector);
        engine.markTimedOut(POLL_1);

        // After tallyDeadline, anyone can trigger TimedOut.
        vm.warp(cfg.tallyDeadline + 1);
        assertEq(uint256(engine.pollStateOf(POLL_1)), uint256(IVotingEngine.PollState.TimedOut));

        vm.prank(stranger);
        engine.markTimedOut(POLL_1);

        // Late batch processing reverts after timeout.
        TokenMaciVotingEngine.PollData memory d = engine.getPollData(POLL_1);
        IMaciVerifier.ProcessMessagesSignals memory lateBatch = IMaciVerifier.ProcessMessagesSignals({
            pollId: POLL_1,
            coordinatorPubKeyHash: d.coordinatorPubKeyHash,
            messageRoot: d.messageRoot,
            prevStateRoot: d.currentStateRoot,
            newStateRoot: 54321,
            batchStartIndex: 0,
            batchEndIndex: 1,
            totalSignups: 1
        });
        vm.expectRevert(TokenMaciVotingEngine.PollAlreadyTimedOut.selector);
        engine.processMessages(lateBatch, _processProof(lateBatch));
    }

    // ---------------------------------------------------------------- SafetyPause & HeartbeatGate integration

    function test_SafetyPauseBlocksOnlyPollSignupNotMessages() public {
        TokenMaciVotingEngine.PollConfig memory cfg = _defaultConfig(POLL_1);
        vm.prank(gov);
        engine.createPoll(cfg);

        _signupVoter(POLL_1, 8001, 101, 102);

        // Guardians trigger SCOPE_POLL_SIGNUP pause.
        _triggerPollSignupPause();

        // New signup reverts while paused.
        ISemaphore.SemaphoreProof memory pausedProof = _semaphoreProof(
            groups.groupOf(DISTRICT_1), 8002, engine.signupMessageOf(201, 202), engine.signupScopeOf(POLL_1)
        );
        vm.expectRevert(TokenMaciVotingEngine.PollSignupPaused.selector);
        engine.signup(POLL_1, 201, 202, pausedProof);

        // Already-signed-up voter can still submit encrypted messages / key changes during pause.
        uint256 msgIdx = engine.publishMessage(POLL_1, _ciphertext(40), 7001, 7002);
        assertEq(msgIdx, 0);
    }

    function test_ActiveHeartbeatEligibilityPoll() public {
        // Citizen submits a heartbeat for epoch 0 to enter Active[DISTRICT_1][0].
        IHeartbeatVerifier.HeartbeatSignals memory hbSig = IHeartbeatVerifier.HeartbeatSignals({
            districtId: DISTRICT_1,
            enrolledRoot: groups.root(DISTRICT_1),
            revRoot: revocations.revRoot(),
            oracleKeysRoot: 222,
            epoch: 0,
            nullifier: 9001,
            newCommitment: 424242
        });
        heartbeatGate.refresh(hbSig, abi.encode(keccak256(abi.encode(hbSig))));
        IHeartbeatVerifier.HeartbeatSignals memory hbSig2 = IHeartbeatVerifier.HeartbeatSignals({
            districtId: DISTRICT_1,
            enrolledRoot: groups.root(DISTRICT_1),
            revRoot: revocations.revRoot(),
            oracleKeysRoot: 222,
            epoch: 0,
            nullifier: 9002,
            newCommitment: 424243
        });
        heartbeatGate.refresh(hbSig2, abi.encode(keccak256(abi.encode(hbSig2))));

        bytes32 hbPoll = keccak256("poll-active-heartbeat");
        TokenMaciVotingEngine.PollConfig memory cfg = _defaultConfig(hbPoll);
        cfg.requireActiveHeartbeat = true;
        cfg.activeEpoch = 0;

        vm.prank(gov);
        engine.createPoll(cfg);

        uint256 activeGid = heartbeatGate.activeGroupOf(DISTRICT_1, 0);
        ISemaphore.SemaphoreProof memory proof =
            _semaphoreProof(activeGid, 9101, engine.signupMessageOf(555, 666), engine.signupScopeOf(hbPoll));
        uint256 stateIdx = engine.signup(hbPoll, 555, 666, proof);
        assertEq(stateIdx, 1);
    }

    // ---------------------------------------------------------------- Groth16MaciVerifier bounds check

    function test_Groth16MaciVerifierRejectsMalformedProofLengthAndOutOfFieldSignals() public {
        Groth16BN254.VerifyingKey memory pvk;
        pvk.ic = new Groth16BN254.G1Point[](9);
        Groth16BN254.VerifyingKey memory tvk;
        tvk.ic = new Groth16BN254.G1Point[](10);

        Groth16MaciVerifier g16 = new Groth16MaciVerifier(pvk, tvk);

        IMaciVerifier.ProcessMessagesSignals memory ps = IMaciVerifier.ProcessMessagesSignals({
            pollId: POLL_1,
            coordinatorPubKeyHash: SNARK_SCALAR_FIELD, // out of range
            messageRoot: 1,
            prevStateRoot: 1,
            newStateRoot: 2,
            batchStartIndex: 0,
            batchEndIndex: 1,
            totalSignups: 1
        });
        assertFalse(g16.verifyProcessMessages(ps, new bytes(256)));
        assertFalse(g16.verifyProcessMessages(ps, new bytes(32)));

        IMaciVerifier.TallySignals memory ts = IMaciVerifier.TallySignals({
            pollId: POLL_1,
            coordinatorPubKeyHash: 1,
            messageRoot: 1,
            finalStateRoot: 2,
            forVotes: SNARK_SCALAR_FIELD, // out of range
            againstVotes: 0,
            abstainVotes: 0,
            totalBallots: 0,
            tallyCommitment: keccak256("c")
        });
        assertFalse(g16.verifyTally(ts, new bytes(256)));
        assertFalse(g16.verifyTally(ts, new bytes(64)));
    }

    // ---------------------------------------------------------------- fuzz tests

    function testFuzz_MessageAccumulatorDeterministicAndFieldBounded(uint256 word0, uint256 encPubX, uint256 encPubY)
        public
    {
        word0 = bound(word0, 0, SNARK_SCALAR_FIELD - 1);
        encPubX = bound(encPubX, 1, SNARK_SCALAR_FIELD - 1);
        encPubY = bound(encPubY, 1, SNARK_SCALAR_FIELD - 1);

        TokenMaciVotingEngine.PollConfig memory cfg = _defaultConfig(POLL_1);
        vm.prank(gov);
        engine.createPoll(cfg);

        uint256 prevRoot = engine.getPollData(POLL_1).messageRoot;
        uint256[10] memory msgWords;
        msgWords[0] = word0;
        engine.publishMessage(POLL_1, msgWords, encPubX, encPubY);

        uint256 expectedRoot = uint256(keccak256(abi.encode(prevRoot, uint256(0), encPubX, encPubY, msgWords))) >> 8;
        assertEq(engine.getPollData(POLL_1).messageRoot, expectedRoot);
        assertLt(expectedRoot, SNARK_SCALAR_FIELD);
    }

    function testFuzz_FieldElementOutOfRangeReverts(uint256 badWord) public {
        badWord = bound(badWord, SNARK_SCALAR_FIELD, type(uint256).max);

        TokenMaciVotingEngine.PollConfig memory cfg = _defaultConfig(POLL_1);
        vm.prank(gov);
        engine.createPoll(cfg);

        uint256[10] memory msgWords;
        msgWords[3] = badWord;

        vm.expectRevert(TokenMaciVotingEngine.FieldElementOutOfRange.selector);
        engine.publishMessage(POLL_1, msgWords, 123, 456);
    }
}

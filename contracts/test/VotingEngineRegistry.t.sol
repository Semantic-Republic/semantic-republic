// SPDX-License-Identifier: Apache-2.0
pragma solidity 0.8.30;

import {Test} from "forge-std/Test.sol";
import {Semaphore} from "@semaphore-protocol/contracts/Semaphore.sol";
import {ISemaphore} from "@semaphore-protocol/contracts/interfaces/ISemaphore.sol";
import {ISemaphoreVerifier} from "@semaphore-protocol/contracts/interfaces/ISemaphoreVerifier.sol";
import {ISemaphoreFull} from "../src/interfaces/ISemaphoreFull.sol";
import {IVotingEngine} from "../src/interfaces/IVotingEngine.sol";
import {IMaciVerifier} from "../src/interfaces/IMaciVerifier.sol";
import {DistrictGroups} from "../src/DistrictGroups.sol";
import {HeartbeatGate} from "../src/HeartbeatGate.sol";
import {SafetyPause} from "../src/SafetyPause.sol";
import {Roles} from "../src/Roles.sol";
import {VotingEngineRegistry} from "../src/VotingEngineRegistry.sol";
import {SemaphoreVotingAdapter} from "../src/SemaphoreVotingAdapter.sol";
import {TokenMaciVotingEngine} from "../src/TokenMaciVotingEngine.sol";
import {MockMaciVerifier} from "./mocks/MockMaciVerifier.sol";
import {MockSemaphoreVerifier} from "./mocks/MockSemaphoreVerifier.sol";

contract VotingEngineRegistryTest is Test {
    ISemaphoreFull internal semaphore;
    DistrictGroups internal groups;
    VotingEngineRegistry internal registry;
    SemaphoreVotingAdapter internal semEngine;
    TokenMaciVotingEngine internal maciEngine;

    address internal gov = makeAddr("governance");
    address internal stranger = makeAddr("stranger");

    bytes32 internal constant DOMAIN = keccak256("SEMANTIC_REPUBLIC_REGISTRY_TEST");
    bytes32 internal constant DISTRICT_1 = keccak256("district-1");

    function setUp() public {
        MockSemaphoreVerifier sv = new MockSemaphoreVerifier();
        semaphore = ISemaphoreFull(address(new Semaphore(ISemaphoreVerifier(address(sv)))));
        groups = new DistrictGroups(gov, semaphore);
        registry = new VotingEngineRegistry(gov);
        semEngine = new SemaphoreVotingAdapter(gov, semaphore, groups, HeartbeatGate(address(0)), DOMAIN);
        maciEngine = new TokenMaciVotingEngine(
            gov, semaphore, groups, HeartbeatGate(address(0)), SafetyPause(address(0)), new MockMaciVerifier(), DOMAIN
        );

        vm.startPrank(gov);
        groups.setRoles(address(this), gov);
        groups.createDistrict(DISTRICT_1);
        registry.registerEngine(semEngine);
        registry.registerEngine(maciEngine);
        vm.stopPrank();

        uint256[] memory members = new uint256[](2);
        members[0] = 2001;
        members[1] = 2002;
        groups.insertBatch(DISTRICT_1, members);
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

    function test_CoexistenceAndEngineSwapping() public {
        // First registered engine becomes initial default.
        assertEq(registry.defaultEngineId(), semEngine.ENGINE_ID());
        assertFalse(registry.getEngine(semEngine.ENGINE_ID()).receiptFree);
        assertTrue(registry.getEngine(maciEngine.ENGINE_ID()).receiptFree);

        // Governance swaps default to receipt-free Token-MACI.
        bytes32 maciId = maciEngine.ENGINE_ID();
        vm.prank(gov);
        registry.setDefaultEngine(maciId);
        assertEq(registry.defaultEngineId(), maciEngine.ENGINE_ID());

        // Non-governance cannot swap or register engines.
        bytes32 semId = semEngine.ENGINE_ID();
        vm.prank(stranger);
        vm.expectRevert(Roles.NotGovernance.selector);
        registry.setDefaultEngine(semId);
    }

    function test_SameGovernanceLayerRunsSemaphoreAndTokenMaciSideBySide() public {
        bytes32 semPoll = keccak256("poll-semaphore");
        bytes32 maciPoll = keccak256("poll-token-maci");
        uint64 t0 = uint64(block.timestamp);

        vm.startPrank(gov);
        semEngine.createPoll(semPoll, DISTRICT_1, keccak256("prop-sem"), t0 + 1 days, false, 0);
        registry.assignPollEngine(semPoll, semEngine.ENGINE_ID());

        maciEngine.createPoll(
            TokenMaciVotingEngine.PollConfig({
                pollId: maciPoll,
                districtId: DISTRICT_1,
                proposalHash: keccak256("prop-maci"),
                coordinatorPubKeyX: 777,
                coordinatorPubKeyY: 888,
                signupDeadline: t0 + 1 days,
                votingDeadline: t0 + 2 days,
                tallyDeadline: t0 + 3 days,
                requireActiveHeartbeat: false,
                activeEpoch: 0
            })
        );
        registry.assignPollEngine(maciPoll, maciEngine.ENGINE_ID());
        vm.stopPrank();

        // 1. Cast vote on Semaphore poll and finalize.
        uint256 gid = groups.groupOf(DISTRICT_1);
        ISemaphore.SemaphoreProof memory semProof = _semaphoreProof(
            gid, 10001, semEngine.voteMessageOf(semPoll, semEngine.VOTE_FOR()), semEngine.voteScopeOf(semPoll)
        );
        semEngine.castVote(semPoll, semEngine.VOTE_FOR(), semProof);

        // 2. Sign up & publish encrypted message on Token-MACI poll.
        ISemaphore.SemaphoreProof memory maciSignupProof =
            _semaphoreProof(gid, 20001, maciEngine.signupMessageOf(333, 444), maciEngine.signupScopeOf(maciPoll));
        maciEngine.signup(maciPoll, 333, 444, maciSignupProof);
        uint256[10] memory ct;
        ct[0] = 42;
        maciEngine.publishMessage(maciPoll, ct, 555, 666);

        // Finalize Semaphore poll after 1 day.
        vm.warp(t0 + 1 days + 1);
        semEngine.finalizePoll(semPoll);
        assertTrue(registry.isPollFinalized(semPoll));
        assertFalse(registry.isPollFinalized(maciPoll));

        IVotingEngine.TallyResult memory semTally = registry.getPollTally(semPoll);
        assertEq(semTally.forVotes, 1);
        assertEq(semTally.totalBallots, 1);
        assertTrue(semTally.finalized);

        // Finalize Token-MACI poll after 2 days.
        vm.warp(t0 + 2 days + 1);
        TokenMaciVotingEngine.PollData memory d = maciEngine.getPollData(maciPoll);
        uint256 finalRoot = uint256(keccak256("final-maci-root")) >> 8;

        IMaciVerifier.ProcessMessagesSignals memory ps = IMaciVerifier.ProcessMessagesSignals({
            pollId: maciPoll,
            coordinatorPubKeyHash: d.coordinatorPubKeyHash,
            messageRoot: d.messageRoot,
            prevStateRoot: d.currentStateRoot,
            newStateRoot: finalRoot,
            batchStartIndex: 0,
            batchEndIndex: 1,
            totalSignups: 1
        });
        maciEngine.processMessages(ps, abi.encode(keccak256(abi.encode(ps))));

        IMaciVerifier.TallySignals memory ts = IMaciVerifier.TallySignals({
            pollId: maciPoll,
            coordinatorPubKeyHash: d.coordinatorPubKeyHash,
            messageRoot: d.messageRoot,
            finalStateRoot: finalRoot,
            forVotes: 0,
            againstVotes: 1,
            abstainVotes: 0,
            totalBallots: 1,
            tallyCommitment: keccak256("maci-tally-commit")
        });
        maciEngine.finalizeTally(ts, abi.encode(keccak256(abi.encode(ts))));

        assertTrue(registry.isPollFinalized(maciPoll));
        IVotingEngine.TallyResult memory maciTally = registry.getPollTally(maciPoll);
        assertEq(maciTally.againstVotes, 1);
        assertEq(maciTally.totalBallots, 1);
        assertTrue(maciTally.finalized);
    }

    function test_DisableEnginePreventsNewPollAssignmentButPreservesExistingPollReads() public {
        bytes32 p1 = keccak256("poll-1");
        bytes32 p2 = keccak256("poll-2");
        vm.startPrank(gov);
        semEngine.createPoll(p1, DISTRICT_1, keccak256("prop-1"), uint64(block.timestamp + 1 days), false, 0);
        registry.assignPollEngine(p1, semEngine.ENGINE_ID());

        registry.setEngineActive(semEngine.ENGINE_ID(), false);
        assertFalse(registry.isEngineActive(semEngine.ENGINE_ID()));

        bytes32 semId = semEngine.ENGINE_ID();
        vm.expectRevert(VotingEngineRegistry.EngineInactive.selector);
        registry.assignPollEngine(p2, semId);
        vm.stopPrank();

        // Existing poll still readable through registry.
        assertEq(address(registry.pollEngine(p1)), address(semEngine));
    }
}

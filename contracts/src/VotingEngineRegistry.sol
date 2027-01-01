// SPDX-License-Identifier: Apache-2.0
pragma solidity 0.8.30;

import {IVotingEngine} from "./interfaces/IVotingEngine.sol";
import {Roles} from "./Roles.sol";

/// @title VotingEngineRegistry
/// @notice Governance-controlled registry for swappable voting engines (Decision 5).
/// @dev Allows direct Semaphore voting, receipt-free Token-MACI, and future voting engines to coexist
///      under one common interface. Each pollId is bound immutably to its assigned engine upon registration.
contract VotingEngineRegistry is Roles {
    struct EngineEntry {
        IVotingEngine engine;
        bool active;
        bool receiptFree;
    }

    mapping(bytes32 => EngineEntry) private _engines;
    mapping(bytes32 => bytes32) public pollEngineId;
    bytes32 public defaultEngineId;

    event EngineRegistered(bytes32 indexed engineId, address indexed engine, bool receiptFree);
    event EngineStatusUpdated(bytes32 indexed engineId, bool active);
    event DefaultEngineSet(bytes32 indexed engineId);
    event PollEngineAssigned(bytes32 indexed pollId, bytes32 indexed engineId, address indexed engine);

    error ZeroEngineId();
    error EngineAlreadyRegistered();
    error UnknownEngine();
    error EngineInactive();
    error EngineIdMismatch();
    error ZeroPollId();
    error PollAlreadyAssigned();
    error PollNotAssigned();

    constructor(address governance_) Roles(governance_) {}

    // ---------------------------------------------------------------- governance

    function registerEngine(IVotingEngine engine) external onlyGovernance {
        if (address(engine) == address(0)) revert ZeroAddress();
        bytes32 id = engine.engineId();
        if (id == bytes32(0)) revert ZeroEngineId();
        if (address(_engines[id].engine) != address(0)) revert EngineAlreadyRegistered();

        bool rf = engine.isReceiptFree();
        _engines[id] = EngineEntry({engine: engine, active: true, receiptFree: rf});
        emit EngineRegistered(id, address(engine), rf);

        if (defaultEngineId == bytes32(0)) {
            defaultEngineId = id;
            emit DefaultEngineSet(id);
        }
    }

    function setEngineActive(bytes32 id, bool active) external onlyGovernance {
        EngineEntry storage entry = _engines[id];
        if (address(entry.engine) == address(0)) revert UnknownEngine();
        entry.active = active;
        emit EngineStatusUpdated(id, active);
    }

    function setDefaultEngine(bytes32 id) external onlyGovernance {
        EngineEntry storage entry = _engines[id];
        if (address(entry.engine) == address(0)) revert UnknownEngine();
        if (!entry.active) revert EngineInactive();
        defaultEngineId = id;
        emit DefaultEngineSet(id);
    }

    /// @notice Bind a pollId to an active engine. The poll must already exist in that engine.
    function assignPollEngine(bytes32 pollId, bytes32 id) external onlyGovernance {
        if (pollId == bytes32(0)) revert ZeroPollId();
        if (pollEngineId[pollId] != bytes32(0)) revert PollAlreadyAssigned();

        EngineEntry storage entry = _engines[id];
        if (address(entry.engine) == address(0)) revert UnknownEngine();
        if (!entry.active) revert EngineInactive();
        if (entry.engine.engineId() != id) revert EngineIdMismatch();

        pollEngineId[pollId] = id;
        emit PollEngineAssigned(pollId, id, address(entry.engine));
    }

    // ---------------------------------------------------------------- views

    function getEngine(bytes32 id) external view returns (EngineEntry memory) {
        EngineEntry memory entry = _engines[id];
        if (address(entry.engine) == address(0)) revert UnknownEngine();
        return entry;
    }

    function isEngineActive(bytes32 id) external view returns (bool) {
        return _engines[id].active;
    }

    function pollEngine(bytes32 pollId) public view returns (IVotingEngine) {
        bytes32 id = pollEngineId[pollId];
        if (id == bytes32(0)) revert PollNotAssigned();
        return _engines[id].engine;
    }

    function getPollSummary(bytes32 pollId) external view returns (IVotingEngine.PollSummary memory) {
        return pollEngine(pollId).getPollSummary(pollId);
    }

    function getPollTally(bytes32 pollId) external view returns (IVotingEngine.TallyResult memory) {
        return pollEngine(pollId).getTally(pollId);
    }

    function isPollFinalized(bytes32 pollId) external view returns (bool) {
        return pollEngine(pollId).isPollFinalized(pollId);
    }
}

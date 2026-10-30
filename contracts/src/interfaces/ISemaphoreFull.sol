// SPDX-License-Identifier: UNLICENSED
pragma solidity 0.8.30;

import {ISemaphore} from "@semaphore-protocol/contracts/interfaces/ISemaphore.sol";
import {ISemaphoreGroups} from "@semaphore-protocol/contracts/interfaces/ISemaphoreGroups.sol";

/// @notice Semaphore v4 group management plus group views.
interface ISemaphoreFull is ISemaphore, ISemaphoreGroups {}

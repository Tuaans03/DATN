// SPDX-License-Identifier: MIT
pragma solidity 0.8.38;

/// @notice Non-transferable evidence of course completion. No personal data on chain.
contract CertificateRegistry {
    struct Certificate {
        bytes32 digest;
        address issuer;
        uint64 issuedAt;
        bool revoked;
    }

    address public owner;
    address public pendingOwner;
    mapping(address => bool) public issuers;
    mapping(bytes32 => Certificate) public certificates;

    error Unauthorized();
    error InvalidInput();
    error AlreadyIssued();
    error NotFound();
    error AlreadyRevoked();

    event IssuerUpdated(address indexed issuer, bool enabled);
    event OwnershipTransferStarted(address indexed nextOwner);
    event OwnershipTransferred(address indexed previousOwner, address indexed nextOwner);
    event CertificateIssued(bytes32 indexed id, bytes32 digest, address indexed issuer);
    event CertificateRevoked(bytes32 indexed id, address indexed by);

    constructor(address initialOwner) {
        if (initialOwner == address(0)) revert InvalidInput();
        owner = initialOwner;
        issuers[initialOwner] = true;
        emit IssuerUpdated(initialOwner, true);
    }

    modifier onlyOwner() {
        if (msg.sender != owner) revert Unauthorized();
        _;
    }

    function setIssuer(address issuer, bool enabled) external onlyOwner {
        if (issuer == address(0)) revert InvalidInput();
        issuers[issuer] = enabled;
        emit IssuerUpdated(issuer, enabled);
    }

    function transferOwnership(address nextOwner) external onlyOwner {
        if (nextOwner == address(0)) revert InvalidInput();
        pendingOwner = nextOwner;
        emit OwnershipTransferStarted(nextOwner);
    }

    function acceptOwnership() external {
        if (msg.sender != pendingOwner) revert Unauthorized();
        address previous = owner;
        owner = msg.sender;
        pendingOwner = address(0);
        emit OwnershipTransferred(previous, owner);
    }

    function issue(bytes32 id, bytes32 digest) external {
        if (!issuers[msg.sender]) revert Unauthorized();
        if (id == bytes32(0) || digest == bytes32(0)) revert InvalidInput();
        if (certificates[id].issuedAt != 0) revert AlreadyIssued();
        certificates[id] = Certificate(digest, msg.sender, uint64(block.timestamp), false);
        emit CertificateIssued(id, digest, msg.sender);
    }

    function revoke(bytes32 id) external {
        Certificate storage cert = certificates[id];
        if (cert.issuedAt == 0) revert NotFound();
        if (msg.sender != owner && msg.sender != cert.issuer) revert Unauthorized();
        if (cert.revoked) revert AlreadyRevoked();
        cert.revoked = true;
        emit CertificateRevoked(id, msg.sender);
    }
}

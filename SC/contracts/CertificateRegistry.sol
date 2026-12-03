// SPDX-License-Identifier: MIT
pragma solidity 0.8.38;

import {ERC721} from "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {Ownable2Step} from "@openzeppelin/contracts/access/Ownable2Step.sol";
import {Base64} from "@openzeppelin/contracts/utils/Base64.sol";
import {Strings} from "@openzeppelin/contracts/utils/Strings.sol";

/// @notice ERC-721 certificates permanently locked to the verified learner wallet (ERC-5192).
/// Revocation preserves ownership and evidence; it never makes a certificate transferable.
contract CertificateRegistry is ERC721, Ownable2Step {
    using Strings for uint256;
    struct Certificate { bytes32 digest; address issuer; uint64 issuedAt; bool revoked; }
    mapping(address => bool) public issuers;
    mapping(bytes32 => Certificate) public certificates;
    error Unauthorized();
    error InvalidInput();
    error AlreadyIssued();
    error NotFound();
    error AlreadyRevoked();
    error Soulbound();
    event IssuerUpdated(address indexed issuer, bool enabled);
    event CertificateIssued(bytes32 indexed id, bytes32 digest, address indexed issuer);
    event CertificateRevoked(bytes32 indexed id, address indexed by);
    event Locked(uint256 tokenId);
    event MetadataUpdate(uint256 tokenId);

    constructor(address initialOwner) ERC721("Edu-Bchain Certificate", "EDUCERT") Ownable(initialOwner) {
        issuers[initialOwner] = true;
        emit IssuerUpdated(initialOwner, true);
    }
    function setIssuer(address issuer, bool enabled) external onlyOwner {
        if (issuer == address(0)) revert InvalidInput();
        issuers[issuer] = enabled;
        emit IssuerUpdated(issuer, enabled);
    }
    function issue(bytes32 id, bytes32 digest, address recipient) external {
        if (!issuers[msg.sender]) revert Unauthorized();
        if (id == bytes32(0) || digest == bytes32(0) || recipient == address(0)) revert InvalidInput();
        if (certificates[id].issuedAt != 0) revert AlreadyIssued();
        certificates[id] = Certificate(digest, msg.sender, uint64(block.timestamp), false);
        // Minting emits ERC-721 Transfer(0, recipient, tokenId). Failed receiver callbacks revert all state.
        _safeMint(recipient, uint256(id));
        emit Locked(uint256(id));
        emit CertificateIssued(id, digest, msg.sender);
    }
    function revoke(bytes32 id) external {
        Certificate storage cert = certificates[id];
        if (cert.issuedAt == 0) revert NotFound();
        if (msg.sender != owner() && msg.sender != cert.issuer) revert Unauthorized();
        if (cert.revoked) revert AlreadyRevoked();
        cert.revoked = true;
        emit CertificateRevoked(id, msg.sender);
        emit MetadataUpdate(uint256(id));
    }
    function locked(uint256 tokenId) external view returns (bool) {
        _requireOwned(tokenId);
        return true;
    }
    function supportsInterface(bytes4 interfaceId) public view override returns (bool) {
        return interfaceId == 0xb45a3c0e || interfaceId == 0x49064906 || super.supportsInterface(interfaceId);
    }
    function _update(address to, uint256 tokenId, address auth) internal override returns (address) {
        if (_ownerOf(tokenId) != address(0)) revert Soulbound();
        return super._update(to, tokenId, auth);
    }
    function approve(address, uint256) public pure override { revert Soulbound(); }
    function setApprovalForAll(address, bool) public pure override { revert Soulbound(); }
    /// No personal names/emails/grades in public metadata. Full credential is verified using its digest.
    function tokenURI(uint256 tokenId) public view override returns (string memory) {
        _requireOwned(tokenId);
        Certificate memory cert = certificates[bytes32(tokenId)];
        string memory state = cert.revoked ? "REVOKED" : "VALID";
        string memory svg = string.concat(
            '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="500" viewBox="0 0 800 500">',
            '<rect width="800" height="500" rx="24" fill="#30234d"/><rect x="24" y="24" width="752" height="452" rx="16" fill="none" stroke="#cde594"/>',
            '<text x="60" y="90" fill="#cde594" font-family="sans-serif" font-size="26">EDU-BCHAIN / SOULBOUND CERTIFICATE</text>',
            '<text x="60" y="220" fill="white" font-family="sans-serif" font-size="44">VERIFIABLE LEARNING</text>',
            '<text x="60" y="300" fill="#cde594" font-family="sans-serif" font-size="28">',state,' / NON-TRANSFERABLE</text>',
            '<text x="60" y="385" fill="#c1b6d5" font-family="monospace" font-size="13">',tokenId.toHexString(32),'</text></svg>'
        );
        return string.concat('data:application/json;base64,', Base64.encode(bytes(string.concat(
            '{"name":"Edu-Bchain Certificate","description":"ERC-721 / ERC-5192 non-transferable learning certificate. Check revocation and credential digest before relying on it.",',
            '"image":"data:image/svg+xml;base64,',Base64.encode(bytes(svg)),'",',
            '"attributes":[{"trait_type":"Status","value":"',state,'"},{"trait_type":"Standard","value":"ERC-5192"},{"trait_type":"Digest","value":"',uint256(cert.digest).toHexString(32),'"}]}'
        ))));
    }
}

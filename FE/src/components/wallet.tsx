'use client';
import { useState } from 'react';
import { BrowserProvider, type Eip1193Provider } from 'ethers';
import { Wallet, ShieldCheck, ExternalLink } from 'lucide-react';
import { post, useLoad, useAction, short } from '@/lib/api';
import { useSession } from './session';
import { useToast } from './toast';
import { Notice } from './ui';
declare global {
  interface Window {
    ethereum?: Eip1193Provider;
  }
}
export function WalletPanel({
  compact = false,
  locked = false,
}: {
  compact?: boolean;
  locked?: boolean;
}) {
  const { user } = useSession();
  const r = useLoad<{ wallet: { address: string; verified_at: string } | null }>(
    user?.role === 'student' ? '/my/wallet' : null,
  );
  const a = useAction();
  const toast = useToast();
  const [notice, setNotice] = useState('');
  if (user?.role !== 'student') return null;
  async function connect() {
    await a.run(async () => {
      setNotice('');
      if (!window.ethereum)
        throw new Error(
          'Hãy cài hoặc mở ví tương thích Ethereum (ví dụ MetaMask) để ký xác nhận. Không nhập private key vào website.',
        );
      const injected = window.ethereum;
      let provider = new BrowserProvider(injected);
      let network = await provider.getNetwork();
      if (network.chainId !== 11155111n) {
        await injected.request({
          method: 'wallet_switchEthereumChain',
          params: [{ chainId: '0xaa36a7' }],
        });
        provider = new BrowserProvider(injected);
        network = await provider.getNetwork();
      }
      if (network.chainId !== 11155111n) throw new Error('Hãy chọn Ethereum Sepolia trong ví.');
      const signer = await provider.getSigner();
      const address = await signer.getAddress();
      const challenge = await post<{ challenge_id: string; message: string }>(
        '/my/wallet/challenge',
        { address },
      );
      const signature = await signer.signMessage(challenge.message);
      await post('/my/wallet/verify', { challenge_id: challenge.challenge_id, signature });
      r.reload();
      setNotice('Đã xác minh quyền sở hữu ví. NFT sẽ được cấp vào địa chỉ này.');
      toast('Đã liên kết và xác minh quyền sở hữu ví.');
    });
  }
  return (
    <section className={'panel wallet-panel ' + (compact ? 'wallet-compact' : '')}>
      <div className="wallet-heading">
        <Wallet size={23} />
        <div>
          <h3>Ví nhận chứng chỉ NFT</h3>
          <p>ERC-721 · Soulbound ERC-5192 · Sepolia</p>
        </div>
      </div>
      {r.data?.wallet ? (
        <div className="wallet-address">
          <ShieldCheck size={16} />
          <code>{compact ? short(r.data.wallet.address) : r.data.wallet.address}</code>
          <a
            aria-label="Xem địa chỉ ví"
            href={'https://sepolia.etherscan.io/address/' + r.data.wallet.address}
            target="_blank"
            rel="noreferrer"
          >
            <ExternalLink size={13} />
          </a>
        </div>
      ) : (
        <p className="muted">
          Liên kết ví bằng chữ ký để nhận NFT. Đơn vị cấp trả phí mint; người học không cần ETH để
          ký xác nhận.
        </p>
      )}
      <p className="form-note">
        NFT gắn với ví, không chuyển nhượng. Khi đã yêu cầu cấp NFT, bạn không thể đổi ví nhận. Địa
        chỉ ví và quyền sở hữu NFT là dữ liệu công khai trên Blockchain.
      </p>
      <Notice message={r.error || a.error} />
      {notice && (
        <div className="success-box" role="status">
          {notice}
        </div>
      )}
      {locked ? (
        <p className="form-note wallet-locked">
          Ví nhận chứng chỉ đã được cố định trong bằng chứng NFT. Không thể đổi sang địa chỉ khác.
        </p>
      ) : (
        <button className="button full" disabled={a.busy} onClick={() => void connect()}>
          <Wallet size={15} />
          {a.busy
            ? 'Đang chờ xác nhận trong ví…'
            : r.data?.wallet
              ? 'Kết nối & xác minh lại ví'
              : 'Kết nối & ký xác nhận ví'}
        </button>
      )}
    </section>
  );
}

'use client';
import Link from 'next/link';
import { WalletPanel } from '@/components/wallet';
import { FormEvent, useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import {
  Award,
  ArrowUpRight,
  ArrowRight,
  Search,
  ShieldCheck,
  ExternalLink,
  Copy,
  Download,
  Printer,
  RefreshCw,
} from 'lucide-react';
import QRCode from 'qrcode';
import { useLoad, useAction, date, short } from '@/lib/api';
import type { Certificate, Proof } from '@/lib/types';
import { PageTitle, Notice, Loading, Empty, Require, Status } from '@/components/ui';
export function MyCertificates() {
  return (
    <Require roles={['student']}>
      <CertificatesContent />
    </Require>
  );
}
function CertificatesContent() {
  const r = useLoad<Certificate[]>('/my/certificates');
  const pinned = Boolean(r.data?.some((certificate) => certificate.recipient_address));
  return (
    <>
      <PageTitle
        eyebrow="THÀNH QUẢ XỨNG ĐÁNG ĐƯỢC GHI NHẬN"
        title="Chứng chỉ của tôi"
        description="Mỗi chứng chỉ là một dấu mốc trong hành trình phát triển của bạn."
        action={
          <button className="button" onClick={r.reload}>
            <RefreshCw size={15} />
            Cập nhật
          </button>
        }
      />
      <WalletPanel locked={pinned} />
      <Notice message={r.error} />
      {r.loading ? (
        <Loading />
      ) : !r.data?.length ? (
        <Empty
          title="Chứng chỉ đầu tiên đang chờ bạn"
          description="Hoàn thành bài học và đạt bài kiểm tra để yêu cầu cấp chứng chỉ."
        >
          <Link href="/learning" className="button primary">
            Tiếp tục học <ArrowRight size={16} />
          </Link>
        </Empty>
      ) : (
        <div className="learning-grid">
          {r.data.map((c) => (
            <div key={c.id} className="panel cert-card">
              <div className="cert-card-heading">
                <span className="stat-icon green">
                  <Award size={25} />
                </span>
                <Status value={c.status} />
              </div>
              <div className="eyebrow">
                {c.recipient_address ? 'CHỨNG CHỈ NFT · SOULBOUND' : 'CHỨNG CHỈ HOÀN THÀNH'}
              </div>
              <h2>{c.course_title}</h2>
              <p>
                Điểm {c.score}/100 <span>·</span> {date(c.issued_at)}
              </p>
              <code>{short(c.id)}</code>
              {c.recipient_address && (
                <p className="muted">Ví nhận: {short(c.recipient_address)} · Không chuyển nhượng</p>
              )}
              <Link href={'/verify/' + c.id} className="button full">
                Xem & xác minh <ArrowUpRight size={17} />
              </Link>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
export function VerifySearch() {
  const [value, setValue] = useState(''),
    [error, setError] = useState(''),
    router = useRouter();
  function submit(e: FormEvent) {
    e.preventDefault();
    const id = value.trim().split('/').filter(Boolean).at(-1) || '';
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
      setError('Nhập mã chứng chỉ UUID hoặc liên kết xác minh hợp lệ.');
      return;
    }
    router.push('/verify/' + id);
  }
  return (
    <>
      <PageTitle
        eyebrow="MINH BẠCH TẠO NIỀM TIN"
        title="Xác minh chứng chỉ"
        description="Đối chiếu bằng chứng trực tiếp từ hợp đồng trên Ethereum Sepolia."
      />
      <div className="verify-search panel">
        <span className="verify-big-icon">
          <ShieldCheck size={42} />
        </span>
        <h2>Một mã chứng chỉ. Một bằng chứng.</h2>
        <p>
          Nhập mã hoặc liên kết được chia sẻ bởi người sở hữu chứng chỉ.
          <br />
          Bạn không cần đăng nhập để kiểm tra.
        </p>
        <form onSubmit={submit}>
          <label htmlFor="cert-id">Mã chứng chỉ hoặc liên kết xác minh</label>
          <div className="verify-input">
            <Search size={19} />
            <input
              id="cert-id"
              value={value}
              onChange={(e) => setValue(e.target.value)}
              required
              placeholder="Ví dụ: xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
            />
            <button className="button primary">
              Xác minh <ArrowRight size={16} />
            </button>
          </div>
        </form>
        <Notice message={error} />
        <div className="verify-points">
          <span>
            <ShieldCheck size={17} />
            Đối chiếu hash dữ liệu
          </span>
          <span>
            <Award size={17} />
            Kiểm tra trạng thái thu hồi
          </span>
        </div>
      </div>
      <div className="info-box">
        Kết quả xác minh phụ thuộc vào kết nối Sepolia. Chứng chỉ đang chờ giao dịch hoặc RPC không
        truy cập được sẽ được ghi rõ là chưa xác minh.
      </div>
    </>
  );
}
export function VerifyDetail({ id }: { id: string }) {
  const r = useLoad<Proof>('/verify/' + id),
    a = useAction(),
    [qr, setQr] = useState(''),
    [copied, setCopied] = useState(false);
  useEffect(() => {
    QRCode.toDataURL(window.location.href, {
      width: 180,
      margin: 1,
      color: { dark: '#272347', light: '#ffffff' },
    })
      .then(setQr)
      .catch(() => {});
  }, [id]);
  if (r.loading) return <Loading />;
  if (!r.data)
    return (
      <>
        <PageTitle title="Xác minh chứng chỉ" />
        <Notice message={r.error} />
        <Link href="/verify" className="button">
          Tra cứu mã khác
        </Link>
      </>
    );
  const p = r.data,
    valid = p.verification === 'valid';
  let nftImage: string | null = null;
  if (p.nft?.token_uri?.startsWith('data:application/json;base64,')) {
    try {
      const bytes = Uint8Array.from(atob(p.nft.token_uri.split(',')[1]), (c) => c.charCodeAt(0));
      const metadata = JSON.parse(new TextDecoder().decode(bytes));
      if (
        typeof metadata.image === 'string' &&
        metadata.image.startsWith('data:image/svg+xml;base64,')
      )
        nftImage = metadata.image;
    } catch {}
  }
  function download() {
    const blob = new Blob(
      [
        JSON.stringify(
          {
            payload: JSON.parse(p.payload),
            digest: p.digest,
            chain_key: p.chain_key,
            chain_id: p.chain_id,
            contract_address: p.contract_address,
            transaction_hash: p.tx_hash,
            recipient_address: p.recipient_address,
            token_id: p.token_id,
            standard: p.standard,
          },
          null,
          2,
        ),
      ],
      { type: 'application/json' },
    );
    const url = URL.createObjectURL(blob);
    const el = document.createElement('a');
    el.href = url;
    el.download = 'edu-bchain-' + p.id + '.json';
    el.click();
    URL.revokeObjectURL(url);
  }
  return (
    <>
      <PageTitle
        eyebrow="CHỨNG CHỈ EDU-BCHAIN"
        title="Bằng chứng của thành quả"
        action={
          <button className="button" onClick={r.reload}>
            <RefreshCw size={15} />
            Kiểm tra lại
          </button>
        }
      />
      <Notice message={r.error || a.error || p.error || ''} />
      <div className={'verification-result ' + (valid ? 'valid-result' : '')}>
        <ShieldCheck size={25} />
        <div>
          <Status value={p.verification} />
          <p>
            {valid
              ? 'Hash dữ liệu trùng khớp với chứng chỉ chưa bị thu hồi trên Sepolia.'
              : p.verification === 'tampered'
                ? 'Dữ liệu hiện tại không trùng với bằng chứng. Không sử dụng chứng chỉ này làm xác nhận.'
                : p.verification === 'revoked'
                  ? 'Chứng chỉ này đã được thu hồi trên Blockchain.'
                  : 'Chưa đủ bằng chứng để kết luận chứng chỉ có hiệu lực.'}
          </p>
        </div>
      </div>
      <div className="proof-columns">
        <section className="certificate-paper">
          <div className="paper-top">
            <span>EDU-BCHAIN</span>
            <Award size={26} />
            <span>VERIFIABLE LEARNING</span>
          </div>
          <div className="paper-ornament">✦</div>
          <div className="eyebrow">CHỨNG CHỈ HOÀN THÀNH KHÓA HỌC</div>
          <h2>{p.course_title}</h2>
          <p>
            Bản ghi hoàn thành khóa học được định danh bằng mã chứng chỉ dưới đây. Thông tin cá nhân
            không được công khai tại trang tra cứu.
          </p>
          <code className="certificate-id">{p.id}</code>
          <div className="paper-divider" />
          <div className="paper-bottom">
            <div>
              <small>NGÀY TẠO CHỨNG CHỈ</small>
              <strong>{date(p.issued_at)}</strong>
              <span>Ethereum Sepolia · 11155111</span>
            </div>
            {qr && (
              <img
                className="qr-code"
                src={qr}
                width={100}
                height={100}
                alt="QR liên kết xác minh chứng chỉ"
              />
            )}
          </div>
          <div className="paper-disclaimer">
            Trạng thái hiệu lực được hiển thị ở phần xác minh, không suy ra từ hình thức chứng chỉ.
          </div>
        </section>
        <aside className="panel proof-panel">
          <h3>Thông tin đối chiếu</h3>
          <dl>
            <dt>Trạng thái xử lý</dt>
            <dd>
              <Status value={p.status} />
            </dd>
            <dt>Hợp đồng trên Sepolia</dt>
            <dd>
              <a
                target="_blank"
                rel="noreferrer"
                href={'https://sepolia.etherscan.io/address/' + p.contract_address}
              >
                {short(p.contract_address)} <ExternalLink size={13} />
              </a>
            </dd>
            {p.recipient_address && (
              <>
                <dt>Chuẩn chứng chỉ</dt>
                <dd>{p.standard}</dd>
                <dt>Chủ sở hữu NFT</dt>
                <dd>
                  <code>{p.nft?.owner || p.recipient_address}</code>
                </dd>
                <dt>Token ID</dt>
                <dd>
                  <code>{p.token_id}</code>
                </dd>
                <dt>Khóa chuyển nhượng</dt>
                <dd>{p.nft?.locked ? 'Đã khóa vĩnh viễn (Soulbound)' : 'Chưa đọc được'}</dd>
                <dt>NFT trên explorer</dt>
                <dd>
                  <a
                    target="_blank"
                    rel="noreferrer"
                    href={
                      'https://sepolia.etherscan.io/token/' +
                      p.contract_address +
                      '?a=' +
                      p.token_id
                    }
                  >
                    Xem token ERC-721 <ExternalLink size={13} />
                  </a>
                </dd>
              </>
            )}
            <dt>Hash dữ liệu (Keccak-256)</dt>
            <dd>
              <code>{p.digest}</code>
            </dd>
            <dt>Đơn vị cấp trên chuỗi</dt>
            <dd>
              <code>{p.onchain?.issuer || 'Chưa đọc được'}</code>
            </dd>
            {p.tx_hash && (
              <>
                <dt>Giao dịch cấp</dt>
                <dd>
                  <a
                    target="_blank"
                    rel="noreferrer"
                    href={'https://sepolia.etherscan.io/tx/' + p.tx_hash}
                  >
                    {short(p.tx_hash)}
                    <ExternalLink size={13} />
                  </a>
                </dd>
              </>
            )}
            {p.revoke_tx_hash && (
              <>
                <dt>Giao dịch thu hồi</dt>
                <dd>
                  <a
                    target="_blank"
                    rel="noreferrer"
                    href={'https://sepolia.etherscan.io/tx/' + p.revoke_tx_hash}
                  >
                    {short(p.revoke_tx_hash)}
                    <ExternalLink size={13} />
                  </a>
                </dd>
              </>
            )}
          </dl>
          <button
            className="button full"
            onClick={() => {
              void a.run(async () => {
                await navigator.clipboard.writeText(window.location.href);
                setCopied(true);
              });
            }}
          >
            <Copy size={15} />
            {copied ? 'Đã sao chép liên kết' : 'Chia sẻ liên kết xác minh'}
          </button>
          <button className="button full" onClick={download}>
            <Download size={15} />
            Tải bằng chứng JSON
          </button>
          <button className="button full" onClick={() => window.print()}>
            <Printer size={15} />
            In / lưu PDF
          </button>
        </aside>
      </div>
      {nftImage && (
        <section className="panel nft-preview">
          <h3>Hình ảnh NFT từ metadata on-chain</h3>
          <img src={nftImage} width={800} height={500} alt="Chứng chỉ Soulbound NFT Edu-Bchain" />
          <p className="muted">
            Metadata phản ánh trạng thái trên hợp đồng. Thu hồi không xóa NFT hoặc cho phép chuyển
            nhượng.
          </p>
        </section>
      )}
      <details className="panel payload-details">
        <summary>Payload dùng để tính hash</summary>
        <p className="muted">
          Hash được tính từ đúng chuỗi UTF-8 sau, không thêm khoảng trắng hoặc đổi thứ tự trường.
        </p>
        <pre>{p.payload}</pre>
      </details>
    </>
  );
}

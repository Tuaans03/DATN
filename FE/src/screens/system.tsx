'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Clock3,
  ExternalLink,
  Layers,
  RefreshCw,
  Server,
  Wallet,
} from 'lucide-react';
import { PageTitle, Notice, Loading, Status, Pager, Require } from '@/components/ui';
import { useLoad, useAction, post, date, short } from '@/lib/api';
import { useToast } from '@/components/toast';
import type { ChainEvent, Job, Paginated, ScannerHealth, SystemHealth } from '@/lib/types';

const JOB_STATES = [
  { value: '', label: 'Tất cả' },
  { value: 'queued', label: 'Đang chờ' },
  { value: 'submitted', label: 'Đang xác nhận' },
  { value: 'done', label: 'Hoàn tất' },
  { value: 'failed', label: 'Thất bại' },
];

export function SystemScreen() {
  return (
    <Require roles={['admin', 'instructor']}>
      <SystemContent />
    </Require>
  );
}

function workerState(health: SystemHealth | null) {
  if (!health?.worker) return { label: 'Chưa có heartbeat', tone: 'warn' };
  if (health.worker.last_error?.startsWith('worker disabled'))
    return { label: 'Đang tắt', tone: 'warn' };
  const age = health.worker.age_seconds ?? 9999;
  if (age <= 15) return { label: 'Đang hoạt động', tone: 'ok' };
  if (age <= 60) return { label: 'Chậm nhịp', tone: 'warn' };
  return { label: 'Mất heartbeat', tone: 'bad' };
}

function SystemContent() {
  const health = useLoad<SystemHealth>('/manage/system');
  const scanner = useLoad<ScannerHealth>('/manage/scanner');
  const chainEvents = useLoad<ChainEvent[]>('/chain-events?limit=8');
  const [page, setPage] = useState(1);
  const [state, setState] = useState('');
  const jobs = useLoad<Paginated<Job>>(
    '/manage/jobs?page=' + page + '&limit=10' + (state ? '&state=' + state : ''),
  );
  const a = useAction();
  const toast = useToast();
  const data = health.data;
  const worker = data ? workerState(data) : null;
  useEffect(() => {
    const onChange = () => {
      scanner.reload();
      chainEvents.reload();
    };
    window.addEventListener('edubchain:chain-event', onChange);
    return () => window.removeEventListener('edubchain:chain-event', onChange);
  }, [scanner, chainEvents]);
  function refresh() {
    health.reload();
    scanner.reload();
    chainEvents.reload();
    jobs.reload();
  }
  function changeState(value: string) {
    setState(value);
    setPage(1);
  }
  function retry(job: Job) {
    void a.run(async () => {
      await post('/certificates/' + job.certificate_id + '/retry');
      toast('Đã đưa tác vụ thất bại trở lại hàng đợi.');
      refresh();
    });
  }
  return (
    <>
      <PageTitle
        eyebrow="VẬN HÀNH TIN CẬY"
        title="Sức khỏe hệ thống"
        description="Theo dõi kết nối Sepolia, ví cấp chứng chỉ, worker và hàng đợi giao dịch."
        action={
          <button className="button" onClick={refresh} disabled={health.loading}>
            <RefreshCw size={15} />
            Làm mới
          </button>
        }
      />
      <Notice message={health.error || scanner.error || chainEvents.error || jobs.error || a.error} />
      {health.loading ? (
        <Loading />
      ) : data ? (
        <>
          <div className="health-grid">
            <section className="panel health-card">
              <div className="health-heading">
                <span className="stat-icon violet">
                  <Server size={21} />
                </span>
                <div>
                  <h3>Sepolia RPC</h3>
                  <small>{data.config.rpc_configured ? 'Đã cấu hình' : 'Chưa cấu hình'}</small>
                </div>
              </div>
              {data.chain.configured ? (
                <dl className="health-list">
                  <div>
                    <dt>Chain ID</dt>
                    <dd>{data.chain.chain_id}</dd>
                  </div>
                  <div>
                    <dt>Block hiện tại</dt>
                    <dd>{data.chain.block_number?.toLocaleString('vi-VN')}</dd>
                  </div>
                  <div>
                    <dt>Hợp đồng</dt>
                    <dd>
                      <a
                        href={'https://sepolia.etherscan.io/address/' + data.chain.contract}
                        target="_blank"
                        rel="noreferrer"
                      >
                        {short(data.chain.contract || '')} <ExternalLink size={12} />
                      </a>
                    </dd>
                  </div>
                  <div>
                    <dt>Bytecode</dt>
                    <dd>{data.chain.code_bytes} bytes</dd>
                  </div>
                  <div>
                    <dt>Confirmations</dt>
                    <dd>{data.chain.confirmations}</dd>
                  </div>
                </dl>
              ) : (
                <p className="health-error">
                  <AlertTriangle size={16} /> {data.chain.error || 'Chưa đọc được RPC.'}
                </p>
              )}
            </section>
            <section className="panel health-card">
              <div className="health-heading">
                <span className="stat-icon green">
                  <Wallet size={21} />
                </span>
                <div>
                  <h3>Ví issuer</h3>
                  <small>{data.config.signer_configured ? 'Đã cấu hình' : 'Chưa cấu hình'}</small>
                </div>
              </div>
              {data.chain.issuer ? (
                <dl className="health-list">
                  <div>
                    <dt>Địa chỉ</dt>
                    <dd>
                      <a
                        href={'https://sepolia.etherscan.io/address/' + data.chain.issuer.address}
                        target="_blank"
                        rel="noreferrer"
                      >
                        {short(data.chain.issuer.address)} <ExternalLink size={12} />
                      </a>
                    </dd>
                  </div>
                  <div>
                    <dt>Số dư</dt>
                    <dd>{Number(data.chain.issuer.balance_eth).toFixed(4)} ETH</dd>
                  </div>
                  <div>
                    <dt>Quyền issuer</dt>
                    <dd>
                      {data.chain.issuer.authorized ? (
                        <span className="health-ok">
                          <CheckCircle2 size={14} /> Được cấp
                        </span>
                      ) : (
                        <span className="health-bad">
                          <AlertTriangle size={14} /> Chưa được cấp
                        </span>
                      )}
                    </dd>
                  </div>
                  <div>
                    <dt>Nonce pending</dt>
                    <dd>{data.chain.issuer.nonce}</dd>
                  </div>
                </dl>
              ) : (
                <p className="health-error">
                  <AlertTriangle size={16} /> Chưa cấu hình private key của issuer.
                </p>
              )}
            </section>
            <section className="panel health-card">
              <div className="health-heading">
                <span className={'stat-icon ' + (worker?.tone === 'ok' ? 'green' : 'violet')}>
                  <Activity size={21} />
                </span>
                <div>
                  <h3>Worker giao dịch</h3>
                  <small>{worker?.label || 'Chưa có dữ liệu'}</small>
                </div>
              </div>
              {data.worker ? (
                <dl className="health-list">
                  <div>
                    <dt>Heartbeat</dt>
                    <dd>
                      {data.worker.age_seconds === null
                        ? '—'
                        : data.worker.age_seconds + ' giây trước'}
                    </dd>
                  </div>
                  <div>
                    <dt>Xử lý gần nhất</dt>
                    <dd>
                      {data.worker.last_processed_at
                        ? date(data.worker.last_processed_at)
                        : 'Chưa xử lý job nào'}
                    </dd>
                  </div>
                  <div>
                    <dt>Job gần nhất</dt>
                    <dd>
                      {data.worker.last_job_id ? (
                        <code>{short(data.worker.last_job_id)}</code>
                      ) : (
                        '—'
                      )}
                    </dd>
                  </div>
                  {data.worker.last_error && (
                    <div>
                      <dt>Lỗi gần nhất</dt>
                      <dd className="health-error-text">{data.worker.last_error}</dd>
                    </div>
                  )}
                </dl>
              ) : (
                <p className="health-error">
                  <AlertTriangle size={16} /> Worker chưa ghi heartbeat.
                </p>
              )}
            </section>
            <section className="panel health-card">
              <div className="health-heading">
                <span className="stat-icon blue">
                  <Layers size={21} />
                </span>
                <div>
                  <h3>Hàng đợi & dữ liệu</h3>
                  <small>Tình trạng hiện tại</small>
                </div>
              </div>
              <dl className="health-list">
                <div>
                  <dt>Job đang chờ / xác nhận</dt>
                  <dd>{data.stats.jobs_pending}</dd>
                </div>
                <div>
                  <dt>Job thất bại</dt>
                  <dd className={data.stats.jobs_failed ? 'health-bad' : ''}>
                    {data.stats.jobs_failed}
                  </dd>
                </div>
                <div>
                  <dt>Chứng chỉ đã ghi nhận</dt>
                  <dd>{data.stats.certificates_confirmed}</dd>
                </div>
                <div>
                  <dt>Chứng chỉ đã thu hồi</dt>
                  <dd>{data.stats.certificates_revoked}</dd>
                </div>
                <div>
                  <dt>Registry tin cậy</dt>
                  <dd>{data.config.trusted_registries}</dd>
                </div>
              </dl>
            </section>
          </div>
          <section className="panel">
            <div className="section-heading">
              <div>
                <h2>Chain scanner (backup)</h2>
                <p className="muted">
                  Dịch vụ read-only quét event on-chain, đối soát trạng thái chứng chỉ và đẩy WSS.
                </p>
              </div>
              <span
                className={
                  'badge ' +
                  ((scanner.data?.status?.age_seconds ?? 9999) <= 60 ? 'green' : '')
                }
              >
                {scanner.data?.status?.age_seconds != null &&
                scanner.data.status.age_seconds <= 60
                  ? 'Đang hoạt động'
                  : 'Chưa có heartbeat'}
              </span>
            </div>
            {scanner.loading ? (
              <Loading />
            ) : (
              <>
                <div className="stats-grid three">
                  <div className="stat-card">
                    <small>Block đã quét</small>
                    <strong>
                      {(scanner.data?.cursor?.last_block ?? 0).toLocaleString('vi-VN')}
                    </strong>
                  </div>
                  <div className="stat-card">
                    <small>Event đã index</small>
                    <strong>{scanner.data?.events ?? 0}</strong>
                  </div>
                  <div className="stat-card">
                    <small>Heartbeat</small>
                    <strong>
                      {scanner.data?.status?.age_seconds != null
                        ? `${scanner.data.status.age_seconds}s trước`
                        : '—'}
                    </strong>
                  </div>
                </div>
                {scanner.data?.status?.last_error && (
                  <p className="form-note danger-text">{scanner.data.status.last_error}</p>
                )}
                {chainEvents.data?.length ? (
                  <div className="table-wrap">
                    <table>
                      <thead>
                        <tr>
                          <th>Event</th>
                          <th>Block</th>
                          <th>Tx</th>
                        </tr>
                      </thead>
                      <tbody>
                        {chainEvents.data.map((event) => (
                          <tr key={event.id}>
                            <td>
                              <strong>{event.event_name}</strong>
                              <small>{String(event.payload?.address || '')}</small>
                            </td>
                            <td>{event.block_number.toLocaleString('vi-VN')}</td>
                            <td>
                              <a
                                href={'https://sepolia.etherscan.io/tx/' + event.tx_hash}
                                target="_blank"
                                rel="noreferrer"
                                className="text-link"
                              >
                                {short(event.tx_hash)} <ExternalLink size={12} />
                              </a>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="muted">Chưa có event on-chain nào được index.</p>
                )}
              </>
            )}
          </section>
          <section className="panel">
            <div className="section-heading">
              <div>
                <h2>Hàng đợi giao dịch</h2>
                <p className="muted">
                  Job thất bại chỉ được thử lại sau khi giao dịch đã revert và nguyên nhân được sửa.
                </p>
              </div>
              <button className="icon-button" onClick={jobs.reload} aria-label="Làm mới hàng đợi">
                <RefreshCw size={17} />
              </button>
            </div>
            <div className="filter-tabs">
              {JOB_STATES.map((item) => (
                <button
                  key={item.value}
                  className={state === item.value ? 'selected' : ''}
                  onClick={() => changeState(item.value)}
                >
                  {item.label}
                </button>
              ))}
            </div>
            {jobs.loading ? (
              <Loading />
            ) : !jobs.data?.items.length ? (
              <p className="muted">Không có tác vụ nào khớp bộ lọc.</p>
            ) : (
              <>
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Học viên / khóa học</th>
                        <th>Loại</th>
                        <th>Trạng thái</th>
                        <th>Lần thử</th>
                        <th>Giao dịch</th>
                        <th>Thao tác</th>
                      </tr>
                    </thead>
                    <tbody>
                      {jobs.data.items.map((job) => (
                        <tr key={job.id}>
                          <td>
                            <strong>{job.learner_name}</strong>
                            <small>{job.course_title}</small>
                            {job.last_error && (
                              <small className="error-text">{job.last_error}</small>
                            )}
                          </td>
                          <td>{job.kind === 'issue' ? 'Cấp NFT' : 'Thu hồi'}</td>
                          <td>
                            <Status value={job.state} />
                            <small>{date(job.created_at)}</small>
                          </td>
                          <td>{job.attempts}</td>
                          <td>
                            {job.tx_hash ? (
                              <a
                                className="text-link"
                                href={'https://sepolia.etherscan.io/tx/' + job.tx_hash}
                                target="_blank"
                                rel="noreferrer"
                              >
                                {short(job.tx_hash)} <ExternalLink size={12} />
                              </a>
                            ) : (
                              '—'
                            )}
                          </td>
                          <td>
                            <div className="row-actions">
                              <Link className="text-link" href={'/verify/' + job.certificate_id}>
                                Xác minh
                              </Link>
                              {job.state === 'failed' && (
                                <button
                                  className="button small-button"
                                  disabled={a.busy}
                                  onClick={() => retry(job)}
                                >
                                  Thử lại
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <Pager
                  page={jobs.data.page}
                  limit={jobs.data.limit}
                  total={jobs.data.total}
                  onChange={setPage}
                />
              </>
            )}
          </section>
          <div className="info-box">
            <Clock3 size={16} /> Heartbeat được cập nhật mỗi vòng worker. Nếu quá 60 giây không có
            heartbeat, cần kiểm tra log backend trước khi thao tác cấp/thu hồi mới.
          </div>
        </>
      ) : null}
    </>
  );
}

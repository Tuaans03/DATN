'use client';
import Link from 'next/link';
import { Award, BarChart3, BookOpen, Target, TrendingUp, Users } from 'lucide-react';
import { PageTitle, Notice, Loading, Require } from '@/components/ui';
import { useLoad } from '@/lib/api';
import type { Analytics } from '@/lib/types';

export function AnalyticsScreen() {
  return (
    <Require roles={['admin', 'instructor']}>
      <AnalyticsContent />
    </Require>
  );
}

function AnalyticsContent() {
  const r = useLoad<Analytics>('/manage/analytics');
  const data = r.data;
  const maxStudents = Math.max(1, ...(data?.courses.map((course) => course.students) ?? [0]));
  const maxMonthly = Math.max(1, ...(data?.monthly.map((month) => month.enrollments) ?? [0]));
  return (
    <>
      <PageTitle
        eyebrow="DỮ LIỆU THÀNH TIẾN TRÌNH"
        title="Phân tích đào tạo"
        description="Theo dõi quy mô học viên, tỷ lệ đạt và mức độ ghi nhận chứng chỉ."
        action={
          <Link className="button" href="/manage">
            <BarChart3 size={15} /> Về quản lý
          </Link>
        }
      />
      <Notice message={r.error} />
      {r.loading ? (
        <Loading />
      ) : data ? (
        <>
          <div className="stats-grid four">
            <div className="stat-card">
              <span className="stat-icon violet">
                <BookOpen size={21} />
              </span>
              <div>
                <span className="stat-label">Khóa học</span>
                <strong>{data.totals.courses}</strong>
                <small>{data.totals.published} đã xuất bản</small>
              </div>
            </div>
            <div className="stat-card">
              <span className="stat-icon blue">
                <Users size={21} />
              </span>
              <div>
                <span className="stat-label">Học viên khác nhau</span>
                <strong>{data.totals.students}</strong>
                <small>{data.totals.enrollments} lượt ghi danh</small>
              </div>
            </div>
            <div className="stat-card">
              <span className="stat-icon green">
                <Award size={21} />
              </span>
              <div>
                <span className="stat-label">Chứng chỉ</span>
                <strong>{data.totals.certificates}</strong>
                <small>
                  {data.totals.certificates_confirmed} hợp lệ · {data.totals.certificates_revoked}{' '}
                  thu hồi
                </small>
              </div>
            </div>
            <div className="stat-card">
              <span className="stat-icon violet">
                <Target size={21} />
              </span>
              <div>
                <span className="stat-label">Tỷ lệ đạt bài thi</span>
                <strong>{data.pass_rate}%</strong>
                <small>
                  {data.totals.passed_attempts}/{data.totals.attempts} lượt đạt
                </small>
              </div>
            </div>
          </div>
          <div className="analytics-grid">
            <section className="panel">
              <div className="section-heading">
                <div>
                  <h2>Quy mô theo khóa học</h2>
                  <p className="muted">Số học viên và mức độ ghi nhận chứng chỉ.</p>
                </div>
                <TrendingUp size={20} />
              </div>
              {!data.courses.length ? (
                <p className="muted">Chưa có dữ liệu khóa học.</p>
              ) : (
                <div className="bar-chart">
                  {data.courses.map((course) => (
                    <div className="bar-row" key={course.id}>
                      <div className="bar-label">
                        <strong>{course.title}</strong>
                        <small>
                          {course.students} học viên · {course.lessons} bài · {course.certificates}{' '}
                          chứng chỉ
                        </small>
                      </div>
                      <div className="bar-track">
                        <span
                          className="bar-fill"
                          style={{ width: `${(course.students / maxStudents) * 100}%` }}
                        />
                      </div>
                      <div className="bar-meta">
                        <span className={'badge ' + (course.published ? 'green' : '')}>
                          {course.published ? 'Đã xuất bản' : 'Bản nháp'}
                        </span>
                        <span className={course.attempts ? '' : 'muted'}>
                          {course.passes}/{course.attempts} lượt đạt
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
            <section className="panel">
              <div className="section-heading">
                <div>
                  <h2>Ghi danh theo tháng</h2>
                  <p className="muted">6 tháng gần nhất có dữ liệu.</p>
                </div>
              </div>
              {!data.monthly.length ? (
                <p className="muted">Chưa có dữ liệu ghi danh.</p>
              ) : (
                <div className="monthly-bars">
                  {[...data.monthly].reverse().map((month) => (
                    <div className="month-bar" key={month.month}>
                      <div className="month-track">
                        <span style={{ height: `${(month.enrollments / maxMonthly) * 100}%` }} />
                      </div>
                      <strong>{month.enrollments}</strong>
                      <small>{month.month.slice(2)}</small>
                    </div>
                  ))}
                </div>
              )}
              <div className="analytics-note">
                <BarChart3 size={16} />
                Tỷ lệ đạt được tính trên toàn bộ lượt thi đã lưu snapshot. Dữ liệu phản ánh DB hiện
                tại, không phải chỉ số thời gian thực từ chain.
              </div>
            </section>
          </div>
        </>
      ) : null}
    </>
  );
}

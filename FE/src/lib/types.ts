export type User = {
  id: string;
  name: string;
  email: string;
  role: 'student' | 'instructor' | 'admin';
  active: boolean;
};
export type Course = {
  id: string;
  title: string;
  description: string;
  category: string;
  level: string;
  instructor_name: string;
  instructor_id: string;
  published: boolean;
  pass_score: number;
  lesson_count: number;
  student_count: number;
  price_tokens: number;
  rating_average?: number | null;
  rating_count?: number;
  saved_at?: string;
};
export type TokenInfo = {
  configured: boolean;
  chain_id: number;
  token_address?: string;
  treasury?: string;
  symbol?: string;
  decimals?: number;
  error?: string;
};
export type Lesson = {
  id: string;
  course_id: string;
  title: string;
  content: string;
  video_url: string | null;
  position: number;
  completed?: boolean;
};
export type Attempt = { id: string; score: number; passed: boolean; created_at: string };
export type Certificate = {
  id: string;
  course_id: string;
  course_title: string;
  score: number;
  issued_at: string;
  status: string;
  tx_hash: string | null;
  revoke_tx_hash: string | null;
  contract_address: string;
  recipient_address?: string | null;
  token_id_hex?: string;
  learner_name?: string;
  last_error?: string | null;
  revoke_reason?: string | null;
};
export type Detail = {
  course: Course;
  lessons: Lesson[];
  enrolled: boolean;
  can_manage: boolean;
  wishlisted: boolean;
  attempts: Attempt[];
  certificate: Certificate | null;
};
export type Review = {
  id: string;
  rating: number;
  comment: string;
  created_at: string;
  updated_at: string;
  reviewer_name: string;
};
export type ReviewPage = Paginated<Review> & {
  average: number;
  distribution: Record<string, number>;
};
export type Question = { id: string; prompt: string; options: string[]; correct_index?: number };
export type LearningCourse = Course & {
  total_lessons: number;
  completed_lessons: number;
  best_score: number | null;
  certificate_status: string | null;
};
export type Paginated<T> = {
  items: T[];
  total: number;
  page: number;
  limit: number;
};
export type Notification = {
  id: string;
  kind: string;
  title: string;
  body: string;
  link: string | null;
  read_at: string | null;
  created_at: string;
};
export type NotificationPage = Paginated<Notification> & { unread: number };
export type PublicStats = {
  courses: number;
  lessons: number;
  students: number;
  certificates: number;
  certificates_confirmed: number;
};
export type AnalyticsCourse = {
  id: string;
  title: string;
  published: boolean;
  created_at: string;
  students: number;
  lessons: number;
  attempts: number;
  passes: number;
  certificates: number;
};
export type Analytics = {
  totals: {
    courses: number;
    published: number;
    enrollments: number;
    students: number;
    attempts: number;
    passed_attempts: number;
    certificates: number;
    certificates_confirmed: number;
    certificates_revoked: number;
  };
  pass_rate: number;
  courses: AnalyticsCourse[];
  monthly: { month: string; enrollments: number }[];
};
export type QuizReviewQuestion = {
  id: string;
  prompt: string;
  options: string[];
  correct_index: number;
  selected: number;
};
export type QuizReview = {
  attempt_id: string;
  score: number;
  passed: boolean;
  pass_score: number;
  created_at: string;
  attempts_remaining: number;
  questions: QuizReviewQuestion[];
};
export type Job = {
  id: string;
  certificate_id: string;
  kind: 'issue' | 'revoke';
  state: 'queued' | 'submitted' | 'done' | 'failed';
  attempts: number;
  last_error: string | null;
  available_at: string;
  created_at: string;
  tx_hash: string | null;
  course_title: string;
  recipient_address: string | null;
  token_id_hex: string;
  learner_name: string;
};
export type SystemHealth = {
  chain: {
    configured: boolean;
    chain_id?: number;
    block_number?: number;
    contract?: string;
    code_bytes?: number;
    owner?: string;
    issuer?: {
      address: string;
      balance_wei: string;
      balance_eth: string;
      authorized: boolean;
      nonce: number;
    } | null;
    confirmations?: number;
    error?: string;
  };
  worker: {
    issuer: string | null;
    chain_id: number | null;
    last_seen: string | null;
    last_processed_at: string | null;
    last_job_id: string | null;
    last_error: string | null;
    age_seconds: number | null;
  } | null;
  stats: {
    users: number;
    courses: number;
    enrollments: number;
    certificates: number;
    certificates_confirmed: number;
    certificates_revoked: number;
    jobs_pending: number;
    jobs_failed: number;
  };
  config: {
    confirmations: number;
    rpc_configured: boolean;
    contract_configured: boolean;
    signer_configured: boolean;
    trusted_registries: number;
  };
};
export type Proof = {
  id: string;
  course_title: string;
  issued_at: string;
  status: string;
  verification: string;
  payload: string;
  digest: string;
  computed_digest: string;
  integrity: boolean;
  chain_key: string;
  chain_id: number;
  contract_address: string;
  tx_hash: string | null;
  revoke_tx_hash: string | null;
  onchain: {
    digest: string;
    issuer: string;
    issued_at: number;
    revoked: boolean;
    confirmations: number;
  } | null;
  recipient_address: string | null;
  token_id: string | null;
  standard: string;
  nft: { owner: string; locked: boolean; token_uri: string } | null;
  error: string | null;
};

export type User = {
  id: string;
  name: string;
  email: string;
  role: 'student' | 'instructor' | 'admin';
  active: boolean;
  email_verified: boolean;
  bio?: string | null;
  headline?: string | null;
  avatar_key?: string | null;
  avatar_url?: string | null;
  public_slug?: string | null;
  portfolio_public: boolean;
  totp_enabled: boolean;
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
  created_at?: string;
  cover_key?: string | null;
  cover_url?: string | null;
  approval_status?: 'draft' | 'pending' | 'approved' | 'rejected';
  review_note?: string | null;
  quiz_question_count?: number;
  quiz_time_limit_minutes?: number;
  randomize_questions?: boolean;
  randomize_options?: boolean;
  require_assignments?: boolean;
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
  section_id?: string | null;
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
  pending_revocation?: {
    id: string;
    reason: string;
    created_at: string;
  } | null;
};
export type Detail = {
  course: Course;
  lessons: Lesson[];
  enrolled: boolean;
  can_manage: boolean;
  wishlisted: boolean;
  attempts: Attempt[];
  certificate: Certificate | null;
  sections: Section[];
  assignments_count: number;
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
export type Question = {
  id: string;
  prompt: string;
  options: string[];
  type?: 'single' | 'multiple' | 'true_false';
  difficulty?: 'easy' | 'medium' | 'hard';
  topic?: string;
  explanation?: string | null;
  correct_index?: number;
  correct_indices?: number[];
};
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
  type?: 'single' | 'multiple' | 'true_false';
  correct_index: number;
  correct_indices?: number[];
  selected: number | number[];
  explanation?: string | null;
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

export type Section = {
  id: string;
  title: string;
  position: number;
  lesson_count: number;
};
export type Resource = {
  id: string;
  title: string;
  url?: string | null;
  object_key?: string | null;
  kind: 'link' | 'pdf' | 'slide' | 'repo' | 'video' | 'other';
  created_at: string;
};
export type Note = {
  id: string;
  lesson_id: string;
  lesson_title: string;
  course_id: string;
  course_title: string;
  content: string;
  updated_at: string;
};
export type Bookmark = {
  lesson_id: string;
  lesson_title: string;
  course_id: string;
  course_title: string;
  completed: boolean;
  created_at: string;
};
export type Discussion = {
  id: string;
  title: string;
  body: string;
  resolved: boolean;
  created_at: string;
  author_name: string;
  author_role: string;
  answer_count: number;
};
export type DiscussionAnswer = {
  id: string;
  body: string;
  is_instructor: boolean;
  created_at: string;
  author_name: string;
  author_role: string;
};
export type DiscussionDetail = { discussion: Discussion; answers: DiscussionAnswer[] };
export type Announcement = {
  id: string;
  title: string;
  body: string;
  created_at: string;
  author_name: string;
};
export type Assignment = {
  id: string;
  title: string;
  description: string;
  due_at: string | null;
  max_score: number;
  allow_file: boolean;
  created_at: string;
  submission_id?: string | null;
  submitted_at?: string | null;
  score?: number | null;
  feedback?: string | null;
  status?: string | null;
  content?: string | null;
  file_key?: string | null;
  file_url?: string | null;
};
export type Submission = {
  id: string;
  content: string | null;
  file_key: string | null;
  file_url?: string;
  submitted_at: string;
  score: number | null;
  feedback: string | null;
  status: string;
  graded_at: string | null;
  user_id: string;
  learner_name: string;
  email: string;
};
export type QuizSession = {
  session_id: string;
  expires_at: string | null;
  time_limit_minutes: number;
  server_now: string;
  questions: {
    id: string;
    prompt: string;
    options: string[];
    type: 'single' | 'multiple' | 'true_false';
    difficulty: string;
    topic: string;
  }[];
};
export type TranscriptCourse = {
  id: string;
  title: string;
  category: string;
  level: string;
  pass_score: number;
  created_at: string;
  total_lessons: number;
  completed_lessons: number;
  best_score: number | null;
  attempts: number;
  assignments: number;
  assignments_graded: number;
  assignment_average: number | null;
  certificate_status: string | null;
};
export type GradeRow = {
  id: string;
  name: string;
  email: string;
  created_at: string;
  total_lessons: number;
  completed_lessons: number;
  best_score: number | null;
  attempts: number;
  assignments: number;
  assignments_graded: number;
  assignment_average: number | null;
  certificate_status: string | null;
};
export type Coupon = {
  id: string;
  code: string;
  course_id: string | null;
  course_title: string | null;
  discount_type: 'percent' | 'fixed';
  discount_value: number;
  max_uses: number;
  used_count: number;
  starts_at: string | null;
  expires_at: string | null;
  active: boolean;
  created_at: string;
};
export type Revenue = {
  totals: { payments: number; tokens: number; discounts: number };
  courses: {
    id: string;
    title: string;
    instructor_name: string;
    payments: number;
    tokens: number;
    discounts: number;
    gross_tokens: number;
  }[];
  monthly: { month: string; payments: number; tokens: number }[];
};
export type Badge = {
  slug: string;
  name: string;
  description: string;
  earned: boolean;
  awarded_at?: string | null;
};
export type PublicInstructor = {
  instructor: {
    id: string;
    name: string;
    headline: string | null;
    bio: string | null;
    avatar_key: string | null;
    avatar_url?: string;
    public_slug: string | null;
  };
  courses: Course[];
  stats: { courses: number; students: number; certificates: number };
};
export type Portfolio = {
  user: {
    id: string;
    name: string;
    headline: string | null;
    bio: string | null;
    avatar_url?: string;
    public_slug: string;
  };
  certificates: {
    id: string;
    course_title: string;
    issued_at: string;
    status: string;
    token_id_hex: string;
    recipient_address: string | null;
    level: string;
    category: string;
  }[];
  badges: { badge_slug: string; awarded_at: string }[];
};
export type LoginSession = {
  id: string;
  user_agent: string | null;
  ip: string | null;
  created_at: string;
  last_seen: string;
  expires_at: string;
  is_current: boolean;
};
export type LoginEvent = {
  success: boolean;
  ip: string | null;
  user_agent: string | null;
  created_at: string;
};
export type Category = {
  name: string;
  description: string;
  position: number;
  course_count: number;
};

export type ScannerHealth = {
  status: {
    last_seen: string | null;
    last_block: number | null;
    last_error: string | null;
    age_seconds: number | null;
  } | null;
  cursor: { last_block: number; last_block_hash: string; updated_at: string } | null;
  events: number;
};
export type ChainEvent = {
  id: number;
  contract_address: string;
  event_name: string;
  block_number: number;
  block_hash: string;
  tx_hash: string;
  log_index: number;
  payload: Record<string, unknown>;
  created_at: string;
};

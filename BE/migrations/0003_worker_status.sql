CREATE TABLE worker_status (
 id integer PRIMARY KEY CHECK(id=1),
 issuer text,
 chain_id bigint,
 last_seen timestamptz,
 last_processed_at timestamptz,
 last_job_id uuid,
 last_error text
);
INSERT INTO worker_status(id) VALUES(1) ON CONFLICT DO NOTHING;

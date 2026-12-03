-- Read-only chain event indexer + realtime notifications.
CREATE TABLE chain_events (
  id bigserial PRIMARY KEY,
  contract_address text NOT NULL,
  event_name text NOT NULL,
  block_number bigint NOT NULL,
  block_hash text NOT NULL,
  tx_hash text NOT NULL,
  log_index integer NOT NULL,
  payload jsonb NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tx_hash, log_index)
);
CREATE INDEX chain_events_block ON chain_events(block_number, log_index);
CREATE INDEX chain_events_contract ON chain_events(contract_address, block_number);

CREATE TABLE chain_cursor (
  id integer PRIMARY KEY DEFAULT 1,
  contract_address text NOT NULL,
  last_block bigint NOT NULL DEFAULT 0,
  last_block_hash text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (id = 1)
);

CREATE TABLE scanner_status (
  id integer PRIMARY KEY DEFAULT 1,
  last_seen timestamptz,
  last_block bigint,
  last_error text,
  CHECK (id = 1)
);

CREATE OR REPLACE FUNCTION edubchain_notify_notification() RETURNS trigger AS $$
BEGIN
  PERFORM pg_notify(
    'edubchain_notifications',
    json_build_object(
      'user_id', NEW.user_id,
      'id', NEW.id,
      'kind', NEW.kind,
      'title', NEW.title,
      'body', NEW.body,
      'link', NEW.link,
      'created_at', NEW.created_at
    )::text
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS notifications_realtime ON notifications;
CREATE TRIGGER notifications_realtime
AFTER INSERT ON notifications
FOR EACH ROW EXECUTE FUNCTION edubchain_notify_notification();

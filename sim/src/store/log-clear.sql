-- Keep entry IDs, undo warnings and stop-rule metrics valid after log deletion.
CREATE TABLE cleared_log_tails (
  action_id TEXT PRIMARY KEY REFERENCES actions (action_id) ON DELETE CASCADE,
  n INTEGER NOT NULL,
  state_seq INTEGER NOT NULL,
  had_roll INTEGER NOT NULL CHECK (had_roll IN (0, 1))
) STRICT;

CREATE TABLE cleared_stop_rule_flags (
  entry_id TEXT PRIMARY KEY,
  action_id TEXT NOT NULL REFERENCES actions (action_id) ON DELETE CASCADE,
  n INTEGER NOT NULL,
  data TEXT NOT NULL
) STRICT;
CREATE INDEX cleared_stop_rule_flags_action ON cleared_stop_rule_flags (action_id, n);

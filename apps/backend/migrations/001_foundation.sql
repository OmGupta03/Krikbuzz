CREATE TABLE users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL CHECK (email = btrim(email) AND email <> ''),
  name text NOT NULL CHECK (btrim(name) <> ''),
  password_hash text NOT NULL CHECK (password_hash <> ''),
  role text NOT NULL DEFAULT 'fan' CHECK (role IN ('fan', 'admin')),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX users_email_idx ON users (lower(email));

CREATE TABLE teams (id text PRIMARY KEY, name text NOT NULL);
CREATE TABLE players (id text PRIMARY KEY, name text NOT NULL);
CREATE TABLE matches (
  id text PRIMARY KEY,
  home_team text NOT NULL REFERENCES teams,
  away_team text NOT NULL REFERENCES teams,
  source text NOT NULL,
  simulated boolean NOT NULL,
  status text NOT NULL CHECK (status IN ('upcoming','live','completed')),
  starts_at timestamptz,
  CHECK (home_team <> away_team)
);
CREATE INDEX matches_status_time_idx ON matches (status, starts_at, id);
CREATE TABLE match_players (
  match_id text NOT NULL REFERENCES matches,
  player_id text NOT NULL REFERENCES players,
  team_id text NOT NULL REFERENCES teams,
  PRIMARY KEY (match_id, player_id)
);
CREATE TABLE innings (
  match_id text NOT NULL REFERENCES matches,
  number integer NOT NULL CHECK (number > 0),
  batting_team text NOT NULL REFERENCES teams,
  completed boolean NOT NULL DEFAULT false,
  PRIMARY KEY (match_id, number)
);
CREATE TABLE match_state (
  match_id text PRIMARY KEY REFERENCES matches,
  last_seq integer NOT NULL DEFAULT 0 CHECK (last_seq >= 0),
  innings integer,
  runs integer NOT NULL DEFAULT 0 CHECK (runs >= 0),
  wickets integer NOT NULL DEFAULT 0 CHECK (wickets >= 0),
  legal_balls integer NOT NULL DEFAULT 0 CHECK (legal_balls >= 0),
  FOREIGN KEY (match_id, innings) REFERENCES innings
);
CREATE TABLE deliveries (
  match_id text NOT NULL,
  seq integer NOT NULL CHECK (seq > 0),
  source_key text NOT NULL CHECK (source_key <> ''),
  innings integer NOT NULL,
  facts jsonb NOT NULL CHECK (jsonb_typeof(facts) = 'object'),
  received_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (match_id, seq),
  UNIQUE (match_id, source_key),
  FOREIGN KEY (match_id, innings) REFERENCES innings
);
CREATE INDEX deliveries_innings_idx ON deliveries (match_id, innings, seq);

CREATE TABLE batting_stats (
  match_id text NOT NULL,
  innings integer NOT NULL,
  player_id text NOT NULL,
  runs integer NOT NULL DEFAULT 0 CHECK (runs >= 0),
  balls integer NOT NULL DEFAULT 0 CHECK (balls >= 0),
  fours integer NOT NULL DEFAULT 0 CHECK (fours >= 0),
  sixes integer NOT NULL DEFAULT 0 CHECK (sixes >= 0),
  PRIMARY KEY (match_id, innings, player_id),
  FOREIGN KEY (match_id, innings) REFERENCES innings,
  FOREIGN KEY (match_id, player_id) REFERENCES match_players
);
CREATE TABLE bowling_stats (
  match_id text NOT NULL,
  innings integer NOT NULL,
  player_id text NOT NULL,
  runs integer NOT NULL DEFAULT 0 CHECK (runs >= 0),
  legal_balls integer NOT NULL DEFAULT 0 CHECK (legal_balls >= 0),
  wickets integer NOT NULL DEFAULT 0 CHECK (wickets >= 0),
  PRIMARY KEY (match_id, innings, player_id),
  FOREIGN KEY (match_id, innings) REFERENCES innings,
  FOREIGN KEY (match_id, player_id) REFERENCES match_players
);

CREATE TABLE predictions (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES users,
  match_id text NOT NULL,
  innings integer NOT NULL,
  over_number integer NOT NULL CHECK (over_number >= 0),
  bucket text NOT NULL CHECK (bucket IN ('0-5','6-10','11+')),
  UNIQUE (match_id, innings, over_number, user_id),
  FOREIGN KEY (match_id, innings) REFERENCES innings
);
CREATE TABLE prediction_scores (
  prediction_id bigint PRIMARY KEY REFERENCES predictions,
  points smallint NOT NULL CHECK (points IN (0,3,10))
);
CREATE TABLE chat_messages (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  match_id text NOT NULL REFERENCES matches,
  user_id uuid NOT NULL REFERENCES users,
  body text NOT NULL CHECK (btrim(body) <> ''),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX chat_history_idx ON chat_messages (match_id, id);
CREATE TABLE commentary (
  match_id text NOT NULL,
  seq integer NOT NULL,
  body text NOT NULL,
  PRIMARY KEY (match_id, seq),
  FOREIGN KEY (match_id, seq) REFERENCES deliveries
);
CREATE TABLE innings_summaries (
  match_id text NOT NULL,
  innings integer NOT NULL,
  body text NOT NULL,
  highlights text[] NOT NULL CHECK (cardinality(highlights) = 3),
  PRIMARY KEY (match_id, innings),
  FOREIGN KEY (match_id, innings) REFERENCES innings
);
CREATE TABLE outbox_events (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  match_id text NOT NULL REFERENCES matches,
  kind text NOT NULL,
  delivery_seq integer,
  payload jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  published_at timestamptz,
  FOREIGN KEY (match_id, delivery_seq) REFERENCES deliveries,
  UNIQUE (match_id, delivery_seq, kind)
);
CREATE INDEX outbox_pending_idx ON outbox_events (id) WHERE published_at IS NULL;

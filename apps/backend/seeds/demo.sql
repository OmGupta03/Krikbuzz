-- Fictional fixture. The simulator changes the status when it starts.
INSERT INTO teams (id, name) VALUES
  ('demo-green', 'Green XI'), ('demo-gold', 'Gold XI') ON CONFLICT DO NOTHING;
INSERT INTO matches (id, home_team, away_team, source, simulated, status)
VALUES ('demo', 'demo-green', 'demo-gold', 'simulator', true, 'upcoming') ON CONFLICT DO NOTHING;
DO $$
BEGIN
  PERFORM 1 FROM matches
    WHERE id = 'demo' AND simulated AND source = 'simulator'
      AND home_team = 'demo-green' AND away_team = 'demo-gold'
    FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Demo seed conflicts with existing match identity';
  END IF;
END $$;
INSERT INTO innings (match_id, number, batting_team) VALUES ('demo', 1, 'demo-green') ON CONFLICT DO NOTHING;
INSERT INTO match_state (match_id) VALUES ('demo') ON CONFLICT DO NOTHING;

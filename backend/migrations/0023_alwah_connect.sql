-- Alwah Connect: a session room can carry its live media over the MoQ relay
-- instead of the WebRTC mesh. Existing rows keep the mesh until toggled.
ALTER TABLE online_sessions ADD COLUMN transport TEXT NOT NULL DEFAULT 'webrtc';
ALTER TABLE online_sessions ADD COLUMN moq_room TEXT;

CREATE INDEX IF NOT EXISTS idx_sessions_transport ON online_sessions(transport, is_active);

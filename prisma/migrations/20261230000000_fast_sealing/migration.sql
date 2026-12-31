-- Sealing reads and rewrites an event ballot by ballot, so the marks are indexed by ballot too.
CREATE INDEX ballot_selections_by_ballot ON ballot_selections (organization_id, event_id, ballot_id);

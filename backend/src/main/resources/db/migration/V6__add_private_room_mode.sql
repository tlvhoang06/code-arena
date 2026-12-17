-- Task #27 (FR-11 Turn-based Battle): game mode of a Private Room (api-contract 1.9 and 7.3.1).
-- V2 has no private_rooms.mode column. Existing rooms keep the only mode they could have: SOLO.
-- Version 6, not 3: V3-V5 were once used by the seed scripts (now repeatable R__ files), so a database
-- created back then may still list them as applied.

ALTER TABLE private_rooms ADD COLUMN mode VARCHAR(20) NOT NULL DEFAULT 'SOLO';

ALTER TABLE private_rooms
    ADD CONSTRAINT chk_private_rooms_mode CHECK (mode IN ('SOLO', 'TURN_BASED'));

-- Seed demo accounts for all 4 RBAC roles (CODER, SETTER, ORGANIZER, ADMIN) + 1 locked account.
-- Demo password for all seeded accounts: CodeArena123 (BCrypt cost 10).

INSERT INTO users (username, email, password_hash, display_name, role, elo_rating, rank_title, wins_count, losses_count, draws_count, is_locked, locked_reason)
SELECT 'coder_a', 'coder_a@codearena.dev', '$2a$10$FnjujvX7ncXNGeFM0NsDsOPANXTb5mjQBfkFeMtx8zz0hvT9vkPAC', 'Coder A', 'CODER', 1200, 'Newbie', 5, 3, 1, FALSE, NULL
WHERE NOT EXISTS (SELECT 1 FROM users WHERE username = 'coder_a');

INSERT INTO users (username, email, password_hash, display_name, role, elo_rating, rank_title, wins_count, losses_count, draws_count, is_locked, locked_reason)
SELECT 'coder_b', 'coder_b@codearena.dev', '$2a$10$FnjujvX7ncXNGeFM0NsDsOPANXTb5mjQBfkFeMtx8zz0hvT9vkPAC', 'Coder B', 'CODER', 1240, 'Apprentice', 8, 5, 2, FALSE, NULL
WHERE NOT EXISTS (SELECT 1 FROM users WHERE username = 'coder_b');

INSERT INTO users (username, email, password_hash, display_name, role, elo_rating, rank_title, wins_count, losses_count, draws_count, is_locked, locked_reason)
SELECT 'pro_coder', 'pro_coder@codearena.dev', '$2a$10$FnjujvX7ncXNGeFM0NsDsOPANXTb5mjQBfkFeMtx8zz0hvT9vkPAC', 'Pro Coder', 'CODER', 1850, 'Expert', 45, 10, 5, FALSE, NULL
WHERE NOT EXISTS (SELECT 1 FROM users WHERE username = 'pro_coder');

INSERT INTO users (username, email, password_hash, display_name, role, elo_rating, rank_title, wins_count, losses_count, draws_count, is_locked, locked_reason)
SELECT 'setter_1', 'setter_1@codearena.dev', '$2a$10$FnjujvX7ncXNGeFM0NsDsOPANXTb5mjQBfkFeMtx8zz0hvT9vkPAC', 'Problem Setter', 'SETTER', 1600, 'Specialist', 18, 6, 2, FALSE, NULL
WHERE NOT EXISTS (SELECT 1 FROM users WHERE username = 'setter_1');

INSERT INTO users (username, email, password_hash, display_name, role, elo_rating, rank_title, wins_count, losses_count, draws_count, is_locked, locked_reason)
SELECT 'organizer_1', 'organizer_1@codearena.dev', '$2a$10$FnjujvX7ncXNGeFM0NsDsOPANXTb5mjQBfkFeMtx8zz0hvT9vkPAC', 'Contest Organizer', 'ORGANIZER', 1450, 'Pupil', 10, 8, 1, FALSE, NULL
WHERE NOT EXISTS (SELECT 1 FROM users WHERE username = 'organizer_1');

INSERT INTO users (username, email, password_hash, display_name, role, elo_rating, rank_title, wins_count, losses_count, draws_count, is_locked, locked_reason)
SELECT 'admin_1', 'admin_1@codearena.dev', '$2a$10$FnjujvX7ncXNGeFM0NsDsOPANXTb5mjQBfkFeMtx8zz0hvT9vkPAC', 'System Admin', 'ADMIN', 1500, 'Specialist', 12, 4, 0, FALSE, NULL
WHERE NOT EXISTS (SELECT 1 FROM users WHERE username = 'admin_1');

INSERT INTO users (username, email, password_hash, display_name, role, elo_rating, rank_title, wins_count, losses_count, draws_count, is_locked, locked_reason)
SELECT 'locked_user', 'locked_user@codearena.dev', '$2a$10$FnjujvX7ncXNGeFM0NsDsOPANXTb5mjQBfkFeMtx8zz0hvT9vkPAC', 'Locked Account', 'CODER', 1100, 'Newbie', 1, 4, 0, TRUE, 'Vi phạm quy tắc thi đấu demo'
WHERE NOT EXISTS (SELECT 1 FROM users WHERE username = 'locked_user');


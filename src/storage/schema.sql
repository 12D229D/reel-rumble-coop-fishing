-- Schema declarativo SQLite para Reel Rumble — Pesca Cooperativa Caótica
-- Compatible con SQLite 3.45+ y Cloudflare D1

CREATE TABLE IF NOT EXISTS expedition_records (
    id TEXT PRIMARY KEY,
    session_date TEXT NOT NULL,
    game_mode TEXT NOT NULL, -- 'solo_bot', 'coop_local', 'coop_online'
    total_kg REAL NOT NULL DEFAULT 0.0,
    total_gold INTEGER NOT NULL DEFAULT 0,
    quota_target_kg REAL NOT NULL,
    quota_achieved INTEGER NOT NULL DEFAULT 0, -- 1=Sí, 0=No
    duration_seconds REAL NOT NULL,
    catches_count INTEGER NOT NULL DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS fish_catches (
    id TEXT PRIMARY KEY,
    expedition_id TEXT NOT NULL,
    species_id TEXT NOT NULL,
    species_name TEXT NOT NULL,
    tier TEXT NOT NULL,
    weight_kg REAL NOT NULL,
    value_gold INTEGER NOT NULL,
    caught_in_air INTEGER NOT NULL DEFAULT 0, -- 1 si fue atrapado en el aire durante un salto
    caught_by_player INTEGER NOT NULL DEFAULT 1, -- 1: Jugador 1, 2: Jugador 2 / Bot, 3: Red compartida
    timestamp TEXT NOT NULL,
    FOREIGN KEY(expedition_id) REFERENCES expedition_records(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS boat_upgrades (
    player_slot INTEGER NOT NULL,
    upgrade_id TEXT NOT NULL,
    level INTEGER NOT NULL DEFAULT 1,
    unlocked_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY(player_slot, upgrade_id)
);

CREATE TABLE IF NOT EXISTS bestiary_discoveries (
    species_id TEXT PRIMARY KEY,
    species_name TEXT NOT NULL,
    tier TEXT NOT NULL,
    first_caught_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    max_weight_recorded REAL NOT NULL DEFAULT 0.0,
    total_caught_count INTEGER NOT NULL DEFAULT 0
);

-- Índices de consulta de alto rendimiento
CREATE INDEX IF NOT EXISTS idx_catches_expedition ON fish_catches(expedition_id);
CREATE INDEX IF NOT EXISTS idx_catches_species ON fish_catches(species_id);
CREATE INDEX IF NOT EXISTS idx_records_date ON expedition_records(session_date);

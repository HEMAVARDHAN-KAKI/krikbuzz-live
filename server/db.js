import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { config } from './config.js';
import { hashPassword } from './auth.js';
import { scorePrediction } from './cricket.js';

export function createDb(customPath) {
  const dbPath = customPath ?? config.dbPath;
  if (dbPath !== ':memory:') {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }

  const sql = new DatabaseSync(dbPath);
  sql.exec('PRAGMA journal_mode = WAL;');
  sql.exec('PRAGMA foreign_keys = ON;');
  sql.exec('PRAGMA busy_timeout = 5000;');

  sql.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      name TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'fan' CHECK (role IN ('fan', 'admin')),
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS matches (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      team_a TEXT NOT NULL,
      team_a_name TEXT NOT NULL,
      team_b TEXT NOT NULL,
      team_b_name TEXT NOT NULL,
      venue TEXT NOT NULL DEFAULT 'Wankhede Stadium, Mumbai',
      format TEXT NOT NULL DEFAULT 'T5 Blitz',
      overs_limit INTEGER NOT NULL DEFAULT 5,
      status TEXT NOT NULL DEFAULT 'live',
      cycle INTEGER NOT NULL DEFAULT 1,
      cycle_start_seq INTEGER NOT NULL DEFAULT 0,
      is_demo INTEGER NOT NULL DEFAULT 0,
      category TEXT NOT NULL DEFAULT 'men' CHECK (category IN ('men', 'women')),
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS balls (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      match_id TEXT NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
      seq INTEGER NOT NULL,
      cycle INTEGER NOT NULL DEFAULT 1,
      innings INTEGER NOT NULL CHECK (innings IN (1, 2)),
      over INTEGER NOT NULL,
      ball_in_over INTEGER NOT NULL,
      batter TEXT NOT NULL,
      bowler TEXT NOT NULL,
      runs INTEGER NOT NULL DEFAULT 0,
      extras INTEGER NOT NULL DEFAULT 0,
      extra_type TEXT,
      total_runs INTEGER NOT NULL DEFAULT 0,
      is_legal INTEGER NOT NULL DEFAULT 1,
      is_wicket INTEGER NOT NULL DEFAULT 0,
      wicket_type TEXT,
      commentary TEXT,
      commentary_source TEXT,
      created_at TEXT NOT NULL,
      UNIQUE(match_id, seq)
    );
    CREATE INDEX IF NOT EXISTS idx_balls_match_seq ON balls(match_id, seq);
    CREATE INDEX IF NOT EXISTS idx_balls_match_cycle_seq ON balls(match_id, cycle, seq);

    CREATE TABLE IF NOT EXISTS predictions (
      id TEXT PRIMARY KEY,
      match_id TEXT NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
      cycle INTEGER NOT NULL DEFAULT 1,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      innings INTEGER NOT NULL CHECK (innings IN (1, 2)),
      over INTEGER NOT NULL,
      bucket TEXT NOT NULL CHECK (bucket IN ('0-5', '6-10', '11+')),
      actual_runs INTEGER,
      actual_bucket TEXT,
      points INTEGER,
      outcome TEXT,
      scored INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      scored_at TEXT,
      UNIQUE(match_id, cycle, user_id, innings, over)
    );
    CREATE INDEX IF NOT EXISTS idx_predictions_match_lookup ON predictions(match_id, cycle, innings, over);

    CREATE TABLE IF NOT EXISTS chat_messages (
      id TEXT PRIMARY KEY,
      match_id TEXT NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      user_name TEXT NOT NULL,
      user_role TEXT NOT NULL,
      text TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_chat_match_time ON chat_messages(match_id, created_at);

    CREATE TABLE IF NOT EXISTS innings_summaries (
      id TEXT PRIMARY KEY,
      match_id TEXT NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
      cycle INTEGER NOT NULL DEFAULT 1,
      innings INTEGER NOT NULL CHECK (innings IN (1, 2)),
      summary TEXT NOT NULL,
      highlights_json TEXT NOT NULL,
      provider TEXT NOT NULL,
      created_at TEXT NOT NULL,
      UNIQUE(match_id, cycle, innings)
    );

    CREATE TABLE IF NOT EXISTS push_subscriptions (
      endpoint TEXT PRIMARY KEY,
      user_id TEXT,
      match_id TEXT,
      keys_json TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS app_meta (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
  `);

  // Idempotent migration for existing databases created before `category` existed
  const matchCols = sql.prepare('PRAGMA table_info(matches)').all();
  if (!matchCols.some((c) => c.name === 'category')) {
    sql.exec("ALTER TABLE matches ADD COLUMN category TEXT NOT NULL DEFAULT 'men';");
  }

  function seed() {
    const now = new Date().toISOString();
    const existingAdmin = sql.prepare('SELECT id FROM users WHERE email = ?').get(config.adminEmail);
    if (!existingAdmin) {
      sql.prepare(
        'INSERT INTO users (id, email, password_hash, name, role, created_at) VALUES (?, ?, ?, ?, ?, ?)'
      ).run(crypto.randomUUID(), config.adminEmail, hashPassword(config.adminPassword), config.adminName, 'admin', now);
    }

    const demoMatch = sql.prepare('SELECT id FROM matches WHERE id = ?').get(config.demoMatchId);
    if (!demoMatch) {
      sql.prepare(
        `INSERT INTO matches (id, title, team_a, team_a_name, team_b, team_b_name, venue, format, overs_limit, status, cycle, cycle_start_seq, is_demo, category, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'live', 1, 0, 1, 'men', ?, ?)`
      ).run(
        config.demoMatchId,
        'IND vs AUS · Live T5 Blitz',
        'IND',
        'India',
        'AUS',
        'Australia',
        'Wankhede Stadium, Mumbai',
        'T5 Blitz (Demo)',
        5,
        now,
        now
      );
    }

    const secondMatch = sql.prepare('SELECT id FROM matches WHERE id = ?').get('mumbai-chennai');
    if (!secondMatch) {
      sql.prepare(
        `INSERT INTO matches (id, title, team_a, team_a_name, team_b, team_b_name, venue, format, overs_limit, status, cycle, cycle_start_seq, is_demo, category, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'live', 1, 0, 0, 'men', ?, ?)`
      ).run(
        'mumbai-chennai',
        'MI vs CSK · Rivalry Classic',
        'MI',
        'Mumbai',
        'CSK',
        'Chennai',
        'M. A. Chidambaram Stadium, Chennai',
        'T6 Showcase',
        6,
        now,
        now
      );
    }

    const womenLiveMatch = sql.prepare('SELECT id FROM matches WHERE id = ?').get('ind-w-aus-w');
    if (!womenLiveMatch) {
      sql.prepare(
        `INSERT INTO matches (id, title, team_a, team_a_name, team_b, team_b_name, venue, format, overs_limit, status, cycle, cycle_start_seq, is_demo, category, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'live', 1, 0, 1, 'women', ?, ?)`
      ).run(
        'ind-w-aus-w',
        'IND-W vs AUS-W · Live T5 Blitz',
        'IND-W',
        'India Women',
        'AUS-W',
        'Australia Women',
        'DY Patil Stadium, Navi Mumbai',
        "Women's T5 Live",
        5,
        now,
        now
      );
    }

    const womenClassicMatch = sql.prepare('SELECT id FROM matches WHERE id = ?').get('mi-w-rcb-w');
    if (!womenClassicMatch) {
      sql.prepare(
        `INSERT INTO matches (id, title, team_a, team_a_name, team_b, team_b_name, venue, format, overs_limit, status, cycle, cycle_start_seq, is_demo, category, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'live', 1, 0, 0, 'women', ?, ?)`
      ).run(
        'mi-w-rcb-w',
        'MI-W vs RCB-W · WPL Classic',
        'MI-W',
        'Mumbai Women',
        'RCB-W',
        'Bengaluru Women',
        'M. Chinnaswamy Stadium, Bengaluru',
        'WPL T6 Showcase',
        6,
        now,
        now
      );
    }
  }

  seed();

  // ---- Row mappers ----
  const mapBall = (row) => {
    if (!row) return null;
    return {
      id: row.id,
      matchId: row.match_id,
      seq: row.seq,
      cycle: row.cycle,
      innings: row.innings,
      over: row.over,
      ballInOver: row.ball_in_over,
      batter: row.batter,
      bowler: row.bowler,
      runs: row.runs,
      extras: row.extras,
      extraType: row.extra_type,
      totalRuns: row.total_runs,
      isLegal: Boolean(row.is_legal),
      isWicket: Boolean(row.is_wicket),
      wicketType: row.wicket_type,
      commentary: row.commentary,
      commentarySource: row.commentary_source,
      timestamp: row.created_at,
    };
  };

  const mapChat = (row) => ({
    id: row.id,
    matchId: row.match_id,
    userId: row.user_id,
    userName: row.user_name,
    userRole: row.user_role,
    text: row.text,
    timestamp: row.created_at,
  });

  const mapPrediction = (row) => ({
    id: row.id,
    matchId: row.match_id,
    cycle: row.cycle,
    userId: row.user_id,
    innings: row.innings,
    over: row.over,
    bucket: row.bucket,
    actualRuns: row.actual_runs,
    actualBucket: row.actual_bucket,
    points: row.points,
    outcome: row.outcome,
    scored: Boolean(row.scored),
    createdAt: row.created_at,
    scoredAt: row.scored_at,
  });

  const mapSummary = (row) => ({
    id: row.id,
    matchId: row.match_id,
    cycle: row.cycle,
    innings: row.innings,
    summary: row.summary,
    highlights: JSON.parse(row.highlights_json || '[]'),
    provider: row.provider,
    createdAt: row.created_at,
  });

  // ---- Users ----
  function createUser({ email, passwordHash, name, role = 'fan' }) {
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const normalizedEmail = String(email).trim().toLowerCase();
    // Enforce server-side role allowlist
    const safeRole = role === 'admin' ? 'admin' : 'fan';
    sql.prepare(
      'INSERT INTO users (id, email, password_hash, name, role, created_at) VALUES (?, ?, ?, ?, ?, ?)'
    ).run(id, normalizedEmail, passwordHash, String(name).trim(), safeRole, now);
    return getUserById(id);
  }

  function getUserByEmail(email) {
    return sql.prepare('SELECT * FROM users WHERE email = ?').get(String(email).trim().toLowerCase()) || null;
  }

  function getUserById(id) {
    return sql.prepare('SELECT * FROM users WHERE id = ?').get(id) || null;
  }

  // ---- Matches & Balls ----
  function listMatches(category) {
    if (category === 'men' || category === 'women') {
      return sql
        .prepare('SELECT * FROM matches WHERE category = ? ORDER BY is_demo DESC, created_at ASC')
        .all(category);
    }
    return sql.prepare('SELECT * FROM matches ORDER BY category ASC, is_demo DESC, created_at ASC').all();
  }

  function getMatch(matchId) {
    return sql.prepare('SELECT * FROM matches WHERE id = ?').get(matchId) || null;
  }

  function getLastSeq(matchId) {
    const row = sql.prepare('SELECT COALESCE(MAX(seq), 0) AS max_seq FROM balls WHERE match_id = ?').get(matchId);
    return Number(row?.max_seq || 0);
  }

  function getBallsForCurrentCycle(matchId) {
    const match = getMatch(matchId);
    if (!match) return [];
    const rows = sql
      .prepare('SELECT * FROM balls WHERE match_id = ? AND cycle = ? ORDER BY seq ASC')
      .all(matchId, match.cycle);
    return rows.map(mapBall);
  }

  function getBallsSince(matchId, sinceSeq = 0, limit = 5000) {
    const safeSince = Number.isFinite(Number(sinceSeq)) ? Math.max(0, Math.floor(Number(sinceSeq))) : 0;
    const rows = sql
      .prepare('SELECT * FROM balls WHERE match_id = ? AND seq > ? ORDER BY seq ASC LIMIT ?')
      .all(matchId, safeSince, limit);
    return rows.map(mapBall);
  }

  function insertBall(matchId, ballData) {
    const now = new Date().toISOString();
    sql.exec('BEGIN IMMEDIATE');
    try {
      const match = sql.prepare('SELECT * FROM matches WHERE id = ?').get(matchId);
      if (!match) {
        sql.exec('ROLLBACK');
        throw new Error(`Match not found: ${matchId}`);
      }
      const seqRow = sql.prepare('SELECT COALESCE(MAX(seq), 0) AS max_seq FROM balls WHERE match_id = ?').get(matchId);
      const nextSeq = Number(seqRow?.max_seq || 0) + 1;

      sql.prepare(
        `INSERT INTO balls (
          match_id, seq, cycle, innings, over, ball_in_over,
          batter, bowler, runs, extras, extra_type, total_runs,
          is_legal, is_wicket, wicket_type, commentary, commentary_source, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        matchId,
        nextSeq,
        match.cycle,
        ballData.innings,
        ballData.over,
        ballData.ballInOver,
        ballData.batter,
        ballData.bowler,
        ballData.runs ?? 0,
        ballData.extras ?? 0,
        ballData.extraType ?? null,
        ballData.totalRuns ?? 0,
        ballData.isLegal ? 1 : 0,
        ballData.isWicket ? 1 : 0,
        ballData.wicketType ?? null,
        ballData.commentary ?? null,
        ballData.commentarySource ?? null,
        now
      );

      sql.prepare('UPDATE matches SET updated_at = ? WHERE id = ?').run(now, matchId);
      const row = sql.prepare('SELECT * FROM balls WHERE match_id = ? AND seq = ?').get(matchId, nextSeq);
      sql.exec('COMMIT');
      return mapBall(row);
    } catch (err) {
      try {
        sql.exec('ROLLBACK');
      } catch {
        // ignore rollback error
      }
      throw err;
    }
  }

  function updateBallCommentary(matchId, seq, commentary, source = 'deterministic') {
    sql.prepare(
      'UPDATE balls SET commentary = ?, commentary_source = ? WHERE match_id = ? AND seq = ?'
    ).run(commentary, source, matchId, seq);
    const row = sql.prepare('SELECT * FROM balls WHERE match_id = ? AND seq = ?').get(matchId, seq);
    return mapBall(row);
  }

  /**
   * Advance match to a fresh cycle while keeping `seq` strictly monotonic!
   * This ensures reconnecting clients never see duplicate or decreasing sequence numbers.
   */
  function startNextCycle(matchId) {
    const now = new Date().toISOString();
    sql.exec('BEGIN IMMEDIATE');
    try {
      const match = sql.prepare('SELECT * FROM matches WHERE id = ?').get(matchId);
      if (!match) {
        sql.exec('ROLLBACK');
        throw new Error(`Match not found: ${matchId}`);
      }
      const maxSeq = Number(
        sql.prepare('SELECT COALESCE(MAX(seq), 0) AS max_seq FROM balls WHERE match_id = ?').get(matchId)?.max_seq || 0
      );
      const newCycle = match.cycle + 1;
      sql.prepare(
        `UPDATE matches SET cycle = ?, cycle_start_seq = ?, status = 'live', updated_at = ? WHERE id = ?`
      ).run(newCycle, maxSeq, now, matchId);
      sql.exec('COMMIT');
      return getMatch(matchId);
    } catch (err) {
      try {
        sql.exec('ROLLBACK');
      } catch {
        // ignore
      }
      throw err;
    }
  }

  // ---- Predictions & Leaderboard ----
  function createPrediction({ matchId, cycle, userId, innings, over, bucket }) {
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    sql.prepare(
      `INSERT INTO predictions (id, match_id, cycle, user_id, innings, over, bucket, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(id, matchId, cycle, userId, innings, over, bucket, now);
    const row = sql.prepare('SELECT * FROM predictions WHERE id = ?').get(id);
    return mapPrediction(row);
  }

  function getUserPredictions(matchId, userId, cycle) {
    const rows =
      cycle !== undefined
        ? sql
            .prepare(
              'SELECT * FROM predictions WHERE match_id = ? AND user_id = ? AND cycle = ? ORDER BY innings DESC, over DESC'
            )
            .all(matchId, userId, cycle)
        : sql
            .prepare(
              'SELECT * FROM predictions WHERE match_id = ? AND user_id = ? ORDER BY cycle DESC, innings DESC, over DESC'
            )
            .all(matchId, userId);
    return rows.map(mapPrediction);
  }

  function scoreOverPredictions(matchId, cycle, innings, over, actualRuns) {
    const now = new Date().toISOString();
    const pending = sql
      .prepare(
        `SELECT * FROM predictions
         WHERE match_id = ? AND cycle = ? AND innings = ? AND over = ? AND scored = 0`
      )
      .all(matchId, cycle, innings, over);

    if (pending.length === 0) return [];

    const scoredResults = [];
    const updateStmt = sql.prepare(
      `UPDATE predictions
       SET actual_runs = ?, actual_bucket = ?, points = ?, outcome = ?, scored = 1, scored_at = ?
       WHERE id = ?`
    );

    sql.exec('BEGIN IMMEDIATE');
    try {
      for (const pred of pending) {
        const result = scorePrediction(pred.bucket, actualRuns);
        updateStmt.run(actualRuns, result.actualBucket, result.points, result.outcome, now, pred.id);
        scoredResults.push({
          ...mapPrediction(pred),
          actualRuns,
          actualBucket: result.actualBucket,
          points: result.points,
          outcome: result.outcome,
          scored: true,
          scoredAt: now,
        });
      }
      sql.exec('COMMIT');
    } catch (err) {
      try {
        sql.exec('ROLLBACK');
      } catch {
        // ignore
      }
      throw err;
    }
    return scoredResults;
  }

  function getLeaderboard(matchId, limit = 50) {
    // Aggregate across all cycles for this match so fans keep their earned points
    const rows = sql
      .prepare(
        `SELECT
           u.id AS user_id,
           u.name AS name,
           COALESCE(SUM(CASE WHEN p.scored = 1 THEN p.points ELSE 0 END), 0) AS points,
           SUM(CASE WHEN p.outcome = 'exact' THEN 1 ELSE 0 END) AS exact_hits,
           SUM(CASE WHEN p.outcome = 'close' THEN 1 ELSE 0 END) AS close_hits,
           COUNT(p.id) AS total_predictions,
           SUM(CASE WHEN p.scored = 1 THEN 1 ELSE 0 END) AS scored_predictions
         FROM predictions p
         JOIN users u ON u.id = p.user_id
         WHERE p.match_id = ?
         GROUP BY u.id, u.name
         ORDER BY points DESC, exact_hits DESC, close_hits DESC, u.name ASC
         LIMIT ?`
      )
      .all(matchId, limit);

    return rows.map((row, idx) => ({
      rank: idx + 1,
      userId: row.user_id,
      name: row.name,
      points: Number(row.points || 0),
      exactHits: Number(row.exact_hits || 0),
      closeHits: Number(row.close_hits || 0),
      totalPredictions: Number(row.total_predictions || 0),
      scoredPredictions: Number(row.scored_predictions || 0),
    }));
  }

  // ---- Chat ----
  function insertChatMessage({ matchId, userId, userName, userRole, text }) {
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    sql.prepare(
      `INSERT INTO chat_messages (id, match_id, user_id, user_name, user_role, text, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).run(id, matchId, userId, userName, userRole, text, now);
    const row = sql.prepare('SELECT * FROM chat_messages WHERE id = ?').get(id);
    return mapChat(row);
  }

  function getRecentChatMessages(matchId, limit = 50) {
    const rows = sql
      .prepare('SELECT * FROM chat_messages WHERE match_id = ? ORDER BY created_at DESC LIMIT ?')
      .all(matchId, limit);
    return rows.reverse().map(mapChat);
  }

  // ---- Innings Summaries (G2) ----
  function saveInningsSummary({ matchId, cycle, innings, summary, highlights, provider }) {
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    sql.prepare(
      `INSERT INTO innings_summaries (id, match_id, cycle, innings, summary, highlights_json, provider, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(match_id, cycle, innings) DO UPDATE SET
         summary = excluded.summary,
         highlights_json = excluded.highlights_json,
         provider = excluded.provider,
         created_at = excluded.created_at`
    ).run(id, matchId, cycle, innings, summary, JSON.stringify(highlights || []), provider || 'deterministic', now);
    const row = sql
      .prepare('SELECT * FROM innings_summaries WHERE match_id = ? AND cycle = ? AND innings = ?')
      .get(matchId, cycle, innings);
    return mapSummary(row);
  }

  function getInningsSummaries(matchId, cycle) {
    const rows =
      cycle !== undefined
        ? sql
            .prepare('SELECT * FROM innings_summaries WHERE match_id = ? AND cycle = ? ORDER BY innings ASC')
            .all(matchId, cycle)
        : sql
            .prepare('SELECT * FROM innings_summaries WHERE match_id = ? ORDER BY cycle DESC, innings ASC LIMIT 10')
            .all(matchId);
    return rows.map(mapSummary);
  }

  // ---- App metadata (e.g. generated VAPID keys) ----
  function getMeta(key) {
    const row = sql.prepare('SELECT value FROM app_meta WHERE key = ?').get(key);
    return row ? row.value : null;
  }

  function setMeta(key, value) {
    const now = new Date().toISOString();
    sql.prepare(
      `INSERT INTO app_meta (key, value, updated_at)
       VALUES (?, ?, ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`
    ).run(key, String(value), now);
  }

  // ---- Push subscriptions (Bonus) ----
  function savePushSubscription({ endpoint, userId, matchId, keys }) {
    const now = new Date().toISOString();
    sql.prepare(
      `INSERT INTO push_subscriptions (endpoint, user_id, match_id, keys_json, created_at)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(endpoint) DO UPDATE SET
         user_id = excluded.user_id,
         match_id = excluded.match_id,
         keys_json = excluded.keys_json`
    ).run(endpoint, userId || null, matchId || null, JSON.stringify(keys || {}), now);
  }

  function getPushSubscriptionsForMatch(matchId) {
    return sql
      .prepare('SELECT endpoint, user_id, match_id, keys_json FROM push_subscriptions WHERE match_id = ? OR match_id = ? OR match_id IS NULL')
      .all(matchId, 'all');
  }

  function deletePushSubscription(endpoint) {
    sql.prepare('DELETE FROM push_subscriptions WHERE endpoint = ?').run(endpoint);
  }

  function countPushSubscriptions() {
    const row = sql.prepare('SELECT COUNT(*) AS cnt FROM push_subscriptions WHERE endpoint LIKE ?').get('https://%');
    return Number(row?.cnt || 0);
  }

  function close() {
    sql.close();
  }

  return {
    sql,
    dbPath,
    createUser,
    getUserByEmail,
    getUserById,
    listMatches,
    getMatch,
    getLastSeq,
    getBallsForCurrentCycle,
    getBallsSince,
    insertBall,
    updateBallCommentary,
    startNextCycle,
    createPrediction,
    getUserPredictions,
    scoreOverPredictions,
    getLeaderboard,
    insertChatMessage,
    getRecentChatMessages,
    saveInningsSummary,
    getInningsSummaries,
    getMeta,
    setMeta,
    savePushSubscription,
    getPushSubscriptionsForMatch,
    deletePushSubscription,
    countPushSubscriptions,
    close,
  };
}

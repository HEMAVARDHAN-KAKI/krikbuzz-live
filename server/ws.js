import { WebSocketServer, WebSocket } from 'ws';
import { computeMatchState } from './cricket.js';
import { config } from './config.js';

/**
 * WebSocket hub at /ws?matchId=<id>&since=<seq>
 *
 * Replay-before-live guarantee (M3):
 * 1. New client starts in state = 'REPLAYING' with a per-client liveBuffer = [].
 * 2. Live events arriving while replay runs are queued into liveBuffer instead of sent immediately.
 * 3. Every stored ball with seq > since is queried from SQLite ORDER BY seq ASC and sent in order.
 * 4. liveBuffer is drained, sending only balls with seq > client.lastSentSeq (no gaps, no duplicates).
 * 5. Client transitions to state = 'LIVE', where every broadcast strictly checks seq > lastSentSeq.
 */
export function createWsHub({ server, db, bus }) {
  const wss = new WebSocketServer({ server, path: '/ws', perMessageDeflate: false });
  const rooms = new Map(); // matchId -> Set<client>
  const roomUnsubs = new Map(); // matchId -> unsubscribe fn

  let totalConnected = 0;

  function ensureRoomSubscription(matchId) {
    if (rooms.has(matchId)) return;
    rooms.set(matchId, new Set());
    const unsub = bus.subscribe(matchId, (event) => {
      broadcastToRoom(matchId, event);
    });
    roomUnsubs.set(matchId, unsub);
  }

  function cleanupRoomIfEmpty(matchId) {
    const set = rooms.get(matchId);
    if (!set || set.size > 0) return;
    const unsub = roomUnsubs.get(matchId);
    if (unsub) unsub();
    roomUnsubs.delete(matchId);
    rooms.delete(matchId);
  }

  function safeSend(ws, obj) {
    if (ws.readyState !== WebSocket.OPEN) return false;
    try {
      ws.send(JSON.stringify(obj));
      return true;
    } catch {
      return false;
    }
  }

  function sendBallToClient(client, ballMsg) {
    const seq = Number(ballMsg.seq);
    if (!Number.isInteger(seq) || seq <= client.lastSentSeq) return;
    if (safeSend(client.ws, ballMsg)) {
      client.lastSentSeq = seq;
    }
  }

  function broadcastToRoom(matchId, event) {
    const set = rooms.get(matchId);
    if (!set || set.size === 0) return;

    for (const client of set) {
      if (client.ws.readyState !== WebSocket.OPEN) continue;

      if (client.state === 'REPLAYING') {
        client.liveBuffer.push(event);
        continue;
      }

      if (event.type === 'ball') {
        sendBallToClient(client, event);
      } else {
        safeSend(client.ws, event);
      }
    }
  }

  wss.on('connection', (ws, req) => {
    const url = new URL(req.url || '/ws', 'http://localhost');
    const matchId = (url.searchParams.get('matchId') || config.demoMatchId).trim();
    const rawSince = url.searchParams.get('since');
    const since =
      rawSince !== null && rawSince !== '' && Number.isFinite(Number(rawSince))
        ? Math.max(0, Math.floor(Number(rawSince)))
        : 0;

    const match = db.getMatch(matchId);
    if (!match) {
      safeSend(ws, { type: 'error', error: `Match '${matchId}' not found` });
      ws.close(4004, 'Match not found');
      return;
    }

    const client = {
      ws,
      matchId,
      state: 'REPLAYING',
      lastSentSeq: since,
      liveBuffer: [],
      isAlive: true,
    };

    ensureRoomSubscription(matchId);
    rooms.get(matchId).add(client);
    totalConnected += 1;

    // Step 1: Replay all missed balls strictly after `since` in ascending seq order
    try {
      const missedBalls = db.getBallsSince(matchId, since);
      const cycleBalls = db.getBallsForCurrentCycle(matchId);
      const { scorecard } = computeMatchState(match, cycleBalls);

      for (const ball of missedBalls) {
        sendBallToClient(client, {
          type: 'ball',
          matchId,
          ...ball,
        });
      }

      // Step 2: Drain any live events buffered during replay, preserving seq order & deduplicating
      if (client.liveBuffer.length > 0) {
        const queuedBalls = [];
        const queuedOther = [];
        for (const ev of client.liveBuffer) {
          if (ev.type === 'ball') queuedBalls.push(ev);
          else queuedOther.push(ev);
        }
        queuedBalls.sort((a, b) => a.seq - b.seq);
        for (const bEv of queuedBalls) {
          sendBallToClient(client, bEv);
        }
        for (const oEv of queuedOther) {
          safeSend(ws, oEv);
        }
        client.liveBuffer = [];
      }

      // Step 3: Transition to LIVE
      client.state = 'LIVE';

      // Send current authoritative snapshot so UI renders immediately even before next delivery
      safeSend(ws, {
        type: 'snapshot',
        matchId,
        instanceId: config.instanceId,
        lastSeq: client.lastSentSeq,
        scorecard,
        summaries: db.getInningsSummaries(matchId, match.cycle),
      });
    } catch (err) {
      console.error('[ws:replay]', err);
      client.state = 'LIVE';
      safeSend(ws, { type: 'error', error: 'Failed to replay match history' });
    }

    ws.on('pong', () => {
      client.isAlive = true;
    });

    ws.on('message', (data) => {
      // Lightweight client ping/sync support
      try {
        const msg = JSON.parse(String(data));
        if (msg.type === 'ping') {
          safeSend(ws, { type: 'pong', ts: Date.now() });
        }
      } catch {
        // ignore malformed frames
      }
    });

    ws.on('close', () => {
      const set = rooms.get(matchId);
      if (set) {
        set.delete(client);
      }
      totalConnected = Math.max(0, totalConnected - 1);
      cleanupRoomIfEmpty(matchId);
    });

    ws.on('error', () => {
      // close handler cleans up
    });
  });

  // Heartbeat to prune dead mobile connections cleanly
  const heartbeatInterval = setInterval(() => {
    for (const set of rooms.values()) {
      for (const client of set) {
        if (!client.isAlive) {
          client.ws.terminate();
          continue;
        }
        client.isAlive = false;
        try {
          client.ws.ping();
        } catch {
          // ignore
        }
      }
    }
  }, 30_000);
  heartbeatInterval.unref?.();

  function getStats() {
    const byMatch = {};
    for (const [matchId, set] of rooms.entries()) {
      byMatch[matchId] = set.size;
    }
    return {
      totalClients: totalConnected,
      rooms: byMatch,
      busMode: bus.mode,
      instanceId: config.instanceId,
    };
  }

  function close() {
    clearInterval(heartbeatInterval);
    for (const unsub of roomUnsubs.values()) unsub();
    roomUnsubs.clear();
    rooms.clear();
    wss.close();
  }

  return { wss, getStats, close };
}

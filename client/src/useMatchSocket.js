import { useEffect, useRef, useState } from 'react';
import { api, saveOfflineSnapshot, loadOfflineSnapshot } from './api.js';

/**
 * Reconnecting WebSocket hook with exact seq replay tracking (M3).
 *
 * Keeps `lastSeqRef` across disconnects and reconnects via:
 *   /ws?matchId=<id>&since=<lastSeq>
 * Every incoming ball is deduplicated strictly by `seq > seen`, sorted, and merged seamlessly.
 */
export function useMatchSocket(matchId, { onWicketAlert } = {}) {
  const [status, setStatus] = useState('connecting'); // connecting | live | reconnecting | offline
  const [scorecard, setScorecard] = useState(null);
  const [balls, setBalls] = useState([]);
  const [chatMessages, setChatMessages] = useState([]);
  const [leaderboard, setLeaderboard] = useState([]);
  const [summaries, setSummaries] = useState([]);
  const [latencyMs, setLatencyMs] = useState(null);
  const [lastSeq, setLastSeq] = useState(0);
  const [replayedCount, setReplayedCount] = useState(0);
  const [isOfflineData, setIsOfflineData] = useState(false);

  const lastSeqRef = useRef(0);
  const seenSeqsRef = useRef(new Set());
  const onWicketRef = useRef(onWicketAlert);
  onWicketRef.current = onWicketAlert;

  useEffect(() => {
    if (!matchId) return undefined;

    let cancelled = false;
    let ws = null;
    let retryTimer = null;
    let retryAttempt = 0;

    // Reset state for new match
    lastSeqRef.current = 0;
    seenSeqsRef.current = new Set();
    setBalls([]);
    setChatMessages([]);
    setLeaderboard([]);
    setSummaries([]);
    setReplayedCount(0);
    setLatencyMs(null);
    setLastSeq(0);

    // Load cached offline scorecard immediately while connecting
    const cached = loadOfflineSnapshot(matchId);
    if (cached?.scorecard) {
      setScorecard(cached.scorecard);
      setIsOfflineData(true);
    } else {
      setScorecard(null);
      setIsOfflineData(false);
    }

    // Bootstrap chat & leaderboard over HTTP
    Promise.allSettled([api.getChat(matchId), api.getLeaderboard(matchId), api.getMatch(matchId)]).then(
      ([chatRes, lbRes, matchRes]) => {
        if (cancelled) return;
        if (chatRes.status === 'fulfilled') setChatMessages(chatRes.value.messages || []);
        if (lbRes.status === 'fulfilled') setLeaderboard(lbRes.value.leaderboard || []);
        if (matchRes.status === 'fulfilled') {
          if (matchRes.value.summaries) setSummaries(matchRes.value.summaries);
          if (matchRes.value.match?.scorecard) {
            setScorecard(matchRes.value.match.scorecard);
            saveOfflineSnapshot(matchId, matchRes.value.match.scorecard);
            setIsOfflineData(false);
          }
        }
      }
    );

    const connect = () => {
      if (cancelled) return;
      if (!navigator.onLine) {
        setStatus('offline');
        setIsOfflineData(true);
        return;
      }

      setStatus(retryAttempt === 0 ? 'connecting' : 'reconnecting');
      const proto = window.location.protocol === 'https:' ? 'wss' : 'ws';
      const url = `${proto}://${window.location.host}/ws?matchId=${encodeURIComponent(matchId)}&since=${lastSeqRef.current}`;

      try {
        ws = new WebSocket(url);
      } catch {
        scheduleReconnect();
        return;
      }

      ws.onopen = () => {
        if (cancelled) return;
        const wasReconnect = retryAttempt > 0;
        retryAttempt = 0;
        setStatus('live');
        setIsOfflineData(false);
        if (wasReconnect) {
          setReplayedCount(0);
        }
      };

      ws.onmessage = (event) => {
        if (cancelled) return;
        let msg;
        try {
          msg = JSON.parse(event.data);
        } catch {
          return;
        }

        if (msg.type === 'ball') {
          const seq = Number(msg.seq);
          if (msg.serverSentAt) {
            const delta = Math.max(0, Date.now() - msg.serverSentAt);
            if (delta < 10_000) setLatencyMs(delta);
          }

          if (!seenSeqsRef.current.has(seq)) {
            seenSeqsRef.current.add(seq);
            lastSeqRef.current = Math.max(lastSeqRef.current, seq);
            setLastSeq(lastSeqRef.current);
            setBalls((prev) => {
              const next = [...prev, msg];
              // Maintain strict ascending seq order, keep latest 120 in UI list
              next.sort((a, b) => a.seq - b.seq);
              return next.slice(-120);
            });
          }

          if (msg.scorecard) {
            setScorecard(msg.scorecard);
            saveOfflineSnapshot(matchId, msg.scorecard);
            setIsOfflineData(false);
          }
          return;
        }

        if (msg.type === 'commentary') {
          setBalls((prev) =>
            prev.map((b) =>
              b.seq === msg.seq ? { ...b, commentary: msg.commentary, commentarySource: msg.source } : b
            )
          );
          setScorecard((prev) =>
            prev && prev.lastBall?.seq === msg.seq
              ? { ...prev, lastBall: { ...prev.lastBall, commentary: msg.commentary } }
              : prev
          );
          return;
        }

        if (msg.type === 'snapshot') {
          if (msg.scorecard) {
            setScorecard(msg.scorecard);
            saveOfflineSnapshot(matchId, msg.scorecard);
            setIsOfflineData(false);
          }
          if (Array.isArray(msg.summaries)) {
            setSummaries(msg.summaries);
          }
          if (msg.restarted) {
            // Keep lastSeqRef monotonic across cycle restarts
            setBalls((prev) => prev.filter((b) => b.cycle === msg.scorecard?.cycle));
            setSummaries([]);
          }
          return;
        }

        if (msg.type === 'chat' && msg.message) {
          setChatMessages((prev) => {
            if (prev.some((m) => m.id === msg.message.id)) return prev;
            return [...prev.slice(-99), msg.message];
          });
          return;
        }

        if (msg.type === 'leaderboard' && Array.isArray(msg.leaderboard)) {
          setLeaderboard(msg.leaderboard);
          return;
        }

        if (msg.type === 'innings_summary' && msg.summary) {
          setSummaries((prev) => {
            const filtered = prev.filter(
              (s) => !(s.cycle === msg.summary.cycle && s.innings === msg.summary.innings)
            );
            return [...filtered, msg.summary].sort((a, b) => a.innings - b.innings);
          });
          return;
        }

        if (msg.type === 'wicket_alert') {
          onWicketRef.current?.(msg);
        }
      };

      ws.onclose = () => {
        if (cancelled) return;
        setStatus(navigator.onLine ? 'reconnecting' : 'offline');
        scheduleReconnect();
      };

      ws.onerror = () => {
        // onclose handles retry
      };
    };

    const scheduleReconnect = () => {
      if (cancelled) return;
      clearTimeout(retryTimer);
      retryAttempt += 1;
      const delay = Math.min(8000, 600 * Math.pow(1.6, retryAttempt - 1));
      retryTimer = setTimeout(connect, delay);
    };

    const handleOnline = () => {
      if (!cancelled) {
        retryAttempt = 0;
        connect();
      }
    };
    const handleOffline = () => {
      if (!cancelled) {
        setStatus('offline');
        setIsOfflineData(true);
        ws?.close();
      }
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    connect();

    return () => {
      cancelled = true;
      clearTimeout(retryTimer);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      if (ws) {
        ws.onclose = null;
        ws.close();
      }
    };
  }, [matchId]);

  return {
    status,
    scorecard,
    balls,
    chatMessages,
    setChatMessages,
    leaderboard,
    setLeaderboard,
    summaries,
    latencyMs,
    lastSeq,
    replayedCount,
    isOfflineData,
  };
}

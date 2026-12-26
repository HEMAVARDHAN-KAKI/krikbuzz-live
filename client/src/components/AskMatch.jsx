import React, { useEffect, useRef, useState } from 'react';
import { api } from '../api.js';

const SUGGESTED = [
  'Who is the top scorer?',
  'Who has taken the most wickets?',
  'What is the current score and run rate?',
  'How many sixes have been hit?',
  'What is the highest-scoring over?',
  'What will the weather be tomorrow?',
];

export default function AskMatch({ matchId, token }) {
  const [question, setQuestion] = useState('');
  const [history, setHistory] = useState([
    {
      id: 'welcome',
      role: 'assistant',
      text: 'Ask me anything about this live match! Every answer is computed strictly from stored ball-by-ball stats — I refuse questions the data cannot answer.',
      grounded: true,
      refused: false,
      provider: 'system',
    },
  ]);
  const [loading, setLoading] = useState(false);
  const [listening, setListening] = useState(false);
  const [speakEnabled, setSpeakEnabled] = useState(false);
  const [voiceNote, setVoiceNote] = useState(null);
  const recognitionRef = useRef(null);

  const SpeechRec = typeof window !== 'undefined' ? window.SpeechRecognition || window.webkitSpeechRecognition : null;

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop?.();
      window.speechSynthesis?.cancel?.();
    };
  }, []);

  async function submitQuestion(qText) {
    const clean = String(qText || '').trim();
    if (!clean || loading) return;

    setHistory((prev) => [...prev, { id: `u-${Date.now()}`, role: 'user', text: clean }]);
    setQuestion('');
    setLoading(true);
    setVoiceNote(null);

    try {
      const res = await api.askMatch(matchId, clean, token);
      const entry = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        text: res.answer,
        grounded: res.grounded,
        refused: res.refused,
        provider: res.provider,
        sources: res.sources || [],
      };
      setHistory((prev) => [...prev, entry]);

      if (speakEnabled && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(res.answer);
        utter.rate = 1.05;
        window.speechSynthesis.speak(utter);
      }
    } catch (err) {
      setHistory((prev) => [
        ...prev,
        { id: `e-${Date.now()}`, role: 'assistant', text: `Error: ${err.message}`, refused: true, provider: 'error' },
      ]);
    } finally {
      setLoading(false);
    }
  }

  function handleVoiceToggle() {
    if (!SpeechRec) {
      setVoiceNote('Voice input is not supported in this browser. Try Chrome or Edge.');
      return;
    }
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }

    const rec = new SpeechRec();
    rec.lang = 'en-IN';
    rec.interimResults = false;
    rec.maxAlternatives = 1;

    rec.onstart = () => {
      setListening(true);
      setVoiceNote('Listening… ask your cricket question.');
    };
    rec.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript || '';
      setListening(false);
      if (transcript) {
        setQuestion(transcript);
        void submitQuestion(transcript);
      }
    };
    rec.onerror = (ev) => {
      setListening(false);
      setVoiceNote(`Voice error: ${ev.error}. Please type your question instead.`);
    };
    rec.onend = () => {
      setListening(false);
    };

    recognitionRef.current = rec;
    rec.start();
  }

  return (
    <div className="card">
      <div className="card-header">
        <div>
          <h2 className="card-title">Ask the Match (Grounded AI)</h2>
          <div className="card-sub">Answers strictly from stored match data · Voice Q&amp;A supported</div>
        </div>
        <button
          type="button"
          className={`btn btn-sm btn-icon ${speakEnabled ? 'active' : ''}`}
          aria-pressed={speakEnabled}
          aria-label="Toggle read aloud answers"
          title="Read answers aloud"
          onClick={() => setSpeakEnabled((v) => !v)}
        >
          {speakEnabled ? '🔊 Voice On' : '🔈 Read'}
        </button>
      </div>

      <div className="suggest-chips" aria-label="Suggested questions">
        {SUGGESTED.map((q) => (
          <button
            key={q}
            type="button"
            className="suggest-chip"
            onClick={() => submitQuestion(q)}
            disabled={loading}
          >
            {q}
          </button>
        ))}
      </div>

      <div className="messages-box" role="log" aria-live="polite" aria-label="Match Q&A conversation">
        {history.map((item) => (
          <div
            key={item.id}
            className={`chat-bubble ${
              item.role === 'user' ? 'mine' : item.refused ? 'refused' : 'assistant'
            }`}
          >
            <div className="chat-meta">
              <span className="chat-user">
                {item.role === 'user' ? 'You' : item.refused ? 'Guardrail · Refused' : 'Krikbuzz Analyst'}
              </span>
              {item.role === 'assistant' && item.provider && item.provider !== 'system' && (
                <span className="ai-tag">{item.refused ? 'NO GUESSING' : `GROUNDED · ${item.provider}`}</span>
              )}
            </div>
            <div className="chat-text">{item.text}</div>
          </div>
        ))}
        {loading && (
          <div className="chat-bubble assistant">
            <div className="skeleton" style={{ width: '75%', marginBottom: 4 }} />
            <div className="skeleton" style={{ width: '45%', marginBottom: 0 }} />
          </div>
        )}
      </div>

      <form
        className="compose-row"
        onSubmit={(e) => {
          e.preventDefault();
          void submitQuestion(question);
        }}
      >
        <label htmlFor="ask-input" className="sr-only">Ask a question about the match</label>
        <input
          id="ask-input"
          className="text-input"
          type="text"
          maxLength={300}
          placeholder="Ask e.g. Who is the top scorer?"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          disabled={loading}
        />
        <button
          type="button"
          className={`btn btn-icon ${listening ? 'listening' : ''}`}
          onClick={handleVoiceToggle}
          aria-label={listening ? 'Stop voice input' : 'Ask with voice'}
          title="Voice Ask the Match"
        >
          {listening ? '⏹' : '🎤'}
        </button>
        <button type="submit" className="btn btn-primary" disabled={loading || !question.trim()}>
          Ask
        </button>
      </form>

      {voiceNote && (
        <div className="status-note info" role="status">
          {voiceNote}
        </div>
      )}
    </div>
  );
}

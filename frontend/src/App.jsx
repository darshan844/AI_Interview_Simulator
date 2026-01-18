import React, { useMemo, useState } from "react";
import axios from "axios";

const api = axios.create({
  baseURL: "http://localhost:8000",
  timeout: 15000,
});

export default function App() {
  const [question, setQuestion] = useState(null); // {id,title,text,difficulty}
  const [answer, setAnswer] = useState("");
  const [result, setResult] = useState(null); // {score, feedback}
  const [loadingQuestion, setLoadingQuestion] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const canSubmit = useMemo(() => {
    return Boolean(question?.id) && answer.trim().length > 0 && !submitting;
  }, [question, answer, submitting]);

  const fetchQuestion = async () => {
    setError("");
    setResult(null);
    setLoadingQuestion(true);
    try {
      const res = await api.get("/question");
      setQuestion(res.data);
      setAnswer("");
    } catch {
      setError("Failed to fetch question. Is the backend running on http://localhost:8000 ?");
    } finally {
      setLoadingQuestion(false);
    }
  };

  const submitAnswer = async () => {
    if (!question?.id) {
      setError("Fetch a question first.");
      return;
    }
    if (!answer.trim()) {
      setError("Please type your answer before submitting.");
      return;
    }

    setError("");
    setSubmitting(true);
    try {
      const res = await api.post("/evaluate", {
        question_id: question.id,
        answer,
      });
      setResult(res.data);
    } catch {
      setError("Failed to submit answer. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div style={styles.page}>
      <div style={styles.container}>
        <header style={styles.header}>
          <h1 style={styles.title}>AI Interview Simulator</h1>
          <p style={styles.subtitle}>Fetch a question, submit an answer, get a mock score + feedback.</p>
        </header>

        <div style={styles.card}>
          <div style={styles.row}>
            <button style={styles.primaryBtn} onClick={fetchQuestion} disabled={loadingQuestion}>
              {loadingQuestion ? "Fetching..." : "Get Question"}
            </button>

            <div style={styles.pillWrap}>
              {question?.difficulty ? (
                <span style={styles.pill}>{question.difficulty.toUpperCase()}</span>
              ) : (
                <span style={{ ...styles.pill, opacity: 0.5 }}>NO QUESTION</span>
              )}
            </div>
          </div>

          <div style={{ marginTop: 14 }}>
            <div style={styles.sectionLabel}>Question</div>
            <div style={styles.questionBox}>
              {question ? (
                <>
                  <div style={styles.questionTitle}>{question.title}</div>
                  <div style={styles.questionText}>{question.text}</div>
                </>
              ) : (
                <div style={{ color: "#6b7280" }}>Click “Get Question” to start.</div>
              )}
            </div>
          </div>

          <div style={{ marginTop: 14 }}>
            <div style={styles.sectionLabel}>Your Answer</div>
            <textarea
              style={styles.textarea}
              placeholder="Type your answer here..."
              value={answer}
              onChange={(e) => setAnswer(e.target.value)}
              disabled={!question || submitting}
            />
          </div>

          <div style={{ marginTop: 12, display: "flex", gap: 10 }}>
            <button
              style={styles.secondaryBtn}
              onClick={() => {
                setAnswer("");
                setResult(null);
                setError("");
              }}
              disabled={!question || submitting}
            >
              Clear
            </button>
            <button style={styles.primaryBtn} onClick={submitAnswer} disabled={!canSubmit}>
              {submitting ? "Evaluating..." : "Submit Answer"}
            </button>
          </div>

          {error ? (
            <div style={styles.errorBox}>
              <strong>Error:</strong> {error}
            </div>
          ) : null}

          {result ? (
            <div style={styles.resultBox}>
              <div style={styles.resultHeader}>
                <div style={styles.sectionLabel}>Result</div>
                <div style={styles.score}>
                  Score: <span style={styles.scoreValue}>{result.score}</span>/100
                </div>
              </div>
              <div style={styles.feedback}>{result.feedback}</div>
            </div>
          ) : null}
        </div>

        <footer style={styles.footer}>
          Backend: <code>http://localhost:8000</code>
        </footer>
      </div>
    </div>
  );
}

const styles = {
  page: {
    minHeight: "100vh",
    background: "linear-gradient(135deg, #0b1220, #0f172a)",
    color: "#e5e7eb",
    padding: 24,
    boxSizing: "border-box",
    fontFamily:
      'ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial, "Apple Color Emoji", "Segoe UI Emoji"',
  },
  container: { maxWidth: 860, margin: "0 auto" },
  header: { marginBottom: 18 },
  title: { margin: 0, fontSize: 28, letterSpacing: 0.2 },
  subtitle: { margin: "6px 0 0", color: "#9ca3af" },
  card: {
    background: "rgba(17, 24, 39, 0.75)",
    border: "1px solid rgba(255,255,255,0.08)",
    borderRadius: 14,
    padding: 16,
    backdropFilter: "blur(8px)",
  },
  row: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 },
  pillWrap: { display: "flex", alignItems: "center", gap: 8 },
  pill: {
    fontSize: 12,
    padding: "6px 10px",
    borderRadius: 999,
    background: "rgba(255,255,255,0.08)",
    border: "1px solid rgba(255,255,255,0.10)",
    color: "#e5e7eb",
  },
  sectionLabel: {
    fontSize: 12,
    color: "#9ca3af",
    marginBottom: 6,
    textTransform: "uppercase",
    letterSpacing: 0.8,
  },
  questionBox: {
    padding: 12,
    borderRadius: 12,
    background: "rgba(0,0,0,0.25)",
    border: "1px solid rgba(255,255,255,0.08)",
  },
  questionTitle: { fontSize: 16, fontWeight: 700, marginBottom: 6, color: "#f9fafb" },
  questionText: { fontSize: 14, lineHeight: 1.5, color: "#e5e7eb" },
  textarea: {
    width: "100%",
    minHeight: 140,
    resize: "vertical",
    padding: 12,
    borderRadius: 12,
    border: "1px solid rgba(255,255,255,0.10)",
    background: "rgba(0,0,0,0.25)",
    color: "#f9fafb",
    outline: "none",
    boxSizing: "border-box",
    lineHeight: 1.5,
  },
  primaryBtn: {
    padding: "10px 14px",
    borderRadius: 12,
    border: "1px solid rgba(255,255,255,0.12)",
    background: "#2563eb",
    color: "white",
    cursor: "pointer",
    fontWeight: 600,
  },
  secondaryBtn: {
    padding: "10px 14px",
    borderRadius: 12,
    border: "1px solid rgba(255,255,255,0.12)",
    background: "rgba(255,255,255,0.06)",
    color: "#e5e7eb",
    cursor: "pointer",
    fontWeight: 600,
  },
  errorBox: {
    marginTop: 12,
    padding: 12,
    borderRadius: 12,
    background: "rgba(239, 68, 68, 0.12)",
    border: "1px solid rgba(239, 68, 68, 0.35)",
    color: "#fecaca",
  },
  resultBox: {
    marginTop: 12,
    padding: 12,
    borderRadius: 12,
    background: "rgba(34, 197, 94, 0.10)",
    border: "1px solid rgba(34, 197, 94, 0.25)",
  },
  resultHeader: { display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 10 },
  score: { fontSize: 14, color: "#d1fae5" },
  scoreValue: { fontWeight: 800 },
  feedback: { marginTop: 8, color: "#e5e7eb", lineHeight: 1.5 },
  footer: { marginTop: 14, color: "#9ca3af", fontSize: 12 },
};


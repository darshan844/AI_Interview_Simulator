"""
AI Interview Simulator - FastAPI backend

Contract:
- GET /question   -> returns a random technical interview question
- POST /evaluate  -> accepts {question_id, answer} and returns {score (0-100), feedback}

Notes:
- Uses Pydantic models
- Enables CORS (configured for common local dev ports; override with CORS_ORIGINS env var)
- Mock evaluation logic (no external AI calls)

Run (from repo root):
    pip install -r backend/requirements.txt
    uvicorn backend.main:app --reload --port 8000
"""

from __future__ import annotations

import math
import os
import re
from random import SystemRandom
from typing import Dict, List, Optional

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field


class Question(BaseModel):
    id: int
    title: str
    text: str
    difficulty: str = Field(..., description="Difficulty label: easy/medium/hard")
    keywords: List[str] = Field(default_factory=list, description="Concepts expected in a strong answer")


class QuestionOut(BaseModel):
    id: int
    title: str
    text: str
    difficulty: str


class EvaluateRequest(BaseModel):
    question_id: int
    answer: str = Field(..., min_length=1, description="User's free-form answer")
    time_taken_seconds: Optional[int] = Field(None, ge=0, description="Optional timing metadata")


class EvaluateResponse(BaseModel):
    score: int = Field(..., ge=0, le=100)
    feedback: str


QUESTION_BANK: List[Question] = [
    Question(
        id=1,
        title="Reverse a Linked List",
        text="How do you reverse a singly linked list? Describe the algorithm and its time/space complexity.",
        difficulty="easy",
        keywords=["prev", "next", "iterate", "in-place", "O(n)", "O(1)"],
    ),
    Question(
        id=2,
        title="Two Sum",
        text="Given an array of integers and a target, return indices of two numbers such that they add up to the target.",
        difficulty="easy",
        keywords=["hash map", "dictionary", "one-pass", "complement", "O(n)"],
    ),
    Question(
        id=3,
        title="Database Indexing",
        text="Explain what a database index is, when to use it, and the trade-offs of adding indexes.",
        difficulty="medium",
        keywords=["B-tree", "seek", "selectivity", "read vs write", "storage overhead", "trade-off"],
    ),
    Question(
        id=4,
        title="CAP Theorem",
        text="State the CAP theorem and give an example trade-off when designing a distributed system.",
        difficulty="medium",
        keywords=["consistency", "availability", "partition tolerance", "trade-off", "network partition"],
    ),
    Question(
        id=5,
        title="Rate Limiter Design",
        text="Design a rate limiter for an API that supports burst and steady-rate limits per user.",
        difficulty="hard",
        keywords=["token bucket", "leaky bucket", "burst", "sliding window", "distributed", "atomic"],
    ),
    Question(
        id=6,
        title="Explain Big-O",
        text="What is Big-O notation? Explain time and space complexity with a simple example.",
        difficulty="easy",
        keywords=["upper bound", "growth rate", "time complexity", "space complexity", "worst-case"],
    ),
    Question(
        id=7,
        title="REST vs GraphQL",
        text="Compare REST and GraphQL. When would you choose one over the other?",
        difficulty="medium",
        keywords=["overfetching", "underfetching", "schema", "caching", "N+1", "versioning"],
    ),
]

QUESTION_MAP: Dict[int, Question] = {q.id: q for q in QUESTION_BANK}
_rng = SystemRandom()


app = FastAPI(
    title="AI Interview Simulator",
    version="1.0.0",
    description="Serves random interview questions and evaluates answers (mock evaluation).",
)

# CORS: allow typical local dev frontends; override with CORS_ORIGINS="http://a,http://b"
cors_env = os.getenv("CORS_ORIGINS", "").strip()
allow_origins = (
    [o.strip() for o in cors_env.split(",") if o.strip()]
    if cors_env
    else ["http://localhost:3000", "http://localhost:5173"]
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=allow_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def _normalize(text: str) -> str:
    text = text.lower()
    text = re.sub(r"[^\w\s]", " ", text)
    text = re.sub(r"\s+", " ", text).strip()
    return text


def _clamp01(x: float) -> float:
    return max(0.0, min(1.0, x))


def evaluate_answer_mock(question: Question, answer: str) -> EvaluateResponse:
    """
    Deterministic, heuristic scoring:
    - Keyword coverage: 70%
    - Structure signals (mentions complexity/trade-offs/steps): 20%
    - Length/completeness: 10%
    """
    answer = (answer or "").strip()
    if not answer:
        return EvaluateResponse(
            score=0,
            feedback="No answer provided. Explain your approach, then add complexity/trade-offs.",
        )

    norm = _normalize(answer)
    tokens = norm.split()
    token_set = set(tokens)

    matched: List[str] = []
    for kw in question.keywords:
        kw_norm = _normalize(kw)
        parts = [p for p in kw_norm.split() if p]
        if parts and any(p in token_set for p in parts):
            matched.append(kw)

    coverage = len(matched) / max(1, len(question.keywords))

    # Structure signals: complexity + steps + trade-offs
    has_big_o = ("o(" in norm) or ("big o" in norm)
    mentions_time = "time" in token_set and "complexity" in token_set
    mentions_space = "space" in token_set and "complexity" in token_set
    mentions_tradeoff = (
        ("trade" in token_set and "off" in token_set)
        or ("tradeoff" in token_set)
        or ("trade-offs" in norm)
    )
    mentions_steps = any(w in token_set for w in ("step", "steps", "first", "then", "finally", "approach", "algorithm"))

    structure_hits = sum([has_big_o or mentions_time, mentions_space, mentions_tradeoff, mentions_steps])
    structure = structure_hits / 4.0

    # Length: prefer 40-140 words; softly penalize outside
    n = len(tokens)
    center = 80.0
    sigma = 80.0
    length = math.exp(-((n - center) ** 2) / (2 * (sigma**2)))

    score01 = (0.70 * coverage) + (0.20 * structure) + (0.10 * length)
    score = int(round(_clamp01(score01) * 100))

    feedback_bits: List[str] = []
    if matched:
        feedback_bits.append(
            f"Good coverage of key ideas: {', '.join(matched[:6])}{'...' if len(matched) > 6 else ''}."
        )
    else:
        feedback_bits.append("You missed several expected concepts for this question.")

    if not (has_big_o or mentions_time):
        feedback_bits.append("Add time complexity (Big-O) explicitly.")
    if not mentions_space:
        feedback_bits.append("Add space complexity and whether the approach is in-place.")
    if question.difficulty in {"medium", "hard"} and not mentions_tradeoff:
        feedback_bits.append("Mention trade-offs (e.g., speed vs memory, or consistency vs availability).")
    if n < 25:
        feedback_bits.append("Your answer is quite short; add concrete steps and an example.")
    elif n > 220:
        feedback_bits.append("Your answer is long; consider a short summary + structured bullets.")

    return EvaluateResponse(score=score, feedback=" ".join(feedback_bits))


@app.get("/question", response_model=QuestionOut)
def get_question() -> QuestionOut:
    q = _rng.choice(QUESTION_BANK)
    return QuestionOut(id=q.id, title=q.title, text=q.text, difficulty=q.difficulty)


@app.post("/evaluate", response_model=EvaluateResponse)
def evaluate(req: EvaluateRequest) -> EvaluateResponse:
    q = QUESTION_MAP.get(req.question_id)
    if not q:
        raise HTTPException(status_code=404, detail="Question not found")
    return evaluate_answer_mock(q, req.answer)


@app.get("/health")
def health():
    return {"status": "ok"}


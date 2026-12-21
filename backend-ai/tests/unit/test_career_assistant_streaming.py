"""Unit and endpoint tests for Career Assistant SSE streaming and roadmap intent detection."""

import json
from typing import Any

from fastapi.testclient import TestClient

from app.api.deps import verify_internal_api_key
from app.application.career_assistant import _detect_career_intent
from app.main import app


def _parse_sse_events(body: str) -> list[tuple[str, dict[str, Any]]]:
    events: list[tuple[str, dict[str, Any]]] = []
    for raw_frame in body.strip().split("\n\n"):
        if not raw_frame.strip():
            continue
        event_name = "message"
        data_lines: list[str] = []
        for line in raw_frame.splitlines():
            if line.startswith("event:"):
                event_name = line[6:].strip()
            elif line.startswith("data:"):
                data_lines.append(line[5:].strip())
        if data_lines:
            events.append((event_name, json.loads("\n".join(data_lines))))
    return events


def test_learning_roadmap_and_skill_gap_intent_detection():
    """Verify exact MVP roadmap questions classify as learning_roadmap without breaking skill_gap_analysis."""
    assert _detect_career_intent("Tôi nên học thêm gì để trở thành Backend Developer?") == "learning_roadmap"
    assert _detect_career_intent("Cần học thêm những gì để làm Fullstack?") == "learning_roadmap"
    assert _detect_career_intent("Tôi nên học gì trước cho vị trí Frontend?") == "learning_roadmap"
    assert _detect_career_intent("Tôi đang thiếu kỹ năng gì để trở thành Backend Developer?") == "skill_gap_analysis"


def test_career_chat_stream_emits_deltas_without_followups_leak_and_done():
    """Verify POST /api/v1/career/chat/stream emits multi-chunk SSE deltas and finalized done response."""
    app.dependency_overrides[verify_internal_api_key] = lambda: None
    try:
        client = TestClient(app)
        payload = {
            "message": "Tôi nên học thêm gì để trở thành Backend Developer?",
            "history": [],
            "context": {
                "cv": {
                    "full_name": "Candidate",
                    "skills": ["Python", "SQL"],
                },
                "job": {
                    "title": "Backend Developer",
                    "required_skills": ["Python", "SQL", "Docker", "Redis"],
                },
            },
        }
        with client.stream("POST", "/api/v1/career/chat/stream", json=payload) as resp:
            assert resp.status_code == 200
            assert "text/event-stream" in resp.headers.get("content-type", "")
            raw_body = "".join(resp.iter_text())

        events = _parse_sse_events(raw_body)
        delta_events = [data["delta"] for name, data in events if name == "delta"]
        done_events = [data for name, data in events if name == "done"]

        assert len(delta_events) >= 2
        combined_stream = "".join(delta_events)
        assert "<<<FOLLOWUPS>>>" not in combined_stream
        assert "<<<END FOLLOWUPS>>>" not in combined_stream

        assert len(done_events) == 1
        done = done_events[0]
        assert done["reply"]
        assert isinstance(done["suggested_followups"], list)
        assert len(done["suggested_followups"]) >= 2
        assert done["meta"]["algorithm_version"] == "career-v0"
        # Guardrail enforced when no official match_result is provided
        assert "không có điểm matching chính thức" in done["reply"].casefold()
    finally:
        app.dependency_overrides.pop(verify_internal_api_key, None)

"""Endpoints for Career Assistant conversational counseling."""

from collections.abc import AsyncIterator
import json

from fastapi import APIRouter, Depends, status
from fastapi.responses import StreamingResponse

from app.api.deps import get_career_assistant_service, verify_internal_api_key
from app.application.career_assistant import CareerAssistantService
from app.contracts.career import CareerAssistantRequest, CareerAssistantResponse

router = APIRouter(
    prefix="/career",
    tags=["Career Assistant"],
    dependencies=[Depends(verify_internal_api_key)],
)


@router.post(
    "/chat",
    response_model=CareerAssistantResponse,
    status_code=status.HTTP_200_OK,
    summary="Chat with Career Assistant using candidate and job context",
)
async def career_chat(
    req: CareerAssistantRequest,
    service: CareerAssistantService = Depends(get_career_assistant_service),
) -> CareerAssistantResponse:
    """
    Conversational career counseling endpoint.
    Consumes authorized context (CV, Job, MatchResult) provided by ASP.NET Core
    to guide candidates on overcoming skill gaps and CV improvements.
    """
    return await service.chat(req)


@router.post(
    "/chat/stream",
    status_code=status.HTTP_200_OK,
    summary="Stream Career Assistant response via Server-Sent Events (SSE)",
)
async def career_chat_stream(
    req: CareerAssistantRequest,
    service: CareerAssistantService = Depends(get_career_assistant_service),
) -> StreamingResponse:
    """
    Streaming SSE variant of career_chat.
    Emits `delta` events containing safe reply text chunks, followed by a final
    `done` event with the finalized CareerAssistantResponse (or `error` on failure).
    """

    async def event_generator() -> AsyncIterator[str]:
        async for item in service.chat_stream(req):
            event_name = item["event"]
            payload = json.dumps(item["data"], ensure_ascii=False)
            yield f"event: {event_name}\ndata: {payload}\n\n"

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "X-Accel-Buffering": "no",
        },
    )

using System.Text.Json;
using FutureCV.Application.Features.CareerAssistant.DTOs;
using FutureCV.Application.Features.CareerAssistant.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http.Features;
using Microsoft.AspNetCore.Mvc;

namespace FutureCV.Api.Controllers;

[Authorize(Roles = "Candidate")]
[Route("api/candidate/career-assistant")]
public sealed class CareerAssistantController(ICareerAssistantService service) : ApiControllerBase
{
    private static readonly JsonSerializerOptions SseJsonOptions = new(JsonSerializerDefaults.Web);

    [HttpPost("chat")]
    [RequestSizeLimit(400_000)]
    public async Task<IActionResult> Chat([FromBody] CareerChatRequest request, CancellationToken cancellationToken)
        => ToHttpResult(await service.ChatAsync(GetCurrentUserId(), request, cancellationToken));

    [HttpPost("chat/stream")]
    [RequestSizeLimit(400_000)]
    public async Task ChatStream([FromBody] CareerChatRequest request, CancellationToken cancellationToken)
    {
        var sseStarted = false;

        async Task EnsureSseStartedAsync()
        {
            if (sseStarted) return;
            sseStarted = true;
            Response.StatusCode = StatusCodes.Status200OK;
            Response.ContentType = "text/event-stream; charset=utf-8";
            Response.Headers.CacheControl = "no-cache";
            Response.Headers["X-Accel-Buffering"] = "no";
            HttpContext.Features.Get<IHttpResponseBodyFeature>()?.DisableBuffering();
            await Response.Body.FlushAsync(cancellationToken);
        }

        async Task WriteEventAsync(string eventName, object payload)
        {
            await EnsureSseStartedAsync();
            var json = JsonSerializer.Serialize(payload, SseJsonOptions);
            await Response.WriteAsync($"event: {eventName}\ndata: {json}\n\n", cancellationToken);
            await Response.Body.FlushAsync(cancellationToken);
        }

        var result = await service.ChatStreamAsync(
            GetCurrentUserId(),
            request,
            delta => WriteEventAsync("delta", new { delta }),
            cancellationToken);

        if (!result.IsSuccess || result.Data is null)
        {
            if (!sseStarted)
            {
                var actionResult = ToHttpResult(result);
                await actionResult.ExecuteResultAsync(ControllerContext);
                return;
            }

            await WriteEventAsync("error", new
            {
                message = result.ErrorMessage ?? "Career Assistant tam thoi khong kha dung. Vui long thu lai."
            });
            return;
        }

        await WriteEventAsync("done", result.Data);
    }

    [HttpGet("conversations")]
    public async Task<IActionResult> GetConversations(
        [FromQuery] CareerConversationFilterRequest filter,
        CancellationToken cancellationToken)
        => ToHttpResult(await service.GetConversationsAsync(GetCurrentUserId(), filter, cancellationToken));

    [HttpPost("conversations")]
    public async Task<IActionResult> CreateConversation(
        [FromBody] CreateCareerConversationRequest request,
        CancellationToken cancellationToken)
        => ToHttpResult(await service.CreateConversationAsync(GetCurrentUserId(), request, cancellationToken), created: true);

    [HttpGet("conversations/{conversationId:guid}")]
    public async Task<IActionResult> GetConversationDetail(Guid conversationId, CancellationToken cancellationToken)
        => ToHttpResult(await service.GetConversationDetailAsync(GetCurrentUserId(), conversationId, cancellationToken));

    [HttpPatch("conversations/{conversationId:guid}")]
    public async Task<IActionResult> RenameConversation(
        Guid conversationId,
        [FromBody] RenameCareerConversationRequest request,
        CancellationToken cancellationToken)
        => ToHttpResult(await service.RenameConversationAsync(GetCurrentUserId(), conversationId, request, cancellationToken));

    [HttpDelete("conversations/{conversationId:guid}")]
    public async Task<IActionResult> DeleteConversation(Guid conversationId, CancellationToken cancellationToken)
        => ToHttpResult(await service.DeleteConversationAsync(GetCurrentUserId(), conversationId, cancellationToken));

    [HttpPost("conversations/import")]
    [RequestSizeLimit(1_200_000)]
    public async Task<IActionResult> ImportConversations(
        [FromBody] ImportCareerConversationsRequest request,
        CancellationToken cancellationToken)
        => ToHttpResult(await service.ImportConversationsAsync(GetCurrentUserId(), request, cancellationToken), created: true);
}

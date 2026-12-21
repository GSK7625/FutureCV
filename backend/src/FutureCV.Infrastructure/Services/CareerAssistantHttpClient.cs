using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using FutureCV.Application.Common.Models;
using FutureCV.Application.Features.CareerAssistant.DTOs;
using FutureCV.Application.Features.CareerAssistant.Interfaces;
using FutureCV.Infrastructure.Configurations;
using Microsoft.Extensions.Options;

namespace FutureCV.Infrastructure.Services;

public sealed class CareerAssistantHttpClient(HttpClient httpClient, IOptions<AiServiceOptions> options) : ICareerAssistantClient
{
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web)
    {
        PropertyNamingPolicy = JsonNamingPolicy.SnakeCaseLower
    };

    public async Task<ServiceResult<CareerChatResponse>> ChatAsync(CareerAiRequest request, CancellationToken cancellationToken = default)
    {
        try
        {
            using var message = new HttpRequestMessage(HttpMethod.Post, "api/v1/career/chat");
            message.Headers.Add("X-Internal-API-Key", options.Value.ApiKey);
            message.Headers.Add("X-Correlation-ID", Guid.NewGuid().ToString("N"));
            message.Content = JsonContent.Create(request, options: JsonOptions);
            using var response = await httpClient.SendAsync(message, cancellationToken);
            if (!response.IsSuccessStatusCode)
                return ServiceResult.InfrastructureError<CareerChatResponse>("Career Assistant tam thoi khong kha dung. Vui long thu lai.");
            var result = await response.Content.ReadFromJsonAsync<CareerChatResponse>(JsonOptions, cancellationToken);
            return result is null || string.IsNullOrWhiteSpace(result.Reply) || result.Reply.Length > 16000 ||
                result.SuggestedFollowups is null || result.SuggestedFollowups.Count > 6 ||
                result.SuggestedFollowups.Any(x => string.IsNullOrWhiteSpace(x) || x.Length > 4000)
                ? ServiceResult.InfrastructureError<CareerChatResponse>("Career Assistant khong tra ve noi dung.")
                : ServiceResult.Success(result);
        }
        catch (OperationCanceledException) when (!cancellationToken.IsCancellationRequested)
        {
            return ServiceResult.InfrastructureError<CareerChatResponse>("Career Assistant het thoi gian cho. Vui long thu lai.");
        }
        catch (HttpRequestException)
        {
            return ServiceResult.InfrastructureError<CareerChatResponse>("Khong ket noi duoc Career Assistant. Vui long thu lai.");
        }
        catch (JsonException)
        {
            return ServiceResult.InfrastructureError<CareerChatResponse>("Phan hoi Career Assistant khong hop le.");
        }
    }

    public async Task<ServiceResult<CareerChatResponse>> StreamChatAsync(
        CareerAiRequest request,
        Func<string, Task> onDelta,
        CancellationToken cancellationToken = default)
    {
        try
        {
            using var message = new HttpRequestMessage(HttpMethod.Post, "api/v1/career/chat/stream");
            message.Headers.Add("X-Internal-API-Key", options.Value.ApiKey);
            message.Headers.Add("X-Correlation-ID", Guid.NewGuid().ToString("N"));
            message.Headers.Accept.Add(new MediaTypeWithQualityHeaderValue("text/event-stream"));
            message.Content = JsonContent.Create(request, options: JsonOptions);

            using var response = await httpClient.SendAsync(
                message,
                HttpCompletionOption.ResponseHeadersRead,
                cancellationToken);

            if (!response.IsSuccessStatusCode)
                return ServiceResult.InfrastructureError<CareerChatResponse>("Career Assistant tam thoi khong kha dung. Vui long thu lai.");

            var contentType = response.Content.Headers.ContentType?.MediaType;
            if (contentType is not null && contentType.Contains("application/json", StringComparison.OrdinalIgnoreCase))
            {
                var jsonResult = await response.Content.ReadFromJsonAsync<CareerChatResponse>(JsonOptions, cancellationToken);
                if (!IsValidChatResponse(jsonResult))
                    return ServiceResult.InfrastructureError<CareerChatResponse>("Career Assistant khong tra ve noi dung.");
                await onDelta(jsonResult!.Reply);
                return ServiceResult.Success(jsonResult);
            }

            await using var stream = await response.Content.ReadAsStreamAsync(cancellationToken);
            using var reader = new StreamReader(stream, Encoding.UTF8);

            string? currentEvent = null;
            var dataBuilder = new StringBuilder();
            CareerChatResponse? finalResponse = null;

            async Task<ServiceResult<CareerChatResponse>?> DispatchEventAsync()
            {
                if (dataBuilder.Length == 0)
                {
                    currentEvent = null;
                    return null;
                }

                var eventName = currentEvent ?? "message";
                var payload = dataBuilder.ToString().Trim();
                currentEvent = null;
                dataBuilder.Clear();

                if (string.IsNullOrWhiteSpace(payload))
                    return null;

                if (string.Equals(eventName, "delta", StringComparison.OrdinalIgnoreCase))
                {
                    using var doc = JsonDocument.Parse(payload);
                    if (doc.RootElement.TryGetProperty("delta", out var deltaProp) &&
                        deltaProp.ValueKind == JsonValueKind.String)
                    {
                        var deltaText = deltaProp.GetString();
                        if (!string.IsNullOrEmpty(deltaText))
                            await onDelta(deltaText);
                    }
                    return null;
                }

                if (string.Equals(eventName, "done", StringComparison.OrdinalIgnoreCase))
                {
                    var done = JsonSerializer.Deserialize<CareerChatResponse>(payload, JsonOptions);
                    if (!IsValidChatResponse(done))
                        return ServiceResult.InfrastructureError<CareerChatResponse>("Career Assistant khong tra ve noi dung.");
                    finalResponse = done;
                    return null;
                }

                if (string.Equals(eventName, "error", StringComparison.OrdinalIgnoreCase))
                {
                    return ServiceResult.InfrastructureError<CareerChatResponse>("Career Assistant tam thoi khong kha dung. Vui long thu lai.");
                }

                return null;
            }

            while (true)
            {
                var line = await reader.ReadLineAsync(cancellationToken);
                if (line is null)
                {
                    var eofError = await DispatchEventAsync();
                    if (eofError is not null)
                        return eofError;
                    break;
                }

                if (line.Length == 0)
                {
                    var dispatchError = await DispatchEventAsync();
                    if (dispatchError is not null)
                        return dispatchError;
                    continue;
                }

                if (line.StartsWith(':'))
                    continue;

                if (line.StartsWith("event:", StringComparison.Ordinal))
                {
                    currentEvent = line[6..].Trim();
                }
                else if (line.StartsWith("data:", StringComparison.Ordinal))
                {
                    var chunk = line[5..];
                    if (chunk.Length > 0 && chunk[0] == ' ')
                        chunk = chunk[1..];
                    if (dataBuilder.Length > 0)
                        dataBuilder.Append('\n');
                    dataBuilder.Append(chunk);
                }
            }

            return finalResponse is null
                ? ServiceResult.InfrastructureError<CareerChatResponse>("Career Assistant khong tra ve noi dung.")
                : ServiceResult.Success(finalResponse);
        }
        catch (OperationCanceledException) when (!cancellationToken.IsCancellationRequested)
        {
            return ServiceResult.InfrastructureError<CareerChatResponse>("Career Assistant het thoi gian cho. Vui long thu lai.");
        }
        catch (HttpRequestException)
        {
            return ServiceResult.InfrastructureError<CareerChatResponse>("Khong ket noi duoc Career Assistant. Vui long thu lai.");
        }
        catch (JsonException)
        {
            return ServiceResult.InfrastructureError<CareerChatResponse>("Phan hoi Career Assistant khong hop le.");
        }
    }

    private static bool IsValidChatResponse(CareerChatResponse? result)
        => result is not null &&
           !string.IsNullOrWhiteSpace(result.Reply) &&
           result.Reply.Length <= 16000 &&
           result.SuggestedFollowups is not null &&
           result.SuggestedFollowups.Count <= 6 &&
           !result.SuggestedFollowups.Any(x => string.IsNullOrWhiteSpace(x) || x.Length > 4000);
}

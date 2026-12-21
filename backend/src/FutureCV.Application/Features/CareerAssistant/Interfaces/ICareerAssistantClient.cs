using FutureCV.Application.Common.Models;
using FutureCV.Application.Features.CareerAssistant.DTOs;

namespace FutureCV.Application.Features.CareerAssistant.Interfaces;

public interface ICareerAssistantClient
{
    Task<ServiceResult<CareerChatResponse>> ChatAsync(CareerAiRequest request, CancellationToken cancellationToken = default);

    async Task<ServiceResult<CareerChatResponse>> StreamChatAsync(
        CareerAiRequest request,
        Func<string, Task> onDelta,
        CancellationToken cancellationToken = default)
    {
        var result = await ChatAsync(request, cancellationToken);
        if (result.IsSuccess && result.Data is not null && !string.IsNullOrEmpty(result.Data.Reply))
        {
            await onDelta(result.Data.Reply);
        }
        return result;
    }
}

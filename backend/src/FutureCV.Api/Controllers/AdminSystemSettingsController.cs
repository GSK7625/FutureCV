using FutureCV.Application.Features.Settings.DTOs;
using FutureCV.Application.Features.Settings.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace FutureCV.Api.Controllers;

[Authorize(Roles = "Admin")]
[Route("api/admin/settings")]
public sealed class AdminSystemSettingsController(ISystemSettingsService settingsService) : ApiControllerBase
{
    [HttpGet]
    [ProducesResponseType(typeof(SystemSettingsResponse), StatusCodes.Status200OK)]
    public async Task<IActionResult> Get(CancellationToken cancellationToken)
        => Ok(await settingsService.GetAsync(cancellationToken));

    [HttpPut]
    [ProducesResponseType(typeof(SystemSettingsResponse), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> Update([FromBody] UpdateSystemSettingsRequest request, CancellationToken cancellationToken)
        => ToHttpResult(await settingsService.UpdateAsync(GetCurrentUserId(), request, GetClientIpAddress(), cancellationToken));
}

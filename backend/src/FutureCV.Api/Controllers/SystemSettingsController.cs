using FutureCV.Application.Features.Settings.DTOs;
using FutureCV.Application.Features.Settings.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace FutureCV.Api.Controllers;

[AllowAnonymous]
[Route("api/settings")]
public sealed class SystemSettingsController(ISystemSettingsService settingsService) : ApiControllerBase
{
    [HttpGet]
    [ProducesResponseType(typeof(PublicSystemSettingsResponse), StatusCodes.Status200OK)]
    public async Task<IActionResult> Get(CancellationToken cancellationToken)
        => Ok(await settingsService.GetPublicAsync(cancellationToken));
}

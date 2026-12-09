using System.Security.Claims;
using LuyenTranh.Repository;
using LuyenTranh.Service.Catalog;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace LuyenTranh.API.Controllers;

[ApiController]
[Route("api/catalog")]
public sealed class CatalogController(CatalogService catalog) : ControllerBase
{
    private Guid UserId => Guid.Parse(User.FindFirstValue("sub")!);

    [HttpGet("songs")]
    public Task<IReadOnlyList<CatalogLesson>> ListAsync(CancellationToken cancellationToken)
        => catalog.ListAsync(cancellationToken);

    [Authorize]
    [HttpGet("admin")]
    public async Task<IActionResult> CheckAdminAsync(CancellationToken cancellationToken)
        => await catalog.IsAdminAsync(UserId, cancellationToken) ? NoContent() : Forbid();

    [Authorize]
    [HttpPut("account")]
    public async Task<IActionResult> EnsureAccountAsync(CancellationToken token)
    {
        await catalog.EnsureAccountAsync(UserId, token);
        return NoContent();
    }

    [Authorize]
    [HttpGet("admin/songs")]
    public async Task<ActionResult<IReadOnlyList<CatalogLesson>>> AdminSongsAsync(CancellationToken token)
        => await catalog.IsAdminAsync(UserId, token) ? Ok(await catalog.ListForAdminAsync(token)) : Forbid();

    [Authorize]
    [HttpGet("admin/statistics")]
    public async Task<ActionResult<CatalogStatistics>> StatisticsAsync(CancellationToken token)
        => await catalog.IsAdminAsync(UserId, token) ? Ok(await catalog.StatisticsAsync(token)) : Forbid();

    [Authorize]
    [HttpGet("admin/accounts")]
    public async Task<ActionResult<List<CatalogAccount>>> AccountsAsync([FromQuery] int offset, CancellationToken token)
    {
        if (!await catalog.IsAdminAsync(UserId, token)) return Forbid();
        if (offset < 0) return BadRequest();
        return Ok(await catalog.ListAccountsAsync(offset, token));
    }

    [Authorize]
    [HttpPut("admin/accounts/{id:guid}/{role}")]
    public async Task<IActionResult> SetAccountRoleAsync(Guid id, string role, CancellationToken token)
    {
        if (!await catalog.IsAdminAsync(UserId, token)) return Forbid();
        if (role is not ("learner" or "reviewer")) return BadRequest();
        return await catalog.SetAccountRoleAsync(id, role, token) == 1 ? NoContent() : NotFound();
    }

    [Authorize]
    [HttpPost("songs/{code}/retire")]
    public async Task<IActionResult> RetireAsync(string code, CancellationToken token)
    {
        if (!await catalog.IsAdminAsync(UserId, token)) return Forbid();
        return await catalog.RetireAsync(code, token) > 0 ? NoContent() : NotFound();
    }

    [Authorize]
    [HttpPost("songs")]
    public async Task<ActionResult<CatalogLesson>> PublishAsync(PublishLessonRequest request, CancellationToken cancellationToken)
    {
        if (!await catalog.IsAdminAsync(UserId, cancellationToken)) return Forbid();
        try
        {
            var lesson = await catalog.PublishAsync(UserId, request, cancellationToken);
            return lesson is null
                ? Problem(detail: "Mã bài đã có hoặc phiên bản đã thay đổi. Tải lại thư viện.", statusCode: StatusCodes.Status409Conflict)
                : StatusCode(StatusCodes.Status201Created, lesson);
        }
        catch (CatalogValidationException error)
        {
            return Problem(detail: error.Message, statusCode: StatusCodes.Status400BadRequest);
        }
    }
}

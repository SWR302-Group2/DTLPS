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
    [HttpPost("songs")]
    public async Task<ActionResult<CatalogLesson>> PublishAsync(PublishLessonRequest request, CancellationToken cancellationToken)
    {
        if (!await catalog.IsAdminAsync(UserId, cancellationToken)) return Forbid();
        try
        {
            var lesson = await catalog.PublishAsync(UserId, request, cancellationToken);
            return lesson is null
                ? Problem(detail: "Mã bài đã có. Chọn mã khác.", statusCode: StatusCodes.Status409Conflict)
                : StatusCode(StatusCodes.Status201Created, lesson);
        }
        catch (CatalogValidationException error)
        {
            return Problem(detail: error.Message, statusCode: StatusCodes.Status400BadRequest);
        }
    }
}

using System.ComponentModel.DataAnnotations;
using System.Security.Claims;
using LuyenTranh.Service.PracticeSessions;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace LuyenTranh.API.Controllers;

[ApiController]
[Authorize]
[Route("api/practice-sessions")]
public sealed class PracticeSessionsController(PracticeSessionService service) : ControllerBase
{
    private Guid UserId => Guid.Parse(User.FindFirstValue("sub")!);

    [HttpPost]
    public async Task<ActionResult<PracticeSessionStarted>> StartAsync(
        StartPracticeSessionRequest request, CancellationToken cancellationToken)
    {
        try
        {
            var session = await service.StartAsync(UserId, request, cancellationToken);
            return StatusCode(StatusCodes.Status201Created, session);
        }
        catch (PracticeSessionValidationException error)
        {
            return Problem(detail: error.Message, statusCode: StatusCodes.Status400BadRequest);
        }
    }

    [HttpPut("{id:guid}/result")]
    public async Task<ActionResult<CompletedPracticeSession>> CompleteAsync(
        Guid id, CompletePracticeSessionRequest request, CancellationToken cancellationToken)
    {
        try
        {
            var result = await service.CompleteAsync(UserId, id, request, cancellationToken);
            return result is null ? NotFound() : Ok(result);
        }
        catch (PracticeSessionConflictException error)
        {
            return Problem(detail: error.Message, statusCode: StatusCodes.Status409Conflict);
        }
        catch (PracticeSessionValidationException error)
        {
            return Problem(detail: error.Message, statusCode: StatusCodes.Status400BadRequest);
        }
    }

    [HttpPost("{id:guid}/abandon")]
    public async Task<IActionResult> AbandonAsync(Guid id, CancellationToken cancellationToken)
    {
        try
        {
            return await service.AbandonAsync(UserId, id, cancellationToken) ? NoContent() : NotFound();
        }
        catch (PracticeSessionConflictException error)
        {
            return Problem(detail: error.Message, statusCode: StatusCodes.Status409Conflict);
        }
    }

    [HttpGet]
    public Task<IReadOnlyList<CompletedPracticeSession>> ListAsync(
        CancellationToken cancellationToken, [Range(0, int.MaxValue)] int offset = 0, [Range(1, 100)] int limit = 20)
        => service.ListCompletedAsync(UserId, offset, limit, cancellationToken);
}

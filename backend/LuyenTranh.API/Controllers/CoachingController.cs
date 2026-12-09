using LuyenTranh.Service.PracticeSessions;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace LuyenTranh.API.Controllers;

[ApiController]
[Authorize]
[EnableRateLimiting("coaching")]
[Route("api/coaching")]
public sealed class CoachingController(CoachingService service, IConfiguration configuration) : ControllerBase
{
    [HttpPost]
    public async Task<IActionResult> AdviseAsync(CoachingRequest result, CancellationToken token)
    {
        if (result.RhythmCorrect > result.Total || result.PitchCorrect > result.Total || result.Missed > result.Total)
            return BadRequest();
        var key = configuration["Coaching:ApiKey"];
        var model = configuration["Coaching:Model"]?.Trim();
        if (string.IsNullOrWhiteSpace(key))
            return Problem(detail: "Máy chủ chưa cấu hình trợ giảng AI.", statusCode: 503);
        try
        {
            var advice = await service.AdviseAsync(string.IsNullOrEmpty(model) ? "gemini-flash-latest" : model,
                key.Trim(), result, token);
            if (!string.IsNullOrWhiteSpace(advice)) return Ok(new { advice });
        }
        catch (Exception error) when (!token.IsCancellationRequested &&
            error is HttpRequestException or OperationCanceledException or System.Text.Json.JsonException or InvalidOperationException)
        {
            return Problem(detail: "Trợ giảng AI chưa phản hồi. Hãy thử lại.", statusCode: 502);
        }
        return Problem(detail: "Trợ giảng AI chưa trả lời. Hãy thử lại.", statusCode: 502);
    }
}

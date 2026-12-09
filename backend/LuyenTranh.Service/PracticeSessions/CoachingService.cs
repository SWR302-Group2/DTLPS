using System.ComponentModel.DataAnnotations;
using System.Net.Http.Json;
using System.Text.Json;

namespace LuyenTranh.Service.PracticeSessions;

public sealed record CoachingRequest(
    [Range(1, 10000)] int Total,
    [Range(0, 10000)] int RhythmCorrect,
    [Range(0, 10000)] int PitchCorrect,
    [Range(0, 10000)] int Missed,
    [Range(0, 10000)] int Extras);

public sealed class CoachingService(HttpClient client)
{
    public async Task<string?> AdviseAsync(string model, string key, CoachingRequest result,
        CancellationToken token)
    {
        using var request = new HttpRequestMessage(HttpMethod.Post,
            $"https://generativelanguage.googleapis.com/v1beta/models/{Uri.EscapeDataString(model)}:generateContent");
        request.Headers.Add("x-goog-api-key", key);
        request.Content = JsonContent.Create(new
        {
            generationConfig = new { maxOutputTokens = 2048 },
            systemInstruction = new
            {
                parts = new[] { new { text = "Bạn là trợ giảng đàn tranh. Viết ngắn gọn bằng tiếng Việt. Dựa vào số liệu, nêu điểm cần cải thiện và hai bài tập cụ thể. Không suy đoán kỹ thuật tay hay nốt sai khi không có dữ liệu." } }
            },
            contents = new[] { new { parts = new[] { new { text = JsonSerializer.Serialize(result) } } } }
        });
        using var response = await client.SendAsync(request, token);
        if (!response.IsSuccessStatusCode) return null;
        var document = await response.Content.ReadFromJsonAsync<JsonElement>(cancellationToken: token);
        if (!document.TryGetProperty("candidates", out var candidates) || candidates.ValueKind != JsonValueKind.Array
            || candidates.GetArrayLength() == 0 || !candidates[0].TryGetProperty("content", out var content)
            || !content.TryGetProperty("parts", out var parts) || parts.ValueKind != JsonValueKind.Array)
            return null;
        return string.Concat(parts.EnumerateArray()
            .Where(part => !part.TryGetProperty("thought", out var thought) || thought.ValueKind != JsonValueKind.True)
            .Select(part => part.TryGetProperty("text", out var value) && value.ValueKind == JsonValueKind.String
                ? value.GetString() : null)).Trim();
    }
}

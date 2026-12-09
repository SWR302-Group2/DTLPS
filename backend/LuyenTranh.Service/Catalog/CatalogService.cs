using System.ComponentModel.DataAnnotations;
using System.Globalization;
using LuyenTranh.Repository;

namespace LuyenTranh.Service.Catalog;

public sealed record PublishLessonRequest(
    [Required, StringLength(80), RegularExpression(@"[a-z0-9]+(-[a-z0-9]+)*")] string Code,
    [Required, StringLength(120)] string Title,
    [Required, StringLength(200)] string Source,
    [Range(40, 180)] int Bpm,
    int BeatsPerBar,
    [Required, StringLength(3000)] string Chart,
    [Range(1, int.MaxValue - 1)] int? CurrentVersion = null,
    [StringLength(2000)] string? Sections = null,
    bool Restore = false);

public sealed class CatalogValidationException(string message) : Exception(message);

public sealed class CatalogService(CatalogRepository repository, TimeProvider clock)
{
    private static readonly Dictionary<string, string?> Symbols = new(StringComparer.OrdinalIgnoreCase)
    {
        ["Hò"] = "ho", ["Xự"] = "xu", ["Xang"] = "xang", ["Xê"] = "xe", ["Cống"] = "cong", ["Nghỉ"] = null
    };

    public Task<bool> IsAdminAsync(Guid id, CancellationToken cancellationToken)
        => repository.IsAdminAsync(id, cancellationToken);

    public Task<IReadOnlyList<CatalogLesson>> ListAsync(CancellationToken cancellationToken)
        => repository.ListPublishedAsync(cancellationToken);

    public Task<IReadOnlyList<CatalogLesson>> ListForAdminAsync(CancellationToken token)
        => repository.ListPublishedAsync(token, includeRetired: true);

    public Task<CatalogStatistics> StatisticsAsync(CancellationToken token) => repository.StatisticsAsync(token);

    public Task<List<CatalogAccount>> ListAccountsAsync(int offset, CancellationToken token)
        => repository.ListAccountsAsync(offset, token);

    public Task<int> EnsureAccountAsync(Guid id, CancellationToken token) => repository.EnsureAccountAsync(id, token);

    public Task<int> SetAccountRoleAsync(Guid id, string role, CancellationToken token)
        => repository.SetAccountRoleAsync(id, role, token);

    public Task<int> RetireAsync(string code, CancellationToken token) => repository.RetireAsync(code, token);

    public async Task<CatalogLesson?> PublishAsync(Guid adminId, PublishLessonRequest request, CancellationToken cancellationToken)
    {
        if (request.Restore && request.CurrentVersion is null)
            throw new CatalogValidationException("Chọn phiên bản đã ẩn để xuất bản lại.");
        if (request.BeatsPerBar is not (2 or 4)) throw new CatalogValidationException("Chọn nhịp 2/4 hoặc 4/4.");
        var bars = request.Chart.Split('\n', StringSplitOptions.TrimEntries | StringSplitOptions.RemoveEmptyEntries);
        if (bars.Length is < 1 or > 16) throw new CatalogValidationException("Nhập từ 1 đến 16 ô nhịp, mỗi ô một dòng.");
        var notes = new List<CatalogNote>();
        for (var i = 0; i < bars.Length; i++)
        {
            var beat = 0m;
            var tokens = bars[i].Normalize().Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries);
            for (var j = 0; j < tokens.Length; j++)
            {
                var parts = tokens[j].Split('/', 2);
                var name = parts[0];
                var octave = name.EndsWith('+') ? 1 : name.EndsWith('-') ? -1 : 0;
                if (octave != 0) name = name[..^1];
                if (!Symbols.TryGetValue(name, out var symbol) || (symbol is null && octave != 0))
                    throw new CatalogValidationException($"Ô nhịp {i + 1} có ký hiệu chưa hợp lệ.");
                var length = 1m;
                if (parts.Length == 2 && (!decimal.TryParse(parts[1].Replace(',', '.'), NumberStyles.AllowDecimalPoint,
                    CultureInfo.InvariantCulture, out length) || length < 0.5m || length % 0.5m != 0))
                    throw new CatalogValidationException($"Ô nhịp {i + 1} cần trường độ theo bội của nửa phách.");
                if (length > request.BeatsPerBar - beat)
                    throw new CatalogValidationException($"Ô nhịp {i + 1} vượt quá {request.BeatsPerBar} phách.");
                notes.Add(new CatalogNote($"{i + 1}.{j + 1}", i + 1, beat, length, symbol, symbol is null ? null : octave));
                beat += length;
            }
            if (beat != request.BeatsPerBar)
                throw new CatalogValidationException($"Ô nhịp {i + 1} cần đủ {request.BeatsPerBar} phách.");
        }

        if (!notes.Any(note => note.Symbol is not null)) throw new CatalogValidationException("Bài tập cần ít nhất một nốt gảy.");
        var sections = new List<CatalogSection> { new("ca-bai", "Cả bài", 1, bars.Length) };
        var middle = bars.Length / 2;
        if (notes.Any(note => note.Bar <= middle && note.Symbol is not null)
            && notes.Any(note => note.Bar > middle && note.Symbol is not null))
        {
            sections.Add(new("cau-1", "Câu 1", 1, middle));
            sections.Add(new("cau-2", "Câu 2", middle + 1, bars.Length));
        }
        if (request.Sections is not null)
        {
            sections.RemoveRange(1, sections.Count - 1);
            var codes = new HashSet<string>(StringComparer.Ordinal) { "ca-bai" };
            foreach (var row in request.Sections.Split('\n', StringSplitOptions.TrimEntries | StringSplitOptions.RemoveEmptyEntries))
            {
                var fields = row.Split('|', StringSplitOptions.TrimEntries);
                if (fields.Length != 4 || fields[0].Length is < 1 or > 80
                    || !System.Text.RegularExpressions.Regex.IsMatch(fields[0], @"\A[a-z0-9]+(-[a-z0-9]+)*\z")
                    || !codes.Add(fields[0]) || fields[1].Length is < 1 or > 120
                    || !int.TryParse(fields[2], out var first) || !int.TryParse(fields[3], out var last)
                    || first < 1 || last < first || last > bars.Length
                    || !notes.Any(note => note.Bar >= first && note.Bar <= last && note.Symbol is not null))
                    throw new CatalogValidationException("Đoạn tập cần đúng định dạng mã|tên|ô đầu|ô cuối, mã riêng và phạm vi hợp lệ.");
                sections.Add(new(fields[0], fields[1], first, last));
            }
        }
        var lesson = new CatalogLesson(request.Code, (request.CurrentVersion ?? 0) + 1, request.Title.Trim(), request.Bpm, request.BeatsPerBar,
            bars.Length, true, notes, sections, request.Source.Trim());
        return await repository.PublishAsync(lesson, request.Source.Trim(), adminId, clock.GetUtcNow(), cancellationToken, request.Restore)
            ? lesson : null;
    }
}

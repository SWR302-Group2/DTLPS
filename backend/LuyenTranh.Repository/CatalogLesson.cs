namespace LuyenTranh.Repository;

public sealed record CatalogLesson(
    string Id, int Version, string Title, int Bpm, int BeatsPerBar, int Bars, bool Graded,
    IReadOnlyList<CatalogNote> Notes, IReadOnlyList<CatalogSection> Sections, string? Source = null,
    string Status = "published");

public sealed record CatalogNote(string Id, int Bar, decimal Beat, decimal Length, string? Symbol, int? Octave);
public sealed record CatalogSection(string Id, string Name, int FirstBar, int LastBar);

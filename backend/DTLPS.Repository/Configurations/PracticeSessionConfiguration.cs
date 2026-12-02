using DTLPS.Repository.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace DTLPS.Repository.Configurations;

public class PracticeSessionConfiguration : IEntityTypeConfiguration<PracticeSession>
{
    public void Configure(EntityTypeBuilder<PracticeSession> builder)
    {
        builder.ToTable("practice_sessions");

        // Khóa chính = mã lượt: ràng buộc duy nhất để mỗi lượt chỉ có một bản ghi.
        builder.HasKey(x => x.Id);
        builder.Property(x => x.Id).ValueGeneratedNever();

        builder.Property(x => x.SongVersion).HasMaxLength(100);
        builder.Property(x => x.InstrumentConfigVersion).HasMaxLength(100);
        builder.Property(x => x.Segment).HasMaxLength(100);

        // Truy vấn lịch sử theo tài khoản, mới nhất trước.
        builder.HasIndex(x => new { x.UserId, x.CompletedAt });
    }
}

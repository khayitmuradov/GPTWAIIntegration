using GPTW.Plus.Api.Entities;
using Microsoft.EntityFrameworkCore;

namespace GPTW.Plus.Api.Data;

public sealed class AppDbContext : DbContext
{
    public AppDbContext(DbContextOptions<AppDbContext> options) : base(options)
    {
    }

    public DbSet<GeneratedImage> GeneratedImages => Set<GeneratedImage>();
    public DbSet<GeneratedText> GeneratedTexts => Set<GeneratedText>();
    public DbSet<GeneratedVideo> GeneratedVideos => Set<GeneratedVideo>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<GeneratedImage>(e =>
        {
            e.ToTable("generated_images");
            e.HasKey(x => x.Id);
            e.Property(x => x.EstimatedCost).HasColumnType("numeric(10,4)");
        });

        modelBuilder.Entity<GeneratedText>(e =>
        {
            e.ToTable("generated_texts");
            e.HasKey(x => x.Id);
            e.Property(x => x.EstimatedCost).HasColumnType("numeric(10,4)");
        });

        modelBuilder.Entity<GeneratedVideo>(e =>
        {
            e.ToTable("generated_videos");
            e.HasKey(x => x.Id);
            e.Property(x => x.EstimatedCost).HasColumnType("numeric(10,4)");
        });
    }
}

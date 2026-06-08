using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace GPTW.Plus.Api.Migrations
{
    /// <inheritdoc />
    public partial class AddVideoEditFields : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "DetectedAspectRatio",
                table: "generated_videos",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<bool>(
                name: "IsEdit",
                table: "generated_videos",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<string>(
                name: "OriginalVideoUrl",
                table: "generated_videos",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "RequestedAspectRatio",
                table: "generated_videos",
                type: "text",
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "DetectedAspectRatio",
                table: "generated_videos");

            migrationBuilder.DropColumn(
                name: "IsEdit",
                table: "generated_videos");

            migrationBuilder.DropColumn(
                name: "OriginalVideoUrl",
                table: "generated_videos");

            migrationBuilder.DropColumn(
                name: "RequestedAspectRatio",
                table: "generated_videos");
        }
    }
}

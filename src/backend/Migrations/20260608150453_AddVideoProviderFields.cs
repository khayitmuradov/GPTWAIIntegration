using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace GPTW.Plus.Api.Migrations
{
    /// <inheritdoc />
    public partial class AddVideoProviderFields : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<bool>(
                name: "IsComparisonResult",
                table: "generated_videos",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<string>(
                name: "Provider",
                table: "generated_videos",
                type: "text",
                nullable: false,
                defaultValue: "OpenAI");

            migrationBuilder.AddColumn<string>(
                name: "Quality",
                table: "generated_videos",
                type: "text",
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "IsComparisonResult",
                table: "generated_videos");

            migrationBuilder.DropColumn(
                name: "Provider",
                table: "generated_videos");

            migrationBuilder.DropColumn(
                name: "Quality",
                table: "generated_videos");
        }
    }
}

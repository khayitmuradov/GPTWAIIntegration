using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace GPTW.Plus.Api.Migrations
{
    /// <inheritdoc />
    public partial class AddVideoSize : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "Size",
                table: "generated_videos",
                type: "text",
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "Size",
                table: "generated_videos");
        }
    }
}

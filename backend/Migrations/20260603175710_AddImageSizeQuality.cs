using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace GPTW.Plus.Api.Migrations
{
    /// <inheritdoc />
    public partial class AddImageSizeQuality : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "Quality",
                table: "generated_images",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "Size",
                table: "generated_images",
                type: "text",
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "Quality",
                table: "generated_images");

            migrationBuilder.DropColumn(
                name: "Size",
                table: "generated_images");
        }
    }
}

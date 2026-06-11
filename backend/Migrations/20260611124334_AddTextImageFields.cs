using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace GPTW.Plus.Api.Migrations
{
    /// <inheritdoc />
    public partial class AddTextImageFields : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "ImageFileName",
                table: "generated_texts",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "ImageUrl",
                table: "generated_texts",
                type: "text",
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "ImageFileName",
                table: "generated_texts");

            migrationBuilder.DropColumn(
                name: "ImageUrl",
                table: "generated_texts");
        }
    }
}

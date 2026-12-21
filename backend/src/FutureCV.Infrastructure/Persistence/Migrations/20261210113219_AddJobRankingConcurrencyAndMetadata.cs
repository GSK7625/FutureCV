using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace FutureCV.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddJobRankingConcurrencyAndMetadata : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<long>(
                name: "RankingNextRunVersion",
                table: "Jobs",
                type: "bigint",
                nullable: false,
                defaultValue: 0L);

            migrationBuilder.AddColumn<long>(
                name: "RankingPublishedVersion",
                table: "Jobs",
                type: "bigint",
                nullable: false,
                defaultValue: 0L);

            migrationBuilder.AddColumn<DateTime>(
                name: "AiScoredAt",
                table: "Applications",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "MatchAlgorithmVersion",
                table: "Applications",
                type: "character varying(64)",
                maxLength: 64,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "MatchScoreSource",
                table: "Applications",
                type: "character varying(32)",
                maxLength: 32,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "MatchStatus",
                table: "Applications",
                type: "character varying(64)",
                maxLength: 64,
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "RankingNextRunVersion",
                table: "Jobs");

            migrationBuilder.DropColumn(
                name: "RankingPublishedVersion",
                table: "Jobs");

            migrationBuilder.DropColumn(
                name: "AiScoredAt",
                table: "Applications");

            migrationBuilder.DropColumn(
                name: "MatchAlgorithmVersion",
                table: "Applications");

            migrationBuilder.DropColumn(
                name: "MatchScoreSource",
                table: "Applications");

            migrationBuilder.DropColumn(
                name: "MatchStatus",
                table: "Applications");
        }
    }
}

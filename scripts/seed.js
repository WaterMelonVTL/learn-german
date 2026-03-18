import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const dbName = process.env.D1_NAME ?? "learn-german";
const seedPath = new URL("../data/default.json", import.meta.url);

const rawData = readFileSync(seedPath, "utf8");
const entries = JSON.parse(rawData);

if (!Array.isArray(entries)) {
	throw new Error("default.json must contain an array of words");
}

const now = Date.now();
const statements = entries.map((entry) => toInsertStatement(entry, now)).filter(Boolean);
const seedSql = ["BEGIN TRANSACTION;", ...statements, "COMMIT;"]
	.filter((line) => line.length > 0)
	.join("\n");

const tempFile = join(tmpdir(), `seed-${Date.now()}.sql`);
writeFileSync(tempFile, seedSql, "utf8");

if (statements.length > 0) {
	runWrangler(["d1", "execute", dbName, "--file", tempFile]);
}

console.log(`Seeded ${statements.length} words into ${dbName}.`);

function toInsertStatement(entry, nowMs) {
	if (!entry || typeof entry !== "object") {
		return "";
	}
	const german = sanitizeString(entry.german);
	const french = sanitizeString(entry.french);
	if (!german || !french) {
		return "";
	}
	const category = sanitizeString(entry.category) ?? "";
	const gender = sanitizeString(entry.gender) ?? "";
	const tags = Array.isArray(entry.tags) ? entry.tags.filter((tag) => typeof tag === "string") : [];
	const metadata = entry.metadata !== undefined ? JSON.stringify(entry.metadata) : "";

	return `INSERT INTO words (owner_id, german, french, category, gender, tags, metadata, created_at)
VALUES (NULL, '${escapeSql(german)}', '${escapeSql(french)}', '${escapeSql(category)}', '${escapeSql(gender)}', '${escapeSql(JSON.stringify(tags))}', '${escapeSql(metadata)}', ${nowMs});`;
}

function sanitizeString(value) {
	if (typeof value !== "string") {
		return null;
	}
	const trimmed = value.trim();
	return trimmed.length > 0 ? trimmed : null;
}

function escapeSql(value) {
	return value.replace(/'/g, "''");
}

function runWrangler(args) {
	const command = formatCommand(["npx", "wrangler", ...args]);
	console.log(`\nRunning: ${command}`);
	const result = spawnSync("npx", ["wrangler", ...args], { stdio: "inherit" });
	if (result.status !== 0) {
		console.error(`\nCommand failed. You can run it manually:`);
		console.error(command);
		throw new Error(`wrangler command failed: ${args.join(" ")}`);
	}
}

function formatCommand(args) {
	return args
		.map((arg) => {
			if (arg.includes(" ") || arg.includes("\t")) {
				return `"${arg}"`;
			}
			return arg;
		})
		.join(" ");
}

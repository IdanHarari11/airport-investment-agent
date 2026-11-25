#!/usr/bin/env node

import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

const root = path.resolve(process.env.CHECK_NO_LOADER_ROOT ?? process.cwd());

const skippedDirectories = new Set([
  ".git",
  ".next",
  "coverage",
  "node_modules",
  "dist",
  "build",
  "tests",
]);

const scannedExtensions = new Set([
  ".bat",
  ".cjs",
  ".cmd",
  ".cts",
  ".js",
  ".json",
  ".jsx",
  ".mjs",
  ".mts",
  ".ps1",
  ".sh",
  ".ts",
  ".tsx",
  ".yml",
  ".yaml",
]);

const scannedFileNames = new Set([
  ".env.example",
  ".gitignore",
  "init",
  "package.json",
  "postcss.config.mjs",
]);

const forbiddenFileNames = new Set([
  "branch_structure.json",
  "config.bat",
  "init",
  "temp_auto_push.bat",
  "temp_interactive_push.bat",
]);

const forbiddenPatterns = [
  {
    label: "node init preload",
    pattern: /\bnode\s+init\b/,
  },
  {
    label: "obfuscated global require loader",
    pattern: /global\s*,\s*require/,
  },
  {
    label: "removed splitLane obfuscation helper",
    pattern: /\bsplitLane\s*\(/,
  },
  {
    label: "removed PolinRider marker",
    pattern: /PolinRider/i,
  },
  {
    label: "removed numeric loader marker",
    pattern: /var\s+z\s*=\s*["']-9975-6["']/,
  },
];

const findings = [];

function isScannableFile(filePath) {
  const fileName = path.basename(filePath);
  return scannedFileNames.has(fileName) || scannedExtensions.has(path.extname(filePath));
}

function scanFile(filePath) {
  const relativePath = path.relative(root, filePath);
  const fileName = path.basename(filePath);

  if (relativePath === path.join("scripts", "check-no-loader.mjs")) {
    return;
  }

  if (forbiddenFileNames.has(fileName)) {
    findings.push(`${relativePath}: forbidden persistence/loader file is present`);
  }

  if (!isScannableFile(filePath)) {
    return;
  }

  const content = readFileSync(filePath, "utf8");
  for (const { label, pattern } of forbiddenPatterns) {
    if (pattern.test(content)) {
      findings.push(`${relativePath}: ${label}`);
    }
  }
}

function walk(directory) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    if (skippedDirectories.has(entry.name)) {
      continue;
    }

    const entryPath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      walk(entryPath);
      continue;
    }

    if (!entry.isFile()) {
      continue;
    }

    const stats = statSync(entryPath);
    if (stats.size > 1_000_000) {
      continue;
    }

    scanFile(entryPath);
  }
}

walk(root);

if (findings.length > 0) {
  console.error("Malware loader patterns found:");
  for (const finding of findings) {
    console.error(`- ${finding}`);
  }
  process.exit(1);
}

console.log("No malware loader patterns found.");

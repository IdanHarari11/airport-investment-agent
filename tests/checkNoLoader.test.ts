import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { afterEach, describe, expect, it } from "vitest";

const createdDirs: string[] = [];
const scriptPath = path.join(process.cwd(), "scripts", "check-no-loader.mjs");

function makeFixture(): string {
  const dir = mkdtempSync(path.join(tmpdir(), "check-no-loader-"));
  createdDirs.push(dir);
  return dir;
}

function runGuard(root: string) {
  return spawnSync(process.execPath, [scriptPath], {
    cwd: process.cwd(),
    env: { ...process.env, CHECK_NO_LOADER_ROOT: root },
    encoding: "utf8",
  });
}

afterEach(() => {
  for (const dir of createdDirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true });
  }
});

describe("check-no-loader security guard", () => {
  it("passes for a clean project", () => {
    const root = makeFixture();
    writeFileSync(
      path.join(root, "package.json"),
      JSON.stringify({ scripts: { build: "next build" } }),
    );

    const result = runGuard(root);

    expect(result.status).toBe(0);
    expect(result.stdout).toContain("No malware loader patterns found");
  });

  it("fails when a package script preloads the removed init loader", () => {
    const root = makeFixture();
    writeFileSync(
      path.join(root, "package.json"),
      JSON.stringify({ scripts: { build: "node init && next build" } }),
    );

    const result = runGuard(root);

    expect(result.status).toBe(1);
    expect(result.stderr).toContain("node init preload");
  });
});

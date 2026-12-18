import assert from "node:assert/strict";
import { mkdtemp, mkdir, rm, writeFile, symlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { resolveSourceFile } from "../src/process/video-processor.js";

async function withTempDirectory<T>(action: (root: string) => Promise<T>): Promise<T> {
  const root = await mkdtemp(path.join(tmpdir(), "discord-tube-worker-"));
  try {
    return await action(root);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
}

test("source resolver accepts a regular file inside the media workspace", async () => {
  await withTempDirectory(async (root) => {
    await mkdir(path.join(root, "uploads"));
    await writeFile(path.join(root, "uploads", "clip.mp4"), Buffer.from("sample-video"));
    const actual = await resolveSourceFile(root, "uploads/clip.mp4", 1024);
    assert.equal(actual, path.join(root, "uploads", "clip.mp4"));
  });
});

test("source resolver rejects path traversal before reading the file", async () => {
  await withTempDirectory(async (root) => {
    await assert.rejects(
      resolveSourceFile(root, "../../outside.mp4", 1024),
      /outside the isolated video workspace/
    );
  });
});

test("source resolver rejects symlinks which point outside the workspace", async () => {
  await withTempDirectory(async (root) => {
    const outsideRoot = await mkdtemp(path.join(tmpdir(), "discord-tube-outside-"));
    try {
      const outsideFile = path.join(outsideRoot, "clip.mp4");
      await writeFile(outsideFile, Buffer.from("outside"));
      await symlink(outsideFile, path.join(root, "external.mp4"));
      await assert.rejects(
        resolveSourceFile(root, "external.mp4", 1024),
        /Resolved source file is outside/
      );
    } finally {
      await rm(outsideRoot, { recursive: true, force: true });
    }
  });
});

test("source resolver rejects zero-length and oversized files", async () => {
  await withTempDirectory(async (root) => {
    await writeFile(path.join(root, "empty.mp4"), Buffer.alloc(0));
    await writeFile(path.join(root, "large.mp4"), Buffer.from("123456789"));
    await assert.rejects(resolveSourceFile(root, "empty.mp4", 1024), /invalid size/);
    await assert.rejects(resolveSourceFile(root, "large.mp4", 4), /invalid size/);
  });
});

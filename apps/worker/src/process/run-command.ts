import { spawn } from "node:child_process";

export type CommandOptions = {
  timeoutMs: number;
  maximumOutputBytes: number;
};

const DEFAULT_OPTIONS: CommandOptions = {
  timeoutMs: 30 * 60 * 1000,
  maximumOutputBytes: 2 * 1024 * 1024
};

export function runCommand(
  command: string,
  args: string[],
  options: Partial<CommandOptions> = {}
): Promise<string> {
  const settings = { ...DEFAULT_OPTIONS, ...options };

  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      shell: false,
      stdio: ["ignore", "pipe", "pipe"]
    });
    let stdout = "";
    let stderr = "";
    let stdoutBytes = 0;
    let settled = false;

    const timeout = setTimeout(() => {
      fail(new Error(command + " exceeded its execution timeout."));
    }, settings.timeoutMs);

    const cleanup = () => clearTimeout(timeout);
    const fail = (error: Error) => {
      if (settled) return;
      settled = true;
      cleanup();
      child.kill("SIGKILL");
      reject(error);
    };

    child.stdout.setEncoding("utf8").on("data", (chunk: string) => {
      if (settled) return;
      stdoutBytes += Buffer.byteLength(chunk, "utf8");
      if (stdoutBytes > settings.maximumOutputBytes) {
        fail(new Error(command + " exceeded the allowed output size."));
        return;
      }
      stdout += chunk;
    });

    child.stderr.setEncoding("utf8").on("data", (chunk: string) => {
      if (!settled) stderr = (stderr + chunk).slice(-8000);
    });

    child.once("error", (error) => fail(new Error(command + " could not start: " + error.message)));
    child.once("close", (code, signal) => {
      if (settled) return;
      settled = true;
      cleanup();
      if (code === 0) {
        resolve(stdout.trim());
        return;
      }
      reject(new Error(
        command + " exited with code " + String(code) +
        (signal ? " after signal " + signal : "") +
        (stderr ? ": " + stderr.slice(-1200) : "")
      ));
    });
  });
}

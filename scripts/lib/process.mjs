import { spawn } from "node:child_process";

export const log = (message) => console.log(`\x1b[36m[parklink]\x1b[0m ${message}`);
export const fail = (message) => console.error(`\x1b[31m[parklink]\x1b[0m ${message}`);

/**
 * Runs a command to completion, streaming its output. Rejects on non-zero exit so
 * callers fail fast instead of continuing with a half-prepared stack.
 */
// On Windows commands run through a shell (needed to resolve npx.cmd), which would split
// an argument such as `-g "gate flow"` at the space, so such arguments are quoted.
// cmd.exe also treats | & < > ^ ( ) as operators, so `-g "a|b"` would otherwise become a pipe.
const quoteForShell = (arg) => (/[\s"|&<>^()]/.test(arg) ? `"${arg.replace(/"/g, '\\"')}"` : arg);

export function run(command, args, { cwd, env, quiet = false } = {}) {
  const useShell = process.platform === "win32";
  return new Promise((resolve, reject) => {
    const child = spawn(command, useShell ? args.map(quoteForShell) : args, {
      cwd,
      env: { ...process.env, ...env },
      stdio: quiet ? ["ignore", "pipe", "pipe"] : "inherit",
      shell: useShell,
    });

    let output = "";
    if (quiet) {
      child.stdout.on("data", (chunk) => (output += chunk));
      child.stderr.on("data", (chunk) => (output += chunk));
    }

    child.on("error", reject);
    child.on("exit", (code) => {
      if (code === 0) {
        resolve(output);
        return;
      }
      const details = quiet && output ? `\n${output.trim()}` : "";
      reject(new Error(`"${command} ${args.join(" ")}" exited with code ${code}${details}`));
    });
  });
}

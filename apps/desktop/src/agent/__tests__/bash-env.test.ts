import { chmod, mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  createBashEnvironment,
  createNativeBashEnvironment,
  extendPath,
  resolveInteractivePath,
  resolveLoginPath,
  resolvePowerShellProgram,
  resolveUserBunPath,
  sandboxShell,
} from "../bash-env";
import { shellInvocation } from "../bash-execution";

describe("createBashEnvironment", () => {
  it("uses the host-specific Bun executable name", () => {
    expect(path.basename(resolveUserBunPath("/home/pine", "win32"))).toBe(
      "bun.exe",
    );
    expect(path.basename(resolveUserBunPath("/Users/pine", "darwin"))).toBe(
      "bun",
    );
  });

  it("prepends the project bin directory to the login PATH", () => {
    const environment = createBashEnvironment(
      { HOME: "/Users/dev", LANG: "en_US.UTF-8" },
      "/pine/tmp",
      "/opt/homebrew/bin:/usr/bin:/bin",
      "/project",
    );

    expect(environment.PATH).toBe(
      "/project/node_modules/.bin:/opt/homebrew/bin:/usr/bin:/bin",
    );
  });

  it("keeps the real HOME and redirects tool caches into the temporary directory", () => {
    const environment = createBashEnvironment(
      { HOME: "/Users/dev", LC_ALL: "zh_CN.UTF-8" },
      "/pine/tmp",
      "/usr/bin:/bin",
      "/project",
    );

    expect(environment.HOME).toBe("/Users/dev");
    expect(environment.TMPDIR).toBe("/pine/tmp");
    expect(environment.TMPPREFIX).toBe("/pine/tmp/zsh");
    expect(environment.npm_config_cache).toBe("/pine/tmp/npm-cache");
    expect(environment.BUN_INSTALL_CACHE_DIR).toBe("/pine/tmp/bun-cache");
    expect(environment.XDG_CACHE_HOME).toBe("/pine/tmp/xdg-cache");
    expect(environment.LC_ALL).toBe("zh_CN.UTF-8");
  });

  it("keeps tools from waiting for interactive input", () => {
    const environment = createBashEnvironment(
      { GIT_SSH_COMMAND: "ssh -i key" },
      "/pine/tmp",
      "/usr/bin:/bin",
      "/project",
    );

    expect(environment).toMatchObject({
      GIT_TERMINAL_PROMPT: "0",
      GIT_SSH_COMMAND: "ssh -o BatchMode=yes",
      GIT_PAGER: "cat",
      PIP_NO_INPUT: "1",
      npm_config_yes: "true",
      HOMEBREW_NO_AUTO_UPDATE: "1",
    });
  });

  it("falls back to a temporary home when the source has none", () => {
    const environment = createBashEnvironment(
      {},
      "/pine/tmp",
      "/usr/bin:/bin",
      "/project",
    );

    expect(environment.HOME).toBe("/pine/tmp/home");
  });
});

describe("resolveLoginPath", () => {
  it("resolves a non-empty PATH", async () => {
    const loginPath = await resolveLoginPath();
    expect(loginPath.length).toBeGreaterThan(0);
    expect(loginPath).toContain("/bin");
  });

  it("keeps the inherited PATH outside macOS", async () => {
    expect(await resolveLoginPath("linux")).toBe(process.env.PATH);
  });
});

describe.skipIf(process.platform === "win32")("interactive PATH", () => {
  async function withShell(
    script: string,
    run: (shell: string) => Promise<void>,
  ) {
    const directory = await mkdtemp(path.join(os.tmpdir(), "pine-shell-"));
    const shell = path.join(directory, "shell");
    await writeFile(shell, `#!/bin/sh\n${script}\n`);
    await chmod(shell, 0o755);
    try {
      await run(shell);
    } finally {
      await rm(directory, { recursive: true, force: true });
    }
  }

  it("reads the PATH past what startup files print and leave running", () =>
    withShell(
      'echo "Welcome back"; sleep 30 & PATH="/home/me/.local/bin:$PATH"; eval "$4"',
      async (shell) => {
        const started = Date.now();
        const found = await resolveInteractivePath(shell);
        expect(found?.startsWith("/home/me/.local/bin:")).toBe(true);
        expect(found).not.toContain("Welcome");
        expect(Date.now() - started).toBeLessThan(4_000);
      },
    ));

  it("gives up on a shell that waits, fails or does not exist", async () => {
    await withShell("sleep 30", async (shell) => {
      expect(await resolveInteractivePath(shell, 200)).toBeNull();
    });
    await withShell("exit 1", async (shell) => {
      expect(await resolveInteractivePath(shell)).toBeNull();
    });
    expect(await resolveInteractivePath("/no/such/shell")).toBeNull();
  });

  it("only adds folders after those already there", () => {
    expect(extendPath("/opt/bin:/usr/bin", "/me/bin:/usr/bin:/opt/bin")).toBe(
      "/opt/bin:/usr/bin:/me/bin",
    );
    expect(extendPath("/usr/bin", null)).toBe("/usr/bin");
  });
});

describe("sandbox shell", () => {
  it("uses zsh on macOS and bash on Linux", () => {
    expect(sandboxShell("darwin")).toEqual({
      executable: "/bin/zsh",
      kind: "zsh",
    });
    expect(sandboxShell("linux")).toEqual({
      executable: "/bin/bash",
      kind: "bash",
    });
  });

  it("skips user startup files and keeps pipeline failures", () => {
    expect(shellInvocation("bash", "echo 'hi' | cat")).toBe(
      "exec /bin/bash --noprofile --norc -o pipefail -c 'echo '\\''hi'\\'' | cat'",
    );
    expect(shellInvocation("zsh", "true")).toBe(
      "exec /bin/zsh -f -o pipefail -o no_bg_nice -c 'true'",
    );
  });
});

describe.skipIf(process.platform === "win32")("PowerShell program", () => {
  async function fakePowerShell(script: string) {
    const directory = await mkdtemp(path.join(os.tmpdir(), "pine-pwsh-"));
    const executable = path.join(directory, "pwsh.exe");
    await writeFile(executable, `#!/bin/sh\n${script}\n`);
    await chmod(executable, 0o755);
    return { directory, executable };
  }

  it("asks the program for its version once", async () => {
    const { directory, executable } = await fakePowerShell("echo 7.4.6");
    try {
      const resolve = () => resolvePowerShellProgram("win32", () => executable);
      const expected = { version: "7.4.6" };
      expect(await resolve()).toMatchObject(expected);
      await writeFile(executable, "#!/bin/sh\nexit 1\n");
      expect(await resolve()).toMatchObject(expected);
    } finally {
      await rm(directory, { recursive: true, force: true });
    }
  });

  it("leaves the version out when the program gives none", async () => {
    const { directory, executable } = await fakePowerShell("echo oops; exit 1");
    try {
      expect(
        await resolvePowerShellProgram("win32", () => executable),
      ).not.toHaveProperty("version");
    } finally {
      await rm(directory, { recursive: true, force: true });
    }
  });

  it("leaves the version out when the program cannot even start", async () => {
    // A null byte makes every system throw instead of reporting an error.
    expect(
      await resolvePowerShellProgram("win32", () => "C:\\damaged\0\\pwsh.exe"),
    ).toEqual({ program: "pwsh.exe" });
  });

  it("does not apply when there is no PowerShell", async () => {
    expect(await resolvePowerShellProgram("darwin")).toBeUndefined();
    expect(
      await resolvePowerShellProgram("win32", () => {
        throw new Error("No PowerShell executable found.");
      }),
    ).toBeUndefined();
  });
});

describe("native execution environment", () => {
  it("preserves native temp, credentials and proxy settings without mutating the source", () => {
    const source = {
      TMPDIR: "/native/tmp",
      HTTPS_PROXY: "http://localhost:1234",
      TEST_TOKEN: "fixture",
      XDG_CACHE_HOME: "/native/cache",
    };
    const result = createNativeBashEnvironment(source, "/usr/bin", "/project");
    expect(result).toMatchObject(source);
    expect(result.PATH).toBe("/project/node_modules/.bin:/usr/bin");
    expect(source).not.toHaveProperty("PATH");
  });

  it("adds non-interactive defaults without overriding the user's values", () => {
    const result = createNativeBashEnvironment(
      { GIT_SSH_COMMAND: "ssh -i ~/.ssh/work", PAGER: "less" },
      "/usr/bin",
      "/project",
    );
    expect(result.GIT_SSH_COMMAND).toBe("ssh -i ~/.ssh/work");
    expect(result.PAGER).toBe("less");
    expect(result.GIT_TERMINAL_PROMPT).toBe("0");
    expect(result.HOMEBREW_NO_AUTO_UPDATE).toBe("1");
  });
});

// @vitest-environment node
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createSessionPowerShell, findPowerShell } from "../bash-env";
import {
  createNativePowerShellOperations,
  loadLocalShellOperations,
} from "../native-powershell";
import {
  findPinePowerShell,
  isPersonalPowerShell,
  PINE_POWERSHELL,
  pinePowerShellExecutable,
  pinePowerShellRuntimePaths,
} from "../pinePowerShell";

let directory: string;
beforeEach(async () => {
  directory = await mkdtemp(path.join(os.tmpdir(), "pine-powershell-"));
});
afterEach(async () => {
  await rm(directory, { force: true, recursive: true });
});

async function install(version: string): Promise<string> {
  const executable = pinePowerShellExecutable(directory, version);
  await mkdir(path.dirname(executable), { recursive: true });
  await writeFile(executable, "");
  return executable;
}

describe("Pine's own PowerShell", () => {
  it("is found once a version is complete, the newest first", async () => {
    expect(findPinePowerShell(undefined)).toBeUndefined();
    expect(findPinePowerShell(path.join(directory, "none"))).toBeUndefined();
    await mkdir(path.join(directory, `${PINE_POWERSHELL.version}.partial`));
    expect(findPinePowerShell(directory)).toBeUndefined();
    const older = await install("7.6.10");
    await install("7.6.9");
    expect(findPinePowerShell(directory)).toBe(older);
    const current = await install(PINE_POWERSHELL.version);
    expect(findPinePowerShell(directory)).toBe(current);
  });

  it("opens only its own folder to the sandbox", async () => {
    const executable = await install(PINE_POWERSHELL.version);
    expect(pinePowerShellRuntimePaths(executable, directory)).toEqual([
      path.dirname(executable),
    ]);
    expect(pinePowerShellRuntimePaths("/other/pwsh.exe", directory)).toEqual(
      [],
    );
    expect(pinePowerShellRuntimePaths(executable, undefined)).toEqual([]);
  });
});

describe("choosing a PowerShell", () => {
  const installed7 = String.raw`C:\Program Files\PowerShell\7\pwsh.exe`;
  const windows = String.raw`C:\Windows\System32\WindowsPowerShell\v1.0\powershell.exe`;
  const none = () => {
    throw new Error("No PowerShell executable found.");
  };

  it("prefers an installed 7, then Pine's, then 5.1", () => {
    expect(
      findPowerShell(
        () => installed7,
        () => "own",
      ),
    ).toBe(installed7);
    expect(
      findPowerShell(
        () => windows,
        () => "own",
      ),
    ).toBe("own");
    expect(
      findPowerShell(
        () => windows,
        () => undefined,
      ),
    ).toBe(windows);
    expect(findPowerShell(none, () => "own")).toBe("own");
    expect(() => findPowerShell(none, () => undefined)).toThrow("No Power");
  });

  it.each([
    String.raw`C:\Users\me\AppData\Local\Microsoft\WindowsApps\pwsh.exe`,
    String.raw`C:\Program Files\WindowsApps\Microsoft.PowerShell_7.7.1.0_x64__8wekyb3d8bbwe\pwsh.exe`,
  ])("passes over a Store package: %s", (store) => {
    const pick = (own?: string, shared?: string) =>
      findPowerShell(
        () => store,
        () => own,
        () => shared,
      );
    expect(pick("own", installed7)).toBe(installed7);
    expect(pick("own", windows)).toBe("own");
    expect(pick(undefined, windows)).toBe(windows);
    // Commands outside the sandbox can still run it.
    expect(pick()).toBe(store);
  });

  it.each([
    [String.raw`C:\Users\me\scoop\shims\pwsh.exe`, true],
    [String.raw`c:\users\ME\scoop\apps\pwsh\current\pwsh.exe`, true],
    [String.raw`C:\Users\me\.dotnet\tools\pwsh.exe`, true],
    [String.raw`C:\Users\meredith\pwsh.exe`, false],
    [String.raw`C:\ProgramData\scoop\shims\pwsh.exe`, false],
    [String.raw`D:\PowerShell\pwsh.exe`, false],
    [installed7, false],
  ])("knows whether %s is one user's alone: %s", (executable, personal) => {
    expect(isPersonalPowerShell(executable, String.raw`C:\Users\me`)).toBe(
      personal,
    );
  });

  it("stays the same for a session until its program is gone", async () => {
    const first = path.join(directory, "powershell.exe");
    const second = path.join(directory, "pwsh.exe");
    await writeFile(first, "");
    await writeFile(second, "");
    const find = vi.fn(() => first);
    const session = createSessionPowerShell(find);
    expect(session.executable()).toBe(first);
    expect((await session.program())?.program).toBe("powershell.exe");

    // Downloaded while the session is open.
    find.mockReturnValue(second);
    expect(session.executable()).toBe(first);
    expect((await session.program())?.program).toBe("powershell.exe");
    expect(createSessionPowerShell(find).executable()).toBe(second);

    await rm(first);
    expect((await session.program())?.program).toBe("pwsh.exe");
    expect(session.executable()).toBe(second);
  });

  it("names nothing when there is no PowerShell", async () => {
    expect(await createSessionPowerShell(none).program()).toBeUndefined();
  });
});

describe("native PowerShell commands", () => {
  async function run(executable: string, command: string) {
    const exec = vi.fn().mockResolvedValue({ exitCode: 0 });
    const create =
      vi.fn<
        (
          name: string,
          resolve: () => { shell: string },
        ) => { exec: typeof exec }
      >();
    create.mockReturnValue({ exec });
    const operations = await createNativePowerShellOperations(
      {
        executable: () => executable,
        program: () => Promise.resolve(undefined),
      },
      () => Promise.resolve(create),
    );
    await operations.exec(command, "/work", { env: {}, onData: () => {} });
    return {
      shell: create.mock.calls[0][1]().shell,
      command: exec.mock.calls[0][0] as string,
      env: exec.mock.calls[0][2].env as NodeJS.ProcessEnv,
    };
  }

  it("runs the session's PowerShell, correcting exit codes only on 5.1", async () => {
    const seven = await run("/own/pwsh.exe", "a && b");
    expect(seven.shell).toBe("/own/pwsh.exe");
    expect(seven.command).toMatch(/\na && b$/);
    expect(seven.env.POWERSHELL_TELEMETRY_OPTOUT).toBe("1");
    const five = await run("/windows/powershell.exe", "a");
    expect(five.command).toMatch(/\na\n;\n[\s\S]*exit 1$/);
    expect((await run("/windows/powershell.exe", "a `")).command).toMatch(
      /\na `$/,
    );
  });

  // Pine imports it past pi's exports; an upgrade that moves it fails here.
  it.skipIf(process.platform === "win32")(
    "still finds pi's executor",
    async () => {
      const create = await loadLocalShellOperations();
      let output = "";
      const result = await create("sh", () => ({
        shell: "/bin/sh",
        args: ["-c"],
      })).exec("echo ok; exit 3", os.tmpdir(), {
        onData: (chunk) => (output += chunk.toString()),
      });
      expect({ output, result }).toEqual({
        output: "ok\n",
        result: { exitCode: 3 },
      });
    },
  );
});

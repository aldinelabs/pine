import { expect, it, vi } from "vitest";
import {
  CLIENT_VERSION_HEADER,
  OCTAVO_NOTICE_HEADER,
  parseOctavoNotice,
} from "../notice";
import { createOctavoFetch } from "../octavo";

const NOTICE = {
  id: "n1",
  type: "banner",
  level: "warning",
  title: { "en-US": "Maintenance" },
  text: { "en-US": "Back at 03:00.", "zh-CN": "凌晨 3 点恢复。🌲" },
};
const encode = (value: unknown) =>
  Buffer.from(JSON.stringify(value)).toString("base64url");

it("reads a notice in all its languages", () => {
  expect(parseOctavoNotice(encode(NOTICE))).toEqual(NOTICE);
  // A field this client does not know, and a text it cannot show.
  expect(
    parseOctavoNotice(
      encode({ ...NOTICE, link: "x", text: { ...NOTICE.text, "fr-FR": 1 } }),
    ),
  ).toEqual(NOTICE);
});

it("shows nothing for a notice it cannot read", () => {
  for (const header of [
    "",
    "%%%",
    encode("text"),
    encode({ ...NOTICE, id: "" }),
    encode({ ...NOTICE, type: "toast" }),
    encode({ ...NOTICE, level: "fatal" }),
    encode({ ...NOTICE, text: { "zh-CN": "只有中文" } }),
  ])
    expect(parseOctavoNotice(header)).toBeUndefined();
});

it("tells the version with each request and passes on what a reply says", async () => {
  const answers = [
    new Response("{}", { headers: { [OCTAVO_NOTICE_HEADER]: encode(NOTICE) } }),
    new Response("{}", { status: 502 }),
    new Response("{}", {
      status: 503,
      headers: { [OCTAVO_NOTICE_HEADER]: encode(NOTICE) },
    }),
    new Response("{}"),
    new Response("{}", { headers: { [OCTAVO_NOTICE_HEADER]: "%%%" } }),
  ];
  const fetch = vi.fn((_url: string, _init?: RequestInit) =>
    Promise.resolve(answers.shift() ?? new Response("{}")),
  );
  const onNotice = vi.fn();
  const octavoFetch = createOctavoFetch({
    octavoUrl: "https://octavo.test",
    accessToken: () => Promise.resolve("token"),
    fetch,
    version: "0.43.0",
    onNotice,
  });
  for (let count = answers.length; count > 0; count -= 1)
    await octavoFetch("https://octavo.test/v1/usage");
  // A failure without a notice and an unreadable one say nothing.
  expect(onNotice.mock.calls).toEqual([[NOTICE], [NOTICE], [null]]);
  const headers = new Headers(fetch.mock.calls[0]?.[1]?.headers);
  expect(headers.get(CLIENT_VERSION_HEADER)).toBe("0.43.0");
});

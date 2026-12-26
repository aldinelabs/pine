import { describe, expect, it } from "vitest";
import {
  DEFAULT_NETWORK_PROXY_SETTINGS,
  isNetworkProxySettings,
  parseNetworkProxyAddress,
  parseNetworkProxyBypass,
  readNetworkProxySettings,
} from "../networkProxy";

describe("parseNetworkProxyAddress", () => {
  it.each([
    ["127.0.0.1:7890", "http://127.0.0.1:7890"],
    [" http://proxy.example.com:8080/ ", "http://proxy.example.com:8080"],
    ["https://proxy.example.com", "https://proxy.example.com"],
  ])("reads %s", (text, url) => {
    expect(parseNetworkProxyAddress(text)).toEqual({ url });
  });

  it.each([
    ["", "invalid"],
    ["http://", "invalid"],
    ["http://proxy.example.com/path", "invalid"],
    ["socks5://127.0.0.1:1080", "protocol"],
    ["http://user:secret@proxy.example.com", "credentials"],
  ])("refuses %j as %s", (text, problem) => {
    expect(parseNetworkProxyAddress(text)).toEqual({ problem });
  });
});

it("reads the hosts to reach directly", () => {
  expect(
    parseNetworkProxyBypass(
      "*.Example.com, .example.com；192.168.1.10:8080\nnas 10.0.0.0/8 *",
    ),
  ).toEqual({
    hosts: ["example.com", "192.168.1.10:8080", "nas"],
    invalid: ["10.0.0.0/8", "*"],
  });
});

it("accepts only settings it could have produced", () => {
  const settings = {
    mode: "manual",
    url: "http://127.0.0.1:7890",
    bypass: ["example.com"],
  };
  expect(isNetworkProxySettings(settings)).toBe(true);
  expect(isNetworkProxySettings(DEFAULT_NETWORK_PROXY_SETTINGS)).toBe(true);
  for (const change of [
    { url: "" },
    { url: "127.0.0.1:7890" },
    { url: "socks5://127.0.0.1:1080" },
    { bypass: ["a.com,b.com"] },
    { bypass: ["10.0.0.0/8"] },
    { mode: "auto" },
  ])
    expect(isNetworkProxySettings({ ...settings, ...change })).toBe(false);
});

it("carries over the switch of earlier versions", () => {
  const url = "http://127.0.0.1:7890";
  const bypass = ["nas"];
  const read = readNetworkProxySettings;
  expect(read({ enabled: true, url, bypass })).toEqual({
    mode: "manual",
    url,
    bypass,
  });
  expect(read({ enabled: false, url, bypass })).toEqual({
    mode: "system",
    url,
    bypass,
  });
  expect(read({ mode: "none", url, bypass })).toEqual({
    mode: "none",
    url,
    bypass,
  });
  expect(read({ enabled: true, url: "", bypass: [] })).toBeUndefined();
  expect(read(undefined)).toBeUndefined();
});

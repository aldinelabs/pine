# Pine Computer Use third-party notice

Pine Computer Use includes a modified copy of
[`munim-computer-use`](https://github.com/munimtechnologies/munim-computer-use)
version 0.17.2, commit `a41b6d2` (tag `v0.17.2`).

Copyright 2026 Munim, Inc. The upstream work is licensed under the Apache
License 2.0; see `LICENSE.upstream`.

Pine runs the server under its own identity through the upstream embedder
profile (`pine-identity.json`, passed with `--profile`): Pine's support
directory, browser bridge socket, agent-cursor overlay app and bundle id,
native-messaging host name and browser extension id, so a standalone Munim
install on the same machine is never shared. The browser extension is built
with upstream's `scripts/build-extension.mjs` under Pine's name, tab-group
title and stable extension key.

Pine's source modifications are branding and macOS input fixes:

- the Chrome extension uses Pine artwork;
- the agent pointer keeps Munim's geometry and motion but uses Pine's warm
  olive palette across native overlays and the browser page overlay (whose
  element id is Pine's own);
- error messages the agent reads name the Pine Computer Use extension and
  point to Pine's `install_pine_browser_extension` tool, and the
  `browser_request_credentials` description no longer cites another host
  app's secret prompt as an example;
- on macOS 27 and later, pointer and scroll events sent to a background window
  use one delivery route instead of two, which delivered each event twice, and
  on every macOS version pointer events carry the time of the gesture instead
  of a small counter (`SkyLight.deliver` and `SkyLight.gestureTime` in
  `macos/Sources/main.swift`);
- actions in a background macOS app no longer tell the user's app that it lost
  focus, give focus back only when the keyboard actually moved, release the
  keyboard when a background menu takes it
  (`macos/Sources/KeyFocusGuard.swift`), and send Chromium apps the press they
  need before a background click;
- build and packaging scripts place the native server and extension inside the
  Pine application instead of downloading a release binary at runtime.

The vendored source remains under `vendor/munim-computer-use/`. The surrounding
Pine integration is licensed under Pine's project license.

## Cua Driver

The background focus handling, the key-focus guard and the Chromium press above
are ported from `cua-driver` in [`trycua/cua`](https://github.com/trycua/cua),
commit `65c84a97c` (cua-driver-rs 0.76.4): pull request
[#4943](https://github.com/trycua/cua/pull/4943) and its later corrections, and
the window point from [#9358](https://github.com/trycua/cua/pull/9358). It is
licensed under the MIT License; see `LICENSE.cua`.

Copyright (c) 2025 Cua AI, Inc.

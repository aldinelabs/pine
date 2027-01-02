import { describe, expect, it } from "vitest";
import type { PineTranscriptMessage } from "@/stores/session";
import {
  createConversationSearch,
  locateMatch,
  MAX_MATCHES,
  replyText,
} from "../conversationSearch";

function message(
  id: string,
  role: "user" | "assistant",
  ...texts: string[]
): PineTranscriptMessage {
  return {
    id,
    role,
    status: "complete",
    blocks: texts.map((text) => ({ type: "text", text })),
  } as PineTranscriptMessage;
}

describe("createConversationSearch", () => {
  it("finds what both wrote, newest first, in any case", () => {
    const search = createConversationSearch();
    const { matches } = search(
      [
        message("u1", "user", "Where is the Port?"),
        message("a1", "assistant", "The port is open.", "A **port** again"),
      ],
      "port",
    );
    expect(matches.map(({ key, role }) => [key, role])).toEqual([
      ["a1:1#0", "assistant"],
      ["a1:0#0", "assistant"],
      ["u1#0", "user"],
    ]);
    expect(matches[2]).toMatchObject({
      before: "Where is the ",
      match: "Port",
      after: "?",
    });
  });

  it("searches the text as it reads, across Markdown signs and line ends", () => {
    const search = createConversationSearch();
    const messages = [
      message("a1", "assistant", "Use the **wireless\ndebugging** [port](x.y)"),
    ];
    expect(search(messages, "wireless debugging port").matches).toHaveLength(1);
    expect(search(messages, "x.y").matches).toHaveLength(0);
    expect(search(messages, "  ").matches).toHaveLength(0);
  });

  it("keeps signs in the query literal, and code as it is", () => {
    const search = createConversationSearch();
    const messages = [
      message("a1", "assistant", "Run:\n```ts\nfoo(*a*);\n```\nDone"),
    ];
    expect(search(messages, "foo(*a*)").matches).toHaveLength(1);
    expect(
      replyText("把 `my_var_name` 和 `<div>` **改掉**，snake_case_x"),
    ).toBe("把 my_var_name 和 <div> 改掉，snake_case_x");
    expect(replyText("```ts\nfoo(*a*);\n```")).toBe("foo(*a*);");
  });

  it("reads a table's cells without its lines", () => {
    expect(
      replyText("See:\n\n| a | b |\n|---|:-:|\n| 1 | x\\|y |\n\nc | d"),
    ).toMatch(/^See:\s+a\s+b\s+1\s+x\|y\s+c \| d$/u);
  });

  it("leaves thinking and tool calls out", () => {
    const search = createConversationSearch();
    const reply = {
      ...message("a1", "assistant"),
      blocks: [{ type: "thinking", thinking: "secret" }],
    } as PineTranscriptMessage;
    expect(search([reply], "secret").matches).toHaveLength(0);
  });

  it("searches a changed message again and stops at a limit", () => {
    const search = createConversationSearch();
    expect(search([message("a1", "assistant", "one")], "two").matches).toEqual(
      [],
    );
    expect(
      search([message("a1", "assistant", "one two")], "two").matches,
    ).toHaveLength(1);
    const many = Array.from({ length: 3 }, (_, index) =>
      message(`m${index}`, "user", "e".repeat(500)),
    );
    const result = search(many, "e");
    expect(result.matches).toHaveLength(MAX_MATCHES);
    expect(result.isCut).toBe(true);
  });
});

describe("locateMatch", () => {
  function locate(source: string, html: string, query: string, index = 0) {
    const root = document.createElement("div");
    root.innerHTML = html;
    const { matches } = createConversationSearch()(
      [message("a1", "assistant", source)],
      query,
    );
    return locateMatch(root, query, matches.reverse()[index]);
  }

  it("marks a match that runs over several elements", () => {
    const range = locate(
      "the **wireless** port",
      "<p>the <strong>wireless</strong> port</p>",
      "wireless port",
    );
    expect(range?.toString()).toBe("wireless port");
  });

  it("tells equal matches apart by the words around them", () => {
    const source = "```bash\nopen bash\n```\nThen close bash now";
    const html =
      "<div><span>bash</span></div><pre>open bash</pre><p>Then close bash now</p>";
    expect(
      locate(source, html, "bash", 0)?.startContainer.parentElement?.tagName,
    ).toBe("PRE");
    expect(
      locate(source, html, "bash", 1)?.startContainer.parentElement?.tagName,
    ).toBe("P");
  });
});

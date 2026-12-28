function box(type: string, ...content: Uint8Array[]): Buffer {
  const body = Buffer.concat(content);
  const header = Buffer.alloc(8);
  header.writeUInt32BE(8 + body.length);
  header.write(type, 4, "latin1");
  return Buffer.concat([header, body]);
}

/** An MP4 whose header states an H.264 track and a length; it has no pictures. */
export function testMp4(seconds: number, extraBytes = 0): Buffer {
  const mvhd = Buffer.alloc(100);
  mvhd.writeUInt32BE(1_000, 12);
  mvhd.writeUInt32BE(seconds * 1_000, 16);
  const hdlr = Buffer.alloc(24);
  hdlr.write("vide", 8, "latin1");
  const stsd = Buffer.concat([
    Buffer.from([0, 0, 0, 0, 0, 0, 0, 1]),
    box("avc1", Buffer.alloc(78)),
  ]);
  return Buffer.concat([
    box("ftyp", Buffer.from("isom\0\0\0\0", "latin1")),
    box(
      "moov",
      box("mvhd", mvhd),
      box(
        "trak",
        box(
          "mdia",
          box("hdlr", hdlr),
          box("minf", box("stbl", box("stsd", stsd))),
        ),
      ),
    ),
    box("mdat", Buffer.alloc(extraBytes)),
  ]);
}

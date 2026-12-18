import sharp from "sharp";
import fs from "node:fs/promises";
import { MeshoptSimplifier as simplifier } from "meshoptimizer";
await simplifier.ready;
// Retain the rider and motorcycle meshes, simplify repeated scenery and resize embedded textures.
for (let i = Number(process.argv[2] || 0); i < 22; i++) {
  let data = await fs.readFile("outputs/m" + i + ".glb"),
    n = data.readUInt32LE(12),
    json = JSON.parse(data.subarray(20, 20 + n)),
    bin = data.subarray(n + 28);
  if (data.length !== data.readUInt32LE(8)) throw Error("partial " + i);
  let offset = 0,
    chunks = [],
    replacement = [];
  if (i > 10) {
    const read = (j, Type) => {
      let a = json.accessors[j],
        v = json.bufferViews[a.bufferView];
      return new Type(
        bin.buffer,
        bin.byteOffset + (v.byteOffset || 0),
        v.byteLength / 4,
      );
    };
    let pos = read(0, Float32Array),
      indices = read(3, Uint32Array);
    let target = [17, 18, 21].includes(i)
      ? 1300
      : [19, 20].includes(i)
        ? 8000
        : 3600;
    let [out] = simplifier.simplifyWithAttributes(
      indices,
      pos,
      3,
      read(2, Float32Array),
      2,
      [0.035, 0.035],
      null,
      target * 3,
      0.16,
      ["Permissive"],
    );
    let [remap, count] = simplifier.compactMesh(out);
    for (let a = 0; a < 3; a++) {
      let size = a === 2 ? 2 : 3,
        old = read(a, Float32Array),
        fresh = new Float32Array(count * size);
      for (let k = 0; k < remap.length; k++)
        if (remap[k] < count)
          fresh.set(old.subarray(k * size, k * size + size), remap[k] * size);
      replacement[json.accessors[a].bufferView] = Buffer.from(fresh.buffer);
      json.accessors[a].count = count;
    }
    let a = json.accessors[3];
    a.count = out.length;
    delete a.min;
    delete a.max;
    replacement[a.bufferView] = Buffer.from(
      out.buffer,
      out.byteOffset,
      out.byteLength,
    );
  }
  for (let [j, v] of json.bufferViews.entries()) {
    let start = v.byteOffset || 0,
      bytes = bin.subarray(start, start + v.byteLength);
    bytes = replacement[j] ?? bytes;
    let img = json.images?.find((a) => a.bufferView === j);
    if (img) {
      let size = i > 10 ? 512 : i === 0 || i === 10 ? 1536 : 1024;
      bytes = await sharp(bytes)
        .resize({ width: size, withoutEnlargement: true })
        .webp({ quality: 83 })
        .toBuffer();
      img.mimeType = "image/webp";
    }
    v.byteOffset = offset;
    v.byteLength = bytes.length;
    let pad = -bytes.length & 3;
    chunks.push(bytes, Buffer.alloc(pad));
    offset += bytes.length + pad;
  }
  json.buffers[0].byteLength = offset;
  for (let t of json.textures ?? []) {
    t.extensions = { EXT_texture_webp: { source: t.source } };
    delete t.source;
  }
  json.extensionsUsed = [
    ...new Set([...(json.extensionsUsed || []), "EXT_texture_webp"]),
  ];
  json.extensionsRequired = ["EXT_texture_webp"];
  let header = Buffer.from(JSON.stringify(json)),
    pad = -header.length & 3,
    len = header.length + pad;
  let out = Buffer.concat([
    data.subarray(0, 20),
    header,
    Buffer.alloc(pad, 32),
    Buffer.alloc(8),
    ...chunks,
  ]);
  out.writeUInt32LE(out.length, 8);
  out.writeUInt32LE(len, 12);
  out.writeUInt32LE(offset, 20 + len);
  out.writeUInt32LE(0x004e4942, 24 + len);
  await fs.writeFile("dist/model" + i + ".glb", out);
  console.log(
    i,
    out.length,
    json.meshes.length,
    json.materials.length,
    json.accessors[0].count,
  );
}

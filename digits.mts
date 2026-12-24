// Vẽ 10 số giờ phút: cắt khung chung sát nét rồi ghi PNG bảng màu. argv[2] = thư mục band10-toolkit
// stdin: { canvas: [rộng, cao], bodies: [thân SVG], files: [đường dẫn PNG] }; stdout: cỡ khung
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'

const sharp = createRequire(`${process.argv[2]}/package.json`)('sharp')
const { canvas, bodies, files }: { canvas: [number, number]; bodies: string[]; files: string[] } = JSON.parse(readFileSync(0, 'utf8'))
const svg = (body: string, left: number, top: number, width: number, height: number) =>
  Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="${left} ${top} ${width} ${height}">${body}</svg>`)

let [minX, minY, maxX, maxY] = [...canvas, 0, 0]
for (const body of bodies) {
  const { data, info } = await sharp(svg(body, 0, 0, ...canvas)).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  for (let y = 0; y < info.height; y++) {
    for (let x = 0; x < info.width; x++) {
      if (data[(y * info.width + x) * 4 + 3] <= 40) continue
      ;[minX, minY, maxX, maxY] = [Math.min(minX, x), Math.min(minY, y), Math.max(maxX, x + 1), Math.max(maxY, y + 1)]
    }
  }
}
// chừa 1px quanh nét
const [left, top, width, height] = [minX - 1, minY - 1, maxX - minX + 2, maxY - minY + 2]
assert.ok(left >= 0 && top >= 0 && left + width <= canvas[0] && top + height <= canvas[1], 'PAD quá nhỏ')

// Tối đa 256 màu để band10-toolkit đóng gói 1 byte/pixel thay vì 4
for (const [index, body] of bodies.entries()) {
  await sharp(svg(body, left, top, width, height)).png({ palette: true, dither: 0 }).toFile(files[index])
}
process.stdout.write(JSON.stringify({ width, height }))

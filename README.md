# bubble pop

Mặt đồng hồ số bong bóng cho Xiaomi Smart Band 10 và 11 · A bubble-digit watch face for Xiaomi Smart Band 10 and 11

[Tiếng Việt](#tiếng-việt) · [English](#english)

![Ba màu hồng, xanh, cam và màn AOD — three colors (pink, blue, orange) and the always-on screen](final-preview.png)

*Ảnh dựng từ mã nguồn, không phải ảnh chụp trên vòng; pin lần lượt 100, 49, 15 · Rendered from source, not photographed on a band; battery at 100, 49 and 15.*

**[Tải / Download `bubble-pop.bin`](bubble-pop.bin)**

---

## Tiếng Việt

### Tính năng

- **Giờ phút cỡ lớn** kiểu chữ bong bóng, chiếm gần hết bề ngang màn 212×520.
- **3 màu trong một file:** hồng, xanh, cam. Đổi ngay trên vòng.
- **Màn luôn bật (AOD):** viền trắng ngà trên nền đen, dùng chung cho cả 3 màu.
- **Tiếng Việt, chữ thường:** thứ trong tuần và ngày·tháng.
- **Chỉ số:** nhịp tim, pin, số bước, cùng một màu trắng ngà.
- **Pin dạng nan quạt:** 100% là hình tròn đầy, 50% là nửa hình, theo từng nấc 5%. Dưới 20% nan đổi sang màu đỏ của icon tim.
- **Vùng bấm:** bấm icon tim để đo nhịp tim, bấm vào thứ/ngày để mở lịch.

### Thiết bị

Dành cho Xiaomi Smart Band 10 và 11 (màn viên thuốc 212×520).

Tình trạng thử nghiệm: đổi màu và vùng bấm đã chạy trên Mi Band 10 ở một bản trước đó. Bản hiện tại (3 màu, số cỡ lớn) chưa được kiểm tra trên máy thật. Band 11 chưa được thử.

### Cài đặt

1. Tải `bubble-pop.bin` về điện thoại.
2. Kết nối vòng với AstroBox, chọn cài mặt đồng hồ từ file và chọn `bubble-pop.bin`.
3. Nếu đã cài bản `bubble pop` cũ, hãy xóa nó trên vòng trước.
4. Đổi màu: nhấn giữ mặt đồng hồ trên vòng, mở phần tùy chỉnh và chọn màu.

### Build từ mã nguồn

Làm tiếp dự án: xem [CLAUDE.md](CLAUDE.md) (quy tắc thiết kế, quy tắc code, định dạng file, lỗi đã gặp).

Cần Node.js 22 trở lên và [band10-toolkit](https://github.com/utsabfdahal/band10-toolkit).

```bash
git clone https://github.com/carterariane20/band10-toolkit ../band10-toolkit
git -C ../band10-toolkit checkout 015545f7cacfe8904812da438b950933e3937b9a
npm --prefix ../band10-toolkit install --ignore-scripts
```

Chạy trong thư mục dự án này:

```bash
../band10-toolkit/node_modules/.bin/tsx gen.mts ../band10-toolkit build    # tạo 3 project một màu
../band10-toolkit/node_modules/.bin/tsx merge.mts build                 # gộp thành bubble-pop.bin
../band10-toolkit/node_modules/.bin/tsx check.mts ../band10-toolkit build   # test, in PASS
../band10-toolkit/node_modules/.bin/tsx render.mts ../band10-toolkit build  # vẽ lại final-preview.png
```

### Cấu trúc

| File | Nhiệm vụ |
|---|---|
| `gen.mts` | Bố cục; tạo project cho từng màu |
| `themes.mts` | Màu của từng theme |
| `glyphs.mts` | Đường nét của các chữ số bong bóng |
| `digits.mts` | Vẽ số giờ phút thành ảnh PNG bảng màu |
| `merge.mts` | Gộp các màu vào một file, thêm vùng bấm |
| `taps.json` | Vị trí vùng bấm và app được mở |
| `check.mts` | Test: đủ màu, đúng vùng bấm, không lẹm viền, ảnh dùng bảng màu |
| `render.mts` | Vẽ ảnh xem trước |

### Tùy chỉnh

- Thêm màu: thêm một mục vào `THEMES` trong `themes.mts`.
- Cỡ số: `SCALE_X`, `SCALE_Y` trong `gen.mts`.
- Vùng bấm: `taps.json` (đổi thì cập nhật cả giá trị mong đợi trong `check.mts`).

---

## English

### Features

- **Large bubble digits** for hours and minutes, using almost the full width of the 212×520 screen.
- **Three colors in one file:** pink, blue and orange, switchable on the band.
- **Always-on display:** ivory outlines on black, shared by all three colors.
- **Vietnamese lowercase labels:** weekday, plus day·month.
- **Stats:** heart rate, battery and steps, all in the same ivory.
- **Pie-shaped battery:** a full circle at 100%, a half circle at 50%, in 5% steps. Below 20% it turns the red of the heart icon.
- **Tap zones:** tap the heart icon to open heart rate, tap the weekday/date to open the calendar.

The on-screen words are in Vietnamese: the weekday names and "bước" (steps).

### Devices

Made for Xiaomi Smart Band 10 and 11 (212×520 pill screen).

Testing status: color switching and tap zones worked on a Mi Band 10 with an earlier build. The current build (three colors, large digits) has not been checked on a real device. Band 11 has not been tried.

### Install

1. Download `bubble-pop.bin` to your phone.
2. Connect the band in AstroBox, choose to install a watch face from a file and pick `bubble-pop.bin`.
3. If an older `bubble pop` is installed, delete it from the band first.
4. To change color, long-press the watch face on the band, open customization and pick a color.

### Build from source

To keep developing, read [CLAUDE.md](CLAUDE.md) (in Vietnamese): design and code rules, file format, known pitfalls.

Requires Node.js 22 or later and [band10-toolkit](https://github.com/utsabfdahal/band10-toolkit).

```bash
git clone https://github.com/carterariane20/band10-toolkit ../band10-toolkit
git -C ../band10-toolkit checkout 015545f7cacfe8904812da438b950933e3937b9a
npm --prefix ../band10-toolkit install --ignore-scripts
```

Run inside this project folder:

```bash
../band10-toolkit/node_modules/.bin/tsx gen.mts ../band10-toolkit build    # one project per color
../band10-toolkit/node_modules/.bin/tsx merge.mts build                 # merge into bubble-pop.bin
../band10-toolkit/node_modules/.bin/tsx check.mts ../band10-toolkit build   # tests, prints PASS
../band10-toolkit/node_modules/.bin/tsx render.mts ../band10-toolkit build  # redraw final-preview.png
```

### Layout

| File | Purpose |
|---|---|
| `gen.mts` | Layout; creates one project per color |
| `themes.mts` | Theme colors |
| `glyphs.mts` | Bubble digit paths |
| `digits.mts` | Renders the time digits as palette PNGs |
| `merge.mts` | Merges the colors into one file and adds tap zones |
| `taps.json` | Tap zone positions and target apps |
| `check.mts` | Tests: colors, tap zones, nothing clipped by the pill edge, palette images |
| `render.mts` | Draws the preview image |

### File format notes

`band10-toolkit` builds single-color faces. `merge.mts` adds what it lacks:

- **Colors:** the number of colors is at header offset `0x18` and a `0x00RRGGBB` table starts at `0xA8`. Each image definition is stored once per color, with the color index in byte 2 (`index << 3`). The main face's name block lists its colors.
- **Tap zones:** a 56-byte record holds the app name, its jump code and a transparent image that sets the tap size; a type-9 element places it on screen.
- **Size:** images with at most 256 colors are stored at 1 byte per pixel instead of 4.

These notes come from reading working files, not from official documentation.

---

## Ghi công · Credits

- [band10-toolkit](https://github.com/utsabfdahal/band10-toolkit) (MIT): đóng gói và dựng hình · packaging and rendering.
- [Inter](https://github.com/rsms/inter) (SIL OFL 1.1), đi kèm toolkit · bundled with the toolkit.
- [calinhoria/watchface-designer](https://github.com/calinhoria/watchface-designer): tham khảo bố cục bản ghi vùng bấm · reference for the tap record layout.

Dự án cá nhân, không liên kết với Xiaomi · A personal project, not affiliated with Xiaomi.

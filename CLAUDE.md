# Hướng dẫn làm tiếp dự án bubble pop

Mặt đồng hồ cho Xiaomi Smart Band 10/11 (212×520). Đọc hết file này trước khi sửa. Cấu trúc file và mô tả tính năng nằm trong [README.md](README.md).

## Dựng môi trường và build

Cần Node.js 22+. Chạy một lần để lấy toolkit (đúng commit đã dùng). Lấy từ bản fork để không phụ thuộc repo gốc [utsabfdahal/band10-toolkit](https://github.com/utsabfdahal/band10-toolkit):

```bash
git clone https://github.com/carterariane20/band10-toolkit ../band10-toolkit
git -C ../band10-toolkit checkout 015545f7cacfe8904812da438b950933e3937b9a
npm --prefix ../band10-toolkit install --ignore-scripts
```

Dùng `npm install`; `npm ci` fail vì lockfile của toolkit không khớp.

Mỗi lần build, chạy đủ 4 lệnh theo thứ tự trong thư mục dự án:

```bash
../band10-toolkit/node_modules/.bin/tsx gen.mts ../band10-toolkit build
../band10-toolkit/node_modules/.bin/tsx merge.mts build
../band10-toolkit/node_modules/.bin/tsx check.mts ../band10-toolkit build
../band10-toolkit/node_modules/.bin/tsx render.mts ../band10-toolkit build
```

Kết quả: `bubble-pop.bin` và `final-preview.png`. Build lại từ cùng mã nguồn cho ra file trùng từng byte, nên `git status` là cách nhanh để biết thay đổi có làm đổi output hay không.

Typecheck:

```bash
../band10-toolkit/node_modules/.bin/tsc --noEmit --strict --noUnusedLocals --noUnusedParameters --target es2022 --module nodenext --allowImportingTsExtensions --skipLibCheck --typeRoots ../band10-toolkit/node_modules/@types --types node *.mts
```

Chưa có lint, coverage và CI.

## Quy tắc làm việc

- Đổi thiết kế: render ảnh xem trước, chờ chủ dự án duyệt rồi mới build `.bin`.
- Chỉ báo xong khi `check.mts` in `PASS`. Chưa cài lên vòng thì nói rõ là chưa verify.
- Trước khi giao bản mới, đổi ID trong `merge.mts` (chuỗi 9 chữ số) và nhắc xóa bản cũ trên vòng.

## Quy tắc thiết kế

- Chữ trên mặt là tiếng Việt đủ dấu, viết thường, không dùng chữ in hoa. Chữ được đổi thành path bằng font Inter.
- Số kiểu bong bóng: mập, nghiêng, đè nhẹ lên nhau, mỗi vị trí một màu.
- Giờ phút to hết mức: `SCALE_X = 1.22`, `SCALE_Y = 1.4`, cách mép ngang 2px, nằm trong y 100–414.
- AOD theo cùng bố cục và cỡ số, chỉ viền, dùng chung cho mọi màu.
- Pin: icon nan quạt đúng mức (nấc 5%, 100% là hình tròn), dưới 20% đổi sang màu tim. Số cùng font, cỡ, màu với nhịp tim, không kèm `%`.
- Chữ "bước" cùng màu số nhịp tim.
- Tim và số pin cách hai mép bằng nhau (34px). Rộng hơn thì nan đè số nhịp tim 3 chữ số khi pin 100.
- Thêm theme mới là thêm màu, giữ nguyên các màu cũ. Tất cả nằm trong một file `.bin`.
- Vùng bấm chỉ có ở icon tim và thứ/ngày. Không đặt ở số bước.
- Không nét nào được lẹm viền màn viên thuốc, kể cả số dài nhất (nhịp tim 3 số, pin 100, bước 5 số).

## Quy tắc code

- Chỉ làm đúng yêu cầu; không thêm tính năng hay lớp trừu tượng.
- Rút gọn khi code vẫn dễ đọc. Không lồng ternary, không đặt tên 1–2 ký tự (trừ chỉ số, toạ độ), không thêm thư viện chỉ để bớt vài dòng.
- Tách hàm khi logic lặp từ 3 lần; đặt hằng khi một giá trị khó hiểu lặp từ 2 lần.
- Refactor không được đổi output: `git status` không thấy `.bin` và ảnh đổi, test pass cả trước lẫn sau.
- Không trộn refactor và đổi hành vi trong một commit.
- Sửa lỗi thì thêm test tái hiện lỗi trước, thấy nó fail rồi mới sửa. Không sửa hay bỏ test cho pass.
- Xóa phần thừa do chính thay đổi của mình tạo ra; thấy code thừa khác thì báo, đừng tự xóa.

## Định dạng `.bin` đổi được màu

Rút ra từ việc đọc file chạy được, không phải tài liệu chính thức. `band10-toolkit` chỉ tạo mặt một màu và parser của nó không đọc được bố cục này; `merge.mts` ghép phần còn thiếu, `check.mts` có bộ đọc riêng.

- Magic `5A A5 34 12`. Header chính: u16@`0x06` = 1, u16@`0x16` = 1, u32@`0x18` = số màu, u16@`0x1C` = số mặt, u16@`0x1E` = 6.
- Bảng màu `0x00RRGGBB` bắt đầu ở `0xA8`.
- Sau đó mỗi mặt gồm header `0x58` byte (flags `0x80000000`, offset preview @4, 10 cặp count/offset từ +8), khối tên `0x48` byte (tên `0x40` byte, u32 flags @`0x44` = `số màu << 2`, bit 0 là AOD), rồi danh sách chỉ số màu (u32 mỗi màu).
- Định nghĩa dài 16 byte; ảnh và danh sách ảnh có một bản cho mỗi màu, byte 2 = `chỉ số màu << 3`.
- ID tài nguyên của AOD đánh nối tiếp mặt chính.

Vùng bấm: bản ghi loại 9 dài 56 byte (tên app @0, mã @40, tham chiếu ảnh u24 + loại 2 @48, rộng @52, cao @54) và một element 16 byte (tham chiếu u24 + loại 9, x @4, y @6). Bố cục theo [calinhoria/watchface-designer](https://github.com/calinhoria/watchface-designer).

| App | Mã | Tình trạng |
|---|---|---|
| nhịp tim | `01005310` | chạy trên Band 10 |
| lịch | `01005304` | chạy trên Band 10 |
| hoạt động (bước) | `01003311` | không chạy |

## Bẫy đã gặp

| Triệu chứng | Nguyên nhân và cách làm đúng |
|---|---|
| Vòng chỉ hiện một màu dù file có nhiều style | Nhiều mặt đặt tên riêng không đổi được. Phải là một mặt có biến thể màu như mục trên |
| File nặng gấp đôi (1,9 MB thay vì 0,87 MB) | Ảnh có hơn 256 màu bị lưu 4 byte/pixel. Xuất PNG bảng màu (`digits.mts`); `check.mts` chặn lỗi này |
| Icon pin trông gần hết khi còn 49% | Quá ít mức icon. Dùng nấc 5% |
| Viền AOD nhìn xuyên qua nhau | Đừng giảm opacity; làm tối màu nét và giữ fill đen |
| Chữ tiếng Việt lỗi dấu | Dùng Inter của toolkit, đổi thành path (`textPath` trong `gen.mts`) |
| Số hoặc tim bị cụt mép | Nới khung ảnh; test cắt mép trong `check.mts` sẽ bắt |

## Tham khảo

- Kích thước thiết kế 212×520; hai đầu bo bán kính 106, đoạn y 106–414 rộng đủ 212px.
- Tài liệu thiết kế cho Band 10: <https://store.omb.touchtech.club/facekit.md> (công cụ Facekit xuất `.face`; dự án này không dùng nó).

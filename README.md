# DWG sang PDF

Trang web chuyển bản vẽ AutoCAD (DWG, DXF) sang PDF ngay trong trình duyệt, đúng khổ giấy và không lỗi font tiếng Việt (Unicode, TCVN3, VNI).

**Dùng ngay:** https://duongnx-lab.github.io/dwgtopdf/

- Bản vẽ được xử lý trên máy của bạn, không gửi lên máy chủ nào.
- Tự tìm các tờ trong bản vẽ, xem trước, chọn tờ cần in, chọn khổ A4 đến A0 hoặc khổ tự nhập.
- PDF dạng nét, tìm và chép được chữ tiếng Việt.
- Muốn dùng khi không có mạng: tải `DWGtoPDF.html` về rồi mở bằng Chrome hoặc Edge.
- Muốn giống hệt bản gốc: bấm **Nạp font** và chọn các file `.shx`, `.ttf` mà bản vẽ dùng. Thiếu font thì trang tự dùng font thay thế đủ dấu.

Nên kiểm tra lại PDF trước khi phát hành hồ sơ.

## Dựng lại từ mã nguồn

Cần Node.js. Trong thư mục `ma-nguon`:

```
npm ci
node build.mjs
```

Kết quả nằm ở `ma-nguon/dist/DWGtoPDF.html`.

## Giấy phép

GPL-3.0, xem `LICENSE`. Trang dùng các thành phần sau:

- [LibreDWG](https://www.gnu.org/software/libredwg/) qua [@mlightcad/libredwg-web](https://github.com/mlightcad/libredwg-web) 0.10.4: GPL-3.0
- [fflate](https://github.com/101arrowz/fflate), [pdf-lib](https://github.com/Hopding/pdf-lib): MIT
- Font đi kèm (đã rút gọn): Liberation, Carlito, Anton, Questrial, Montserrat, Noto Sans: SIL Open Font License

AutoCAD và DWG là nhãn hiệu của Autodesk. Trang này không liên quan tới Autodesk.

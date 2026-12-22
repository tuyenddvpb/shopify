# Amazon Review Checker

Extension Chrome (side panel) đọc review xấu Amazon theo 5 bước để quyết định có bán một sản phẩm hay không.

## Cài đặt

1. Mở `chrome://extensions`, bật **Developer mode**.
2. Bấm **Load unpacked**, chọn thư mục `tools/amazon-review-checker`.
3. Đăng nhập amazon.com trong Chrome (Amazon chỉ cho xem trang lọc review khi đã đăng nhập).
4. Bấm icon extension để mở side panel.

## Cách dùng

1. Nhập tên sản phẩm, bấm **Tìm**. Extension chọn sẵn 3 sản phẩm nhiều đánh giá nhất (tên, giá, số sao, số đánh giá).
2. Bấm **Phân tích review**: cộng % của 1, 2, 3 sao cho từng sản phẩm. Dưới 15% là ổn, trên 25% là khách hay thất vọng.
3. Extension đọc tối đa 20 review 1–3 sao gần nhất của mỗi sản phẩm và đếm các lỗi bị nhắc lại.
4. Mở mẫu AliExpress định bán, đánh dấu từng lỗi: có mẫu khắc phục, không mắc, không nghiêm trọng, hay lỗi bản chất.
5. Extension gợi ý đạt / loại (loại nếu có lỗi an toàn hoặc lỗi bản chất). Có thể tự chọn lại, rồi **Copy ghi chú** hoặc **Lưu**.

Ghi chú theo mẫu:

    Sản phẩm: … | Review xấu: …% | 3 lỗi chính: … | Điểm cải thiện: … | Kết luận: đạt / loại

## Giới hạn

- Chỉ hỗ trợ amazon.com, review tiếng Anh.
- Lỗi được nhận diện bằng từ khoá trong `lib/issues.js`, không phải AI. Nên mở "Review đã đọc" để kiểm tra lại; thêm nhóm lỗi riêng cho ngách của bạn trong `CATEGORIES`.
- Amazon đổi HTML thì cần sửa selector trong `lib/parse.js`.
- Bước 4 là đánh dấu thủ công; extension không tự đọc trang AliExpress.

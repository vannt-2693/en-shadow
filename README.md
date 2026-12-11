# Shadow English

Website luyện shadowing bằng TypeScript, HTML và CSS. Giao diện tự tách nội dung tiếng Anh thành từng câu và cuộn đến câu đang đọc. Bài luyện gần nhất được lưu trong trình duyệt đang dùng.

## Chạy trên máy tính

1. Cài Node.js 22.15 trở lên.
2. Mở terminal tại thư mục dự án và chạy `npm start`.
3. Mở [http://localhost:3000](http://localhost:3000). Bài mẫu có sẵn để thử phát, đổi tốc độ hoặc lặp từng câu.

Nếu cổng 3000 đang dùng, hãy đặt biến `PORT` trong tệp `.env` hoặc biến môi trường trước khi chạy, ví dụ `PORT=3001`.

## Đăng lên GitHub Pages

1. Đưa mã nguồn lên repo GitHub. Trong **Settings → Pages**, chọn **GitHub Actions** ở mục **Source**.
2. Mở **Actions → Deploy to GitHub Pages → Run workflow**, chọn nhánh mặc định rồi chạy. Các lần đẩy mã lên nhánh mặc định sau đó sẽ tự đăng bản mới.
3. Mở link trong **Settings → Pages** sau khi workflow hoàn tất. [Tài liệu GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages)

Để tạo bản tĩnh trên máy, chạy `node --disable-warning=ExperimentalWarning build.mjs` với Node.js 22.15 trở lên. Bản build trong `dist/` gồm HTML, CSS, JavaScript và font Quicksand đi kèm giấy phép OFL. [Giấy phép Quicksand](public/quicksand-OFL.txt)

## Tạo bài luyện

1. Dán văn bản, bài độc thoại hoặc hội thoại vào ô **English text**.
2. Nếu muốn hiện tên người nói, bật **Show speaker names** và đặt mỗi lượt trên một dòng theo dạng `Nina: How was your first week?`.
3. Chọn **Create lesson**. Việc tách câu diễn ra trên trình duyệt.

## Mở trên điện thoại

1. Kết nối điện thoại và máy tính vào cùng mạng Wi-Fi.
2. Trên máy tính, chạy `npm start -- --lan`.
3. Tìm địa chỉ IPv4 Wi-Fi của máy tính. Trên Windows có thể dùng `ipconfig`. Sau đó mở `http://<địa-chỉ-IP>:3000` trên điện thoại, ví dụ `http://192.168.1.20:3000`.

Máy tính cần tiếp tục chạy trong lúc dùng điện thoại. Nếu mạng hoặc firewall chặn cổng 3000, hãy cho phép cổng đó trên mạng riêng. Nếu dùng WSL và điện thoại không kết nối được, có thể mở terminal Windows tại thư mục dự án và chạy bằng Node.js trên Windows.

## Điều khiển bài luyện

- Bấm nút phát cạnh câu để nghe câu đó một lần. Bấm nút phát ở thanh dưới để nghe liên tiếp từ câu đang chọn.
- Từ đang đọc chuyển sang màu cam đào. Vạch chân dài dần từ đầu đến cuối từ và bắt đầu lại ở từ tiếp theo. Với giọng thiếu mốc từng từ, app ước tính vị trí theo tốc độ đọc.
- Kéo chuột để bôi đen và sao chép chữ. Trên điện thoại, nhấn giữ vào chữ để chọn.
- Bật nút lặp rồi phát từ thanh dưới để nghe lặp câu hiện tại. Dùng hai nút kế bên nút phát để chọn câu trước hoặc sau.
- Chọn tốc độ ở thanh điều khiển và chọn giọng trong menu **Voice**. Chế độ **Automatic** ưu tiên giọng ngoại tuyến. Số giọng hiển thị tùy thuộc vào trình duyệt và các giọng tiếng Anh đã cài trên thiết bị. [Giọng cục bộ và trực tuyến](https://developer.mozilla.org/en-US/docs/Web/API/SpeechSynthesisVoice/localService)
- Dùng nút **Light mode** hoặc **Dark mode** ở đầu trang để đổi giao diện. Trình duyệt ghi nhớ giọng đọc và giao diện bạn chọn.

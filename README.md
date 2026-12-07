# Hệ thống Quản lý Hồ sơ Tuyển sinh HVKTQS (CSDL `TUYENSINH_MTA` – 65 bảng)

Ứng dụng web quản lý tuyển sinh Học viện Kỹ thuật Quân sự, chạy **hoàn toàn ngoại tuyến (offline)** bằng `localStorage` trong trình duyệt (kể cả khi mở trực tiếp tệp đơn `dist/index.html`) và đồng bộ 100% cấu trúc 65 bảng, hàm băm `SHA2_256` (`NHATKY.MaBam`, `dbo.fn_BamHoSo`) và thủ tục lưu trữ với tệp nguồn chuẩn `database/schema.sql` trên Microsoft SQL Server.

- **Không gọi API mạng / không dùng CDN / không tải font hay icon từ mạng ngoài.**
- **Tệp `database/schema.sql` là nguồn chuẩn và không bị chỉnh sửa.**

---

## 1. Chạy ứng dụng web (mặc định – Ngoại tuyến)

### Cách 1: Chạy môi trường phát triển
```bash
npm install
npm run dev
```
Mở `http://localhost:3000`.

### Cách 2: Đóng gói thành 1 tệp `dist/index.html` chạy trực tiếp
```bash
npm run build
```
Mở trực tiếp tệp `dist/index.html` bằng trình duyệt bất kỳ (không cần mạng, không cần cài đặt SQL Server).

### Tài khoản mẫu (mật khẩu mặc định `Mta@2026`, dữ liệu giả lập)
- `lanhdao_hdts` — Lãnh đạo HĐTS (duyệt điểm chuẩn, trọng số ISR, bản tin tình báo, quản trị nghiệp vụ)
- `tham_tra` — Ban Thẩm tra (nhập tin báo, xem dấu hiệu, thực hiện trinh sát hồ sơ, thẩm tra lý lịch)
- `phongdaotao` — Phòng Đào tạo (danh mục, chỉ tiêu, tính điểm chuẩn, báo cáo)
- `to_tiep_nhan` — Tổ tiếp nhận hồ sơ (tiếp nhận, kiểm tra, phiếu bổ sung)
- `quantri_ht` — Quản trị / CNTT (quản trị hệ thống, CSDL, nhật ký, nhiệm vụ trinh sát kỹ thuật — không đọc dữ liệu thí sinh)

---

## 2. Chứng minh trên Microsoft SQL Server thật (`TUYENSINH_MTA`)

### Bước 1: Tạo CSDL sạch bằng `database/schema.sql`
Mở **SQL Server Management Studio (SSMS)** hoặc dùng `sqlcmd` chạy nguyên văn tệp `database/schema.sql`:

```bash
sqlcmd -S localhost -U sa -P "<MAT_KHAU_SA>" -i database/schema.sql
```
Hoặc trong ứng dụng: đăng nhập `quantri_ht` → **Quản trị** → tab **CSDL** → bấm **"Tải schema.sql"**.

Sau bước này, SQL Server đã có đủ **65 bảng**, 11 bảng danh mục/quy tắc mẫu, hàm `dbo.fn_BamHoSo`, các trigger chống sửa/xóa (`TR_NHATKY_ChiGhiThem`, `TR_HOSO_KhongXoa`, ...) và thủ tục `dbo.sp_ChuyenTrangThai`, `dbo.sp_KiemTraChuoiNhatKy`.

---

### Cách A — Xuất tệp `data.sql` và chạy trực tiếp trong SSMS / `sqlcmd` (Không cần Node.js cầu nối)

1. Đăng nhập ứng dụng → **Quản trị** → tab **CSDL**.
2. Kiểm tra bảng đối chiếu 65 bảng đạt **65/65 ✓ khớp**.
3. Bấm **"Xuất script SQL dữ liệu"** để tải tệp `data.sql`.
   - Tệp `data.sql` bắt đầu bằng `USE TUYENSINH_MTA;`, chèn đúng thứ tự **bảng cha trước – bảng con sau**, tự bật/tắt `SET IDENTITY_INSERT dbo.[Bang] ON/OFF`, dùng `IF NOT EXISTS` cho 11 bảng đã có dữ liệu mẫu trong `schema.sql`, mã hóa chuỗi Unicode `N'...'`, `VARBINARY` dạng `0x...`, bỏ qua cột `ROWVERSION` (`NHAPHOC.PhienBan`), và giữ nguyên mã băm chuỗi `NHATKY.MaBam`.
4. Chạy `data.sql` trên SQL Server:
   ```bash
   sqlcmd -S localhost -U sa -P "<MAT_KHAU_SA>" -i data.sql
   ```
5. Kiểm tra chuỗi băm nhật ký và hàm băm hồ sơ ngay trong SSMS:
   ```sql
   USE TUYENSINH_MTA;
   GO
   -- 1) Kiểm tra toàn vẹn chuỗi băm NHATKY (kỳ vọng: 0 dòng trả về = hợp lệ 100%)
   EXEC dbo.sp_KiemTraChuoiNhatKy;
   GO
   -- 2) Kiểm tra mã băm HOSO.MaKiemTra khớp dbo.fn_BamHoSo(MaHS) (kỳ vọng: 0 dòng lệch)
   SELECT MaHS, MaKiemTra, dbo.fn_BamHoSo(MaHS) AS TinhLai
   FROM dbo.HOSO
   WHERE MaKiemTra <> dbo.fn_BamHoSo(MaHS);
   GO
   -- 3) Kiểm tra thử thủ tục sp_ChuyenTrangThai chặn hồ sơ đang xác minh ISR-R (HS26-0002)
   EXEC dbo.sp_ChuyenTrangThai @MaHS = 'HS26-0002', @TrangThaiMoi = 'TRUNG_TUYEN', @MaND = 4, @GhiChu = N'Thử chặn DangXacMinh=1';
   GO
   ```

---

### Cách B — Dùng cầu nối SQL Server cục bộ tùy chọn (`/server/`, mặc định TẮT)

Cầu nối chạy cục bộ tại `http://127.0.0.1:3001` (chỉ chấp nhận nguồn từ `localhost`/`127.0.0.1`, mọi truy vấn đều tham số hóa và giới hạn trong danh sách 65 bảng chuẩn).

1. Cài đặt gói phụ thuộc riêng trong thư mục `server/`:
   ```bash
   cd server
   npm install
   ```
2. Tạo tệp cấu hình `.env` từ mẫu:
   ```bash
   cp .env.example .env
   ```
   Mở `server/.env` và điền `SQL_SERVER`, `SQL_USER`, `SQL_PASSWORD` cục bộ (không đưa `.env` vào git).
3. Khởi động cầu nối:
   ```bash
   npm start
   ```
   Khi thành công, màn hình hiện: `[TUYENSINH_MTA SQL Bridge] Đang lắng nghe tại http://127.0.0.1:3001 (chỉ localhost)`.
4. Trong ứng dụng web → **Quản trị** → tab **Nguồn dữ liệu**:
   - Chọn nguồn **"SQL Server cục bộ (tùy chọn)"**.
   - Bấm **"Kết nối thử"** (`GET /api/health`) để xác nhận kết nối tới `TUYENSINH_MTA` (65 bảng).
   - Bấm **"Đẩy dữ liệu mẫu lên SQL Server"** (`POST /api/push`) để nạp toàn bộ dữ liệu ứng dụng vào SQL Server trong một giao dịch duy nhất.
   - Bấm **"Kiểm tra chuỗi nhật ký trên SQL Server"** (`GET /api/kiem-tra-nhatky` → gọi `EXEC dbo.sp_KiemTraChuoiNhatKy`) để chứng minh chuỗi `NHATKY.MaBam` hợp lệ 100% trên SQL Server thật.
   - Có thể bấm **"Đọc lại từ SQL Server"** (`GET /api/pull`) để đối chiếu khứ hồi.
   - Nếu tắt cầu nối, ứng dụng tự động thông báo một dòng và tiếp tục chạy bình thường trên `localStorage`.

---

## 3. Kiểm thử tự động
```bash
npx tsx --test src/utils/logic.test.ts
```

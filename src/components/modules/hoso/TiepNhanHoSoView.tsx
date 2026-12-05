import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  FileCheck2,
  FileSpreadsheet,
  Printer,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import type { ReceivedApplicationSummary } from '../../../hooks/useAdmissionStore';
import type {
  DatabaseState,
  GioiTinh,
  ToHopXetTuyen,
  VungTuyenSinh,
} from '../../../types/schema';
import {
  LABELS_GIOITINH,
  LABELS_VUNG,
  SHORT_LABELS_TRANGTHAI_HOSO,
} from '../../../types/schema';
import {
  type IntakeCandidateDraft,
  REQUIRED_DOCUMENTS,
  type SimulatedSignedBatchPackage,
  VALID_MAJOR_COMBINATIONS,
  buildSimulatedSignedBatch,
  evaluateIntakeRules,
} from '../../../utils/intakeValidation';
import { sha256Hex } from '../../../utils/crypto';
import { PrintDocumentModal, type PrintDocumentType } from './PrintDocumentModal';

interface TiepNhanHoSoViewProps {
  db: DatabaseState;
  officerName: string;
  canReceive: boolean;
  onReceiveSingle: (
    draft: IntakeCandidateDraft
  ) => { ok: boolean; error?: string; received?: ReceivedApplicationSummary };
  onReceiveBatch: (
    drafts: IntakeCandidateDraft[],
    batchFileName: string
  ) => ReceivedApplicationSummary[];
  onInspectCreated: (maHS: string) => void;
}

export function TiepNhanHoSoView({
  db,
  officerName,
  canReceive,
  onReceiveSingle,
  onReceiveBatch,
  onInspectCreated,
}: TiepNhanHoSoViewProps) {
  // Dispatch header context
  const [maDot, setMaDot] = useState(db.DOTTS[0]?.MaDot ?? 'DOT2026');
  const [maDV, setMaDV] = useState(db.DONVI_ST[0]?.MaDV ?? 'DV_A');
  const [soCongVan, setSoCongVan] = useState('128/CV-TSQSA');

  // Input mode: single vs batch
  const [inputMode, setInputMode] = useState<'SINGLE' | 'BATCH'>('SINGLE');

  // Single form state
  const [hoTen, setHoTen] = useState('');
  const [cccd, setCccd] = useState('');
  const [ngaySinh, setNgaySinh] = useState('2008-05-15');
  const [gioiTinh, setGioiTinh] = useState<GioiTinh>('Nam');
  const [vung, setVung] = useState<VungTuyenSinh>('MienBac');
  const [maNganh, setMaNganh] = useState(db.NGANH[0]?.MaNganh ?? 'CNTT');
  const [toHop, setToHop] = useState<ToHopXetTuyen>('A00');
  const [diemXetTuyen, setDiemXetTuyen] = useState<string>('27.15');
  const [diaChi, setDiaChi] = useState('');
  const [sucKhoeDat, setSucKhoeDat] = useState(true);
  const [sucKhoeMoTa, setSucKhoeMoTa] = useState('Loại 1 — Thị lực 10/10, thể lực tốt');
  const [lyLichDat, setLyLichDat] = useState(true);
  const [lyLichMoTa, setLyLichMoTa] = useState('Chính trị rõ ràng, đủ tiêu chuẩn sơ tuyển');
  const [checkedDocIds, setCheckedDocIds] = useState<string[]>(
    REQUIRED_DOCUMENTS.map((d) => d.id)
  );
  const [ghiChu, setGhiChu] = useState('');
  const [submitError, setSubmitError] = useState<string | null>(null);

  // Batch simulation state
  const [batchCounter, setBatchCounter] = useState(1);
  const [simulatedBatch, setSimulatedBatch] = useState<SimulatedSignedBatchPackage | null>(null);

  // Last received session records (for immediate printing)
  const [recentReceived, setRecentReceived] = useState<ReceivedApplicationSummary[]>([]);
  const [printPreview, setPrintPreview] = useState<{
    docType: PrintDocumentType;
    items: ReceivedApplicationSummary[];
  } | null>(null);

  const nganhMap = useMemo(
    () => new Map(db.NGANH.map((n) => [n.MaNganh, n.TenNganh])),
    [db.NGANH]
  );
  const dvMap = useMemo(
    () => new Map(db.DONVI_ST.map((d) => [d.MaDV, d.TenDV])),
    [db.DONVI_ST]
  );

  const currentDraft: IntakeCandidateDraft = useMemo(
    () => ({
      HoTen: hoTen,
      NgaySinh: ngaySinh,
      GioiTinh: gioiTinh,
      Vung: vung,
      MaDot: maDot,
      MaDV: maDV,
      SoCongVan: soCongVan,
      MaNganh: maNganh,
      ToHop: toHop,
      DiemXetTuyen: parseFloat(diemXetTuyen),
      CCCD: cccd,
      DiaChi: diaChi,
      SucKhoeDat: sucKhoeDat,
      SucKhoeMoTa: sucKhoeMoTa,
      LyLichDat: lyLichDat,
      LyLichMoTa: lyLichMoTa,
      CheckedDocIds: checkedDocIds,
      GhiChu: ghiChu,
    }),
    [
      cccd,
      checkedDocIds,
      diaChi,
      diemXetTuyen,
      ghiChu,
      gioiTinh,
      hoTen,
      lyLichDat,
      lyLichMoTa,
      maDV,
      maDot,
      maNganh,
      ngaySinh,
      soCongVan,
      sucKhoeDat,
      sucKhoeMoTa,
      toHop,
      vung,
    ]
  );

  const liveEval = useMemo(() => evaluateIntakeRules(currentDraft, db), [currentDraft, db]);

  const batchEvaluations = useMemo(() => {
    if (!simulatedBatch) return [];
    const seen = new Set<string>();
    return simulatedBatch.records.map((rec) => {
      const ev = evaluateIntakeRules(rec, db, seen);
      if (ev.canAccept) {
        seen.add(sha256Hex(rec.CCCD.replace(/\s+/g, '')));
      }
      return { rec, ev };
    });
  }, [db, simulatedBatch]);

  const toggleDoc = (docId: string) => {
    setCheckedDocIds((prev) =>
      prev.includes(docId) ? prev.filter((id) => id !== docId) : [...prev, docId]
    );
  };

  const handleSingleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    const res = onReceiveSingle(currentDraft);
    if (!res.ok) {
      setSubmitError(res.error ?? 'Không thể tiếp nhận hồ sơ.');
      return;
    }
    if (res.received) {
      setRecentReceived((prev) => [res.received!, ...prev]);
      setHoTen('');
      setCccd('');
      setDiaChi('');
      setGhiChu('');
      setSucKhoeDat(true);
      setLyLichDat(true);
      setCheckedDocIds(REQUIRED_DOCUMENTS.map((d) => d.id));
    }
  };

  const handleTriggerBatchSimulation = () => {
    const tenDV = dvMap.get(maDV) ?? maDV;
    const pkg = buildSimulatedSignedBatch(maDot, maDV, tenDV, soCongVan, batchCounter);
    setSimulatedBatch(pkg);
    setInputMode('BATCH');
  };

  const handleConfirmBatchImport = () => {
    if (!simulatedBatch) return;
    const created = onReceiveBatch(simulatedBatch.records, simulatedBatch.fileName);
    if (created.length > 0) {
      setRecentReceived((prev) => [...created, ...prev]);
      setBatchCounter((c) => c + 1);
      setSimulatedBatch(null);
    }
  };

  // Fallback items for print buttons when user clicks Print directly before adding a new record
  const getPrintableItems = (docType: PrintDocumentType): ReceivedApplicationSummary[] => {
    if (docType === 'PHIEU_BO_SUNG') {
      const fromRecent = recentReceived.filter((r) => r.TrangThai === 'CHO_BO_SUNG');
      if (fromRecent.length > 0) return fromRecent;
      const fromDb = db.HOSO.filter((h) => h.TrangThai === 'CHO_BO_SUNG').map((h) => {
        const ts = db.THISINH_CB.find((t) => t.MaTS === h.MaTS);
        const bm = db.THISINH_BM.find((b) => b.MaTS === h.MaTS);
        return {
          MaHS: h.MaHS,
          MaTS: h.MaTS,
          HoTen: ts?.HoTen ?? h.MaTS,
          CCCD_Masked: bm?.CCCD_Masked ?? '************',
          MaDot: h.MaDot,
          MaDV: h.MaDV,
          SoCongVan: h.SoCongVan ?? soCongVan,
          MaNganh: h.MaNganh,
          ToHop: h.ToHop,
          DiemXetTuyen: h.DiemXetTuyen,
          TrangThai: h.TrangThai,
          NgayNhan: h.NgayNhan,
          GiayToThieu: h.GiayToThieu ?? ['Phiếu khám sức khỏe sơ tuyển quân sự'],
          LyDo: 'Thiếu giấy tờ bắt buộc theo quy định sơ tuyển',
        };
      });
      return fromDb;
    }

    if (recentReceived.length > 0) return recentReceived;
    return db.HOSO.slice(0, 5).map((h) => {
      const ts = db.THISINH_CB.find((t) => t.MaTS === h.MaTS);
      const bm = db.THISINH_BM.find((b) => b.MaTS === h.MaTS);
      return {
        MaHS: h.MaHS,
        MaTS: h.MaTS,
        HoTen: ts?.HoTen ?? h.MaTS,
        CCCD_Masked: bm?.CCCD_Masked ?? '************',
        MaDot: h.MaDot,
        MaDV: h.MaDV,
        SoCongVan: h.SoCongVan ?? soCongVan,
        MaNganh: h.MaNganh,
        ToHop: h.ToHop,
        DiemXetTuyen: h.DiemXetTuyen,
        TrangThai: h.TrangThai,
        NgayNhan: h.NgayNhan,
        GiayToThieu: h.GiayToThieu ?? [],
        LyDo: '',
      };
    });
  };

  if (!canReceive) {
    return (
      <div className="bg-white border border-[#D4DCD7] rounded-md p-8 text-center">
        <p className="text-sm font-semibold text-[#1F2F27]">
          Tài khoản hiện tại không thuộc Ban Thư ký — Tổ tiếp nhận.
        </p>
        <p className="text-xs text-[#55665C] mt-1">
          Vui lòng sử dụng màn hình <strong>Theo dõi hồ sơ</strong> để tra cứu hoặc đăng nhập tài
          khoản <span className="font-mono">thuky_tiepnhan</span> để thực hiện tiếp nhận hồ sơ mới.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Top Dispatch Info & Print Actions */}
      <div className="bg-white border border-[#D4DCD7] rounded-md p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#E5EAE7]">
          <div>
            <h3 className="text-sm font-bold text-[#111C17]">
              Thông tin Đợt tiếp nhận & Công văn gửi hồ sơ
            </h3>
            <p className="text-xs text-[#55665C] mt-0.5">
              Chọn đợt tuyển sinh, đơn vị gửi (DONVI_ST) và số công văn áp dụng cho phiên tiếp nhận.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                setPrintPreview({
                  docType: 'BIEN_NHAN',
                  items: getPrintableItems('BIEN_NHAN'),
                })
              }
              className="h-9 px-3.5 text-xs font-medium text-[#1B3B2B] bg-[#F0F5F2] hover:bg-[#E1ECE5] border border-[#C6D6CC] rounded flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>In Biên nhận hồ sơ</span>
            </button>
            <button
              type="button"
              onClick={() =>
                setPrintPreview({
                  docType: 'PHIEU_BO_SUNG',
                  items: getPrintableItems('PHIEU_BO_SUNG'),
                })
              }
              className="h-9 px-3.5 text-xs font-medium text-[#9A3412] bg-[#FFF7ED] hover:bg-[#FFEDD5] border border-[#FED7AA] rounded flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>In Phiếu yêu cầu bổ sung</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label htmlFor="tn-dot" className="block text-xs font-medium text-[#2F3F36] mb-1">
              Đợt tuyển sinh (DOTTS) <span className="text-[#B91C1C]">*</span>
            </label>
            <select
              id="tn-dot"
              value={maDot}
              onChange={(e) => setMaDot(e.target.value)}
              className="w-full h-9 px-3 text-xs font-mono bg-white border border-[#C6D1CA] rounded"
            >
              {db.DOTTS.map((d) => (
                <option key={d.MaDot} value={d.MaDot}>
                  {d.MaDot} — Năm {d.Nam}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="tn-dv" className="block text-xs font-medium text-[#2F3F36] mb-1">
              Đơn vị gửi hồ sơ (DONVI_ST) <span className="text-[#B91C1C]">*</span>
            </label>
            <select
              id="tn-dv"
              value={maDV}
              onChange={(e) => {
                setMaDV(e.target.value);
                setVung(e.target.value === 'DV_B' ? 'MienNam' : 'MienBac');
              }}
              className="w-full h-9 px-3 text-xs bg-white border border-[#C6D1CA] rounded"
            >
              {db.DONVI_ST.map((d) => (
                <option key={d.MaDV} value={d.MaDV}>
                  {d.MaDV} — {d.TenDV}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="tn-cv" className="block text-xs font-medium text-[#2F3F36] mb-1">
              Số công văn gửi <span className="text-[#B91C1C]">*</span>
            </label>
            <input
              id="tn-cv"
              type="text"
              required
              value={soCongVan}
              onChange={(e) => setSoCongVan(e.target.value)}
              placeholder="VD: 128/CV-TSQSA"
              className="w-full h-9 px-3 text-sm font-mono bg-white border border-[#C6D1CA] rounded"
            />
          </div>
        </div>

        {/* Mode Switcher: Single vs Simulated Signed Batch */}
        <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1 p-1 bg-[#E7ECE9] rounded-md">
            <button
              type="button"
              onClick={() => setInputMode('SINGLE')}
              className={`px-3.5 py-1.5 text-xs font-medium rounded flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                inputMode === 'SINGLE'
                  ? 'bg-white text-[#1B3B2B] font-semibold shadow-xs'
                  : 'text-[#44564C] hover:text-[#111C17]'
              }`}
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>Nhập từng hồ sơ mới</span>
            </button>
            <button
              type="button"
              onClick={handleTriggerBatchSimulation}
              className={`px-3.5 py-1.5 text-xs font-medium rounded flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                inputMode === 'BATCH'
                  ? 'bg-white text-[#1B3B2B] font-semibold shadow-xs'
                  : 'text-[#44564C] hover:text-[#111C17]'
              }`}
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Nhập theo lô (mô phỏng tệp ký số từ Ban TSQS tỉnh)</span>
            </button>
          </div>

          <div className="text-xs text-[#55665C]">
            Tự động phân loại:{' '}
            <span className="font-mono font-semibold text-[#1B3B2B]">
              DA_NHAN → HOP_LE / CHO_BO_SUNG / TRA_LAI
            </span>
          </div>
        </div>
      </div>

      {/* Mode 1: Single Intake Form + Live Validation Engine Panel */}
      {inputMode === 'SINGLE' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          <form
            onSubmit={handleSingleSubmit}
            className="xl:col-span-8 bg-white border border-[#D4DCD7] rounded-md p-5 space-y-5"
          >
            <div className="pb-3 border-b border-[#E5EAE7] flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#111C17]">
                Phiếu nhập từng hồ sơ sơ tuyển mới
              </h3>
              <span className="text-xs text-[#64756B]">
                Các trường đánh dấu <span className="text-[#B91C1C] font-bold">*</span> là bắt buộc
              </span>
            </div>

            {submitError && (
              <div
                role="alert"
                className="p-3 bg-[#FEF2F2] border border-[#FECACA] rounded text-xs text-[#991B1B] flex items-center gap-2"
              >
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{submitError}</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="s-hoten" className="block text-xs font-medium text-[#2F3F36] mb-1">
                  Họ và tên thí sinh <span className="text-[#B91C1C]">*</span>
                </label>
                <input
                  id="s-hoten"
                  type="text"
                  required
                  value={hoTen}
                  onChange={(e) => setHoTen(e.target.value)}
                  placeholder="VD: Nguyễn Văn Thành"
                  className="w-full h-9 px-3 text-sm bg-white border border-[#C6D1CA] rounded"
                />
              </div>

              <div>
                <label htmlFor="s-cccd" className="block text-xs font-medium text-[#2F3F36] mb-1">
                  Số CCCD (đủ 12 chữ số) <span className="text-[#B91C1C]">*</span>
                </label>
                <input
                  id="s-cccd"
                  type="text"
                  required
                  maxLength={12}
                  value={cccd}
                  onChange={(e) => setCccd(e.target.value)}
                  placeholder="001208991122"
                  className="w-full h-9 px-3 text-sm font-mono bg-white border border-[#C6D1CA] rounded"
                />
              </div>

              <div>
                <label htmlFor="s-ns" className="block text-xs font-medium text-[#2F3F36] mb-1">
                  Ngày sinh <span className="text-[#B91C1C]">*</span>
                </label>
                <input
                  id="s-ns"
                  type="date"
                  required
                  value={ngaySinh}
                  onChange={(e) => setNgaySinh(e.target.value)}
                  className="w-full h-9 px-3 text-sm font-mono bg-white border border-[#C6D1CA] rounded"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="s-gt" className="block text-xs font-medium text-[#2F3F36] mb-1">
                    Giới tính <span className="text-[#B91C1C]">*</span>
                  </label>
                  <select
                    id="s-gt"
                    value={gioiTinh}
                    onChange={(e) => setGioiTinh(e.target.value as GioiTinh)}
                    className="w-full h-9 px-2.5 text-xs bg-white border border-[#C6D1CA] rounded"
                  >
                    <option value="Nam">Nam</option>
                    <option value="Nu">Nữ</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="s-vung" className="block text-xs font-medium text-[#2F3F36] mb-1">
                    Vùng tuyển sinh <span className="text-[#B91C1C]">*</span>
                  </label>
                  <select
                    id="s-vung"
                    value={vung}
                    onChange={(e) => setVung(e.target.value as VungTuyenSinh)}
                    className="w-full h-9 px-2.5 text-xs bg-white border border-[#C6D1CA] rounded"
                  >
                    <option value="MienBac">Miền Bắc</option>
                    <option value="MienNam">Miền Nam</option>
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="s-nganh" className="block text-xs font-medium text-[#2F3F36] mb-1">
                  Ngành đăng ký <span className="text-[#B91C1C]">*</span>
                </label>
                <select
                  id="s-nganh"
                  value={maNganh}
                  onChange={(e) => setMaNganh(e.target.value)}
                  className="w-full h-9 px-2.5 text-xs bg-white border border-[#C6D1CA] rounded"
                >
                  {db.NGANH.map((n) => (
                    <option key={n.MaNganh} value={n.MaNganh}>
                      {n.MaNganh} — {n.TenNganh}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="s-tohop" className="block text-xs font-medium text-[#2F3F36] mb-1">
                    Tổ hợp <span className="text-[#B91C1C]">*</span>
                  </label>
                  <select
                    id="s-tohop"
                    value={toHop}
                    onChange={(e) => setToHop(e.target.value as ToHopXetTuyen)}
                    className="w-full h-9 px-2.5 text-xs font-mono bg-white border border-[#C6D1CA] rounded"
                  >
                    <option value="A00">A00 (Toán-Lý-Hóa)</option>
                    <option value="A01">A01 (Toán-Lý-Anh)</option>
                    <option value="D01">D01 (Không thuộc khối KT)</option>
                    <option value="C00">C00 (Không thuộc khối KT)</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="s-diem" className="block text-xs font-medium text-[#2F3F36] mb-1">
                    Điểm xét tuyển <span className="text-[#B91C1C]">*</span>
                  </label>
                  <input
                    id="s-diem"
                    type="number"
                    step="0.05"
                    min="0"
                    max="30"
                    required
                    value={diemXetTuyen}
                    onChange={(e) => setDiemXetTuyen(e.target.value)}
                    className="w-full h-9 px-2.5 text-sm font-mono tabular-nums bg-white border border-[#C6D1CA] rounded"
                  />
                </div>
              </div>
            </div>

            <div>
              <label htmlFor="s-diachi" className="block text-xs font-medium text-[#2F3F36] mb-1">
                Địa chỉ thường trú (mã hóa vào DiaChi_Enc) <span className="text-[#B91C1C]">*</span>
              </label>
              <input
                id="s-diachi"
                type="text"
                required
                value={diaChi}
                onChange={(e) => setDiaChi(e.target.value)}
                placeholder="Số nhà, xã/phường, quận/huyện, tỉnh/thành phố..."
                className="w-full h-9 px-3 text-sm bg-white border border-[#C6D1CA] rounded"
              />
            </div>

            {/* Health & Political Background Eligibility */}
            <div className="pt-4 border-t border-[#E5EAE7] grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label htmlFor="s-sk-select" className="text-xs font-semibold text-[#1F2F27]">
                    Điều kiện Sức khỏe sơ tuyển <span className="text-[#B91C1C]">*</span>
                  </label>
                  <select
                    id="s-sk-select"
                    value={sucKhoeDat ? 'DAT' : 'KHONG_DAT'}
                    onChange={(e) => setSucKhoeDat(e.target.value === 'DAT')}
                    className="h-8 px-2 text-xs bg-white border border-[#C6D1CA] rounded"
                  >
                    <option value="DAT">Đạt (Loại 1 – Loại 2)</option>
                    <option value="KHONG_DAT">Không đạt (Trả lại)</option>
                  </select>
                </div>
                <input
                  type="text"
                  aria-label="Mô tả kết luận sức khỏe"
                  value={sucKhoeMoTa}
                  onChange={(e) => setSucKhoeMoTa(e.target.value)}
                  className="w-full h-9 px-3 text-xs bg-white border border-[#C6D1CA] rounded"
                />
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label htmlFor="s-ll-select" className="text-xs font-semibold text-[#1F2F27]">
                    Điều kiện Lý lịch chính trị <span className="text-[#B91C1C]">*</span>
                  </label>
                  <select
                    id="s-ll-select"
                    value={lyLichDat ? 'DAT' : 'KHONG_DAT'}
                    onChange={(e) => setLyLichDat(e.target.value === 'DAT')}
                    className="h-8 px-2 text-xs bg-white border border-[#C6D1CA] rounded"
                  >
                    <option value="DAT">Đạt tiêu chuẩn chính trị</option>
                    <option value="KHONG_DAT">Không đạt (Trả lại)</option>
                  </select>
                </div>
                <input
                  type="text"
                  aria-label="Mô tả thẩm tra lý lịch"
                  value={lyLichMoTa}
                  onChange={(e) => setLyLichMoTa(e.target.value)}
                  className="w-full h-9 px-3 text-xs bg-white border border-[#C6D1CA] rounded"
                />
              </div>
            </div>

            {/* Required Documents Checklist */}
            <div className="pt-4 border-t border-[#E5EAE7] space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#111C17]">
                  Danh mục giấy tờ bắt buộc ({checkedDocIds.length}/{REQUIRED_DOCUMENTS.length})
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setCheckedDocIds(
                      checkedDocIds.length === REQUIRED_DOCUMENTS.length
                        ? []
                        : REQUIRED_DOCUMENTS.map((d) => d.id)
                    )
                  }
                  className="text-xs font-medium text-[#1B3B2B] hover:underline cursor-pointer"
                >
                  {checkedDocIds.length === REQUIRED_DOCUMENTS.length
                    ? 'Bỏ chọn tất cả'
                    : 'Tích đủ tất cả'}
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {REQUIRED_DOCUMENTS.map((doc) => {
                  const checked = checkedDocIds.includes(doc.id);
                  return (
                    <label
                      key={doc.id}
                      className="flex items-start gap-2 p-2.5 bg-[#F7F9F8] border border-[#E1E7E3] rounded text-xs cursor-pointer select-none"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleDoc(doc.id)}
                        className="mt-0.5 w-4 h-4 accent-[#1B3B2B]"
                      />
                      <span className={checked ? 'text-[#111C17]' : 'text-[#9A3412] font-medium'}>
                        {doc.label}
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>

            <div>
              <label htmlFor="s-note" className="block text-xs font-medium text-[#2F3F36] mb-1">
                Ghi chú tiếp nhận bổ sung
              </label>
              <input
                id="s-note"
                type="text"
                value={ghiChu}
                onChange={(e) => setGhiChu(e.target.value)}
                placeholder="Ghi chú thêm của cán bộ tiếp nhận (nếu có)..."
                className="w-full h-9 px-3 text-xs bg-white border border-[#C6D1CA] rounded"
              />
            </div>

            <div className="pt-3 border-t border-[#E5EAE7] flex items-center justify-end gap-3">
              <button
                type="submit"
                className="h-10 px-5 bg-[#1B3B2B] hover:bg-[#142D20] text-white text-xs font-semibold rounded flex items-center gap-2 cursor-pointer"
              >
                <FileCheck2 className="w-4 h-4" />
                <span>Tiếp nhận & Tự động phân loại</span>
              </button>
            </div>
          </form>

          {/* Right Live Rule Engine Panel */}
          <aside className="xl:col-span-4 bg-white border border-[#D4DCD7] rounded-md p-5 space-y-4">
            <div className="pb-3 border-b border-[#E5EAE7]">
              <h3 className="text-sm font-bold text-[#111C17]">
                Kiểm tra Quy tắc Hợp lệ Tự động
              </h3>
              <p className="text-xs text-[#55665C] mt-0.5">
                Đánh giá trực tiếp trước khi lưu vào HOSO và THEODOI_HS.
              </p>
            </div>

            <ul className="space-y-2.5 text-xs">
              <li className="flex items-start justify-between gap-2">
                <span className="text-[#3D4E44]">1. CCCD đủ 12 chữ số</span>
                <span
                  className={
                    /^\d{12}$/.test(cccd.replace(/\s+/g, ''))
                      ? 'text-[#15803D] font-semibold'
                      : 'text-[#B91C1C] font-semibold'
                  }
                >
                  {/^\d{12}$/.test(cccd.replace(/\s+/g, '')) ? 'Đạt' : 'Chưa đủ 12 số'}
                </span>
              </li>
              <li className="flex items-start justify-between gap-2">
                <span className="text-[#3D4E44]">2. Không trùng thí sinh đợt {maDot}</span>
                <span
                  className={
                    liveEval.blockingErrors.some((e) => e.includes('Trùng thí sinh'))
                      ? 'text-[#B91C1C] font-semibold'
                      : 'text-[#15803D] font-semibold'
                  }
                >
                  {liveEval.blockingErrors.some((e) => e.includes('Trùng thí sinh'))
                    ? 'Trùng CCCD'
                    : 'Hợp lệ'}
                </span>
              </li>
              <li className="flex items-start justify-between gap-2">
                <span className="text-[#3D4E44]">
                  3. Cặp Ngành {maNganh} – Tổ hợp {toHop}
                </span>
                <span
                  className={
                    (VALID_MAJOR_COMBINATIONS[maNganh] ?? ['A00', 'A01']).includes(toHop)
                      ? 'text-[#15803D] font-semibold'
                      : 'text-[#B91C1C] font-semibold'
                  }
                >
                  {(VALID_MAJOR_COMBINATIONS[maNganh] ?? ['A00', 'A01']).includes(toHop)
                    ? 'Hợp lệ'
                    : 'Sai tổ hợp'}
                </span>
              </li>
              <li className="flex items-start justify-between gap-2">
                <span className="text-[#3D4E44]">4. Sức khỏe & Lý lịch chính trị</span>
                <span
                  className={
                    sucKhoeDat && lyLichDat
                      ? 'text-[#15803D] font-semibold'
                      : 'text-[#B91C1C] font-semibold'
                  }
                >
                  {sucKhoeDat && lyLichDat ? 'Đạt chuẩn' : 'Không đạt → TRA_LAI'}
                </span>
              </li>
              <li className="flex items-start justify-between gap-2">
                <span className="text-[#3D4E44]">5. Giấy tờ bắt buộc</span>
                <span
                  className={
                    liveEval.missingDocuments.length === 0
                      ? 'text-[#15803D] font-semibold'
                      : 'text-[#C2410C] font-semibold'
                  }
                >
                  {liveEval.missingDocuments.length === 0
                    ? 'Đủ 5/5 mục'
                    : `Thiếu ${liveEval.missingDocuments.length} mục → CHO_BO_SUNG`}
                </span>
              </li>
            </ul>

            <div className="pt-3 border-t border-[#E5EAE7]">
              <div className="text-xs text-[#55665C]">Trạng thái tự động dự kiến:</div>
              <div className="mt-1 font-mono text-sm font-bold text-[#1B3B2B]">
                {liveEval.assignedStatus
                  ? `DA_NHAN → ${liveEval.assignedStatus}`
                  : 'Chưa đủ điều kiện lưu'}
              </div>
              <p className="mt-1 text-xs text-[#4F5F56] leading-relaxed">
                {liveEval.summaryReason}
              </p>
            </div>
          </aside>
        </div>
      )}

      {/* Mode 2: Batch Reception Preview (5 Simulated Signed Records) */}
      {inputMode === 'BATCH' && simulatedBatch && (
        <div className="bg-white border border-[#D4DCD7] rounded-md overflow-hidden">
          <div className="px-5 py-4 bg-[#F5F8F6] border-b border-[#DCE3DF] flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-sm font-bold text-[#1B3B2B]">
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span>Tệp ký số mô phỏng: {simulatedBatch.fileName}</span>
              </div>
              <div className="text-xs text-[#4F5F56] font-mono flex flex-wrap gap-x-3 gap-y-0.5">
                <span>Đơn vị ký: {simulatedBatch.signerOrg}</span>
                <span>·</span>
                <span>Chứng thư PKI: {simulatedBatch.certSerial}</span>
                <span>·</span>
                <span>SHA-256: {simulatedBatch.signatureDigest.slice(0, 18)}…</span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleTriggerBatchSimulation}
                className="h-9 px-3 text-xs font-medium text-[#1B3B2B] bg-white hover:bg-[#ECF2EE] border border-[#C6D1CA] rounded cursor-pointer"
              >
                Tạo lại lô mới
              </button>
              <button
                type="button"
                onClick={handleConfirmBatchImport}
                className="h-9 px-4 text-xs font-semibold text-white bg-[#1B3B2B] hover:bg-[#142D20] rounded flex items-center gap-1.5 cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>
                  Xác nhận tiếp nhận ({batchEvaluations.filter((b) => b.ev.canAccept).length}/5 hồ sơ)
                </span>
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="bg-[#F4F7F5] border-b border-[#DCE3DF] text-left font-semibold text-[#3C4D43]">
                  <th className="py-2.5 px-4">STT</th>
                  <th className="py-2.5 px-4">Thí sinh · CCCD</th>
                  <th className="py-2.5 px-4">Ngành · Tổ hợp</th>
                  <th className="py-2.5 px-4 text-right">Điểm XT</th>
                  <th className="py-2.5 px-4">Giấy tờ</th>
                  <th className="py-2.5 px-4">Kết quả kiểm tra tự động</th>
                  <th className="py-2.5 px-4">Trạng thái gán</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EAEFEA]">
                {batchEvaluations.map(({ rec, ev }, idx) => (
                  <tr
                    key={rec.CCCD}
                    className={ev.canAccept ? 'hover:bg-[#F9FBFA]' : 'bg-[#FEF2F2]/60'}
                  >
                    <td className="py-3 px-4 font-mono tabular-nums">{idx + 1}</td>
                    <td className="py-3 px-4">
                      <div className="font-semibold text-[#111C17]">{rec.HoTen}</div>
                      <div className="font-mono text-[#607268]">
                        {rec.CCCD} · {LABELS_GIOITINH[rec.GioiTinh]} · {LABELS_VUNG[rec.Vung]}
                      </div>
                    </td>
                    <td className="py-3 px-4 font-mono">
                      {rec.MaNganh} · {rec.ToHop}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums">
                      {rec.DiemXetTuyen.toFixed(2)}
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums">
                      {rec.CheckedDocIds.length}/{REQUIRED_DOCUMENTS.length}
                    </td>
                    <td className="py-3 px-4 text-[#2B3B32] max-w-xs">{ev.summaryReason}</td>
                    <td className="py-3 px-4 font-mono font-bold whitespace-nowrap">
                      {ev.assignedStatus === 'HOP_LE' && (
                        <span className="text-[#15803D]">DA_NHAN → HOP_LE</span>
                      )}
                      {ev.assignedStatus === 'CHO_BO_SUNG' && (
                        <span className="text-[#C2410C]">DA_NHAN → CHO_BO_SUNG</span>
                      )}
                      {ev.assignedStatus === 'TRA_LAI' && (
                        <span className="text-[#B91C1C]">DA_NHAN → TRA_LAI</span>
                      )}
                      {!ev.assignedStatus && (
                        <span className="text-[#991B1B]">TỪ CHỐI (Lỗi quy tắc)</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Recently Received in Current Session */}
      {recentReceived.length > 0 && (
        <div className="bg-white border border-[#D4DCD7] rounded-md overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#E5EAE7] flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-[#111C17]">
              Hồ sơ vừa tiếp nhận trong phiên ({recentReceived.length} hồ sơ)
            </h3>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  setPrintPreview({ docType: 'BIEN_NHAN', items: recentReceived })
                }
                className="px-3 py-1.5 text-xs font-semibold text-[#1B3B2B] bg-[#EEF4F0] hover:bg-[#DFECE4] border border-[#C6D6CC] rounded cursor-pointer"
              >
                In Biên nhận phiên này
              </button>
              {recentReceived.some((r) => r.TrangThai === 'CHO_BO_SUNG') && (
                <button
                  type="button"
                  onClick={() =>
                    setPrintPreview({
                      docType: 'PHIEU_BO_SUNG',
                      items: recentReceived.filter((r) => r.TrangThai === 'CHO_BO_SUNG'),
                    })
                  }
                  className="px-3 py-1.5 text-xs font-semibold text-[#9A3412] bg-[#FFF7ED] hover:bg-[#FFEDD5] border border-[#FED7AA] rounded cursor-pointer"
                >
                  In Phiếu bổ sung ({recentReceived.filter((r) => r.TrangThai === 'CHO_BO_SUNG').length})
                </button>
              )}
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="bg-[#F4F7F5] border-b border-[#DCE3DF] text-left font-semibold text-[#3C4D43]">
                  <th className="py-2 px-4">Mã HS</th>
                  <th className="py-2 px-4">Họ tên · CCCD</th>
                  <th className="py-2 px-4">Công văn</th>
                  <th className="py-2 px-4">Ngành · Tổ hợp</th>
                  <th className="py-2 px-4">Trạng thái gán</th>
                  <th className="py-2 px-4 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EAEFEA]">
                {recentReceived.map((item) => (
                  <tr key={item.MaHS} className="hover:bg-[#F9FBFA]">
                    <td className="py-2.5 px-4 font-mono font-semibold text-[#1B3B2B]">
                      {item.MaHS}
                    </td>
                    <td className="py-2.5 px-4">
                      <span className="font-medium text-[#111C17]">{item.HoTen}</span> ·{' '}
                      <span className="font-mono text-[#607268]">{item.CCCD_Masked}</span>
                    </td>
                    <td className="py-2.5 px-4 font-mono text-[#4F5F56]">{item.SoCongVan}</td>
                    <td className="py-2.5 px-4 font-mono">
                      {item.MaNganh} · {item.ToHop}
                    </td>
                    <td className="py-2.5 px-4 font-mono font-semibold">
                      {SHORT_LABELS_TRANGTHAI_HOSO[item.TrangThai]} ({item.TrangThai})
                    </td>
                    <td className="py-2.5 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => onInspectCreated(item.MaHS)}
                        className="px-2.5 py-1 text-xs font-medium text-[#1B3B2B] border border-[#CFDAD3] hover:bg-[#E7F0EA] rounded cursor-pointer"
                      >
                        Theo dõi vòng đời
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Administrative Print Preview Dialog */}
      {printPreview && (
        <PrintDocumentModal
          docType={printPreview.docType}
          items={printPreview.items}
          donViTen={dvMap.get(printPreview.items[0]?.MaDV ?? maDV) ?? dvMap.get(maDV) ?? maDV}
          nganhMap={nganhMap}
          officerName={officerName}
          onClose={() => setPrintPreview(null)}
        />
      )}
    </div>
  );
}

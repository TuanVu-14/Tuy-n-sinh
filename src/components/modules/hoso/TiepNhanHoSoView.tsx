import React, { useEffect, useMemo, useState } from 'react';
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
  DECISION_TABLE_8_COLUMNS,
  type IntakeCandidateDraft,
  type IntakeValidationResult,
  REQUIRED_DOCUMENTS,
  type SimulatedSignedBatchPackage,
  VALID_MAJOR_COMBINATIONS,
  buildSimulatedSignedBatchAsync,
  evaluateIntakeRules,
  evaluateIntakeRulesAsync,
  validateBatchDispatchCount,
} from '../../../utils/intakeValidation';
import { hmacSha256Hex } from '../../../utils/crypto';
import { PrintDocumentModal, type PrintDocumentType } from './PrintDocumentModal';

interface TiepNhanHoSoViewProps {
  db: DatabaseState;
  officerName: string;
  systemDate: string;
  canReceive: boolean;
  onReceiveSingle: (
    draft: IntakeCandidateDraft
  ) => Promise<{ ok: boolean; error?: string; received?: ReceivedApplicationSummary }>;
  onReceiveBatch: (
    drafts: IntakeCandidateDraft[],
    batchFileName: string,
    declaredDispatchCount?: number
  ) => Promise<ReceivedApplicationSummary[]>;
  onInspectCreated: (maHS: string) => void;
}

export function TiepNhanHoSoView({
  db,
  officerName,
  systemDate,
  canReceive,
  onReceiveSingle,
  onReceiveBatch,
  onInspectCreated,
}: TiepNhanHoSoViewProps) {
  const requiredDocs = useMemo(() => {
    const fromDb = db.LOAIGIAYTO.filter((g) => g.BatBuoc)
      .sort((a, b) => a.ThuTu - b.ThuTu)
      .map((g) => ({ id: g.MaLoaiGT, label: g.TenLoaiGT }));
    return fromDb.length > 0 ? fromDb : REQUIRED_DOCUMENTS;
  }, [db.LOAIGIAYTO]);

  // Dispatch header context
  const [maDot, setMaDot] = useState(db.DOTTS[0]?.MaDot ?? 'DOT2026');
  const [maDV, setMaDV] = useState(db.DONVI_ST[0]?.MaDV ?? 'DV_A');
  const [soCongVan, setSoCongVan] = useState('128/CV-TSQSA');
  const [declaredDispatchCount, setDeclaredDispatchCount] = useState<number>(5);

  // Input mode: single vs batch
  const [inputMode, setInputMode] = useState<'SINGLE' | 'BATCH'>('SINGLE');

  // Single form state
  const [hoTen, setHoTen] = useState('');
  const [cccd, setCccd] = useState('');
  const [cccdHmac, setCccdHmac] = useState<string | null>(null);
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
  const [checkedDocIds, setCheckedDocIds] = useState<string[]>(() =>
    requiredDocs.map((d) => d.id)
  );
  const [ghiChu, setGhiChu] = useState('');
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Batch simulation state
  const [batchCounter, setBatchCounter] = useState(1);
  const [batchPreset, setBatchPreset] = useState<'STANDARD_5' | 'DECISION_8_COLS'>('STANDARD_5');
  const [simulatedBatch, setSimulatedBatch] = useState<SimulatedSignedBatchPackage | null>(null);
  const [batchEvaluations, setBatchEvaluations] = useState<
    Array<{ rec: IntakeCandidateDraft; ev: IntakeValidationResult }>
  >([]);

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

  // Async Web Crypto HMAC-SHA256 computation for live CCCD duplicate checking
  useEffect(() => {
    const clean = cccd.replace(/\s+/g, '');
    if (!/^\d{12}$/.test(clean)) {
      setCccdHmac(null);
      return;
    }
    let cancelled = false;
    hmacSha256Hex(clean)
      .then((digest) => {
        if (!cancelled) setCccdHmac(digest);
      })
      .catch(() => {
        if (!cancelled) setCccdHmac(null);
      });
    return () => {
      cancelled = true;
    };
  }, [cccd]);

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

  const liveEval = useMemo(
    () => evaluateIntakeRules(currentDraft, db, cccdHmac),
    [currentDraft, db, cccdHmac]
  );

  // Async batch rule evaluation with Web Crypto HMAC-SHA256 duplicate tracking
  useEffect(() => {
    if (!simulatedBatch) {
      setBatchEvaluations([]);
      return;
    }
    let cancelled = false;
    (async () => {
      const seen = new Set<string>();
      const evaluated: Array<{ rec: IntakeCandidateDraft; ev: IntakeValidationResult }> = [];
      for (const rec of simulatedBatch.records) {
        const res = await evaluateIntakeRulesAsync(rec, db, seen);
        if (res.canAccept && res.cccdHmacHex) {
          seen.add(res.cccdHmacHex);
        }
        evaluated.push({ rec, ev: res });
      }
      if (!cancelled) {
        setBatchEvaluations(evaluated);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [db, simulatedBatch]);

  const allowedCombosForSelectedMajor = useMemo(() => {
    const fromDb = db.NGANH_TOHOP.filter(
      (nt) => nt.MaNganh === maNganh && nt.TrangThai === 'HoatDong'
    ).map((nt) => nt.MaToHop);
    return fromDb.length > 0 ? fromDb : VALID_MAJOR_COMBINATIONS[maNganh] ?? ['A00', 'A01'];
  }, [db.NGANH_TOHOP, maNganh]);

  const toggleDoc = (docId: string) => {
    setCheckedDocIds((prev) =>
      prev.includes(docId) ? prev.filter((id) => id !== docId) : [...prev, docId]
    );
  };

  const handleSingleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    setIsSubmitting(true);
    try {
      const res = await onReceiveSingle(currentDraft);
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
        setCheckedDocIds(requiredDocs.map((d) => d.id));
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleTriggerBatchSimulation = async (
    preset: 'STANDARD_5' | 'DECISION_8_COLS' = batchPreset
  ) => {
    const tenDV = dvMap.get(maDV) ?? maDV;
    const pkg = await buildSimulatedSignedBatchAsync(
      maDot,
      maDV,
      tenDV,
      soCongVan,
      batchCounter,
      systemDate,
      preset
    );
    setBatchPreset(preset);
    setDeclaredDispatchCount(pkg.declaredDispatchCount);
    setSimulatedBatch(pkg);
    setInputMode('BATCH');
  };

  const batchCountCheck = useMemo(() => {
    if (!simulatedBatch) return null;
    return validateBatchDispatchCount(simulatedBatch.records.length, declaredDispatchCount);
  }, [simulatedBatch, declaredDispatchCount]);

  const handleConfirmBatchImport = async () => {
    if (!simulatedBatch || isSubmitting) return;
    if (batchCountCheck && !batchCountCheck.matches) return;
    setIsSubmitting(true);
    try {
      const created = await onReceiveBatch(
        simulatedBatch.records,
        simulatedBatch.fileName,
        declaredDispatchCount
      );
      if (created.length > 0) {
        setRecentReceived((prev) => [...created, ...prev]);
        setBatchCounter((c) => c + 1);
        setSimulatedBatch(null);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  // Fallback items for print buttons when user clicks Print directly before adding a new record
  const getPrintableItems = (docType: PrintDocumentType): ReceivedApplicationSummary[] => {
    if (docType === 'PHIEU_BO_SUNG') {
      const fromRecent = recentReceived.filter((r) => r.TrangThai === 'CHO_BO_SUNG');
      if (fromRecent.length > 0) return fromRecent;
      return db.HOSO.filter((h) => h.TrangThai === 'CHO_BO_SUNG')
        .slice(0, 10)
        .map((h) => {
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
            HanBoSung: h.HanBoSung,
            GiayToThieu: h.GiayToThieu ?? ['Phiếu khám sức khỏe sơ tuyển quân sự'],
            LyDo: 'Thiếu giấy tờ bắt buộc theo quy định sơ tuyển',
          };
        });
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
          Tài khoản hiện tại không thuộc nhóm quyền Tổ tiếp nhận (TO_TIEP_NHAN).
        </p>
        <p className="text-xs text-[#55665C] mt-1">
          Vui lòng sử dụng màn hình <strong>Theo dõi hồ sơ</strong> để tra cứu hoặc đăng nhập tài
          khoản <span className="font-mono font-semibold">totiepnhan</span> để thực hiện tiếp nhận
          hồ sơ mới.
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
              Chọn đợt tuyển sinh (<span className="font-mono">DOTTS</span>), đơn vị gửi (
              <span className="font-mono">DONVI_ST</span>) và số công văn. Ngày nhận ghi theo ngày
              hệ thống: <span className="font-mono font-semibold text-[#1B3B2B]">{systemDate}</span>.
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

        <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
          <div className="md:col-span-3">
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
                  {d.MaDot} — Năm {d.NamTS}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-4">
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

          <div className="md:col-span-3">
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

          <div className="md:col-span-2">
            <label htmlFor="tn-sl-cv" className="block text-xs font-medium text-[#2F3F36] mb-1">
              Số HS ghi trên CV (CN2.1)
            </label>
            <input
              id="tn-sl-cv"
              type="number"
              min="1"
              max="500"
              value={declaredDispatchCount}
              onChange={(e) => setDeclaredDispatchCount(Math.max(1, Number(e.target.value) || 0))}
              className="w-full h-9 px-3 text-sm font-mono font-semibold tabular-nums bg-white border border-[#C6D1CA] rounded"
            />
          </div>
        </div>

        {/* Mode Switcher: Single vs Simulated Signed Batch */}
        <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-[#E7ECE9] rounded-md">
            <button
              type="button"
              onClick={() => setInputMode('SINGLE')}
              className={`px-3 py-1.5 text-xs font-medium rounded flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                inputMode === 'SINGLE'
                  ? 'bg-white text-[#1B3B2B] font-semibold shadow-xs'
                  : 'text-[#44564C] hover:text-[#111C17]'
              }`}
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>Nhập từng hồ sơ (sinh mã HS26-xxxx)</span>
            </button>
            <button
              type="button"
              onClick={() => handleTriggerBatchSimulation('STANDARD_5')}
              className={`px-3 py-1.5 text-xs font-medium rounded flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                inputMode === 'BATCH' && batchPreset === 'STANDARD_5'
                  ? 'bg-white text-[#1B3B2B] font-semibold shadow-xs'
                  : 'text-[#44564C] hover:text-[#111C17]'
              }`}
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Nhập theo lô (5 HS ký số)</span>
            </button>
            <button
              type="button"
              onClick={() => handleTriggerBatchSimulation('DECISION_8_COLS')}
              className={`px-3 py-1.5 text-xs font-medium rounded flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                inputMode === 'BATCH' && batchPreset === 'DECISION_8_COLS'
                  ? 'bg-white text-[#1B3B2B] font-semibold shadow-xs'
                  : 'text-[#44564C] hover:text-[#111C17]'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Lô kiểm thử đủ 8 cột BĐQ (C1–C8)</span>
            </button>
          </div>

          <div className="text-xs text-[#55665C]">
            Chuẩn mã mới:{' '}
            <span className="font-mono font-semibold text-[#1B3B2B]">HS26-0001</span> · 8 cột BĐQ
            (C1–C8)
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
                  Số CCCD (đủ 12 chữ số — băm HMAC-SHA256) <span className="text-[#B91C1C]">*</span>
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
                Địa chỉ thường trú (mã hóa AES-256-GCM vào DiaChi_Enc){' '}
                <span className="text-[#B91C1C]">*</span>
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

            {/* Required Documents Checklist (LOAIGIAYTO) */}
            <div className="pt-4 border-t border-[#E5EAE7] space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#111C17]">
                  Danh mục giấy tờ bắt buộc — LOAIGIAYTO ({checkedDocIds.length}/{requiredDocs.length})
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setCheckedDocIds(
                      checkedDocIds.length === requiredDocs.length
                        ? []
                        : requiredDocs.map((d) => d.id)
                    )
                  }
                  className="text-xs font-medium text-[#1B3B2B] hover:underline cursor-pointer"
                >
                  {checkedDocIds.length === requiredDocs.length
                    ? 'Bỏ chọn tất cả'
                    : 'Tích đủ tất cả'}
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {requiredDocs.map((doc) => {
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
                disabled={isSubmitting}
                className="h-10 px-5 bg-[#1B3B2B] hover:bg-[#142D20] text-white text-xs font-semibold rounded flex items-center gap-2 cursor-pointer disabled:opacity-60"
              >
                <FileCheck2 className="w-4 h-4" />
                <span>{isSubmitting ? 'Đang mã hóa & lưu...' : 'Tiếp nhận & Tự động phân loại'}</span>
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
                Đánh giá trực tiếp trước khi mã hóa AES-GCM &amp; lưu vào HOSO, HOSO_GIAYTO, THEODOI_HS.
              </p>
            </div>

            <ul className="space-y-2.5 text-xs">
              <li className="flex items-start justify-between gap-2">
                <span className="text-[#3D4E44]">1. CCCD 12 số &amp; khớp GT / Năm sinh</span>
                <span
                  className={
                    liveEval.cccdCheck.isValidFormat &&
                    liveEval.cccdCheck.genderMatches &&
                    liveEval.cccdCheck.birthYearMatches
                      ? 'text-[#15803D] font-semibold'
                      : 'text-[#B91C1C] font-semibold'
                  }
                >
                  {!liveEval.cccdCheck.isValidFormat
                    ? 'Chưa đủ 12 số'
                    : !liveEval.cccdCheck.genderMatches
                      ? `Sai số GT (cần ${liveEval.cccdCheck.expectedGenderDigit})`
                      : !liveEval.cccdCheck.birthYearMatches
                        ? `Sai năm sinh (cần ${liveEval.cccdCheck.expectedBirthYear2})`
                        : 'Đạt (khớp GT & NS)'}
                </span>
              </li>
              <li className="flex items-start justify-between gap-2">
                <span className="text-[#3D4E44]">2. Không trùng CCCD đợt {maDot} (C7)</span>
                <span
                  className={
                    liveEval.decisionColumn === 'C7'
                      ? 'text-[#B91C1C] font-semibold'
                      : 'text-[#15803D] font-semibold'
                  }
                >
                  {liveEval.decisionColumn === 'C7' ? 'Từ chối — Trùng CCCD' : 'Hợp lệ'}
                </span>
              </li>
              <li className="flex items-start justify-between gap-2">
                <span className="text-[#3D4E44]">
                  3. Cặp Ngành {maNganh} – Tổ hợp {toHop} (C8)
                </span>
                <span
                  className={
                    allowedCombosForSelectedMajor.includes(toHop)
                      ? 'text-[#15803D] font-semibold'
                      : 'text-[#B91C1C] font-semibold'
                  }
                >
                  {allowedCombosForSelectedMajor.includes(toHop) ? 'Hợp lệ' : 'Sai tổ hợp'}
                </span>
              </li>
              <li className="flex items-start justify-between gap-2">
                <span className="text-[#3D4E44]">4. Sức khỏe &amp; Lý lịch chính trị (C3–C5)</span>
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
                <span className="text-[#3D4E44]">5. Giấy tờ bắt buộc (C1 / C2)</span>
                <span
                  className={
                    liveEval.missingDocuments.length === 0
                      ? 'text-[#15803D] font-semibold'
                      : 'text-[#C2410C] font-semibold'
                  }
                >
                  {liveEval.missingDocuments.length === 0
                    ? `Đủ ${requiredDocs.length}/${requiredDocs.length} mục`
                    : `Thiếu ${liveEval.missingDocuments.length} mục → CHO_BO_SUNG`}
                </span>
              </li>
            </ul>

            <div className="pt-3 border-t border-[#E5EAE7]">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-[#55665C]">Cột Bảng quyết định (CN2.2):</span>
                <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-[#1B3B2B] text-white">
                  {liveEval.decisionColumn} — {liveEval.decisionLabel}
                </span>
              </div>
              <div className="mt-1.5 font-mono text-sm font-bold text-[#1B3B2B]">
                {liveEval.assignedStatus
                  ? `DA_NHAN → ${liveEval.assignedStatus}`
                  : 'TỪ CHỐI TIẾP NHẬN'}
              </div>
              <p className="mt-1 text-xs text-[#4F5F56] leading-relaxed">
                {liveEval.summaryReason}
              </p>
            </div>

            {/* Compact 8-Column Decision Table Matrix */}
            <div className="pt-3 border-t border-[#E5EAE7] space-y-2">
              <div className="text-[11px] font-bold text-[#111C17]">
                Bảng quyết định 8 cột (CN2.2 — C1 đến C8)
              </div>
              <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                {DECISION_TABLE_8_COLUMNS.map((col) => {
                  const active = liveEval.decisionColumn === col.id;
                  return (
                    <div
                      key={col.id}
                      className={`px-2 py-1.5 rounded border ${
                        active
                          ? 'bg-[#E9F2EC] border-[#1B3B2B] text-[#111C17] font-semibold'
                          : 'bg-[#F8FAF9] border-[#E1E7E3] text-[#4F5F56]'
                      }`}
                    >
                      <div className="flex items-center justify-between font-mono text-[10px]">
                        <span className="font-bold text-[#1B3B2B]">{col.id}</span>
                        <span
                          className={
                            col.outcome === 'HOP_LE'
                              ? 'text-[#15803D]'
                              : col.outcome === 'CHO_BO_SUNG'
                                ? 'text-[#C2410C]'
                                : 'text-[#B91C1C]'
                          }
                        >
                          {col.outcome}
                        </span>
                      </div>
                      <div className="truncate mt-0.5">{col.shortName}</div>
                    </div>
                  );
                })}
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* Mode 2: Batch Reception Preview (Signed Records + Dispatch Count Check + 8-Column BĐQ) */}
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

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => handleTriggerBatchSimulation(batchPreset)}
                className="h-9 px-3 text-xs font-medium text-[#1B3B2B] bg-white hover:bg-[#ECF2EE] border border-[#C6D1CA] rounded cursor-pointer"
              >
                Tạo lại lô mới
              </button>
              <button
                type="button"
                disabled={isSubmitting || (batchCountCheck !== null && !batchCountCheck.matches)}
                onClick={handleConfirmBatchImport}
                className="h-9 px-4 text-xs font-semibold text-white bg-[#1B3B2B] hover:bg-[#142D20] rounded flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>
                  {isSubmitting
                    ? 'Đang mã hóa lô...'
                    : `Xác nhận tiếp nhận (${batchEvaluations.filter((b) => b.ev.canAccept).length}/${simulatedBatch.records.length} hồ sơ)`}
                </span>
              </button>
            </div>
          </div>

          {/* CN2.1 Dispatch Count Match Verification Strip */}
          {batchCountCheck && (
            <div
              className={`px-5 py-2.5 border-b text-xs flex flex-wrap items-center justify-between gap-2 ${
                batchCountCheck.matches
                  ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#166534]'
                  : 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
              }`}
            >
              <span className="font-medium">
                <strong>CN2.1 Đối khớp số lượng công văn:</strong> {batchCountCheck.message}
              </span>
              {!batchCountCheck.matches && (
                <button
                  type="button"
                  onClick={() => setDeclaredDispatchCount(simulatedBatch.records.length)}
                  className="px-2.5 py-1 text-[11px] font-semibold bg-white border border-[#FCA5A5] text-[#991B1B] rounded cursor-pointer"
                >
                  Khớp lại số công văn = {simulatedBatch.records.length}
                </button>
              )}
            </div>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="bg-[#F4F7F5] border-b border-[#DCE3DF] text-left font-semibold text-[#3C4D43]">
                  <th className="py-2.5 px-4">STT</th>
                  <th className="py-2.5 px-4">Cột BĐQ</th>
                  <th className="py-2.5 px-4">Thí sinh · CCCD · NS</th>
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
                    key={`${rec.CCCD}-${idx}`}
                    className={ev.canAccept ? 'hover:bg-[#F9FBFA]' : 'bg-[#FEF2F2]/60'}
                  >
                    <td className="py-3 px-4 font-mono tabular-nums">{idx + 1}</td>
                    <td className="py-3 px-4 font-mono font-bold whitespace-nowrap">
                      <span
                        className={`px-1.5 py-0.5 rounded text-[11px] ${
                          ev.canAccept
                            ? 'bg-[#EEF5F0] text-[#1B3B2B]'
                            : 'bg-[#FEE2E2] text-[#991B1B]'
                        }`}
                      >
                        {ev.decisionColumn}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-semibold text-[#111C17]">{rec.HoTen}</div>
                      <div className="font-mono text-[#607268]">
                        {rec.CCCD} · {LABELS_GIOITINH[rec.GioiTinh]} · {rec.NgaySinh} ·{' '}
                        {LABELS_VUNG[rec.Vung]}
                      </div>
                    </td>
                    <td className="py-3 px-4 font-mono">
                      {rec.MaNganh} · {rec.ToHop}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums">
                      {rec.DiemXetTuyen.toFixed(2)}
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums">
                      {rec.CheckedDocIds.length}/{requiredDocs.length}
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
                        <span className="text-[#991B1B]">
                          {ev.decisionColumn === 'C7'
                            ? 'TỪ CHỐI (Trùng CCCD)'
                            : ev.decisionColumn === 'C6'
                              ? 'TỪ CHỐI (Sai CCCD/GT/NS)'
                              : 'TỪ CHỐI (Lỗi quy tắc)'}
                        </span>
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
                      <div>
                        {SHORT_LABELS_TRANGTHAI_HOSO[item.TrangThai]} ({item.TrangThai})
                        {item.DecisionColumnId ? ` · ${item.DecisionColumnId}` : ''}
                      </div>
                      {item.HanBoSung && (
                        <div className="text-[10px] text-[#9A3412]">
                          Hạn bổ sung: {item.HanBoSung}
                        </div>
                      )}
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

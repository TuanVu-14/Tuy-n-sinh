import React, { useEffect, useMemo, useState } from 'react';
import { Eye, FileSpreadsheet, Printer, Save } from 'lucide-react';
import type { ReceivedApplicationSummary } from '../../../hooks/useAdmissionStore';
import type {
  DatabaseState,
  GioiTinh,
  PhanLoaiSucKhoe,
  ToHopXetTuyen,
} from '../../../types/schema';
import { LABELS_GIOITINH, LABELS_VUNG } from '../../../types/schema';
import { hmacSha256Hex } from '../../../utils/crypto';
import {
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
import type { BatchIntakeRowInput, SingleIntakeInput } from '../HoSoModule';
import { EmptyTableRow, ErrorBanner, FieldError, StatusChip, TabBar, UI } from '../../ui/AdminUi';
import { PrintDocumentModal, type PrintDocumentType } from './PrintDocumentModal';

interface TiepNhanHoSoViewProps {
  db: DatabaseState;
  officerName: string;
  systemDate: string;
  canReceive: boolean;
  onReceiveSingle: (
    input: SingleIntakeInput
  ) => Promise<{ ok: true; summary: ReceivedApplicationSummary } | { ok: false; error: string }>;
  onReceiveBatch: (
    maDot: string,
    maDV: string,
    soCongVan: string,
    rows: BatchIntakeRowInput[]
  ) => Promise<{
    accepted: ReceivedApplicationSummary[];
    rejected: Array<{ row: number; reason: string }>;
  }>;
  onInspectCreated: (maHS: string) => void;
}

function splitTotalToThreeSubjects(total: number): [number, number, number] {
  const clamped = Math.max(0, Math.min(30, Number.isFinite(total) ? total : 0));
  const m1 = Math.min(10, Math.round((clamped / 3) * 100) / 100);
  const m2 = Math.min(10, Math.round((clamped / 3) * 100) / 100);
  const m3 = Math.max(0, Math.min(10, Math.round((clamped - m1 - m2) * 100) / 100));
  return [m1, m2, m3];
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
    const fromDb = db.LOAIGIAYTO.filter((g) => g.BatBuoc === 1).map((g) => ({
      id: g.MaLoaiGT,
      label: g.TenLoaiGT,
    }));
    return fromDb.length > 0 ? fromDb : REQUIRED_DOCUMENTS;
  }, [db.LOAIGIAYTO]);

  const [maDot, setMaDot] = useState(db.DOTTS[0]?.MaDot ?? 'DOT2026');
  const [maDV, setMaDV] = useState(db.DONVI_ST[0]?.MaDV ?? 'DV_A');
  const [soCongVan, setSoCongVan] = useState('128/CV-TSQSA');
  const [declaredDispatchCount, setDeclaredDispatchCount] = useState<number>(5);

  const [inputMode, setInputMode] = useState<'SINGLE' | 'BATCH'>('SINGLE');

  const [hoTen, setHoTen] = useState('');
  const [cccd, setCccd] = useState('');
  const [cccdHmac, setCccdHmac] = useState<string | null>(null);
  const [ngaySinh, setNgaySinh] = useState('2008-05-15');
  const [gioiTinh, setGioiTinh] = useState<GioiTinh>('M');
  const [maTinh, setMaTinh] = useState(db.TINH[0]?.MaTinh ?? 'HN');
  const [maKV, setMaKV] = useState(db.KHUVUC_UT[1]?.MaKV ?? 'KV2');
  const [maDT, setMaDT] = useState('');
  const [maNganh, setMaNganh] = useState(db.NGANH[0]?.MaNganh ?? 'CNTT');
  const [maToHop, setMaToHop] = useState<ToHopXetTuyen>('A00');
  const [diemXetTuyen, setDiemXetTuyen] = useState<string>('27.15');
  const [diaChi, setDiaChi] = useState('');
  const [soDienThoai, setSoDienThoai] = useState('0987654321');
  const [phanLoaiSK, setPhanLoaiSK] = useState<PhanLoaiSucKhoe>(1);
  const [sucKhoeDat, setSucKhoeDat] = useState(true);
  const [lyLichDat, setLyLichDat] = useState(true);
  const [checkedDocIds, setCheckedDocIds] = useState<string[]>(() =>
    requiredDocs.map((d) => d.id)
  );
  const [ghiChu, setGhiChu] = useState('');
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [batchCounter, setBatchCounter] = useState(1);
  const [batchPreset, setBatchPreset] = useState<'STANDARD_5' | 'DECISION_8_COLS'>('STANDARD_5');
  const [simulatedBatch, setSimulatedBatch] = useState<SimulatedSignedBatchPackage | null>(null);
  const [batchEvaluations, setBatchEvaluations] = useState<
    Array<{ rec: IntakeCandidateDraft; ev: IntakeValidationResult }>
  >([]);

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
      MaTinh: maTinh,
      MaKV: maKV,
      MaDT: maDT || undefined,
      MaDot: maDot,
      MaDV: maDV,
      SoCongVan: soCongVan,
      MaNganh: maNganh,
      MaToHop: maToHop,
      DiemXetTuyen: parseFloat(diemXetTuyen),
      CCCD: cccd,
      DiaChi: diaChi,
      SoDienThoai: soDienThoai,
      PhanLoaiSK: phanLoaiSK,
      SucKhoeDat: sucKhoeDat && phanLoaiSK <= 2,
      LyLichDat: lyLichDat,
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
      maDT,
      maDV,
      maDot,
      maKV,
      maNganh,
      maTinh,
      maToHop,
      ngaySinh,
      phanLoaiSK,
      soCongVan,
      soDienThoai,
      sucKhoeDat,
    ]
  );

  const liveEval = useMemo(
    () => evaluateIntakeRules(currentDraft, db, cccdHmac),
    [currentDraft, db, cccdHmac]
  );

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

  const allowedCombos = useMemo(() => {
    const fromDb = db.NGANH_TOHOP.filter((nt) => nt.MaNganh === maNganh).map((nt) => nt.MaToHop);
    return fromDb.length > 0 ? fromDb : VALID_MAJOR_COMBINATIONS[maNganh] ?? ['A00', 'A01'];
  }, [db.NGANH_TOHOP, maNganh]);

  const toggleDoc = (docId: string) => {
    setCheckedDocIds((prev) =>
      prev.includes(docId) ? prev.filter((id) => id !== docId) : [...prev, docId]
    );
  };

  const fieldErrors = useMemo(() => {
    const cleanCccd = cccd.replace(/\s+/g, '');
    const scoreNum = parseFloat(diemXetTuyen);
    return {
      hoTen: !hoTen.trim() ? 'Vui lòng nhập họ tên thí sinh.' : null,
      cccd: !cleanCccd
        ? 'Vui lòng nhập số CCCD.'
        : !/^\d{12}$/.test(cleanCccd)
          ? 'Số CCCD phải gồm đúng 12 chữ số.'
          : null,
      ngaySinh: !ngaySinh ? 'Vui lòng chọn ngày sinh.' : null,
      diemXetTuyen:
        !Number.isFinite(scoreNum) || scoreNum < 0 || scoreNum > 30
          ? 'Điểm xét tuyển phải từ 0.00 đến 30.00.'
          : null,
      diaChi: !diaChi.trim() ? 'Vui lòng nhập địa chỉ.' : null,
    };
  }, [cccd, diaChi, diemXetTuyen, hoTen, ngaySinh]);

  const handleSingleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTouched({ hoTen: true, cccd: true, ngaySinh: true, diemXetTuyen: true, diaChi: true });
    if (!liveEval.canAccept) return;
    setSubmitError(null);
    setIsSubmitting(true);
    try {
      const [m1, m2, m3] = splitTotalToThreeSubjects(parseFloat(diemXetTuyen));
      const res = await onReceiveSingle({
        MaDot: maDot,
        MaDV: maDV,
        SoCongVan: soCongVan,
        HoTen: hoTen,
        NgaySinh: ngaySinh,
        GioiTinh: gioiTinh,
        SoCCCD: cccd.replace(/\s+/g, ''),
        MaTinh: maTinh,
        MaKV: maKV,
        MaDT: maDT || undefined,
        DiaChi: diaChi,
        SoDienThoai: soDienThoai,
        MaNganh: maNganh,
        MaToHop: maToHop,
        KQLyLich: lyLichDat ? 'DAT' : 'KHONG_DAT',
        PhanLoaiSK: phanLoaiSK,
        KQSucKhoe: sucKhoeDat && phanLoaiSK <= 2 ? 'DAT' : 'KHONG_DAT',
        DiemMon1: m1,
        DiemMon2: m2,
        DiemMon3: m3,
        GiayToCoSan: checkedDocIds,
        GhiChu: ghiChu,
      });
      if (!res.ok) {
        setSubmitError(res.error ?? 'Không thể lưu hồ sơ.');
        return;
      }
      setRecentReceived((prev) => [res.summary, ...prev]);
      setHoTen('');
      setCccd('');
      setDiaChi('');
      setGhiChu('');
      setTouched({});
      setPhanLoaiSK(1);
      setSucKhoeDat(true);
      setLyLichDat(true);
      setCheckedDocIds(requiredDocs.map((d) => d.id));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleGenerateBatch = async () => {
    const dvName = dvMap.get(maDV) ?? maDV;
    const pkg = await buildSimulatedSignedBatchAsync(
      maDot,
      maDV,
      dvName,
      soCongVan || '128/CV-TSQS',
      batchCounter,
      systemDate,
      batchPreset
    );
    setSimulatedBatch(pkg);
    setDeclaredDispatchCount(pkg.declaredDispatchCount);
    setBatchCounter((c) => c + 1);
  };

  const batchCountCheck = simulatedBatch
    ? validateBatchDispatchCount(simulatedBatch.records.length, declaredDispatchCount)
    : null;

  const handleImportBatch = async () => {
    if (!simulatedBatch || (batchCountCheck && !batchCountCheck.matches)) return;
    setIsSubmitting(true);
    try {
      const requiredIds = requiredDocs.map((d) => d.id);
      const rows: BatchIntakeRowInput[] = simulatedBatch.records.map((rec) => {
        const [m1, m2, m3] = splitTotalToThreeSubjects(rec.DiemXetTuyen);
        const duGiayTo = requiredIds.every((id) => rec.CheckedDocIds.includes(id));
        return {
          HoTen: rec.HoTen,
          NgaySinh: rec.NgaySinh,
          GioiTinh: rec.GioiTinh,
          SoCCCD: rec.CCCD,
          MaTinh: rec.MaTinh,
          MaKV: rec.MaKV ?? 'KV2',
          MaDT: rec.MaDT,
          MaNganh: rec.MaNganh,
          MaToHop: rec.MaToHop,
          KQLyLich: rec.LyLichDat ? 'DAT' : 'KHONG_DAT',
          PhanLoaiSK: rec.PhanLoaiSK ?? (rec.SucKhoeDat ? 1 : 3),
          KQSucKhoe: rec.SucKhoeDat ? 'DAT' : 'KHONG_DAT',
          DiemMon1: m1,
          DiemMon2: m2,
          DiemMon3: m3,
          DuGiayTo: duGiayTo,
        };
      });
      const res = await onReceiveBatch(
        maDot,
        maDV,
        soCongVan || '128/CV-TSQS',
        rows
      );
      if (res.accepted.length > 0) {
        setRecentReceived((prev) => [...res.accepted, ...prev]);
        setSimulatedBatch(null);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const latestItem = recentReceived[0] ?? null;
  const supplementItems = recentReceived.filter((r) => r.TrangThai === 'CHO_BO_SUNG');

  return (
    <div className="space-y-4">
      <div className={UI.filterBar}>
        <div className="flex items-center gap-2">
          <label htmlFor="tn-dot" className="text-[13px] font-medium text-[#4B5563]">
            Đợt
          </label>
          <select
            id="tn-dot"
            value={maDot}
            onChange={(e) => setMaDot(e.target.value)}
            className={UI.select}
          >
            {db.DOTTS.map((d) => (
              <option key={d.MaDot} value={d.MaDot}>
                {d.MaDot} ({d.NamTS})
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="tn-dv" className="text-[13px] font-medium text-[#4B5563]">
            Đơn vị
          </label>
          <select
            id="tn-dv"
            value={maDV}
            onChange={(e) => setMaDV(e.target.value)}
            className={UI.select}
          >
            {db.DONVI_ST.map((d) => (
              <option key={d.MaDV} value={d.MaDV}>
                {d.MaDV} — {d.TenDV}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="tn-cv" className="text-[13px] font-medium text-[#4B5563]">
            Số công văn
          </label>
          <input
            id="tn-cv"
            type="text"
            value={soCongVan}
            onChange={(e) => setSoCongVan(e.target.value)}
            className={`${UI.input} w-40 font-mono`}
          />
        </div>

        {!canReceive && (
          <span className="ml-auto text-[12px] text-[#6B7280]">Chỉ xem</span>
        )}
      </div>

      <TabBar<'SINGLE' | 'BATCH'>
        activeKey={inputMode}
        onChange={setInputMode}
        tabs={[
          { key: 'SINGLE', label: 'Nhập từng hồ sơ' },
          { key: 'BATCH', label: 'Nhập lô' },
        ]}
      />

      {inputMode === 'SINGLE' ? (
        <form onSubmit={handleSingleSubmit} noValidate className={`${UI.card} p-5 space-y-5`}>
          {submitError && (
            <ErrorBanner message={submitError} onRetry={() => setSubmitError(null)} />
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-5 gap-y-3.5">
            <div>
              <label htmlFor="f-hoten" className="block text-[13px] font-medium text-[#374151] mb-1">
                Họ tên <span className="text-[#DC2626]">*</span>
              </label>
              <input
                id="f-hoten"
                type="text"
                required
                disabled={!canReceive}
                value={hoTen}
                onChange={(e) => setHoTen(e.target.value)}
                onBlur={() => setTouched((t) => ({ ...t, hoTen: true }))}
                placeholder="Nguyễn Văn A"
                aria-invalid={Boolean(touched.hoTen && fieldErrors.hoTen)}
                className={`${touched.hoTen && fieldErrors.hoTen ? UI.inputError : UI.input} w-full`}
              />
              {touched.hoTen && <FieldError message={fieldErrors.hoTen} />}
            </div>

            <div>
              <label htmlFor="f-cccd" className="block text-[13px] font-medium text-[#374151] mb-1">
                Số CCCD <span className="text-[#DC2626]">*</span>
              </label>
              <input
                id="f-cccd"
                type="text"
                required
                disabled={!canReceive}
                value={cccd}
                onChange={(e) => setCccd(e.target.value)}
                onBlur={() => setTouched((t) => ({ ...t, cccd: true }))}
                placeholder="001208xxxxxx"
                maxLength={12}
                aria-invalid={Boolean(touched.cccd && fieldErrors.cccd)}
                className={`${touched.cccd && fieldErrors.cccd ? UI.inputError : UI.input} w-full font-mono`}
              />
              {touched.cccd && <FieldError message={fieldErrors.cccd} />}
            </div>

            <div>
              <label htmlFor="f-ns" className="block text-[13px] font-medium text-[#374151] mb-1">
                Ngày sinh <span className="text-[#DC2626]">*</span>
              </label>
              <input
                id="f-ns"
                type="date"
                required
                disabled={!canReceive}
                value={ngaySinh}
                onChange={(e) => setNgaySinh(e.target.value)}
                onBlur={() => setTouched((t) => ({ ...t, ngaySinh: true }))}
                aria-invalid={Boolean(touched.ngaySinh && fieldErrors.ngaySinh)}
                className={`${touched.ngaySinh && fieldErrors.ngaySinh ? UI.inputError : UI.input} w-full font-mono`}
              />
              {touched.ngaySinh && <FieldError message={fieldErrors.ngaySinh} />}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="f-gt" className="block text-[13px] font-medium text-[#374151] mb-1">
                  Giới tính <span className="text-[#DC2626]">*</span>
                </label>
                <select
                  id="f-gt"
                  disabled={!canReceive}
                  value={gioiTinh}
                  onChange={(e) => setGioiTinh(e.target.value as GioiTinh)}
                  className={`${UI.select} w-full`}
                >
                  <option value="M">{LABELS_GIOITINH.M}</option>
                  <option value="F">{LABELS_GIOITINH.F}</option>
                </select>
              </div>
              <div>
                <label htmlFor="f-tinh" className="block text-[13px] font-medium text-[#374151] mb-1">
                  Tỉnh / Vùng <span className="text-[#DC2626]">*</span>
                </label>
                <select
                  id="f-tinh"
                  disabled={!canReceive}
                  value={maTinh}
                  onChange={(e) => setMaTinh(e.target.value)}
                  className={`${UI.select} w-full`}
                >
                  {db.TINH.map((t) => (
                    <option key={t.MaTinh} value={t.MaTinh}>
                      {t.TenTinh} ({LABELS_VUNG[t.MaVung]})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="f-kv" className="block text-[13px] font-medium text-[#374151] mb-1">
                  Khu vực UT
                </label>
                <select
                  id="f-kv"
                  disabled={!canReceive}
                  value={maKV}
                  onChange={(e) => setMaKV(e.target.value)}
                  className={`${UI.select} w-full`}
                >
                  {db.KHUVUC_UT.map((kv) => (
                    <option key={kv.MaKV} value={kv.MaKV}>
                      {kv.MaKV} (+{kv.DiemUT})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="f-dt" className="block text-[13px] font-medium text-[#374151] mb-1">
                  Đối tượng UT
                </label>
                <select
                  id="f-dt"
                  disabled={!canReceive}
                  value={maDT}
                  onChange={(e) => setMaDT(e.target.value)}
                  className={`${UI.select} w-full`}
                >
                  <option value="">Không</option>
                  {db.DOITUONG_UT.map((dt) => (
                    <option key={dt.MaDT} value={dt.MaDT}>
                      {dt.MaDT} — {dt.TenDT} (+{dt.DiemUT})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="f-nganh" className="block text-[13px] font-medium text-[#374151] mb-1">
                Ngành <span className="text-[#DC2626]">*</span>
              </label>
              <select
                id="f-nganh"
                disabled={!canReceive}
                value={maNganh}
                onChange={(e) => {
                  const next = e.target.value;
                  setMaNganh(next);
                  const valid = db.NGANH_TOHOP.filter((nt) => nt.MaNganh === next).map(
                    (nt) => nt.MaToHop
                  );
                  if (valid.length > 0 && !valid.includes(maToHop)) {
                    setMaToHop(valid[0]);
                  }
                }}
                className={`${UI.select} w-full`}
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
                <label htmlFor="f-tohop" className="block text-[13px] font-medium text-[#374151] mb-1">
                  Tổ hợp <span className="text-[#DC2626]">*</span>
                </label>
                <select
                  id="f-tohop"
                  disabled={!canReceive}
                  value={maToHop}
                  onChange={(e) => setMaToHop(e.target.value as ToHopXetTuyen)}
                  className={`${UI.select} w-full`}
                >
                  {db.TOHOP.map((t) => (
                    <option key={t.MaToHop} value={t.MaToHop}>
                      {t.MaToHop}
                      {allowedCombos.includes(t.MaToHop) ? '' : ' (không hợp lệ)'}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="f-diem" className="block text-[13px] font-medium text-[#374151] mb-1">
                  Điểm 3 môn <span className="text-[#DC2626]">*</span>
                </label>
                <input
                  id="f-diem"
                  type="number"
                  step="0.05"
                  min="0"
                  max="30"
                  required
                  disabled={!canReceive}
                  value={diemXetTuyen}
                  onChange={(e) => setDiemXetTuyen(e.target.value)}
                  onBlur={() => setTouched((t) => ({ ...t, diemXetTuyen: true }))}
                  aria-invalid={Boolean(touched.diemXetTuyen && fieldErrors.diemXetTuyen)}
                  className={`${touched.diemXetTuyen && fieldErrors.diemXetTuyen ? UI.inputError : UI.input} w-full text-right font-mono`}
                />
                {touched.diemXetTuyen && <FieldError message={fieldErrors.diemXetTuyen} />}
              </div>
            </div>

            <div>
              <label htmlFor="f-sdt" className="block text-[13px] font-medium text-[#374151] mb-1">
                Số điện thoại
              </label>
              <input
                id="f-sdt"
                type="text"
                disabled={!canReceive}
                value={soDienThoai}
                onChange={(e) => setSoDienThoai(e.target.value)}
                placeholder="09xxxxxxxx"
                className={`${UI.input} w-full font-mono`}
              />
            </div>

            <div className="md:col-span-2">
              <label htmlFor="f-diachi" className="block text-[13px] font-medium text-[#374151] mb-1">
                Địa chỉ <span className="text-[#DC2626]">*</span>
              </label>
              <input
                id="f-diachi"
                type="text"
                required
                disabled={!canReceive}
                value={diaChi}
                onChange={(e) => setDiaChi(e.target.value)}
                onBlur={() => setTouched((t) => ({ ...t, diaChi: true }))}
                placeholder="Số nhà, xã/phường, tỉnh/thành phố"
                aria-invalid={Boolean(touched.diaChi && fieldErrors.diaChi)}
                className={`${touched.diaChi && fieldErrors.diaChi ? UI.inputError : UI.input} w-full`}
              />
              {touched.diaChi && <FieldError message={fieldErrors.diaChi} />}
            </div>

            <div className="flex items-center gap-3">
              <label className="inline-flex items-center gap-2 text-[13px] text-[#374151] cursor-pointer shrink-0">
                <input
                  type="checkbox"
                  disabled={!canReceive}
                  checked={sucKhoeDat}
                  onChange={(e) => setSucKhoeDat(e.target.checked)}
                  className="w-4 h-4 accent-[#1F3D2B]"
                />
                <span>Sức khỏe đạt</span>
              </label>
              <select
                aria-label="Phân loại sức khỏe"
                disabled={!canReceive}
                value={phanLoaiSK}
                onChange={(e) => setPhanLoaiSK(Number(e.target.value) as PhanLoaiSucKhoe)}
                className={`${UI.select} flex-1`}
              >
                {[1, 2, 3, 4, 5, 6].map((v) => (
                  <option key={v} value={v}>
                    Loại {v}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-3">
              <label className="inline-flex items-center gap-2 text-[13px] text-[#374151] cursor-pointer shrink-0">
                <input
                  type="checkbox"
                  disabled={!canReceive}
                  checked={lyLichDat}
                  onChange={(e) => setLyLichDat(e.target.checked)}
                  className="w-4 h-4 accent-[#1F3D2B]"
                />
                <span>Lý lịch đạt</span>
              </label>
              <input
                type="text"
                aria-label="Ghi chú"
                disabled={!canReceive}
                value={ghiChu}
                onChange={(e) => setGhiChu(e.target.value)}
                placeholder="Ghi chú tiếp nhận"
                className={`${UI.input} flex-1`}
              />
            </div>
          </div>

          <div className="pt-3 border-t border-[#F3F4F6]">
            <div className="text-[13px] font-medium text-[#374151] mb-2">Giấy tờ bắt buộc</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {requiredDocs.map((doc) => (
                <label
                  key={doc.id}
                  className="flex items-center gap-2 text-[13px] text-[#374151] cursor-pointer"
                >
                  <input
                    type="checkbox"
                    disabled={!canReceive}
                    checked={checkedDocIds.includes(doc.id)}
                    onChange={() => toggleDoc(doc.id)}
                    className="w-4 h-4 accent-[#1F3D2B]"
                  />
                  <span className="truncate">{doc.label}</span>
                </label>
              ))}
            </div>
          </div>

          {!liveEval.canAccept && (hoTen.trim() || cccd.trim()) && (
            <div className="text-[12px] text-[#B91C1C]">
              {liveEval.blockingErrors.join(' · ')}
            </div>
          )}

          <div className="pt-3.5 border-t border-[#E5E7EB] flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="submit"
                disabled={!canReceive || isSubmitting || !liveEval.canAccept}
                className={UI.btnPrimary}
              >
                <Save className="w-3.5 h-3.5" />
                <span>{isSubmitting ? 'Đang lưu...' : 'Lưu'}</span>
              </button>

              {liveEval.canAccept && liveEval.assignedStatus ? (
                <div className="inline-flex items-center gap-1.5">
                  <StatusChip status={liveEval.assignedStatus} />
                  <span className="text-[12px] font-mono text-[#6B7280]">
                    {liveEval.decisionColumn}
                  </span>
                </div>
              ) : (
                <span className="inline-flex items-center px-2 py-0.5 rounded-[4px] text-[12px] font-semibold bg-[#FEE2E2] text-[#B91C1C]">
                  Chưa đạt ({liveEval.decisionColumn})
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={!latestItem}
                onClick={() =>
                  latestItem &&
                  setPrintPreview({ docType: 'BIEN_NHAN', items: [latestItem] })
                }
                className={UI.btnSecondary}
              >
                <Printer className="w-3.5 h-3.5" />
                <span>In biên nhận</span>
              </button>
              <button
                type="button"
                disabled={supplementItems.length === 0}
                onClick={() =>
                  setPrintPreview({ docType: 'PHIEU_BO_SUNG', items: supplementItems })
                }
                className={UI.btnSecondary}
              >
                <Printer className="w-3.5 h-3.5" />
                <span>In phiếu bổ sung</span>
              </button>
            </div>
          </div>
        </form>
      ) : (
        <div className="space-y-4">
          <div className={UI.filterBar}>
            <select
              aria-label="Bộ dữ liệu lô"
              value={batchPreset}
              onChange={(e) =>
                setBatchPreset(e.target.value as 'STANDARD_5' | 'DECISION_8_COLS')
              }
              className={UI.select}
            >
              <option value="STANDARD_5">Lô mẫu (5 hồ sơ)</option>
              <option value="DECISION_8_COLS">Đủ 8 cột C1–C8 (8 hồ sơ)</option>
            </select>

            <div className="flex items-center gap-1.5">
              <label htmlFor="batch-count" className="text-[13px] text-[#4B5563]">
                Số HS công văn
              </label>
              <input
                id="batch-count"
                type="number"
                min={1}
                max={999}
                value={declaredDispatchCount}
                onChange={(e) => setDeclaredDispatchCount(parseInt(e.target.value || '0', 10))}
                className={`${UI.input} w-20 font-mono`}
              />
            </div>

            <button
              type="button"
              disabled={!canReceive}
              onClick={() => void handleGenerateBatch()}
              className={UI.btnSecondary}
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Tạo tệp lô</span>
            </button>

            <button
              type="button"
              disabled={
                !canReceive ||
                !simulatedBatch ||
                isSubmitting ||
                Boolean(batchCountCheck && !batchCountCheck.matches)
              }
              onClick={() => void handleImportBatch()}
              className={`${UI.btnPrimary} ml-auto`}
            >
              <span>{isSubmitting ? 'Đang nhập...' : 'Nhập lô'}</span>
            </button>
          </div>

          {batchCountCheck && !batchCountCheck.matches && (
            <div className="p-2.5 rounded-[6px] bg-[#FEF2F2] border border-[#FECACA] text-[13px] text-[#991B1B]">
              {batchCountCheck.message}
            </div>
          )}

          <div className={UI.tableWrap}>
            <div className="overflow-x-auto">
              <table className="w-full text-[13px] border-collapse">
                <thead>
                  <tr className={UI.tableHeadRow}>
                    <th className="py-2.5 px-3 whitespace-nowrap">STT</th>
                    <th className="py-2.5 px-3 whitespace-nowrap">Họ tên</th>
                    <th className="py-2.5 px-3 whitespace-nowrap">CCCD</th>
                    <th className="py-2.5 px-3 whitespace-nowrap">Ngành</th>
                    <th className="py-2.5 px-3 whitespace-nowrap">Cột</th>
                    <th className="py-2.5 px-3 whitespace-nowrap">Kết quả</th>
                    <th className="py-2.5 px-3">Ghi chú</th>
                  </tr>
                </thead>
                <tbody>
                  {batchEvaluations.length === 0 ? (
                    <EmptyTableRow colSpan={7} />
                  ) : (
                    batchEvaluations.map(({ rec, ev }, idx) => (
                      <tr key={`${rec.CCCD}-${idx}`} className={UI.tableRow}>
                        <td className="py-2 px-3 font-mono text-[#6B7280]">{idx + 1}</td>
                        <td className="py-2 px-3 font-medium text-[#1F2937] whitespace-nowrap">
                          {rec.HoTen}
                        </td>
                        <td className="py-2 px-3 font-mono text-[12px] text-[#4B5563]">
                          {rec.CCCD}
                        </td>
                        <td className="py-2 px-3 font-mono text-[12px]">
                          {rec.MaNganh} ({rec.MaToHop})
                        </td>
                        <td className="py-2 px-3 font-mono text-[12px] text-[#4B5563]">
                          {ev.decisionColumn}
                        </td>
                        <td className="py-2 px-3 whitespace-nowrap">
                          {ev.canAccept && ev.assignedStatus ? (
                            <StatusChip status={ev.assignedStatus} compact />
                          ) : (
                            <span className="inline-flex px-2 py-0.5 rounded-[4px] text-[12px] font-semibold bg-[#FEE2E2] text-[#B91C1C]">
                              Từ chối
                            </span>
                          )}
                        </td>
                        <td className="py-2 px-3 text-[12px] text-[#6B7280] max-w-xs truncate">
                          {ev.canAccept
                            ? ev.missingDocuments.length > 0
                              ? `Thiếu ${ev.missingDocuments.length} giấy tờ`
                              : 'Hợp lệ'
                            : ev.blockingErrors[0]}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {recentReceived.length > 0 && (
        <div className={UI.tableWrap}>
          <div className="px-4 py-2.5 border-b border-[#E5E7EB] flex items-center justify-between">
            <span className="text-[13px] font-semibold text-[#1F2937]">
              Vừa tiếp nhận ({recentReceived.length})
            </span>
            <button
              type="button"
              onClick={() =>
                setPrintPreview({ docType: 'BIEN_NHAN', items: recentReceived })
              }
              className={UI.btnSecondary}
            >
              <Printer className="w-3.5 h-3.5" />
              <span>In biên nhận</span>
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-[13px] border-collapse">
              <thead>
                <tr className={UI.tableHeadRow}>
                  <th className="py-2 px-3 whitespace-nowrap">Mã HS</th>
                  <th className="py-2 px-3 whitespace-nowrap">Họ tên</th>
                  <th className="py-2 px-3 whitespace-nowrap">Ngành</th>
                  <th className="py-2 px-3 whitespace-nowrap">Trạng thái</th>
                  <th className="py-2 px-3 text-right whitespace-nowrap">Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {recentReceived.map((item) => (
                  <tr key={item.MaHS} className={UI.tableRow}>
                    <td className="py-2 px-3 font-mono font-medium text-[#1F3D2B]">
                      {item.MaHS}
                    </td>
                    <td className="py-2 px-3 text-[#1F2937]">{item.HoTen}</td>
                    <td className="py-2 px-3 text-[#4B5563]">
                      {nganhMap.get(item.MaNganh) ?? item.MaNganh}
                    </td>
                    <td className="py-2 px-3">
                      <StatusChip status={item.TrangThai} compact />
                    </td>
                    <td className="py-2 px-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        aria-label="Xem hồ sơ"
                        title="Xem hồ sơ"
                        onClick={() => onInspectCreated(item.MaHS)}
                        className={UI.btnIcon}
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        aria-label="In"
                        title="In"
                        onClick={() =>
                          setPrintPreview({
                            docType:
                              item.TrangThai === 'CHO_BO_SUNG'
                                ? 'PHIEU_BO_SUNG'
                                : 'BIEN_NHAN',
                            items: [item],
                          })
                        }
                        className={UI.btnIcon}
                      >
                        <Printer className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {printPreview && (
        <PrintDocumentModal
          docType={printPreview.docType}
          items={printPreview.items}
          officerName={officerName}
          nganhMap={nganhMap}
          donViTen={dvMap.get(printPreview.items[0]?.MaDV ?? maDV) ?? maDV}
          onClose={() => setPrintPreview(null)}
        />
      )}
    </div>
  );
}

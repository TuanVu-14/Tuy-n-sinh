import React, { useEffect, useMemo, useState } from 'react';
import { Eye, FileSpreadsheet, Printer, Save } from 'lucide-react';
import type { ReceivedApplicationSummary } from '../../../hooks/useAdmissionStore';
import type {
  DatabaseState,
  GioiTinh,
  ToHopXetTuyen,
  VungTuyenSinh,
} from '../../../types/schema';
import { LABELS_GIOITINH, LABELS_VUNG } from '../../../types/schema';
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
import { hmacSha256Hex } from '../../../utils/crypto';
import { EmptyTableRow, ErrorBanner, FieldError, StatusChip, TabBar, UI } from '../../ui/AdminUi';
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

  // Top bar: Đợt · Đơn vị · Số công văn
  const [maDot, setMaDot] = useState(db.DOTTS[0]?.MaDot ?? 'DOT2026');
  const [maDV, setMaDV] = useState(db.DONVI_ST[0]?.MaDV ?? 'DV_A');
  const [soCongVan, setSoCongVan] = useState('128/CV-TSQSA');
  const [declaredDispatchCount, setDeclaredDispatchCount] = useState<number>(5);

  // 2 tabs: Nhập từng hồ sơ | Nhập lô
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
  const [sucKhoeMoTa, setSucKhoeMoTa] = useState('Loại 1');
  const [lyLichDat, setLyLichDat] = useState(true);
  const [lyLichMoTa, setLyLichMoTa] = useState('Đạt yêu cầu');
  const [checkedDocIds, setCheckedDocIds] = useState<string[]>(() =>
    requiredDocs.map((d) => d.id)
  );
  const [ghiChu, setGhiChu] = useState('');
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Batch state
  const [batchCounter, setBatchCounter] = useState(1);
  const [batchPreset, setBatchPreset] = useState<'STANDARD_5' | 'DECISION_8_COLS'>('STANDARD_5');
  const [simulatedBatch, setSimulatedBatch] = useState<SimulatedSignedBatchPackage | null>(null);
  const [batchEvaluations, setBatchEvaluations] = useState<
    Array<{ rec: IntakeCandidateDraft; ev: IntakeValidationResult }>
  >([]);

  // Recent received records for printing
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
      const res = await onReceiveSingle(currentDraft);
      if (!res.ok) {
        setSubmitError(res.error ?? 'Không thể lưu hồ sơ.');
        return;
      }
      if (res.received) {
        setRecentReceived((prev) => [res.received!, ...prev]);
        setHoTen('');
        setCccd('');
        setDiaChi('');
        setGhiChu('');
        setTouched({});
        setSucKhoeDat(true);
        setLyLichDat(true);
        setCheckedDocIds(requiredDocs.map((d) => d.id));
      }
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
    ? validateBatchDispatchCount(declaredDispatchCount, simulatedBatch.records.length)
    : null;

  const handleImportBatch = async () => {
    if (!simulatedBatch || (batchCountCheck && !batchCountCheck.matches)) return;
    setIsSubmitting(true);
    try {
      const created = await onReceiveBatch(
        simulatedBatch.records,
        simulatedBatch.fileName,
        declaredDispatchCount
      );
      if (created.length > 0) {
        setRecentReceived((prev) => [...created, ...prev]);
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
      {/* Top Bar: Đợt · Đơn vị · Số công văn */}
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

      {/* 2 Tabs: Nhập từng hồ sơ | Nhập lô */}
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

          {/* 2-Column Form */}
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
                  <option value="Nam">{LABELS_GIOITINH.Nam}</option>
                  <option value="Nu">{LABELS_GIOITINH.Nu}</option>
                </select>
              </div>
              <div>
                <label htmlFor="f-vung" className="block text-[13px] font-medium text-[#374151] mb-1">
                  Vùng <span className="text-[#DC2626]">*</span>
                </label>
                <select
                  id="f-vung"
                  disabled={!canReceive}
                  value={vung}
                  onChange={(e) => setVung(e.target.value as VungTuyenSinh)}
                  className={`${UI.select} w-full`}
                >
                  <option value="MienBac">{LABELS_VUNG.MienBac}</option>
                  <option value="MienNam">{LABELS_VUNG.MienNam}</option>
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
                  const valid = db.NGANH_TOHOP.filter(
                    (nt) => nt.MaNganh === next && nt.TrangThai === 'HoatDong'
                  ).map((nt) => nt.MaToHop);
                  if (valid.length > 0 && !valid.includes(toHop)) {
                    setToHop(valid[0]);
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
                  value={toHop}
                  onChange={(e) => setToHop(e.target.value as ToHopXetTuyen)}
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
                  Điểm xét tuyển <span className="text-[#DC2626]">*</span>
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
              <input
                type="text"
                aria-label="Ghi chú sức khỏe"
                disabled={!canReceive}
                value={sucKhoeMoTa}
                onChange={(e) => setSucKhoeMoTa(e.target.value)}
                className={`${UI.input} flex-1`}
              />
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
                aria-label="Ghi chú lý lịch"
                disabled={!canReceive}
                value={lyLichMoTa}
                onChange={(e) => setLyLichMoTa(e.target.value)}
                className={`${UI.input} flex-1`}
              />
            </div>
          </div>

          {/* Required Documents Checkboxes */}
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

          {/* Live validation errors if blocked */}
          {!liveEval.canAccept && (hoTen.trim() || cccd.trim()) && (
            <div className="text-[12px] text-[#B91C1C]">
              {liveEval.blockingErrors.join(' · ')}
            </div>
          )}

          {/* Action Footer: Lưu + Live Result Chip + Print Buttons */}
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
        /* Batch Import Tab */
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
                          {rec.MaNganh} ({rec.ToHop})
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

      {/* Recently Received Session List */}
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

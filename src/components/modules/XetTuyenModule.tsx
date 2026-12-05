import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  BookmarkPlus,
  Calculator,
  CheckCircle2,
  Download,
  FileCheck2,
  FileSpreadsheet,
  Lock,
  Minus,
  Plus,
  Printer,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Upload,
  X,
} from 'lucide-react';
import type {
  CutoffApprovalWorkflow,
  DatabaseState,
  GioiTinh,
  NGUOIDUNG,
  StepUpAuthVerification,
  TieBreakerCriterionKey,
  TrangThaiDiemChuan,
  VungTuyenSinh,
} from '../../types/schema';
import {
  LABELS_GIOITINH,
  LABELS_TIEU_CHI_PHU,
  LABELS_TRANGTHAI_DIEMCHUAN,
  LABELS_VUNG,
  SHORT_LABELS_TRANGTHAI_HOSO,
} from '../../types/schema';
import {
  type CutoffPlan,
  DEFAULT_TIEU_CHI_PHU_ORDER,
  RESERVE_SCORE_MARGIN,
  catTheoChiTieu,
  createDefaultCutoffWorkflow,
  evaluateQuotaGroupSelection,
  generateRunId,
  makeQuotaKey,
  simulateCutoffScores,
} from '../../utils/admissionLogic';
import { type RolePermissions, isScoreOnlyScopedRole } from '../../utils/rbac';
import {
  type FourWayReconciliationResult,
  type ParsedImportResult,
  type ReconciledMatchedRow,
  buildSampleScoreImportPackage,
  parseAndVerifyScoreImportFile,
  reconcileScoreAndWishlistImport,
} from '../../utils/scoreImportEngine';
import { StepUpAuthModal } from '../StepUpAuthModal';

interface XetTuyenModuleProps {
  db: DatabaseState;
  currentUser: NGUOIDUNG;
  systemDate: string;
  cutoffPlans: CutoffPlan[];
  cutoffWorkflows: Record<string, CutoffApprovalWorkflow>;
  permissions: RolePermissions;
  onSaveCutoffPlan: (
    slot: 1 | 2 | 3,
    maDot: string,
    cutoffs: Record<string, number>,
    ghiChu?: string
  ) => Promise<void>;
  onApproveCutoffPlan: (
    maDot: string,
    cutoffs: Record<string, number>,
    planLabel: string,
    approvedSlot?: 1 | 2 | 3,
    stepUp?: StepUpAuthVerification
  ) => Promise<void>;
  onApplyScoreImport: (
    maDot: string,
    matchedRows: ReconciledMatchedRow[],
    fileName: string,
    checksumHex: string
  ) => Promise<boolean>;
  onSelectPlanForApproval: (
    maDot: string,
    slot: 1 | 2 | 3,
    cutoffs: Record<string, number>,
    planLabel: string,
    maLanChay: string
  ) => Promise<void>;
  onMarkProposalPrinted: (maDot: string, proposalNumber: string) => Promise<void>;
  onRecordBqpDecision: (
    maDot: string,
    decisionNumber: string,
    decisionDate: string
  ) => Promise<boolean>;
  onConfirmPublishStep: (
    maDot: string,
    secondSignerCredentials?: { username: string; password: string }
  ) => Promise<{ ok: boolean; error?: string }>;
}

type XetTuyenTab = 'CN3_4_CUTOFF' | 'CN3_1_IMPORT' | 'CN3_5_APPROVAL';
type DiscrepancyTab = 'L1' | 'L2' | 'L3' | 'L4';

export function XetTuyenModule({
  db,
  currentUser,
  systemDate,
  cutoffPlans,
  cutoffWorkflows,
  permissions,
  onSaveCutoffPlan,
  onApproveCutoffPlan,
  onApplyScoreImport,
  onSelectPlanForApproval,
  onMarkProposalPrinted,
  onRecordBqpDecision,
  onConfirmPublishStep,
}: XetTuyenModuleProps) {
  const [activeTab, setActiveTab] = useState<XetTuyenTab>('CN3_4_CUTOFF');
  const [selectedDot, setSelectedDot] = useState(db.DOTTS[0]?.MaDot ?? 'DOT2026');
  const [filterNganh, setFilterNganh] = useState(db.NGANH[0]?.MaNganh ?? 'CNTT');
  const [filterVung, setFilterVung] = useState<VungTuyenSinh>('MienBac');
  const [filterGioiTinh, setFilterGioiTinh] = useState<GioiTinh>('Nam');

  // CN3.4 State: overrides, tie-breaker order, run index
  const [overrides, setOverrides] = useState<Record<string, number>>({});
  const [tieuChiPhuOrder, setTieuChiPhuOrder] = useState<TieBreakerCriterionKey[]>(
    DEFAULT_TIEU_CHI_PHU_ORDER
  );
  const [runCounter, setRunCounter] = useState<number>(1);
  const [planNote, setPlanNote] = useState('');
  const [selectedSlotToSave, setSelectedSlotToSave] = useState<1 | 2 | 3>(2);
  const [autoNotice, setAutoNotice] = useState<string | null>(null);

  // CN3.1–3.3 State: score & wishlist import
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [importFileName, setImportFileName] = useState('');
  const [parsedImport, setParsedImport] = useState<ParsedImportResult | null>(null);
  const [reconciliation, setReconciliation] = useState<FourWayReconciliationResult | null>(null);
  const [discrepancyTab, setDiscrepancyTab] = useState<DiscrepancyTab>('L1');
  const [isApplyingImport, setIsApplyingImport] = useState(false);

  // CN3.5 State: approval chain inputs & printable BQP proposal dialog
  const [proposalNoInput, setProposalNoInput] = useState('');
  const [showProposalModal, setShowProposalModal] = useState(false);
  const [bqpNumberInput, setBqpNumberInput] = useState('2468/QĐ-BQP');
  const [bqpDateInput, setBqpDateInput] = useState(systemDate);
  const [secondUsername, setSecondUsername] = useState('phongdaotao');
  const [secondPassword, setSecondPassword] = useState('');
  const [confirmError, setConfirmError] = useState<string | null>(null);
  const [pendingStepUpAction, setPendingStepUpAction] = useState<{
    summary: string;
    run: (verification: StepUpAuthVerification) => Promise<void>;
  } | null>(null);

  const scoreOnlyMode = useMemo(
    () => isScoreOnlyScopedRole(currentUser.MaNhom),
    [currentUser.MaNhom]
  );

  const workflow = useMemo(
    () => cutoffWorkflows[selectedDot] ?? createDefaultCutoffWorkflow(selectedDot),
    [cutoffWorkflows, selectedDot]
  );
  const isLocked = workflow.isLocked;

  const nganhMap = useMemo(
    () => new Map(db.NGANH.map((n) => [n.MaNganh, n.TenNganh])),
    [db.NGANH]
  );
  const dvMap = useMemo(
    () => new Map(db.DONVI_ST.map((d) => [d.MaDV, d.TenDV])),
    [db.DONVI_ST]
  );

  const maLanChay = useMemo(() => generateRunId(selectedDot, runCounter), [selectedDot, runCounter]);

  const allRows = useMemo(
    () =>
      simulateCutoffScores(
        db.CHITIEU,
        db.HOSO,
        db.THISINH_CB,
        db.DIEMCHUAN,
        selectedDot,
        overrides
      ),
    [db.CHITIEU, db.DIEMCHUAN, db.HOSO, db.THISINH_CB, overrides, selectedDot]
  );

  const activeChiTieu = useMemo(() => {
    const exact = db.CHITIEU.find(
      (c) =>
        c.MaDot === selectedDot &&
        c.MaNganh === filterNganh &&
        c.MaVung === filterVung &&
        c.GioiTinh === filterGioiTinh
    );
    return (
      exact ?? {
        MaDot: selectedDot,
        MaNganh: filterNganh,
        MaVung: filterVung,
        GioiTinh: filterGioiTinh,
        SoChiTieu: 0,
      }
    );
  }, [db.CHITIEU, filterGioiTinh, filterNganh, filterVung, selectedDot]);

  const activeGroupKey = makeQuotaKey(filterNganh, filterVung, filterGioiTinh);

  // CN3.4: Hàm cắt theo chỉ tiêu có tiêu chí phụ theo thứ tự cấu hình, CanHDTS, maLanChay
  const catResult = useMemo(
    () =>
      catTheoChiTieu(activeChiTieu, db, {
        cutoffOverride: overrides[activeGroupKey],
        tieuChiPhuOrder,
        maLanChay,
      }),
    [activeChiTieu, activeGroupKey, db, maLanChay, overrides, tieuChiPhuOrder]
  );

  const currentCutoffsMap = useMemo(() => {
    const map: Record<string, number> = {};
    for (const r of allRows) {
      map[makeQuotaKey(r.MaNganh, r.MaVung, r.GioiTinh)] = r.DiemChuanDeXuat;
    }
    return map;
  }, [allRows]);

  const dotPlans = useMemo(() => {
    const slots: Array<1 | 2 | 3> = [1, 2, 3];
    return slots.map((slot) => ({
      slot,
      plan: cutoffPlans.find((p) => p.maDot === selectedDot && p.slot === slot) ?? null,
    }));
  }, [cutoffPlans, selectedDot]);

  const planSimulations = useMemo(() => {
    const map = new Map<number, ReturnType<typeof simulateCutoffScores>>();
    for (const { slot, plan } of dotPlans) {
      if (!plan) continue;
      map.set(
        slot,
        simulateCutoffScores(
          db.CHITIEU,
          db.HOSO,
          db.THISINH_CB,
          db.DIEMCHUAN,
          selectedDot,
          plan.cutoffs
        )
      );
    }
    return map;
  }, [db.CHITIEU, db.DIEMCHUAN, db.HOSO, db.THISINH_CB, dotPlans, selectedDot]);

  const overallDotStatus: TrangThaiDiemChuan =
    allRows.length > 0 && allRows.every((r) => r.TrangThaiHienTai === 'DA_DUYET')
      ? 'DA_DUYET'
      : 'DU_KIEN';

  const canSimulate =
    !isLocked && (permissions.canRunCutoffSimulation || permissions.canApproveCutoff);
  const canEditBqp =
    !isLocked &&
    (currentUser.MaNhom === 'PHONG_DAO_TAO' ||
      currentUser.MaNhom === 'LANH_DAO_HDTS' ||
      currentUser.MaNhom === 'TO_XU_LY_DIEM');

  const setGroupCutoff = (key: string, value: number) => {
    if (isLocked) return;
    const clamped = Math.max(15, Math.min(30, Number(value.toFixed(2))));
    setOverrides((prev) => ({ ...prev, [key]: clamped }));
    setRunCounter((c) => c + 1);
    setAutoNotice(null);
  };

  const moveTieBreaker = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= tieuChiPhuOrder.length) return;
    const next = [...tieuChiPhuOrder];
    const tmp = next[index];
    next[index] = next[target];
    next[target] = tmp;
    setTieuChiPhuOrder(next);
    setRunCounter((c) => c + 1);
  };

  const handleAutoProposeAll = () => {
    if (isLocked) return;
    const autoMap: Record<string, number> = {};
    for (const ct of db.CHITIEU.filter((c) => c.MaDot === selectedDot)) {
      const ev = evaluateQuotaGroupSelection(ct, db.HOSO, db.THISINH_CB, []);
      autoMap[makeQuotaKey(ct.MaNganh, ct.MaVung, ct.GioiTinh)] = ev.DiemChuanDeXuatTuDong;
    }
    setOverrides(autoMap);
    setRunCounter((c) => c + 1);
    const activeAuto = autoMap[activeGroupKey];
    setAutoNotice(
      `Đã chạy catTheoChiTieu() (${generateRunId(selectedDot, runCounter + 1)}) cho toàn bộ ${Object.keys(autoMap).length} nhóm chỉ tiêu (nhóm đang chọn: ${activeAuto?.toFixed(2) ?? '—'} điểm).`
    );
  };

  const handleSaveSlot = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSaveCutoffPlan(selectedSlotToSave, selectedDot, currentCutoffsMap, planNote);
    setPlanNote('');
  };

  const handleLoadPlan = (plan: CutoffPlan) => {
    setOverrides({ ...plan.cutoffs });
    setRunCounter((c) => c + 1);
    setAutoNotice(`Đã nạp ${plan.tenPhuongAn} lên trình cắt chỉ tiêu để rà soát / tinh chỉnh.`);
  };

  // --- CN3.1–3.3 Import Helpers ---
  const processImportText = async (rawText: string, fileName: string) => {
    const parsed = await parseAndVerifyScoreImportFile(rawText, fileName);
    setImportFileName(fileName);
    setParsedImport(parsed);
    if (parsed.ok) {
      const rec = reconcileScoreAndWishlistImport(db, selectedDot, parsed.records);
      setReconciliation(rec);
    } else {
      setReconciliation(null);
    }
  };

  const handleLoadSampleImport = async (format: 'JSON' | 'CSV', corrupt = false) => {
    const sample = await buildSampleScoreImportPackage(db, selectedDot, systemDate, corrupt);
    const fname =
      format === 'JSON'
        ? `DiemThi_NguyenVong_${selectedDot}${corrupt ? '_SaiChecksum' : ''}.json`
        : `DiemThi_NguyenVong_${selectedDot}${corrupt ? '_SaiChecksum' : ''}.csv`;
    await processImportText(format === 'JSON' ? sample.jsonText : sample.csvText, fname);
  };

  const handleDownloadSample = async (format: 'JSON' | 'CSV') => {
    const sample = await buildSampleScoreImportPackage(db, selectedDot, systemDate, false);
    const content = format === 'JSON' ? sample.jsonText : sample.csvText;
    const mime =
      format === 'JSON' ? 'application/json;charset=utf-8' : 'text/csv;charset=utf-8';
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mau-diemthi-nguyenvong-${selectedDot}.${format.toLowerCase()}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    await processImportText(text, file.name);
    e.target.value = '';
  };

  const handleApplyImport = async () => {
    if (!parsedImport || !parsedImport.checksumValid || !reconciliation || isApplyingImport) {
      return;
    }
    setIsApplyingImport(true);
    try {
      await onApplyScoreImport(
        selectedDot,
        reconciliation.matchedValid,
        importFileName,
        parsedImport.computedChecksum
      );
    } finally {
      setIsApplyingImport(false);
    }
  };

  // --- CN3.5 Workflow Stepper Helpers ---
  const workflowStepIndex = useMemo(() => {
    switch (workflow.stage) {
      case 'CHUA_CHON_PA':
        return 0;
      case 'DA_CHON_PA':
        return 1;
      case 'DA_IN_DE_NGHI':
        return 2;
      case 'DA_NHAP_QD_BQP':
      case 'CHO_XAC_NHAN_CONG_BO_2':
        return 3;
      case 'DA_KHOA':
        return 5;
    }
  }, [workflow.stage]);

  const totalQuotaAll = allRows.reduce((s, r) => s + r.SoChiTieu, 0);
  const totalDuDkAll = allRows.reduce((s, r) => s + r.SoHoSoDuDieuKien, 0);
  const totalProjectedAll = allRows.reduce((s, r) => s + r.SoTrungTuyenDuKien, 0);

  return (
    <div className="space-y-5">
      {/* Header & Sub-Navigation */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#111C17] flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs px-2 py-0.5 bg-[#1B3B2B] text-white rounded">
              CN3.1–CN3.5
            </span>
            <span>Xét tuyển, Đối chiếu Điểm thi &amp; Phê duyệt Điểm chuẩn</span>
          </h2>
          <p className="text-sm text-[#4F5F56] mt-0.5">
            Nhập tệp điểm thi &amp; nguyện vọng (CN3.1–3.3), cắt chỉ tiêu theo tiêu chí phụ cấu hình với cờ{' '}
            <span className="font-mono text-xs">CanHDTS</span> (CN3.4) và chuỗi phê duyệt BQP – công bố 2 chữ ký – khóa dữ liệu (CN3.5).
          </p>
        </div>

        <div className="shrink-0">
          <select
            aria-label="Chọn đợt xét tuyển"
            value={selectedDot}
            onChange={(e) => {
              setSelectedDot(e.target.value);
              setOverrides({});
              setAutoNotice(null);
            }}
            className="h-9 px-3 text-xs font-mono bg-white border border-[#C6D1CA] rounded text-[#111C17]"
          >
            {db.DOTTS.map((d) => (
              <option key={d.MaDot} value={d.MaDot}>
                {d.MaDot} (Năm {d.NamTS})
              </option>
            ))}
          </select>
        </div>
      </div>

      <div
        role="tablist"
        aria-label="Phân hệ Xét tuyển CN3"
        className="inline-flex flex-wrap items-center gap-1 p-1 bg-[#E7ECE9] rounded-md"
      >
        <button
          role="tab"
          aria-selected={activeTab === 'CN3_1_IMPORT'}
          type="button"
          onClick={() => setActiveTab('CN3_1_IMPORT')}
          className={`px-3.5 py-1.5 text-xs font-medium rounded cursor-pointer whitespace-nowrap ${
            activeTab === 'CN3_1_IMPORT'
              ? 'bg-white text-[#1B3B2B] font-semibold shadow-xs'
              : 'text-[#44564C] hover:text-[#111C17]'
          }`}
        >
          Nhập điểm &amp; Đối chiếu [CN3.1–3.3]
        </button>
        <button
          role="tab"
          aria-selected={activeTab === 'CN3_4_CUTOFF'}
          type="button"
          onClick={() => setActiveTab('CN3_4_CUTOFF')}
          className={`px-3.5 py-1.5 text-xs font-medium rounded cursor-pointer whitespace-nowrap ${
            activeTab === 'CN3_4_CUTOFF'
              ? 'bg-white text-[#1B3B2B] font-semibold shadow-xs'
              : 'text-[#44564C] hover:text-[#111C17]'
          }`}
        >
          Cắt chỉ tiêu &amp; Phương án [CN3.4]
        </button>
        <button
          role="tab"
          aria-selected={activeTab === 'CN3_5_APPROVAL'}
          type="button"
          onClick={() => setActiveTab('CN3_5_APPROVAL')}
          className={`px-3.5 py-1.5 text-xs font-medium rounded cursor-pointer whitespace-nowrap ${
            activeTab === 'CN3_5_APPROVAL'
              ? 'bg-white text-[#1B3B2B] font-semibold shadow-xs'
              : 'text-[#44564C] hover:text-[#111C17]'
          }`}
        >
          Phê duyệt, Công bố &amp; Khóa [CN3.5]
        </button>
      </div>

      {/* Score-only Scope Banner for TO_XU_LY_DIEM */}
      {scoreOnlyMode && (
        <div
          role="note"
          className="px-4 py-2.5 bg-[#EEF5F0] border border-[#B9D3C2] rounded-md text-xs text-[#1B3B2B] flex items-center gap-2"
        >
          <Lock className="w-4 h-4 shrink-0" />
          <span>
            <strong>Phạm vi bản ghi Tổ xử lý điểm:</strong> Chế độ xử lý điểm độc lập chỉ hiển thị{' '}
            <span className="font-mono font-semibold">MaHS</span> và điểm thi/ĐXT; họ tên và thông
            tin cá nhân thí sinh được ẩn để bảo đảm khách quan.
          </span>
        </div>
      )}

      {/* Locked Data Banner */}
      {isLocked && (
        <div className="px-4 py-3 bg-[#ECFDF5] border border-[#6EE7B7] rounded-md text-xs text-[#065F46] flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-semibold">
            <Lock className="w-4 h-4 shrink-0" />
            <span>
              DỮ LIỆU XÉT TUYỂN ĐỢT {selectedDot} ĐÃ KHÓA (CN3.5) — QĐ BQP:{' '}
              <span className="font-mono">{workflow.bqpDecisionNumber}</span> · Xác nhận 2/2:{' '}
              {workflow.publishConfirm1?.HoTen} &amp; {workflow.publishConfirm2?.HoTen} ({workflow.lockedAt}).
            </span>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 1: CN3.1–3.3 NHẬP TỆP ĐIỂM THI & NGUYỆN VỌNG + 4 DS LỆCH + ĐXT */}
      {/* ================================================================= */}
      {activeTab === 'CN3_1_IMPORT' && (
        <div className="space-y-5">
          <section className="bg-white border border-[#D4DCD7] rounded-md p-5 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-[#E5EAE7]">
              <div>
                <h3 className="text-sm font-bold text-[#111C17]">
                  [CN3.1–CN3.3] Nhập tệp Điểm thi &amp; Nguyện vọng (JSON / CSV) · Kiểm tra SHA-256 · Đối chiếu 4 danh sách lệch
                </h3>
                <p className="text-xs text-[#55665C] mt-0.5">
                  Công thức ĐXT (CN3.3): <span className="font-mono font-semibold text-[#1B3B2B]">T &lt; N: T + UT</span> ·{' '}
                  <span className="font-mono font-semibold text-[#1B3B2B]">
                    T ≥ N: T + ((30 − T) / 7,5) × UT
                  </span>{' '}
                  (Ngưỡng N = THAMSO.NGUONG_GIAM_UU_TIEN).
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".json,.csv,text/csv,application/json"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="h-8 px-3 text-xs font-semibold text-white bg-[#1B3B2B] hover:bg-[#142D20] rounded flex items-center gap-1.5 cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Chọn tệp JSON / CSV</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleLoadSampleImport('JSON', false)}
                  className="h-8 px-3 text-xs font-medium text-[#1B3B2B] bg-[#EEF5F0] hover:bg-[#DCECE2] border border-[#C2D6C9] rounded flex items-center gap-1.5 cursor-pointer"
                >
                  <FileCheck2 className="w-3.5 h-3.5" />
                  <span>Nạp mẫu JSON (SHA-256 chuẩn)</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleLoadSampleImport('CSV', false)}
                  className="h-8 px-3 text-xs font-medium text-[#1B3B2B] bg-[#EEF5F0] hover:bg-[#DCECE2] border border-[#C2D6C9] rounded flex items-center gap-1.5 cursor-pointer"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  <span>Nạp mẫu CSV (SHA-256 chuẩn)</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleLoadSampleImport('JSON', true)}
                  className="h-8 px-3 text-xs font-medium text-[#991B1B] bg-[#FEF2F2] hover:bg-[#FEE2E2] border border-[#FECACA] rounded flex items-center gap-1.5 cursor-pointer"
                >
                  <ShieldAlert className="w-3.5 h-3.5" />
                  <span>Thử tệp sai tổng kiểm tra</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleDownloadSample('JSON')}
                  className="h-8 px-2.5 text-xs font-medium text-[#37483F] bg-white hover:bg-[#F3F6F4] border border-[#C6D1CA] rounded flex items-center gap-1 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Tải mẫu JSON</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleDownloadSample('CSV')}
                  className="h-8 px-2.5 text-xs font-medium text-[#37483F] bg-white hover:bg-[#F3F6F4] border border-[#C6D1CA] rounded flex items-center gap-1 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Tải mẫu CSV</span>
                </button>
              </div>
            </div>

            {!parsedImport ? (
              <div className="p-8 bg-[#F8FAF9] border border-dashed border-[#C6D1CA] rounded text-center text-xs text-[#55665C] space-y-2">
                <p className="font-semibold text-[#1F2F27]">
                  Chưa nạp tệp điểm thi &amp; nguyện vọng cho đợt {selectedDot}.
                </p>
                <p>
                  Bấm <strong>&ldquo;Nạp mẫu JSON (SHA-256 chuẩn)&rdquo;</strong> hoặc{' '}
                  <strong>&ldquo;Nạp mẫu CSV&rdquo;</strong> để kiểm thử ngay quy trình xác minh tổng kiểm tra SHA-256, đối chiếu ra 4 danh sách lệch và tính ĐXT theo công thức CN3.3.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {/* Checksum Verification Banner */}
                <div
                  className={`p-3.5 rounded border text-xs space-y-1 ${
                    parsedImport.ok && parsedImport.checksumValid
                      ? 'bg-[#F0FDF4] border-[#86EFAC] text-[#166534]'
                      : 'bg-[#FEF2F2] border-[#FCA5A5] text-[#991B1B]'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="font-bold flex items-center gap-1.5">
                      {parsedImport.ok && parsedImport.checksumValid ? (
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                      ) : (
                        <AlertTriangle className="w-4 h-4 shrink-0" />
                      )}
                      <span>
                        Tệp: {importFileName} ({parsedImport.format}) —{' '}
                        {!parsedImport.ok
                          ? parsedImport.error
                          : parsedImport.checksumValid
                            ? `Tổng kiểm tra SHA-256 HỢP LỆ (${parsedImport.records.length} bản ghi)`
                            : 'TỔNG KIỂM TRA SHA-256 KHÔNG KHỚP — ĐÃ CHẶN CẬP NHẬT CSDL'}
                      </span>
                    </div>
                    {parsedImport.ok && parsedImport.checksumValid && reconciliation && !isLocked && (
                      <button
                        type="button"
                        disabled={isApplyingImport || reconciliation.matchedValid.length === 0}
                        onClick={handleApplyImport}
                        className="h-8 px-3.5 text-xs font-semibold text-white bg-[#1B3B2B] hover:bg-[#142D20] rounded cursor-pointer disabled:opacity-50"
                      >
                        {isApplyingImport
                          ? 'Đang ghi DIEMTHI & NGUYENVONG...'
                          : `Áp dụng ĐXT vào CSDL (${reconciliation.matchedValid.length} hồ sơ khớp)`}
                      </button>
                    )}
                  </div>
                  {parsedImport.ok && (
                    <div className="font-mono text-[11px] opacity-90 flex flex-wrap gap-x-4 gap-y-0.5">
                      <span>SHA-256 khai báo: {parsedImport.declaredChecksum || '(trống)'}</span>
                      <span>SHA-256 thực tính: {parsedImport.computedChecksum}</span>
                    </div>
                  )}
                </div>

                {/* Reconciliation Summary KPIs (Matched + 4 Discrepancy Lists) */}
                {reconciliation && (
                  <>
                    <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
                      <div className="p-3 bg-[#F0FDF4] border border-[#BBF7D0] rounded">
                        <div className="text-[#166534]">Khớp hợp lệ (tính ĐXT)</div>
                        <div className="mt-1 text-xl font-bold font-mono text-[#15803D]">
                          {reconciliation.matchedValid.length}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setDiscrepancyTab('L1')}
                        className={`p-3 text-left rounded border cursor-pointer ${
                          discrepancyTab === 'L1'
                            ? 'bg-[#FFFBEB] border-[#D97706]'
                            : 'bg-white border-[#D4DCD7]'
                        }`}
                      >
                        <div className="text-[#55665C]">DS Lệch 1: Thiếu tệp điểm</div>
                        <div className="mt-1 text-xl font-bold font-mono text-[#B45309]">
                          {reconciliation.list1_MissingInImport.length}
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => setDiscrepancyTab('L2')}
                        className={`p-3 text-left rounded border cursor-pointer ${
                          discrepancyTab === 'L2'
                            ? 'bg-[#FEF2F2] border-[#DC2626]'
                            : 'bg-white border-[#D4DCD7]'
                        }`}
                      >
                        <div className="text-[#55665C]">DS Lệch 2: Không có sơ tuyển</div>
                        <div className="mt-1 text-xl font-bold font-mono text-[#B91C1C]">
                          {reconciliation.list2_MissingInPreliminary.length}
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => setDiscrepancyTab('L3')}
                        className={`p-3 text-left rounded border cursor-pointer ${
                          discrepancyTab === 'L3'
                            ? 'bg-[#FFF7ED] border-[#EA580C]'
                            : 'bg-white border-[#D4DCD7]'
                        }`}
                      >
                        <div className="text-[#55665C]">DS Lệch 3: Sai Ngành/Tổ hợp</div>
                        <div className="mt-1 text-xl font-bold font-mono text-[#C2410C]">
                          {reconciliation.list3_MajorOrComboMismatch.length}
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => setDiscrepancyTab('L4')}
                        className={`p-3 text-left rounded border cursor-pointer ${
                          discrepancyTab === 'L4'
                            ? 'bg-[#FEF2F2] border-[#DC2626]'
                            : 'bg-white border-[#D4DCD7]'
                        }`}
                      >
                        <div className="text-[#55665C]">DS Lệch 4: Sai thông tin/Điểm liệt</div>
                        <div className="mt-1 text-xl font-bold font-mono text-[#991B1B]">
                          {reconciliation.list4_ProfileOrScoreAnomaly.length}
                        </div>
                      </button>
                    </div>

                    {/* Matched Valid Rows with CN3.3 Formula Breakdown */}
                    <div className="border border-[#D4DCD7] rounded overflow-hidden">
                      <div className="px-4 py-2.5 bg-[#F4F7F5] border-b border-[#DCE3DF] text-xs font-bold text-[#1B3B2B]">
                        CN3.3 Bảng tính Điểm xét tuyển (Ngưỡng N = {reconciliation.nguongGiam.toFixed(1)}) —{' '}
                        {reconciliation.matchedValid.length} hồ sơ hợp lệ
                      </div>
                      <div className="overflow-x-auto">
                        <table className="w-full text-xs border-collapse">
                          <thead>
                            <tr className="bg-[#FAFBFB] border-b border-[#DCE3DF] text-left font-semibold text-[#3C4D43]">
                              <th className="py-2 px-3">Mã HS · Thí sinh</th>
                              <th className="py-2 px-3">Ngành · Tổ hợp · NV</th>
                              <th className="py-2 px-3 font-mono">Điểm 3 môn</th>
                              <th className="py-2 px-3 text-right">Tổng T</th>
                              <th className="py-2 px-3 text-right">UT gốc</th>
                              <th className="py-2 px-3">Nhánh công thức</th>
                              <th className="py-2 px-3 text-right">UT quy đổi</th>
                              <th className="py-2 px-3 text-right">ĐXT</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#EAEFEA]">
                            {reconciliation.matchedValid.map((m) => (
                              <tr key={m.row.MaHS} className="hover:bg-[#F9FBFA]">
                                <td className="py-2 px-3">
                                  <span className="font-mono font-semibold text-[#1B3B2B]">
                                    {m.row.MaHS}
                                  </span>{' '}
                                  — {m.row.HoTen}
                                </td>
                                <td className="py-2 px-3 font-mono">
                                  {m.row.MaNganh} · {m.row.MaToHop} · NV{m.row.ThuTuNV}
                                </td>
                                <td className="py-2 px-3 font-mono text-[11px] text-[#4F5F56]">
                                  {m.row.Mon1}:{m.row.Diem1.toFixed(2)} · {m.row.Mon2}:
                                  {m.row.Diem2.toFixed(2)} · {m.row.Mon3}:{m.row.Diem3.toFixed(2)}
                                </td>
                                <td className="py-2 px-3 text-right font-mono font-semibold tabular-nums">
                                  {m.diemToHop.toFixed(2)}
                                </td>
                                <td className="py-2 px-3 text-right font-mono tabular-nums">
                                  {m.diemUuTienGoc.toFixed(2)}
                                </td>
                                <td className="py-2 px-3 font-mono text-[11px]">
                                  {m.formulaBranch === 'T < N' ? (
                                    <span className="px-1.5 py-0.5 rounded bg-[#EEF5F0] text-[#15803D] font-semibold">
                                      T &lt; N: T + UT
                                    </span>
                                  ) : (
                                    <span className="px-1.5 py-0.5 rounded bg-[#FFF7ED] text-[#C2410C] font-semibold">
                                      T ≥ N: T + ((30−T)/7.5)×UT
                                    </span>
                                  )}
                                </td>
                                <td className="py-2 px-3 text-right font-mono tabular-nums text-[#1B3B2B]">
                                  {m.diemUuTienQuyDoi.toFixed(2)}
                                </td>
                                <td className="py-2 px-3 text-right font-mono font-bold tabular-nums text-[#111C17]">
                                  {m.diemXetTuyen.toFixed(2)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>

                    {/* 4 Discrepancy Lists Viewer (CN3.2) */}
                    <div className="border border-[#D4DCD7] rounded overflow-hidden">
                      <div className="px-4 py-2.5 bg-[#F4F7F5] border-b border-[#DCE3DF] flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[#111C17]">
                          CN3.2 Chi tiết 4 Danh sách lệch sau đối chiếu
                        </span>
                        <div className="flex flex-wrap gap-1">
                          {(
                            [
                              { id: 'L1', label: `Lệch 1: Thiếu tệp điểm (${reconciliation.list1_MissingInImport.length})` },
                              { id: 'L2', label: `Lệch 2: Không có sơ tuyển (${reconciliation.list2_MissingInPreliminary.length})` },
                              { id: 'L3', label: `Lệch 3: Sai Ngành/Tổ hợp (${reconciliation.list3_MajorOrComboMismatch.length})` },
                              { id: 'L4', label: `Lệch 4: Sai thông tin/Điểm liệt (${reconciliation.list4_ProfileOrScoreAnomaly.length})` },
                            ] as const
                          ).map((t) => (
                            <button
                              key={t.id}
                              type="button"
                              onClick={() => setDiscrepancyTab(t.id)}
                              className={`px-2.5 py-1 text-[11px] font-medium rounded cursor-pointer ${
                                discrepancyTab === t.id
                                  ? 'bg-[#1B3B2B] text-white'
                                  : 'bg-white text-[#44564C] border border-[#C6D1CA]'
                              }`}
                            >
                              {t.label}
                            </button>
                          ))}
                        </div>
                      </div>
                      <div className="overflow-x-auto max-h-[240px] overflow-y-auto">
                        {(() => {
                          const list =
                            discrepancyTab === 'L1'
                              ? reconciliation.list1_MissingInImport.slice(0, 25)
                              : discrepancyTab === 'L2'
                                ? reconciliation.list2_MissingInPreliminary
                                : discrepancyTab === 'L3'
                                  ? reconciliation.list3_MajorOrComboMismatch
                                  : reconciliation.list4_ProfileOrScoreAnomaly;
                          if (list.length === 0) {
                            return (
                              <div className="p-6 text-center text-xs text-[#55665C]">
                                Không có bản ghi lệch trong danh sách này.
                              </div>
                            );
                          }
                          return (
                            <table className="w-full text-xs border-collapse">
                              <thead>
                                <tr className="bg-[#FAFBFB] border-b border-[#DCE3DF] text-left font-semibold text-[#3C4D43]">
                                  <th className="py-2 px-3">Mã HS</th>
                                  <th className="py-2 px-3">Họ tên</th>
                                  <th className="py-2 px-3">Ngành · Tổ hợp</th>
                                  <th className="py-2 px-3">Chi tiết sai lệch</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-[#EAEFEA]">
                                {list.map((item, idx) => (
                                  <tr key={`${item.MaHS}-${idx}`} className="hover:bg-[#F9FBFA]">
                                    <td className="py-2 px-3 font-mono font-semibold text-[#991B1B]">
                                      {item.MaHS}
                                    </td>
                                    <td className="py-2 px-3 font-medium text-[#111C17]">
                                      {item.HoTen}
                                    </td>
                                    <td className="py-2 px-3 font-mono">
                                      {item.MaNganh} · {item.MaToHop}
                                    </td>
                                    <td className="py-2 px-3 text-[#4F5F56]">{item.chiTietLech}</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          );
                        })()}
                      </div>
                    </div>
                  </>
                )}
              </div>
            )}
          </section>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 2: CN3.4 CẮT THEO CHỈ TIÊU (catTheoChiTieu) & 3 PHƯƠNG ÁN     */}
      {/* ================================================================= */}
      {activeTab === 'CN3_4_CUTOFF' && (
        <div className="space-y-5">
          {/* Action Strip & KPIs */}
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
            <div className="bg-white border border-[#D4DCD7] rounded-md p-3.5">
              <div className="text-xs text-[#55665C]">Mã lần chạy (maLanChay)</div>
              <div className="mt-1 text-base font-bold font-mono text-[#1B3B2B]">{catResult.maLanChay}</div>
            </div>
            <div className="bg-white border border-[#D4DCD7] rounded-md p-3.5">
              <div className="text-xs text-[#55665C]">Tổng chỉ tiêu đợt {selectedDot}</div>
              <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#111C17]">
                {totalQuotaAll}
              </div>
            </div>
            <div className="bg-white border border-[#D4DCD7] rounded-md p-3.5">
              <div className="text-xs text-[#55665C]">Thí sinh DU_DK_XET</div>
              <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#111C17]">
                {totalDuDkAll}
              </div>
            </div>
            <div className="bg-white border border-[#D4DCD7] rounded-md p-3.5">
              <div className="text-xs text-[#55665C]">Dự kiến trúng tuyển</div>
              <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#1B3B2B]">
                {totalProjectedAll}
              </div>
            </div>
            <div className="bg-white border border-[#D4DCD7] rounded-md p-3.5">
              <div className="text-xs text-[#55665C]">Cờ CanHDTS / Trạng thái</div>
              <div
                className={`mt-1 text-sm font-bold font-mono ${
                  catResult.CanHDTS
                    ? 'text-[#B91C1C]'
                    : overallDotStatus === 'DA_DUYET'
                      ? 'text-[#15803D]'
                      : 'text-[#B45309]'
                }`}
              >
                {catResult.CanHDTS ? 'CanHDTS = TRUE' : LABELS_TRANGTHAI_DIEMCHUAN[overallDotStatus]}
              </div>
            </div>
          </div>

          {autoNotice && (
            <div className="px-4 py-2.5 bg-[#EFF6F1] border border-[#C7DBD0] rounded text-xs text-[#1B3B2B] flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{autoNotice}</span>
            </div>
          )}

          {/* Quota Group Filter + Configurable Tie-Breaker Order + catTheoChiTieu Results */}
          <section className="bg-white border border-[#D4DCD7] rounded-md p-5 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#E5EAE7]">
              <div>
                <h3 className="text-sm font-bold text-[#111C17]">
                  1. [CN3.4] Hàm cắt chỉ tiêu catTheoChiTieu() · Cấu hình thứ tự Tiêu chí phụ
                </h3>
                <p className="text-xs text-[#55665C] mt-0.5">
                  Lọc nhóm chỉ tiêu Ngành – Vùng – Giới tính, sắp xếp lại thứ tự tiêu chí phụ khi bằng điểm tại ngưỡng và theo dõi cờ <span className="font-mono">CanHDTS</span>.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {canSimulate && (
                  <button
                    type="button"
                    onClick={handleAutoProposeAll}
                    className="h-9 px-3.5 text-xs font-semibold text-[#1B3B2B] bg-[#EDF4EF] hover:bg-[#DCEAE1] border border-[#C2D6C9] rounded flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                  >
                    <Calculator className="w-3.5 h-3.5" />
                    <span>Tính điểm chuẩn đề xuất tự động</span>
                  </button>
                )}
                {permissions.canApproveCutoff && !isLocked && (
                  <button
                    type="button"
                    onClick={() =>
                      onApproveCutoffPlan(selectedDot, currentCutoffsMap, `Phương án (${maLanChay})`)
                    }
                    className="h-9 px-3.5 text-xs font-semibold text-white bg-[#1B3B2B] hover:bg-[#142D20] rounded flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                  >
                    <ShieldCheck className="w-4 h-4" />
                    <span>Phê duyệt nhanh</span>
                  </button>
                )}
              </div>
            </div>

            {/* Filter Controls Row */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
              <div className="md:col-span-4">
                <label htmlFor="xt-nganh" className="block text-xs font-medium text-[#2F3F36] mb-1">
                  Ngành đào tạo (NGANH)
                </label>
                <select
                  id="xt-nganh"
                  value={filterNganh}
                  onChange={(e) => setFilterNganh(e.target.value)}
                  className="w-full h-9 px-3 text-xs bg-white border border-[#C6D1CA] rounded"
                >
                  {db.NGANH.map((n) => (
                    <option key={n.MaNganh} value={n.MaNganh}>
                      {n.MaNganh} — {n.TenNganh}
                    </option>
                  ))}
                </select>
              </div>

              <div className="md:col-span-2">
                <label htmlFor="xt-vung" className="block text-xs font-medium text-[#2F3F36] mb-1">
                  Vùng miền
                </label>
                <select
                  id="xt-vung"
                  value={filterVung}
                  onChange={(e) => setFilterVung(e.target.value as VungTuyenSinh)}
                  className="w-full h-9 px-3 text-xs bg-white border border-[#C6D1CA] rounded"
                >
                  <option value="MienBac">Miền Bắc</option>
                  <option value="MienNam">Miền Nam</option>
                </select>
              </div>

              <div className="md:col-span-2">
                <label htmlFor="xt-gt" className="block text-xs font-medium text-[#2F3F36] mb-1">
                  Giới tính
                </label>
                <select
                  id="xt-gt"
                  value={filterGioiTinh}
                  onChange={(e) => setFilterGioiTinh(e.target.value as GioiTinh)}
                  className="w-full h-9 px-3 text-xs bg-white border border-[#C6D1CA] rounded"
                >
                  <option value="Nam">Nam</option>
                  <option value="Nu">Nữ</option>
                </select>
              </div>

              <div className="md:col-span-4">
                <label
                  htmlFor="xt-cutoff-input"
                  className="block text-xs font-semibold text-[#1B3B2B] mb-1"
                >
                  Điểm chuẩn thử nghiệm (Đề xuất: {catResult.DiemChuanDeXuatTuDong.toFixed(2)})
                </label>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={!canSimulate}
                    onClick={() => setGroupCutoff(activeGroupKey, catResult.DiemChuanApDung - 0.05)}
                    aria-label="Giảm điểm chuẩn 0.05"
                    className="h-9 w-9 flex items-center justify-center bg-[#F2F5F3] hover:bg-[#E2EAE5] border border-[#C6D1CA] rounded text-[#1B3B2B] disabled:opacity-40 cursor-pointer"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <input
                    id="xt-cutoff-input"
                    type="number"
                    step="0.05"
                    min="15"
                    max="30"
                    disabled={!canSimulate}
                    value={catResult.DiemChuanApDung}
                    onChange={(e) => {
                      const v = parseFloat(e.target.value);
                      if (!Number.isNaN(v)) setGroupCutoff(activeGroupKey, v);
                    }}
                    className="flex-1 h-9 px-3 text-center font-mono text-sm font-bold tabular-nums bg-white border border-[#1B3B2B] rounded text-[#111C17]"
                  />
                  <button
                    type="button"
                    disabled={!canSimulate}
                    onClick={() => setGroupCutoff(activeGroupKey, catResult.DiemChuanApDung + 0.05)}
                    aria-label="Tăng điểm chuẩn 0.05"
                    className="h-9 w-9 flex items-center justify-center bg-[#F2F5F3] hover:bg-[#E2EAE5] border border-[#C6D1CA] rounded text-[#1B3B2B] disabled:opacity-40 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={!canSimulate}
                    onClick={() =>
                      setGroupCutoff(activeGroupKey, catResult.DiemChuanDeXuatTuDong)
                    }
                    className="h-9 px-2.5 text-xs font-medium text-[#1B3B2B] bg-white hover:bg-[#EDF4EF] border border-[#C6D1CA] rounded flex items-center gap-1 disabled:opacity-40 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Tự động</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Configurable Tie-Breaker Order Bar */}
            <div className="p-3.5 bg-[#F6F8F7] border border-[#DFE6E2] rounded space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-bold text-[#1B3B2B]">
                  Thứ tự Tiêu chí phụ cấu hình (ưu tiên từ trái sang phải):
                </span>
                <span className="font-mono text-[11px] text-[#4F5F56]">
                  Đã dùng tại ngưỡng:{' '}
                  {catResult.tieuChiPhuDaDung.length > 0
                    ? catResult.tieuChiPhuDaDung.join(' → ')
                    : 'Chưa cần áp dụng'}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {tieuChiPhuOrder.map((crit, idx) => (
                  <div
                    key={crit}
                    className="flex items-center gap-1.5 px-2.5 py-1.5 bg-white border border-[#C6D1CA] rounded text-xs"
                  >
                    <span className="font-mono font-bold text-[#1B3B2B]">#{idx + 1}</span>
                    <span className="font-medium text-[#111C17]">{LABELS_TIEU_CHI_PHU[crit]}</span>
                    <button
                      type="button"
                      disabled={idx === 0 || isLocked}
                      onClick={() => moveTieBreaker(idx, -1)}
                      aria-label={`Tăng ưu tiên ${crit}`}
                      className="p-0.5 text-[#4F5F56] hover:text-[#1B3B2B] disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === tieuChiPhuOrder.length - 1 || isLocked}
                      onClick={() => moveTieBreaker(idx, 1)}
                      aria-label={`Giảm ưu tiên ${crit}`}
                      className="p-0.5 text-[#4F5F56] hover:text-[#1B3B2B] disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Group Telemetry Strip */}
            <div className="grid grid-cols-2 md:grid-cols-5 gap-3 bg-[#F6F8F7] border border-[#E1E7E3] rounded p-3.5 text-xs">
              <div>
                <span className="text-[#5C6E64] block">Chỉ tiêu (CHITIEU)</span>
                <span className="font-mono text-base font-bold tabular-nums text-[#111C17]">
                  {catResult.SoChiTieu}
                </span>
              </div>
              <div>
                <span className="text-[#5C6E64] block">Thí sinh DU_DK_XET</span>
                <span className="font-mono text-base font-bold tabular-nums text-[#111C17]">
                  {catResult.candidates.length}
                </span>
              </div>
              <div>
                <span className="text-[#5C6E64] block">Cắt TRUNG_TUYEN</span>
                <span
                  className={`font-mono text-base font-bold tabular-nums ${
                    catResult.trungTuyen.length > catResult.SoChiTieu
                      ? 'text-[#B91C1C]'
                      : 'text-[#15803D]'
                  }`}
                >
                  {catResult.trungTuyen.length} / {catResult.SoChiTieu} ({catResult.fillRate}%)
                </span>
              </div>
              <div>
                <span className="text-[#5C6E64] block">Bằng điểm ngưỡng</span>
                <span
                  className={`font-mono text-base font-bold tabular-nums ${
                    catResult.soBangDiemNguong > 0 ? 'text-[#B45309]' : 'text-[#36473E]'
                  }`}
                >
                  {catResult.soBangDiemNguong > 0 ? `${catResult.soBangDiemNguong} TS` : '0'}
                </span>
              </div>
              <div>
                <span className="text-[#5C6E64] block">Đề xuất Dự bị (DU_BI)</span>
                <span className="font-mono text-base font-bold tabular-nums text-[#B45309]">
                  {catResult.duBi.length} TS
                </span>
              </div>
            </div>

            {/* CanHDTS Flag Alert */}
            {catResult.CanHDTS && (
              <div
                role="alert"
                className="p-3.5 bg-[#FEF2F2] border border-[#FCA5A5] rounded text-xs text-[#991B1B] flex items-start gap-2.5"
              >
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#DC2626]" />
                <div>
                  <strong className="font-mono font-bold">[CanHDTS = TRUE · {catResult.maLanChay}]</strong>{' '}
                  {catResult.lyDoCanHDTS}
                </div>
              </div>
            )}

            {/* Ranked Candidate Table with Tie-Breaker Columns */}
            <div className="border border-[#D4DCD7] rounded overflow-hidden">
              {catResult.candidates.length === 0 ? (
                <div className="p-6 text-center text-xs text-[#55665C]">
                  Không còn thí sinh ở trạng thái <span className="font-mono font-semibold">DU_DK_XET</span> trong nhóm này.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs border-collapse">
                    <thead>
                      <tr className="bg-[#F4F7F5] border-b border-[#DCE3DF] text-left font-semibold text-[#3C4D43]">
                        <th className="py-2.5 px-3 w-14">Hạng</th>
                        <th className="py-2.5 px-3">Mã HS · Thí sinh</th>
                        <th className="py-2.5 px-3">Đơn vị · Tổ hợp</th>
                        <th className="py-2.5 px-3 text-right">ĐXT</th>
                        <th className="py-2.5 px-3 text-right">Toán</th>
                        <th className="py-2.5 px-3 text-right">Môn 2</th>
                        <th className="py-2.5 px-3 text-center">NV</th>
                        <th className="py-2.5 px-3 text-right">ƯT</th>
                        <th className="py-2.5 px-3">Kết quả cắt</th>
                        <th className="py-2.5 px-3">Ghi chú TCP</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EAEFEA]">
                      {catResult.candidates.map((c) => (
                        <tr
                          key={c.MaHS}
                          className={
                            c.needsTieBreaker
                              ? 'bg-[#FFFBEB]'
                              : c.projectedStatus === 'DU_BI'
                                ? 'bg-[#F8FAFC]'
                                : 'hover:bg-[#F9FBFA]'
                          }
                        >
                          <td className="py-2 px-3 font-mono font-semibold tabular-nums text-[#55665C]">
                            #{c.rank}
                          </td>
                          <td className="py-2 px-3 whitespace-nowrap">
                            <span className="font-mono font-semibold text-[#1B3B2B]">{c.MaHS}</span>{' '}
                            —{' '}
                            <span className="font-medium text-[#111C17]">
                              {scoreOnlyMode ? '[Ẩn PII — Tổ xử lý điểm]' : c.HoTen}
                            </span>
                          </td>
                          <td className="py-2 px-3 text-[#4F5F56] whitespace-nowrap">
                            {dvMap.get(c.MaDV) ?? c.MaDV} · <span className="font-mono">{c.ToHop}</span>
                          </td>
                          <td className="py-2 px-3 text-right font-mono font-bold tabular-nums text-[#111C17]">
                            {c.DiemXetTuyen.toFixed(2)}
                          </td>
                          <td className="py-2 px-3 text-right font-mono tabular-nums">
                            {c.diemToan.toFixed(2)}
                          </td>
                          <td className="py-2 px-3 text-right font-mono tabular-nums text-[#4F5F56]">
                            {c.diemMon2.toFixed(2)} ({c.maMon2})
                          </td>
                          <td className="py-2 px-3 text-center font-mono">NV{c.thuTuNV}</td>
                          <td className="py-2 px-3 text-right font-mono tabular-nums">
                            {c.diemUuTienGoc.toFixed(2)}
                          </td>
                          <td className="py-2 px-3 font-mono font-semibold whitespace-nowrap">
                            {c.projectedStatus === 'TRUNG_TUYEN' && (
                              <span className="text-[#15803D]">TRUNG_TUYEN</span>
                            )}
                            {c.projectedStatus === 'DU_BI' && (
                              <span className="text-[#B45309]">DU_BI</span>
                            )}
                            {c.projectedStatus === 'KHONG_TRUNG_TUYEN' && (
                              <span className="text-[#64748B]">KHONG_TRUNG_TUYEN</span>
                            )}
                          </td>
                          <td className="py-2 px-3 text-[11px] text-[#37483F]">
                            {c.needsTieBreaker ? (
                              <span className="font-semibold text-[#B45309]">
                                {c.tieuChiPhuGiaiQuyet === 'UNRESOLVED'
                                  ? 'Hòa toàn bộ TCP → CanHDTS'
                                  : `Tách biên bằng ${c.tieuChiPhuGiaiQuyet ?? 'TCP'}`}
                              </span>
                            ) : c.projectedStatus === 'DU_BI' ? (
                              <span className="text-[#9A3412]">
                                Dự bị (kém {(catResult.DiemChuanApDung - c.DiemXetTuyen).toFixed(2)}đ ≤{' '}
                                {RESERVE_SCORE_MARGIN.toFixed(2)}đ)
                              </span>
                            ) : c.projectedStatus === 'TRUNG_TUYEN' ? (
                              <span className="text-[#15803D]">Đạt ngưỡng</span>
                            ) : (
                              <span className="text-[#64748B]">
                                {SHORT_LABELS_TRANGTHAI_HOSO.KHONG_TRUNG_TUYEN}
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Save Current Simulation into Plan Slot 1 / 2 / 3 */}
            {canSimulate && (
              <form
                onSubmit={handleSaveSlot}
                className="pt-4 border-t border-[#E5EAE7] flex flex-wrap items-end gap-3"
              >
                <div>
                  <label htmlFor="xt-plan-slot" className="block text-xs font-medium text-[#2F3F36] mb-1">
                    Lưu vào khe so sánh (tối đa 3 phương án)
                  </label>
                  <select
                    id="xt-plan-slot"
                    value={selectedSlotToSave}
                    onChange={(e) => setSelectedSlotToSave(Number(e.target.value) as 1 | 2 | 3)}
                    className="h-9 px-3 text-xs font-semibold bg-white border border-[#C6D1CA] rounded"
                  >
                    <option value={1}>Phương án 1</option>
                    <option value={2}>Phương án 2</option>
                    <option value={3}>Phương án 3</option>
                  </select>
                </div>

                <div className="flex-1 min-w-[220px]">
                  <label htmlFor="xt-plan-note" className="block text-xs font-medium text-[#2F3F36] mb-1">
                    Mô tả phương án (gắn kèm mã lần chạy {maLanChay})
                  </label>
                  <input
                    id="xt-plan-note"
                    type="text"
                    value={planNote}
                    onChange={(e) => setPlanNote(e.target.value)}
                    placeholder="VD: Nâng chuẩn CNTT +0.05đ tránh vượt chỉ tiêu..."
                    className="w-full h-9 px-3 text-xs bg-white border border-[#C6D1CA] rounded"
                  />
                </div>

                <button
                  type="submit"
                  className="h-9 px-4 bg-[#1B3B2B] hover:bg-[#142D20] text-white text-xs font-semibold rounded flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <BookmarkPlus className="w-3.5 h-3.5" />
                  <span>Lưu Phương án {selectedSlotToSave}</span>
                </button>
              </form>
            )}
          </section>

          {/* 3-Plan Side-by-Side Comparison Table */}
          <section className="bg-white border border-[#D4DCD7] rounded-md overflow-hidden">
            <div className="px-5 py-4 border-b border-[#E5EAE7] flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-[#111C17]">
                  2. Bảng So sánh 3 Phương án &amp; Chuyển sang Quy trình Phê duyệt BQP (CN3.5)
                </h3>
                <p className="text-xs text-[#55665C] mt-0.5">
                  Bấm vào từng dòng chỉ tiêu để xem danh sách xếp hạng, hoặc chọn phương án đưa vào chuỗi phê duyệt 5 bước ở tab CN3.5.
                </p>
              </div>
              <span className="text-xs font-mono text-[#55665C]">
                {dotPlans.filter((d) => d.plan !== null).length} / 3 phương án
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="bg-[#F4F7F5] border-b border-[#DCE3DF] text-left font-semibold text-[#3C4D43]">
                    <th className="py-3 px-4 min-w-[200px]">Nhóm chỉ tiêu</th>
                    <th className="py-3 px-3 text-right whitespace-nowrap w-20">CT / Xét</th>
                    {dotPlans.map(({ slot, plan }) => {
                      const simRows = planSimulations.get(slot);
                      const sumTT = simRows?.reduce((s, r) => s + r.SoTrungTuyenDuKien, 0) ?? 0;
                      const sumDB = simRows?.reduce((s, r) => s + r.SoDuBiDuKien, 0) ?? 0;
                      return (
                        <th
                          key={slot}
                          className="py-3 px-4 min-w-[210px] border-l border-[#DCE3DF] align-top"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-bold text-[#111C17]">Phương án {slot}</span>
                            {plan ? (
                              <span
                                className={`font-mono text-[11px] font-bold ${
                                  plan.trangThai === 'DA_DUYET' ? 'text-[#15803D]' : 'text-[#B45309]'
                                }`}
                              >
                                {plan.trangThai}
                              </span>
                            ) : (
                              <span className="text-[11px] font-normal text-[#7A8B82]">Chưa lưu</span>
                            )}
                          </div>
                          {plan ? (
                            <div className="mt-1 space-y-1 font-normal">
                              <div className="text-[11px] text-[#4F5F56] leading-snug">
                                {plan.ghiChu}
                              </div>
                              <div className="text-[11px] font-mono text-[#1B3B2B]">
                                TT: <strong>{sumTT}</strong>/{totalQuotaAll} · Dự bị:{' '}
                                <strong>{sumDB}</strong>
                              </div>
                              <div className="pt-1.5 flex flex-wrap items-center gap-1.5">
                                {canSimulate && (
                                  <button
                                    type="button"
                                    onClick={() => handleLoadPlan(plan)}
                                    className="px-2 py-1 text-[11px] font-medium text-[#1B3B2B] bg-white hover:bg-[#E7F0EA] border border-[#C6D1CA] rounded cursor-pointer"
                                  >
                                    Nạp mô phỏng
                                  </button>
                                )}
                                {!isLocked && (permissions.canApproveCutoff || permissions.canRunCutoffSimulation) && (
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      await onSelectPlanForApproval(
                                        selectedDot,
                                        slot,
                                        plan.cutoffs,
                                        plan.tenPhuongAn,
                                        maLanChay
                                      );
                                      setActiveTab('CN3_5_APPROVAL');
                                    }}
                                    className="px-2.5 py-1 text-[11px] font-semibold text-white bg-[#1B3B2B] hover:bg-[#142D20] rounded cursor-pointer"
                                  >
                                    Chọn trình BQP (CN3.5)
                                  </button>
                                )}
                              </div>
                            </div>
                          ) : (
                            <div className="mt-1 text-[11px] font-normal text-[#7A8B82]">
                              Lưu từ trình mô phỏng phía trên.
                            </div>
                          )}
                        </th>
                      );
                    })}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EAEFEA]">
                  {allRows.map((row) => {
                    const key = makeQuotaKey(row.MaNganh, row.MaVung, row.GioiTinh);
                    const isActive = key === activeGroupKey;
                    return (
                      <tr
                        key={key}
                        onClick={() => {
                          setFilterNganh(row.MaNganh);
                          setFilterVung(row.MaVung);
                          setFilterGioiTinh(row.GioiTinh);
                        }}
                        className={`cursor-pointer transition-colors ${
                          isActive ? 'bg-[#EBF3EE]' : 'hover:bg-[#F9FBFA]'
                        }`}
                      >
                        <td className="py-2.5 px-4">
                          <div className="font-semibold text-[#111C17]">
                            <span className="font-mono text-[#1B3B2B] mr-1.5">{row.MaNganh}</span>
                            {nganhMap.get(row.MaNganh)}
                          </div>
                          <div className="text-[11px] text-[#5C6E64]">
                            {LABELS_VUNG[row.MaVung]} · {LABELS_GIOITINH[row.GioiTinh]}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                          <span className="font-bold text-[#111C17]">{row.SoChiTieu}</span>
                          <span className="text-[#6B7C72]"> / {row.SoHoSoDuDieuKien}</span>
                        </td>
                        {dotPlans.map(({ slot, plan }) => {
                          if (!plan) {
                            return (
                              <td
                                key={slot}
                                className="py-2.5 px-4 border-l border-[#EAEFEA] text-[#9AA8A0] font-mono"
                              >
                                —
                              </td>
                            );
                          }
                          const simRow = planSimulations
                            .get(slot)
                            ?.find(
                              (sr) =>
                                sr.MaNganh === row.MaNganh &&
                                sr.MaVung === row.MaVung &&
                                sr.GioiTinh === row.GioiTinh
                            );
                          const score = simRow?.DiemChuanDeXuat ?? plan.cutoffs[key] ?? 0;
                          return (
                            <td
                              key={slot}
                              className="py-2.5 px-4 border-l border-[#EAEFEA] font-mono tabular-nums"
                            >
                              <div className="flex items-baseline justify-between gap-2">
                                <span className="text-sm font-bold text-[#1B3B2B]">
                                  {score.toFixed(2)}
                                </span>
                                <span className="text-[11px] text-[#4F5F56]">
                                  TT: {simRow?.SoTrungTuyenDuKien ?? 0} · DB: {simRow?.SoDuBiDuKien ?? 0}
                                </span>
                              </div>
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 3: CN3.5 CHUỖI PHÊ DUYỆT BQP – CÔNG BỐ 2 NGƯỜI – KHÓA DỮ LIỆU */}
      {/* ================================================================= */}
      {activeTab === 'CN3_5_APPROVAL' && (
        <div className="space-y-5">
          {/* 5-Step Progress Bar */}
          <div className="bg-white border border-[#D4DCD7] rounded-md p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E5EAE7]">
              <div>
                <h3 className="text-sm font-bold text-[#111C17]">
                  [CN3.5] Chuỗi Phê duyệt, Công bố &amp; Khóa dữ liệu Điểm chuẩn — Đợt {selectedDot}
                </h3>
                <p className="text-xs text-[#55665C] mt-0.5">
                  HĐTS chọn phương án → In văn bản đề nghị BQP → Ban Thư ký nhập Số QĐ phê duyệt BQP → Công bố cần 2 người xác nhận độc lập → Khóa dữ liệu.
                </p>
              </div>
              <span className="font-mono text-xs font-bold px-2.5 py-1 rounded bg-[#EEF5F0] text-[#1B3B2B]">
                Trạng thái chuỗi: {workflow.stage}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-5 gap-3 text-xs">
              {[
                { step: 1, title: '1. HĐTS chọn phương án', done: workflowStepIndex >= 1 },
                { step: 2, title: '2. In văn bản đề nghị BQP', done: workflowStepIndex >= 2 },
                { step: 3, title: '3. Nhập Số QĐ phê duyệt BQP', done: workflowStepIndex >= 3 },
                { step: 4, title: '4. Công bố (2 người xác nhận)', done: workflowStepIndex >= 5 },
                { step: 5, title: '5. Khóa dữ liệu đợt', done: workflow.isLocked },
              ].map((s) => (
                <div
                  key={s.step}
                  className={`p-3 rounded border ${
                    s.done
                      ? 'bg-[#EEF5F0] border-[#1B3B2B] text-[#1B3B2B] font-semibold'
                      : 'bg-[#F8FAF9] border-[#DFE6E2] text-[#5C6E64]'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span>{s.title}</span>
                    {s.done && <CheckCircle2 className="w-4 h-4 text-[#15803D] shrink-0" />}
                  </div>
                </div>
              ))}
            </div>

            {/* Step 1 Card */}
            <div className="p-4 border border-[#DCE4DF] rounded bg-[#FAFBFB] space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-xs font-bold text-[#111C17]">
                  Bước 1: Hội đồng Tuyển sinh chọn phương án trình Bộ Quốc phòng
                </h4>
                {workflow.selectedBy && (
                  <span className="text-[11px] font-mono text-[#15803D]">
                    Đã chọn: {workflow.selectedPlanLabel} ({workflow.maLanChay}) · {workflow.selectedBy.HoTen}
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {dotPlans.map(({ slot, plan }) => (
                  <button
                    key={slot}
                    type="button"
                    disabled={!plan || isLocked}
                    onClick={() =>
                      plan &&
                      onSelectPlanForApproval(
                        selectedDot,
                        slot,
                        plan.cutoffs,
                        plan.tenPhuongAn,
                        maLanChay
                      )
                    }
                    className={`h-8 px-3 text-xs font-semibold rounded border cursor-pointer disabled:opacity-40 ${
                      workflow.selectedPlanSlot === slot
                        ? 'bg-[#1B3B2B] text-white border-[#1B3B2B]'
                        : 'bg-white text-[#1B3B2B] border-[#C6D1CA] hover:bg-[#EEF5F0]'
                    }`}
                  >
                    {plan ? `Chọn ${plan.tenPhuongAn}` : `Phương án ${slot} (chưa lưu)`}
                  </button>
                ))}
              </div>
            </div>

            {/* Step 2 Card */}
            <div className="p-4 border border-[#DCE4DF] rounded bg-[#FAFBFB] space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-xs font-bold text-[#111C17]">
                  Bước 2: Xuất &amp; In Văn bản đề nghị phê duyệt điểm chuẩn trình BQP
                </h4>
                {workflow.proposalPrintedAt && (
                  <span className="text-[11px] font-mono text-[#15803D]">
                    Đã in số {workflow.proposalNumber} lúc {workflow.proposalPrintedAt}
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  disabled={isLocked || workflowStepIndex < 1}
                  value={proposalNoInput || workflow.proposalNumber}
                  onChange={(e) => setProposalNoInput(e.target.value)}
                  placeholder="Số tờ trình (VD: 128/TTr-HĐTS)"
                  className="h-8 px-3 text-xs font-mono bg-white border border-[#C6D1CA] rounded w-64"
                />
                <button
                  type="button"
                  disabled={isLocked || workflowStepIndex < 1}
                  onClick={async () => {
                    await onMarkProposalPrinted(
                      selectedDot,
                      proposalNoInput || workflow.proposalNumber
                    );
                    setShowProposalModal(true);
                  }}
                  className="h-8 px-3.5 text-xs font-semibold text-white bg-[#1B3B2B] hover:bg-[#142D20] rounded flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Xem &amp; In Văn bản đề nghị BQP</span>
                </button>
              </div>
            </div>

            {/* Step 3 Card */}
            <div className="p-4 border border-[#DCE4DF] rounded bg-[#FAFBFB] space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-xs font-bold text-[#111C17]">
                  Bước 3: Ban Thư ký / Phòng Đào tạo nhập Số Quyết định phê duyệt BQP
                </h4>
                {workflow.bqpDecisionNumber && (
                  <span className="text-[11px] font-mono text-[#15803D]">
                    QĐ: {workflow.bqpDecisionNumber} (ngày {workflow.bqpDecisionDate}) · Ghi bởi{' '}
                    {workflow.bqpRecordedBy?.HoTen}
                  </span>
                )}
              </div>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await onRecordBqpDecision(selectedDot, bqpNumberInput, bqpDateInput);
                }}
                className="flex flex-wrap items-center gap-2"
              >
                <input
                  type="text"
                  required
                  disabled={!canEditBqp || workflowStepIndex < 2}
                  value={bqpNumberInput}
                  onChange={(e) => setBqpNumberInput(e.target.value)}
                  placeholder="Số QĐ BQP (VD: 2468/QĐ-BQP)"
                  className="h-8 px-3 text-xs font-mono bg-white border border-[#C6D1CA] rounded w-56"
                />
                <input
                  type="date"
                  required
                  disabled={!canEditBqp || workflowStepIndex < 2}
                  value={bqpDateInput}
                  onChange={(e) => setBqpDateInput(e.target.value)}
                  className="h-8 px-3 text-xs font-mono bg-white border border-[#C6D1CA] rounded"
                />
                <button
                  type="submit"
                  disabled={!canEditBqp || workflowStepIndex < 2}
                  className="h-8 px-3.5 text-xs font-semibold text-white bg-[#1B3B2B] hover:bg-[#142D20] rounded cursor-pointer disabled:opacity-40"
                >
                  Lưu số Quyết định BQP
                </button>
              </form>
            </div>

            {/* Step 4 & 5 Card: 2-Person Confirmation & Lock */}
            <div className="p-4 border border-[#C2D6C9] rounded bg-[#F4F8F5] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-xs font-bold text-[#1B3B2B]">
                  Bước 4 &amp; 5: Công bố điểm chuẩn (bắt buộc 2 người xác nhận độc lập) &amp; Khóa dữ liệu
                </h4>
                <span className="font-mono text-[11px] font-bold text-[#1B3B2B]">
                  Chữ ký: {(workflow.publishConfirm1 ? 1 : 0) + (workflow.publishConfirm2 ? 1 : 0)} / 2
                </span>
              </div>

              {confirmError && (
                <div className="p-2.5 bg-[#FEF2F2] border border-[#FECACA] rounded text-xs text-[#991B1B]">
                  {confirmError}
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                {/* Signer 1 */}
                <div className="p-3 bg-white border border-[#DCE4DF] rounded space-y-2">
                  <div className="font-semibold text-[#111C17]">Xác nhận công bố 1/2</div>
                  {workflow.publishConfirm1 ? (
                    <div className="text-[#15803D] font-mono text-[11px]">
                      ✓ Đã ký: {workflow.publishConfirm1.HoTen} ({workflow.publishConfirm1.MaND}) lúc{' '}
                      {workflow.publishConfirm1.ThoiGian}
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={isLocked || workflowStepIndex < 3}
                      onClick={() => {
                        setConfirmError(null);
                        setPendingStepUpAction({
                          summary: `Xác nhận công bố điểm chuẩn 1/2 đợt ${selectedDot} (${workflow.selectedPlanLabel}) — QĐ ${workflow.bqpDecisionNumber}`,
                          run: async () => {
                            const res = await onConfirmPublishStep(selectedDot);
                            if (!res.ok) setConfirmError(res.error ?? 'Lỗi ký xác nhận 1/2');
                          },
                        });
                      }}
                      className="h-8 px-3 text-xs font-semibold text-white bg-[#1B3B2B] hover:bg-[#142D20] rounded cursor-pointer disabled:opacity-40"
                    >
                      Ký xác nhận 1/2 + 2FA/Sinh trắc ({currentUser.HoTen})
                    </button>
                  )}
                </div>

                {/* Signer 2 (must be distinct user verified by PBKDF2 + Step-Up Auth) */}
                <div className="p-3 bg-white border border-[#DCE4DF] rounded space-y-2">
                  <div className="font-semibold text-[#111C17]">
                    Xác nhận công bố 2/2 &amp; Khóa dữ liệu (người thứ 2 khác {workflow.publishConfirm1?.MaND ?? 'người 1'})
                  </div>
                  {workflow.publishConfirm2 ? (
                    <div className="text-[#15803D] font-mono text-[11px]">
                      ✓ Đã ký: {workflow.publishConfirm2.HoTen} ({workflow.publishConfirm2.MaND}) lúc{' '}
                      {workflow.publishConfirm2.ThoiGian} · ĐÃ KHÓA DỮ LIỆU
                    </div>
                  ) : (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        setConfirmError(null);
                        const creds = secondUsername.trim()
                          ? { username: secondUsername, password: secondPassword }
                          : undefined;
                        setPendingStepUpAction({
                          summary: `Phê duyệt & Công bố chính thức điểm chuẩn đợt ${selectedDot} (Chữ ký 2/2 + Khóa dữ liệu)`,
                          run: async () => {
                            const res = await onConfirmPublishStep(selectedDot, creds);
                            if (!res.ok) setConfirmError(res.error ?? 'Lỗi ký xác nhận 2/2');
                            else setSecondPassword('');
                          },
                        });
                      }}
                      className="flex flex-wrap items-center gap-2"
                    >
                      <select
                        aria-label="Chọn cán bộ xác nhận thứ 2"
                        disabled={!workflow.publishConfirm1 || isLocked}
                        value={secondUsername}
                        onChange={(e) => setSecondUsername(e.target.value)}
                        className="h-8 px-2 text-xs bg-white border border-[#C6D1CA] rounded"
                      >
                        {db.NGUOIDUNG.filter(
                          (u) =>
                            u.MaNhom !== 'QUAN_TRI' &&
                            u.MaND !== workflow.publishConfirm1?.MaND
                        ).map((u) => (
                          <option key={u.MaND} value={u.TenDangNhap}>
                            {u.TenDangNhap} — {u.HoTen}
                          </option>
                        ))}
                      </select>
                      <input
                        type="password"
                        required
                        disabled={!workflow.publishConfirm1 || isLocked}
                        value={secondPassword}
                        onChange={(e) => setSecondPassword(e.target.value)}
                        placeholder="Mật khẩu PBKDF2 (VD: Mta@2026)"
                        className="h-8 px-2.5 text-xs bg-white border border-[#C6D1CA] rounded w-48"
                      />
                      <button
                        type="submit"
                        disabled={!workflow.publishConfirm1 || isLocked}
                        className="h-8 px-3 text-xs font-semibold text-white bg-[#15803D] hover:bg-[#166534] rounded flex items-center gap-1 cursor-pointer disabled:opacity-40"
                      >
                        <Lock className="w-3.5 h-3.5" />
                        <span>Xác nhận 2/2 &amp; Khóa</span>
                      </button>
                    </form>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Printable BQP Proposal Modal (CN3.5 Step 2) */}
      {showProposalModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 overflow-y-auto no-print"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-[#C6D1CA] rounded-md max-w-3xl w-full my-auto shadow-lg overflow-hidden">
            <div className="px-5 py-3 bg-[#1B3B2B] text-white flex items-center justify-between">
              <h3 className="text-sm font-bold">
                [CN3.5] Văn bản đề nghị phê duyệt điểm chuẩn trình Bộ Quốc phòng
              </h3>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-3 py-1 bg-white text-[#1B3B2B] text-xs font-semibold rounded flex items-center gap-1 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>In văn bản</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowProposalModal(false)}
                  aria-label="Đóng văn bản đề nghị"
                  className="p-1 text-[#CFE0D6] hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="mta-print-sheet p-6 bg-white text-[#111] space-y-4 text-xs max-h-[82vh] overflow-y-auto">
              <div className="grid grid-cols-2 gap-4 text-center">
                <div>
                  <div className="font-semibold uppercase">BỘ QUỐC PHÒNG</div>
                  <div className="font-bold uppercase border-b border-[#111] inline-block pb-0.5">
                    HỘI ĐỒNG TUYỂN SINH HVKTQS
                  </div>
                  <div className="font-mono mt-1">Số: {workflow.proposalNumber}</div>
                </div>
                <div>
                  <div className="font-bold uppercase">CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</div>
                  <div className="font-semibold border-b border-[#111] inline-block pb-0.5">
                    Độc lập - Tự do - Hạnh phúc
                  </div>
                  <div className="italic mt-1">Hà Nội, ngày {systemDate}</div>
                </div>
              </div>
              <div className="text-center pt-2">
                <h4 className="text-base font-bold uppercase">
                  TỜ TRÌNH ĐỀ NGHỊ PHÊ DUYỆT ĐIỂM CHUẨN TRÚNG TUYỂN ĐỢT {selectedDot}
                </h4>
                <p className="italic mt-0.5">
                  Kính gửi: Ban Tuyển sinh Quân sự Bộ Quốc phòng ({workflow.selectedPlanLabel} · Mã lần chạy {workflow.maLanChay})
                </p>
              </div>
              <table className="w-full border-collapse border border-[#333] text-xs">
                <thead>
                  <tr className="bg-[#F2F4F3]">
                    <th className="border border-[#333] py-1.5 px-2 text-left">Ngành đào tạo</th>
                    <th className="border border-[#333] py-1.5 px-2">Vùng</th>
                    <th className="border border-[#333] py-1.5 px-2">Giới tính</th>
                    <th className="border border-[#333] py-1.5 px-2 text-right">Chỉ tiêu</th>
                    <th className="border border-[#333] py-1.5 px-2 text-right">Điểm chuẩn đề nghị</th>
                  </tr>
                </thead>
                <tbody>
                  {allRows.map((r) => {
                    const key = makeQuotaKey(r.MaNganh, r.MaVung, r.GioiTinh);
                    const score = workflow.selectedCutoffs[key] ?? r.DiemChuanDeXuat;
                    return (
                      <tr key={key}>
                        <td className="border border-[#333] py-1.5 px-2">
                          {r.MaNganh} — {nganhMap.get(r.MaNganh)}
                        </td>
                        <td className="border border-[#333] py-1.5 px-2 text-center">
                          {LABELS_VUNG[r.MaVung]}
                        </td>
                        <td className="border border-[#333] py-1.5 px-2 text-center">
                          {LABELS_GIOITINH[r.GioiTinh]}
                        </td>
                        <td className="border border-[#333] py-1.5 px-2 text-right font-mono">
                          {r.SoChiTieu}
                        </td>
                        <td className="border border-[#333] py-1.5 px-2 text-right font-mono font-bold">
                          {score.toFixed(2)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              <div className="pt-4 grid grid-cols-2 text-center">
                <div>
                  <div className="font-bold uppercase">THƯ KÝ HỘI ĐỒNG TUYỂN SINH</div>
                  <div className="h-10" />
                  <div className="font-semibold">{currentUser.HoTen}</div>
                </div>
                <div>
                  <div className="font-bold uppercase">CHỦ TỊCH HỘI ĐỒNG TUYỂN SINH</div>
                  <div className="h-10" />
                  <div className="font-semibold">Thiếu tướng Nguyễn Văn Hùng</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Step-Up 2FA + Simulated Biometric Modal before Cutoff Approval / Publish */}
      {pendingStepUpAction && (
        <StepUpAuthModal
          open={true}
          actionType="DUYET_DIEM_CHUAN"
          actionTitle="Xác thực 2 lớp phê duyệt / công bố điểm chuẩn"
          actionDescription={pendingStepUpAction.summary}
          currentUser={currentUser}
          onCancel={() => setPendingStepUpAction(null)}
          onVerified={async (verification) => {
            const fn = pendingStepUpAction.run;
            setPendingStepUpAction(null);
            await fn(verification);
          }}
        />
      )}
    </div>
  );
}

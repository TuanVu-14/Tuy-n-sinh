import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Calculator,
  CheckCircle2,
  Download,
  Lock,
  Printer,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import type {
  CutoffApprovalWorkflow,
  DatabaseState,
  GioiTinh,
  NGUOIDUNG,
  StepUpAuthVerification,
  SupplementalCallRequest,
  TieBreakerCriterionKey,
  VungTuyenSinh,
} from '../../types/schema';
import {
  LABELS_GIOITINH,
  LABELS_TIEU_CHI_PHU,
  LABELS_VUNG,
} from '../../types/schema';
import {
  type CutoffPlan,
  DEFAULT_TIEU_CHI_PHU_ORDER,
  catTheoChiTieu,
  createDefaultCutoffWorkflow,
  generateRunId,
  makeQuotaKey,
  simulateCutoffScores,
} from '../../utils/admissionLogic';
import { type RolePermissionSet, isScoreOnlyScopedRole } from '../../utils/rbac';
import {
  buildDiemXetTuyenMap,
  findFlaggedVerificationHosos,
} from '../../utils/schemaHelpers';
import {
  type FourWayReconciliationResult,
  type ParsedImportResult,
  type ReconciledMatchedRow,
  buildSampleScoreImportPackage,
  parseAndVerifyScoreImportFile,
  reconcileScoreAndWishlistImport,
} from '../../utils/scoreImportEngine';
import { StepUpAuthModal } from '../StepUpAuthModal';
import {
  ConfirmDialog,
  EmptyTableRow,
  ErrorBanner,
  PageHeader,
  StatusChip,
  TabBar,
  UI,
  formatDateVN,
} from '../ui/AdminUi';

interface XetTuyenModuleProps {
  db: DatabaseState;
  currentUser: NGUOIDUNG;
  systemDate: string;
  maskedCccdMap: Record<number, string>;
  cutoffPlans: CutoffPlan[];
  cutoffWorkflows: Record<string, CutoffApprovalWorkflow>;
  supplementalRequests: SupplementalCallRequest[];
  permissions: RolePermissionSet;
  requestedSubTab?: string | null;
  onSubTabChange?: (sub: string) => void;
  onSaveCutoffPlan: (
    maDot: string,
    slot: 1 | 2 | 3,
    tenPhuongAn: string,
    cutoffs: Record<string, number>,
    ghiChu: string
  ) => Promise<boolean>;
  onApproveCutoffPlan: (
    maDot: string,
    cutoffs: Record<string, number>,
    soQD?: string
  ) => Promise<{ ok: boolean; error?: string }>;
  onApplyScoreImport: (
    maDot: string,
    matchedRows: ReconciledMatchedRow[],
    fileName: string,
    checksumHex: string
  ) => Promise<{ ok: boolean; updatedCount: number; error?: string }>;
  onSelectPlanForApproval: (
    maDot: string,
    slot: 1 | 2 | 3,
    planLabel: string,
    cutoffs: Record<string, number>
  ) => Promise<boolean>;
  onMarkProposalPrinted: (maDot: string, proposalNumber: string) => Promise<boolean>;
  onRecordBqpDecision: (
    maDot: string,
    decisionNumber: string,
    decisionDate: string
  ) => Promise<boolean>;
  onConfirmPublishStep: (
    maDot: string,
    secondSignerCredentials?: { username: string; password: string }
  ) => Promise<{ ok: boolean; error?: string; published?: boolean }>;
  onCreateSupplementalCall: (
    maDot: string,
    maHSList: string[],
    lyDo: string
  ) => Promise<boolean>;
  onApproveSupplementalCallStep: (
    maDeXuat: string,
    secondSignerCredentials?: { username: string; password: string }
  ) => Promise<{ ok: boolean; error?: string }>;
}

type XetTuyenTab = 'NHAP_DIEM' | 'DOI_CHIEU' | 'DIEM_CHUAN' | 'BO_SUNG';
type DiscrepancyCardKey = 'L2' | 'L4' | 'L3' | 'L1' | 'MATCHED';

function mapSubTab(sub?: string | null): XetTuyenTab {
  if (sub === 'nhap_diem') return 'NHAP_DIEM';
  if (sub === 'doi_chieu') return 'DOI_CHIEU';
  if (sub === 'bo_sung') return 'BO_SUNG';
  return 'DIEM_CHUAN';
}

function mapTabToSub(tab: XetTuyenTab): string {
  if (tab === 'NHAP_DIEM') return 'nhap_diem';
  if (tab === 'DOI_CHIEU') return 'doi_chieu';
  if (tab === 'BO_SUNG') return 'bo_sung';
  return 'diem_chuan';
}

export function XetTuyenModule({
  db,
  currentUser,
  systemDate,
  cutoffPlans,
  cutoffWorkflows,
  supplementalRequests,
  permissions,
  requestedSubTab,
  onSubTabChange,
  onSaveCutoffPlan,
  onApproveCutoffPlan,
  onApplyScoreImport,
  onSelectPlanForApproval,
  onMarkProposalPrinted,
  onRecordBqpDecision,
  onConfirmPublishStep,
  onCreateSupplementalCall,
  onApproveSupplementalCallStep,
}: XetTuyenModuleProps) {
  const [activeTab, setActiveTab] = useState<XetTuyenTab>(() => mapSubTab(requestedSubTab));
  const [selectedDot, setSelectedDot] = useState(db.DOTTS[0]?.MaDot ?? 'DOT2026');
  const [filterNganh, setFilterNganh] = useState(db.NGANH[0]?.MaNganh ?? 'CNTT');
  const [filterVung, setFilterVung] = useState<VungTuyenSinh>('MB');
  const [filterGioiTinh, setFilterGioiTinh] = useState<GioiTinh>('M');

  const [overrides, setOverrides] = useState<Record<string, number>>({});
  const [tieuChiPhuOrder, setTieuChiPhuOrder] = useState<TieBreakerCriterionKey[]>(
    DEFAULT_TIEU_CHI_PHU_ORDER
  );
  const [runCounter, setRunCounter] = useState<number>(1);
  const [selectedSlot, setSelectedSlot] = useState<1 | 2 | 3>(1);

  // Import & Reconciliation state
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [stagedFile, setStagedFile] = useState<File | null>(null);
  const [importFileName, setImportFileName] = useState('');
  const [parsedImport, setParsedImport] = useState<ParsedImportResult | null>(null);
  const [reconciliation, setReconciliation] = useState<FourWayReconciliationResult | null>(null);
  const [activeCard, setActiveCard] = useState<DiscrepancyCardKey>('L2');
  const [isApplyingImport, setIsApplyingImport] = useState(false);

  // Approval state
  const [proposalNoInput, setProposalNoInput] = useState('142/TTr-HĐTS');
  const [showProposalModal, setShowProposalModal] = useState(false);
  const [bqpNumberInput, setBqpNumberInput] = useState('2468/QĐ-BQP');
  const [bqpDateInput, setBqpDateInput] = useState(systemDate);
  const [secondUsername, setSecondUsername] = useState('phongdaotao');
  const [secondPassword, setSecondPassword] = useState('');
  const [confirmError, setConfirmError] = useState<string | null>(null);
  const [confirmApproveOpen, setConfirmApproveOpen] = useState(false);
  const [confirmPublishOpen, setConfirmPublishOpen] = useState(false);
  const [pendingStepUpAction, setPendingStepUpAction] = useState<{
    summary: string;
    run: (verification: StepUpAuthVerification) => Promise<void>;
  } | null>(null);

  // Supplemental (Bổ sung) state
  const [selectedDuBiIds, setSelectedDuBiIds] = useState<string[]>([]);
  const [supplementalReason, setSupplementalReason] = useState('Gọi bổ sung chỉ tiêu còn thiếu');
  const [confirmSuppOpen, setConfirmSuppOpen] = useState(false);
  const [secondApproverUser, setSecondApproverUser] = useState('lanhdao_hdts');
  const [secondApproverPass, setSecondApproverPass] = useState('');
  const [suppError, setSuppError] = useState<string | null>(null);

  useEffect(() => {
    if (requestedSubTab) {
      setActiveTab(mapSubTab(requestedSubTab));
    }
  }, [requestedSubTab]);

  const handleTabChange = (next: XetTuyenTab) => {
    setActiveTab(next);
    onSubTabChange?.(mapTabToSub(next));
  };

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
  const tsCbMap = useMemo(
    () => new Map(db.THISINH_CB.map((t) => [t.MaTS, t])),
    [db.THISINH_CB]
  );

  const diemXtMap = useMemo(
    () => buildDiemXetTuyenMap(db.NGUYENVONG),
    [db.NGUYENVONG]
  );

  const flaggedInDot = useMemo(
    () =>
      findFlaggedVerificationHosos(
        db.HOSO,
        db.HOSO.filter((h) => h.MaDot === selectedDot).map((h) => h.MaHS)
      ),
    [db.HOSO, selectedDot]
  );

  const maLanChay = useMemo(() => generateRunId(selectedDot, runCounter), [selectedDot, runCounter]);

  const allSimRows = useMemo(
    () => simulateCutoffScores(db, selectedDot, overrides),
    [db, overrides, selectedDot]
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
      exact ??
      db.CHITIEU.find((c) => c.MaDot === selectedDot) ?? {
        MaDot: selectedDot,
        MaNganh: filterNganh,
        MaVung: filterVung,
        GioiTinh: filterGioiTinh,
        SoLuong: 0,
        SoQD: '',
      }
    );
  }, [db.CHITIEU, filterGioiTinh, filterNganh, filterVung, selectedDot]);

  const activeQuotaKey = makeQuotaKey(
    activeChiTieu.MaNganh,
    activeChiTieu.MaVung,
    activeChiTieu.GioiTinh
  );

  const catResult = useMemo(
    () =>
      catTheoChiTieu(activeChiTieu, db, {
        cutoffOverride: overrides[activeQuotaKey],
        tieuChiPhuOrder,
        maLanChay,
      }),
    [activeChiTieu, activeQuotaKey, db, maLanChay, overrides, tieuChiPhuOrder]
  );

  const currentCutoffsMap = useMemo(() => {
    const map: Record<string, number> = {};
    for (const r of allSimRows) {
      map[makeQuotaKey(r.MaNganh, r.MaVung, r.GioiTinh)] = r.DiemChuanDeXuat;
    }
    return map;
  }, [allSimRows]);

  const dotPlans = useMemo(
    () =>
      ([1, 2, 3] as const).map((slot) => {
        const found = cutoffPlans.find((p) => p.slot === slot && p.maDot === selectedDot);
        return { slot, plan: found ?? null };
      }),
    [cutoffPlans, selectedDot]
  );

  const duBiCandidates = useMemo(
    () => db.HOSO.filter((h) => h.TrangThai === 'DU_BI'),
    [db.HOSO]
  );

  const handleAutoComputeCutoff = () => {
    setOverrides((prev) => {
      const next = { ...prev };
      delete next[activeQuotaKey];
      return next;
    });
    setRunCounter((c) => c + 1);
  };

  const handleCutoffInput = (val: string) => {
    const num = parseFloat(val);
    if (!Number.isFinite(num)) return;
    setOverrides((prev) => ({ ...prev, [activeQuotaKey]: Math.max(0, Math.min(30, num)) }));
  };

  const moveTieBreaker = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= tieuChiPhuOrder.length) return;
    const next = [...tieuChiPhuOrder];
    [next[idx], next[target]] = [next[target], next[idx]];
    setTieuChiPhuOrder(next);
  };

  const handleLoadSampleImport = async (format: 'JSON' | 'CSV', tampered = false) => {
    const pkg = await buildSampleScoreImportPackage(db, selectedDot, systemDate, tampered);
    const text = format === 'JSON' ? pkg.jsonText : pkg.csvText;
    const fname =
      format === 'JSON' ? `diem_thi_${selectedDot}.json` : `diem_thi_${selectedDot}.csv`;
    setImportFileName(fname);
    const parsed = await parseAndVerifyScoreImportFile(text, fname);
    setParsedImport(parsed);
    if (parsed.ok) {
      setReconciliation(reconcileScoreAndWishlistImport(db, selectedDot, parsed.records));
    } else {
      setReconciliation(null);
    }
  };

  const handleLoadStagedFile = () => {
    if (!stagedFile) return;
    const reader = new FileReader();
    reader.onload = async () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      setImportFileName(stagedFile.name);
      const parsed = await parseAndVerifyScoreImportFile(text, stagedFile.name);
      setParsedImport(parsed);
      if (parsed.ok) {
        setReconciliation(reconcileScoreAndWishlistImport(db, selectedDot, parsed.records));
      } else {
        setReconciliation(null);
      }
    };
    reader.readAsText(stagedFile);
  };

  const cutoffBreakIndex = useMemo(
    () => catResult.candidates.findIndex((c) => c.projectedStatus !== 'TRUNG_TUYEN'),
    [catResult.candidates]
  );

  const allDuBiSelected =
    duBiCandidates.length > 0 && selectedDuBiIds.length === duBiCandidates.length;

  const pageTitle =
    activeTab === 'NHAP_DIEM'
      ? 'Nhập điểm thi'
      : activeTab === 'DOI_CHIEU'
        ? 'Đối chiếu dữ liệu'
        : activeTab === 'BO_SUNG'
          ? 'Xét tuyển bổ sung'
          : 'Tính điểm chuẩn';

  const pageCnCode =
    activeTab === 'NHAP_DIEM'
      ? 'CN3.1–3.2'
      : activeTab === 'DOI_CHIEU'
        ? 'CN3.3'
        : activeTab === 'BO_SUNG'
          ? 'CN4.4'
          : 'CN3.4–3.5';

  return (
    <div>
      <PageHeader
        title={pageTitle}
        cnCode={pageCnCode}
        actions={
          <>
            {isLocked && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[6px] bg-[#FEF2F2] text-[#B91C1C] text-[12px] font-semibold">
                <Lock className="w-3.5 h-3.5" />
                <span>Đã khóa</span>
              </span>
            )}
            {activeTab === 'DIEM_CHUAN' && permissions.canApproveCutoff && !isLocked && (
              <button
                type="button"
                onClick={() => setConfirmApproveOpen(true)}
                className={UI.btnPrimary}
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Duyệt</span>
              </button>
            )}
          </>
        }
      />

      <TabBar<XetTuyenTab>
        activeKey={activeTab}
        onChange={handleTabChange}
        tabs={[
          { key: 'NHAP_DIEM', label: 'Nhập điểm' },
          {
            key: 'DOI_CHIEU',
            label: 'Đối chiếu',
            count: reconciliation
              ? reconciliation.list1_MissingInImport.length +
                reconciliation.list2_MissingInPreliminary.length +
                reconciliation.list3_MajorOrComboMismatch.length +
                reconciliation.list4_ProfileOrScoreAnomaly.length
              : undefined,
          },
          { key: 'DIEM_CHUAN', label: 'Điểm chuẩn' },
          { key: 'BO_SUNG', label: 'Bổ sung', count: duBiCandidates.length },
        ]}
      />

      {/* ================================================================ */}
      {/* TAB 1: NHẬP ĐIỂM (File picker + Nạp + 3 chips)                   */}
      {/* ================================================================ */}
      {activeTab === 'NHAP_DIEM' && (
        <div className="space-y-4">
          <div className={UI.filterBar}>
            <select
              aria-label="Đợt tuyển sinh"
              value={selectedDot}
              onChange={(e) => setSelectedDot(e.target.value)}
              className={`${UI.select} font-mono`}
            >
              {db.DOTTS.map((d) => (
                <option key={d.MaDot} value={d.MaDot}>
                  {d.MaDot}
                </option>
              ))}
            </select>

            <input
              ref={fileInputRef}
              type="file"
              accept=".json,.csv"
              aria-label="Chọn tệp điểm thi"
              onChange={(e) => setStagedFile(e.target.files?.[0] ?? null)}
              className="text-[13px] text-[#374151] file:mr-2.5 file:h-8 file:px-3 file:rounded-[6px] file:border file:border-[#D1D5DB] file:bg-white file:text-[13px] file:font-medium file:text-[#1F2937] file:cursor-pointer"
            />

            <button
              type="button"
              disabled={!stagedFile}
              onClick={handleLoadStagedFile}
              className={UI.btnPrimary}
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Nạp</span>
            </button>

            <div className="ml-auto flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void handleLoadSampleImport('JSON', false)}
                className={UI.btnSecondary}
              >
                <Download className="w-3.5 h-3.5" />
                <span>Nạp mẫu JSON</span>
              </button>
              <button
                type="button"
                onClick={() => void handleLoadSampleImport('CSV', false)}
                className={UI.btnSecondary}
              >
                <Download className="w-3.5 h-3.5" />
                <span>Nạp mẫu CSV</span>
              </button>
              <button
                type="button"
                onClick={() => void handleLoadSampleImport('JSON', true)}
                className={UI.btnDanger}
              >
                <span>Mẫu lỗi hash</span>
              </button>
            </div>
          </div>

          {parsedImport ? (
            <div className={`${UI.card} p-5 space-y-4`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-[14px] font-semibold text-[#1F2937]">
                  Kết quả kiểm tra tệp:{' '}
                  <span className="font-mono text-[#1F3D2B]">{importFileName}</span>
                </div>
                <div className="flex items-center gap-2">
                  {reconciliation && (
                    <button
                      type="button"
                      onClick={() => handleTabChange('DOI_CHIEU')}
                      className={UI.btnSecondary}
                    >
                      Xem đối chiếu
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={
                      !permissions.canRunCutoffSimulation ||
                      isLocked ||
                      !parsedImport.ok ||
                      !parsedImport.checksumValid ||
                      !reconciliation ||
                      reconciliation.matchedValid.length === 0 ||
                      isApplyingImport
                    }
                    onClick={async () => {
                      if (!parsedImport.ok || !reconciliation) return;
                      setIsApplyingImport(true);
                      await onApplyScoreImport(
                        selectedDot,
                        reconciliation.matchedValid,
                        importFileName || 'diem_bo_gd.json',
                        parsedImport.computedChecksum
                      );
                      setIsApplyingImport(false);
                    }}
                    className={UI.btnPrimary}
                  >
                    <span>{isApplyingImport ? 'Đang lưu...' : 'Lưu điểm hợp lệ'}</span>
                  </button>
                </div>
              </div>

              {/* 3 Chips: Số dòng · Tổng kiểm tra · Mã băm */}
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[6px] bg-[#F3F4F6] border border-[#E5E7EB] text-[13px]">
                  <span className="text-[#4B5563]">Số dòng:</span>
                  <strong className="font-mono text-[#1F2937] tabular-nums">
                    {parsedImport.records.length}
                  </strong>
                </span>

                <span
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[6px] border text-[13px] font-semibold ${
                    parsedImport.ok && parsedImport.checksumValid
                      ? 'bg-[#DCFCE7] border-[#86EFAC] text-[#166534]'
                      : 'bg-[#FEE2E2] border-[#FCA5A5] text-[#B91C1C]'
                  }`}
                >
                  <span>Tổng kiểm tra:</span>
                  <span>{parsedImport.ok && parsedImport.checksumValid ? 'Hợp lệ' : 'Không khớp'}</span>
                </span>

                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[6px] bg-[#F9FAFB] border border-[#E5E7EB] text-[13px]">
                  <span className="text-[#4B5563]">Mã băm:</span>
                  <strong className="font-mono text-[12px] text-[#1F3D2B]">
                    {parsedImport.computedChecksum
                      ? parsedImport.computedChecksum.slice(0, 16)
                      : '—'}
                  </strong>
                </span>
              </div>

              {(!parsedImport.ok || !parsedImport.checksumValid) && (
                <ErrorBanner
                  message={
                    !parsedImport.ok
                      ? (parsedImport.error ?? 'Tệp không hợp lệ.')
                      : 'Mã băm tệp không khớp tổng kiểm tra công bố.'
                  }
                  onRetry={() => {
                    setParsedImport(null);
                    setReconciliation(null);
                  }}
                />
              )}

              {reconciliation && reconciliation.matchedValid.length > 0 && (
                <div className="border border-[#E5E7EB] rounded-[6px] overflow-hidden">
                  <div className="overflow-x-auto max-h-[380px]">
                    <table className="w-full text-[13px] border-collapse">
                      <thead>
                        <tr className={UI.tableHeadRow}>
                          <th className="py-2.5 px-3">Mã HS</th>
                          <th className="py-2.5 px-3">Ngành / TH</th>
                          <th className="py-2.5 px-3 text-right">Tổng 3 môn</th>
                          <th className="py-2.5 px-3 text-right">UT quy đổi</th>
                          <th className="py-2.5 px-3">Công thức</th>
                          <th className="py-2.5 px-3 text-right">ĐXT</th>
                        </tr>
                      </thead>
                      <tbody>
                        {reconciliation.matchedValid.map((item) => (
                          <tr key={item.row.MaHS} className={UI.tableRow}>
                            <td className="py-2 px-3 font-mono font-medium text-[#1F3D2B]">
                              {item.row.MaHS}
                            </td>
                            <td className="py-2 px-3 font-mono text-[12px]">
                              {item.row.MaNganh} ({item.row.MaToHop})
                            </td>
                            <td className={`py-2 px-3 ${UI.numCell}`}>
                              {item.diemToHop.toFixed(2)}
                            </td>
                            <td className={`py-2 px-3 ${UI.numCell}`}>
                              {item.diemUuTienQuyDoi.toFixed(2)}
                            </td>
                            <td className="py-2 px-3 font-mono text-[12px] text-[#4B5563]">
                              {item.formulaBranch}
                            </td>
                            <td className={`py-2 px-3 font-bold text-[#1F3D2B] ${UI.numCell}`}>
                              {item.diemXetTuyen.toFixed(2)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className={`${UI.card} py-12 text-center text-[14px] text-[#4B5563]`}>
              Chưa có dữ liệu
            </div>
          )}
        </div>
      )}

      {/* ================================================================ */}
      {/* TAB 2: ĐỐI CHIẾU (4 thẻ số bấm ra bảng)                           */}
      {/* ================================================================ */}
      {activeTab === 'DOI_CHIEU' && (
        <div className="space-y-4">
          {!reconciliation && (
            <div className={UI.filterBar}>
              <span className="text-[13px] text-[#4B5563]">
                Chưa có tệp điểm thi để đối chiếu.
              </span>
              <button
                type="button"
                onClick={() => void handleLoadSampleImport('JSON', false)}
                className={`${UI.btnPrimary} ml-auto`}
              >
                <Download className="w-3.5 h-3.5" />
                <span>Nạp mẫu JSON để đối chiếu</span>
              </button>
            </div>
          )}

          {/* 4 Clickable Number Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            {[
              {
                key: 'L2' as const,
                label: 'Chưa sơ tuyển',
                count: reconciliation?.list2_MissingInPreliminary.length ?? 0,
              },
              {
                key: 'L4' as const,
                label: 'Chưa hợp lệ',
                count: reconciliation?.list4_ProfileOrScoreAnomaly.length ?? 0,
              },
              {
                key: 'L3' as const,
                label: 'Lệch ngành',
                count: reconciliation?.list3_MajorOrComboMismatch.length ?? 0,
              },
              {
                key: 'L1' as const,
                label: 'Không đặt NV',
                count: reconciliation?.list1_MissingInImport.length ?? 0,
              },
            ].map((card) => {
              const selected = activeCard === card.key;
              return (
                <button
                  key={card.key}
                  type="button"
                  onClick={() => setActiveCard(card.key)}
                  className={`p-4 rounded-[6px] border text-left cursor-pointer ${
                    selected
                      ? 'bg-[#E8EFEA] border-[#1F3D2B]'
                      : 'bg-white border-[#E5E7EB] hover:bg-[#FAFBFB]'
                  }`}
                >
                  <div className="text-[13px] font-medium text-[#4B5563]">{card.label}</div>
                  <div
                    className={`mt-1.5 text-[24px] font-bold font-mono tabular-nums ${
                      card.count > 0 ? 'text-[#B91C1C]' : 'text-[#1F2937]'
                    }`}
                  >
                    {card.count}
                  </div>
                </button>
              );
            })}
          </div>

          {reconciliation && (
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setActiveCard('MATCHED')}
                className={`h-8 px-3 rounded-[6px] border text-[13px] font-medium cursor-pointer ${
                  activeCard === 'MATCHED'
                    ? 'bg-[#1F3D2B] border-[#1F3D2B] text-white'
                    : 'bg-white border-[#D1D5DB] text-[#1F2937]'
                }`}
              >
                Khớp hợp lệ ({reconciliation.matchedValid.length})
              </button>

              <button
                type="button"
                disabled={
                  !permissions.canRunCutoffSimulation ||
                  isLocked ||
                  !parsedImport?.ok ||
                  !parsedImport.checksumValid ||
                  reconciliation.matchedValid.length === 0 ||
                  isApplyingImport
                }
                onClick={async () => {
                  if (!parsedImport?.ok) return;
                  setIsApplyingImport(true);
                  await onApplyScoreImport(
                    selectedDot,
                    reconciliation.matchedValid,
                    importFileName || 'diem_bo_gd.json',
                    parsedImport.computedChecksum
                  );
                  setIsApplyingImport(false);
                }}
                className={UI.btnPrimary}
              >
                {isApplyingImport ? 'Đang lưu...' : 'Lưu điểm hợp lệ'}
              </button>
            </div>
          )}

          <div className={UI.tableWrap}>
            <div className="overflow-x-auto">
              {!reconciliation ? (
                <div className="py-10 text-center text-[14px] text-[#4B5563]">Chưa có dữ liệu</div>
              ) : activeCard === 'MATCHED' ? (
                <table className="w-full text-[13px] border-collapse">
                  <thead>
                    <tr className={UI.tableHeadRow}>
                      <th className="py-2.5 px-3">Mã HS</th>
                      <th className="py-2.5 px-3">Ngành / TH</th>
                      <th className="py-2.5 px-3 text-right">Tổng 3 môn</th>
                      <th className="py-2.5 px-3 text-right">UT quy đổi</th>
                      <th className="py-2.5 px-3 text-right">ĐXT</th>
                    </tr>
                  </thead>
                  <tbody>
                    {reconciliation.matchedValid.length === 0 ? (
                      <EmptyTableRow colSpan={5} />
                    ) : (
                      reconciliation.matchedValid.map((item) => (
                        <tr key={item.row.MaHS} className={UI.tableRow}>
                          <td className="py-2 px-3 font-mono font-medium text-[#1F3D2B]">
                            {item.row.MaHS}
                          </td>
                          <td className="py-2 px-3 font-mono text-[12px]">
                            {item.row.MaNganh} ({item.row.MaToHop})
                          </td>
                          <td className={`py-2 px-3 ${UI.numCell}`}>
                            {item.diemToHop.toFixed(2)}
                          </td>
                          <td className={`py-2 px-3 ${UI.numCell}`}>
                            {item.diemUuTienQuyDoi.toFixed(2)}
                          </td>
                          <td className={`py-2 px-3 font-bold text-[#1F3D2B] ${UI.numCell}`}>
                            {item.diemXetTuyen.toFixed(2)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              ) : (
                <table className="w-full text-[13px] border-collapse">
                  <thead>
                    <tr className={UI.tableHeadRow}>
                      <th className="py-2.5 px-3 w-36">Mã HS / SBD</th>
                      <th className="py-2.5 px-3 w-36">Ngành / Tổ hợp</th>
                      <th className="py-2.5 px-3">Chi tiết sai lệch</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(() => {
                      const rows =
                        activeCard === 'L1'
                          ? reconciliation.list1_MissingInImport
                          : activeCard === 'L2'
                            ? reconciliation.list2_MissingInPreliminary
                            : activeCard === 'L3'
                              ? reconciliation.list3_MajorOrComboMismatch
                              : reconciliation.list4_ProfileOrScoreAnomaly;
                      if (rows.length === 0) return <EmptyTableRow colSpan={3} />;
                      return rows.map((item, idx) => (
                        <tr key={`${item.MaHS}-${idx}`} className={UI.tableRow}>
                          <td className="py-2 px-3 font-mono font-medium text-[#1F3D2B] whitespace-nowrap">
                            {item.MaHS}
                          </td>
                          <td className="py-2 px-3 font-mono text-[12px] text-[#374151] whitespace-nowrap">
                            {item.MaNganh} ({item.MaToHop})
                          </td>
                          <td className="py-2 px-3 text-[#374151]">{item.chiTietLech}</td>
                        </tr>
                      ));
                    })()}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ================================================================ */}
      {/* TAB 3: ĐIỂM CHUẨN & PHÊ DUYỆT (CN3.4–3.5)                        */}
      {/* ================================================================ */}
      {activeTab === 'DIEM_CHUAN' && (
        <div className="space-y-4">
          <div className={UI.filterBar}>
            <select
              aria-label="Ngành"
              value={filterNganh}
              onChange={(e) => setFilterNganh(e.target.value)}
              className={UI.select}
            >
              {db.NGANH.map((n) => (
                <option key={n.MaNganh} value={n.MaNganh}>
                  {n.MaNganh} — {n.TenNganh}
                </option>
              ))}
            </select>

            <select
              aria-label="Vùng"
              value={filterVung}
              onChange={(e) => setFilterVung(e.target.value as VungTuyenSinh)}
              className={UI.select}
            >
              <option value="MB">{LABELS_VUNG.MB}</option>
              <option value="MN">{LABELS_VUNG.MN}</option>
            </select>

            <select
              aria-label="Giới tính"
              value={filterGioiTinh}
              onChange={(e) => setFilterGioiTinh(e.target.value as GioiTinh)}
              className={UI.select}
            >
              <option value="M">{LABELS_GIOITINH.M}</option>
              <option value="F">{LABELS_GIOITINH.F}</option>
            </select>

            <select
              aria-label="Đợt tuyển sinh"
              value={selectedDot}
              onChange={(e) => setSelectedDot(e.target.value)}
              className={`${UI.select} font-mono`}
            >
              {db.DOTTS.map((d) => (
                <option key={d.MaDot} value={d.MaDot}>
                  {d.MaDot}
                </option>
              ))}
            </select>

            <div className="ml-auto flex items-center gap-3 text-[13px] font-mono text-[#374151] tabular-nums">
              <span>
                Chỉ tiêu: <strong className="text-[#1F2937]">{activeChiTieu.SoLuong}</strong>
              </span>
              <span>
                Trúng tuyển:{' '}
                <strong className="text-[#1F3D2B]">{catResult.trungTuyen.length}</strong>
              </span>
              <span>
                Dự bị: <strong className="text-[#6B21A8]">{catResult.duBi.length}</strong>
              </span>
            </div>
          </div>

          {flaggedInDot.length > 0 && (
            <div className="px-3.5 py-2 rounded-[6px] bg-[#FEF3C7] border border-[#FCD34D] text-[13px] text-[#92400E]">
              Đang có <strong className="font-mono">{flaggedInDot.length}</strong> hồ sơ gắn cờ chờ kiểm tra ({flaggedInDot.map((h) => h.MaHS).join(', ')}). Công bố trúng tuyển (CN3.5) sẽ bị chặn cho tới khi hoàn tất xác minh.
            </div>
          )}

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
            {/* LEFT: Candidate Ranking Table */}
            <div className={`${UI.tableWrap} xl:col-span-7`}>
              <div className="overflow-x-auto max-h-[540px]">
                <table className="w-full text-[13px] border-collapse">
                  <thead>
                    <tr className={UI.tableHeadRow}>
                      <th className="py-2.5 px-3 text-right whitespace-nowrap">#</th>
                      <th className="py-2.5 px-3 whitespace-nowrap">Mã HS</th>
                      <th className="py-2.5 px-3 whitespace-nowrap">
                        {scoreOnlyMode ? 'Tổ hợp' : 'Họ tên'}
                      </th>
                      <th className="py-2.5 px-3 text-right whitespace-nowrap">Toán</th>
                      <th className="py-2.5 px-3 text-right whitespace-nowrap">NV</th>
                      <th className="py-2.5 px-3 text-right whitespace-nowrap">ĐXT</th>
                      <th className="py-2.5 px-3 whitespace-nowrap">Kết quả</th>
                    </tr>
                  </thead>
                  <tbody>
                    {catResult.candidates.length === 0 ? (
                      <EmptyTableRow colSpan={7} />
                    ) : (
                      catResult.candidates.map((cand, idx) => {
                        const isCutoffBoundary = cutoffBreakIndex === idx;
                        return (
                          <React.Fragment key={cand.MaHS}>
                            {isCutoffBoundary && (
                              <tr aria-label="Ngưỡng điểm chuẩn">
                                <td
                                  colSpan={7}
                                  className="p-0 border-t-2 border-[#DC2626] bg-[#FEF2F2]"
                                >
                                  <div className="px-3 py-1 flex items-center justify-between text-[12px] font-semibold text-[#B91C1C]">
                                    <span>Ngưỡng điểm chuẩn</span>
                                    <span className="font-mono tabular-nums">
                                      {catResult.DiemChuanApDung.toFixed(2)}
                                    </span>
                                  </div>
                                </td>
                              </tr>
                            )}
                            <tr className={UI.tableRow}>
                              <td className={`py-2 px-3 text-[#4B5563] ${UI.numCell}`}>{idx + 1}</td>
                              <td className="py-2 px-3 font-mono font-medium text-[#1F3D2B] whitespace-nowrap">
                                {cand.MaHS}
                              </td>
                              <td className="py-2 px-3 text-[#1F2937] max-w-[170px] truncate">
                                {scoreOnlyMode ? cand.MaToHop : cand.HoTen}
                              </td>
                              <td className={`py-2 px-3 text-[#374151] ${UI.numCell}`}>
                                {cand.diemToan.toFixed(2)}
                              </td>
                              <td className={`py-2 px-3 text-[#374151] ${UI.numCell}`}>
                                {cand.thuTuNV}
                              </td>
                              <td className={`py-2 px-3 font-bold text-[#1F2937] ${UI.numCell}`}>
                                {cand.DiemXetTuyen.toFixed(2)}
                              </td>
                              <td className="py-2 px-3 whitespace-nowrap">
                                <StatusChip status={cand.projectedStatus} compact />
                              </td>
                            </tr>
                          </React.Fragment>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* RIGHT: Cutoff Card + 3 Plans */}
            <div className="xl:col-span-5 space-y-4">
              <section className={`${UI.card} p-4 space-y-4`}>
                <div className="flex items-center justify-between">
                  <h2 className="text-[15px] font-semibold text-[#1F2937]">Điểm chuẩn</h2>
                  <span className="font-mono text-[12px] text-[#4B5563]">{maLanChay}</span>
                </div>

                <div className="flex items-end gap-2.5">
                  <div className="flex-1">
                    <label
                      htmlFor="cutoff-score-input"
                      className="block text-[13px] font-medium text-[#374151] mb-1"
                    >
                      Mức điểm <span className="text-[#DC2626]">*</span>
                    </label>
                    <input
                      id="cutoff-score-input"
                      type="number"
                      step="0.05"
                      min={0}
                      max={30}
                      disabled={!permissions.canRunCutoffSimulation || isLocked}
                      value={catResult.DiemChuanApDung.toFixed(2)}
                      onChange={(e) => handleCutoffInput(e.target.value)}
                      className={`${UI.input} w-full h-9 text-right font-mono text-[16px] font-bold text-[#1F3D2B]`}
                    />
                  </div>
                  <button
                    type="button"
                    disabled={!permissions.canRunCutoffSimulation || isLocked}
                    onClick={handleAutoComputeCutoff}
                    className={`${UI.btnSecondary} h-9`}
                  >
                    <Calculator className="w-3.5 h-3.5" />
                    <span>Tính tự động</span>
                  </button>
                </div>

                {catResult.CanHDTS && (
                  <div className="px-3 py-2 rounded-[6px] bg-[#FEF9C3] text-[#854D0E] text-[12px] font-medium">
                    Đồng điểm tại ngưỡng ({catResult.soBangDiemNguong} HS) — Cần HĐTS quyết định
                  </div>
                )}

                <div className="space-y-1.5 pt-2 border-t border-[#F3F4F6]">
                  <div className="text-[12px] font-medium text-[#4B5563]">Thứ tự tiêu chí phụ</div>
                  {tieuChiPhuOrder.map((key, idx) => (
                    <div
                      key={key}
                      className="flex items-center justify-between px-2.5 py-1.5 bg-[#F9FAFB] border border-[#E5E7EB] rounded-[6px] text-[13px]"
                    >
                      <span>
                        {idx + 1}. {LABELS_TIEU_CHI_PHU[key]}
                      </span>
                      <div className="flex items-center gap-0.5">
                        <button
                          type="button"
                          aria-label="Lên"
                          disabled={idx === 0 || isLocked}
                          onClick={() => moveTieBreaker(idx, -1)}
                          className={UI.btnIcon}
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label="Xuống"
                          disabled={idx === tieuChiPhuOrder.length - 1 || isLocked}
                          onClick={() => moveTieBreaker(idx, 1)}
                          className={UI.btnIcon}
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="pt-3 border-t border-[#E5E7EB] flex items-center gap-2">
                  <select
                    aria-label="Phương án lưu"
                    value={selectedSlot}
                    onChange={(e) => setSelectedSlot(Number(e.target.value) as 1 | 2 | 3)}
                    className={UI.select}
                  >
                    <option value={1}>PA 1</option>
                    <option value={2}>PA 2</option>
                    <option value={3}>PA 3</option>
                  </select>
                  <button
                    type="button"
                    disabled={!permissions.canRunCutoffSimulation || isLocked}
                    onClick={() =>
                      void onSaveCutoffPlan(
                        selectedDot,
                        selectedSlot,
                        `Phương án ${selectedSlot}`,
                        currentCutoffsMap,
                        `Lưu từ ${maLanChay}`
                      )
                    }
                    className={UI.btnSecondary}
                  >
                    Lưu phương án
                  </button>
                </div>
              </section>

              {/* 3 Plans Side by Side */}
              <section className="grid grid-cols-3 gap-2.5">
                {dotPlans.map(({ slot, plan }) => {
                  const score = plan?.cutoffs[activeQuotaKey];
                  const isSelectedForApproval = workflow.selectedPlanSlot === slot;
                  return (
                    <div
                      key={slot}
                      className={`${UI.card} p-3 flex flex-col justify-between gap-2.5 ${
                        isSelectedForApproval ? 'border-[#1F3D2B]' : ''
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between">
                          <span className="text-[13px] font-semibold text-[#1F2937]">
                            PA {slot}
                          </span>
                          {isSelectedForApproval && (
                            <span className="text-[11px] font-semibold text-[#2F6B45]">Chọn</span>
                          )}
                        </div>
                        <div className="mt-1.5 font-mono text-[18px] font-bold text-[#1F3D2B] tabular-nums">
                          {typeof score === 'number' ? score.toFixed(2) : '—'}
                        </div>
                        <div className="text-[11px] text-[#4B5563] mt-0.5 truncate font-mono">
                          {plan ? formatDateVN(plan.createdAt, true) : 'Chưa lưu'}
                        </div>
                      </div>

                      <div className="flex flex-col gap-1.5">
                        <button
                          type="button"
                          disabled={!plan || isLocked}
                          onClick={() => plan && setOverrides(plan.cutoffs)}
                          className={`${UI.btnSecondary} justify-center w-full`}
                        >
                          Nạp
                        </button>
                        {permissions.canApproveCutoff && !isLocked && plan && (
                          <button
                            type="button"
                            onClick={() =>
                              void onSelectPlanForApproval(
                                selectedDot,
                                slot,
                                `PA ${slot}`,
                                plan.cutoffs
                              )
                            }
                            className={`${UI.btnPrimary} justify-center w-full`}
                          >
                            Chọn
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </section>
            </div>
          </div>

          {/* Phê duyệt & Công bố Workflow Strip (CN3.5) */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 pt-2">
            <section className={`${UI.card} p-4 space-y-2.5`}>
              <div className="flex items-center justify-between">
                <h3 className="text-[14px] font-semibold text-[#1F2937]">1. Văn bản đề nghị</h3>
                {workflow.proposalPrintedAt && (
                  <span className="text-[12px] font-semibold text-[#166534]">Đã in</span>
                )}
              </div>
              <div className="text-[12px] text-[#4B5563]">
                Phương án:{' '}
                <strong className="text-[#1F2937]">
                  {workflow.selectedPlanLabel ?? 'Chưa chọn'}
                </strong>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={proposalNoInput}
                  onChange={(e) => setProposalNoInput(e.target.value)}
                  placeholder="Số tờ trình *"
                  className={`${UI.input} flex-1 font-mono`}
                />
                <button
                  type="button"
                  disabled={!workflow.selectedPlanSlot}
                  onClick={async () => {
                    await onMarkProposalPrinted(selectedDot, proposalNoInput);
                    setShowProposalModal(true);
                  }}
                  className={UI.btnSecondary}
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>In</span>
                </button>
              </div>
            </section>

            <section className={`${UI.card} p-4 space-y-2.5`}>
              <div className="flex items-center justify-between">
                <h3 className="text-[14px] font-semibold text-[#1F2937]">2. Quyết định BQP</h3>
                {workflow.bqpDecisionNumber && (
                  <span className="font-mono text-[12px] font-semibold text-[#166534]">
                    {workflow.bqpDecisionNumber}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={bqpNumberInput}
                  onChange={(e) => setBqpNumberInput(e.target.value)}
                  placeholder="Số QĐ *"
                  disabled={isLocked}
                  className={`${UI.input} flex-1 font-mono`}
                />
                <input
                  type="date"
                  value={bqpDateInput}
                  onChange={(e) => setBqpDateInput(e.target.value)}
                  disabled={isLocked}
                  className={`${UI.input} w-36 font-mono`}
                />
                <button
                  type="button"
                  disabled={isLocked || !workflow.proposalPrintedAt}
                  onClick={() => void onRecordBqpDecision(selectedDot, bqpNumberInput, bqpDateInput)}
                  className={UI.btnPrimary}
                >
                  Lưu
                </button>
              </div>
            </section>

            <section className={`${UI.card} p-4 space-y-2.5`}>
              <div className="flex items-center justify-between">
                <h3 className="text-[14px] font-semibold text-[#1F2937]">3. Công bố &amp; Khóa</h3>
                {isLocked && (
                  <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#166534]">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Đã khóa</span>
                  </span>
                )}
              </div>

              <div className="text-[12px] text-[#4B5563] space-y-1">
                <div>
                  XN 1:{' '}
                  <strong className="text-[#1F2937]">
                    {workflow.publishConfirm1 ? workflow.publishConfirm1.HoTen : 'Chưa có'}
                  </strong>
                </div>
                <div>
                  XN 2:{' '}
                  <strong className="text-[#1F2937]">
                    {workflow.publishConfirm2 ? workflow.publishConfirm2.HoTen : 'Chưa có'}
                  </strong>
                </div>
              </div>

              {confirmError && <ErrorBanner message={confirmError} />}

              {!isLocked && workflow.bqpDecisionNumber && (
                <div className="flex flex-wrap items-center gap-2">
                  {!workflow.publishConfirm1 ? (
                    <button
                      type="button"
                      onClick={async () => {
                        setConfirmError(null);
                        const res = await onConfirmPublishStep(selectedDot);
                        if (!res.ok && res.error) setConfirmError(res.error);
                      }}
                      className={UI.btnPrimary}
                    >
                      Xác nhận 1
                    </button>
                  ) : (
                    <>
                      <select
                        aria-label="Cán bộ xác nhận 2"
                        value={secondUsername}
                        onChange={(e) => setSecondUsername(e.target.value)}
                        className={`${UI.select} flex-1`}
                      >
                        {db.NGUOIDUNG.filter(
                          (u) => u.MaND !== workflow.publishConfirm1?.MaND
                        ).map((u) => (
                          <option key={u.MaND} value={u.TenDangNhap}>
                            {u.TenDangNhap}
                          </option>
                        ))}
                      </select>
                      <input
                        type="password"
                        value={secondPassword}
                        onChange={(e) => setSecondPassword(e.target.value)}
                        placeholder="Mật khẩu *"
                        className={`${UI.input} w-28`}
                      />
                      <button
                        type="button"
                        disabled={!secondPassword}
                        onClick={() => setConfirmPublishOpen(true)}
                        className={UI.btnPrimary}
                      >
                        Công bố
                      </button>
                    </>
                  )}
                </div>
              )}
            </section>
          </div>
        </div>
      )}

      {/* ================================================================ */}
      {/* TAB 4: BỔ SUNG (Bảng chọn nhiều dòng + nút Duyệt)                */}
      {/* ================================================================ */}
      {activeTab === 'BO_SUNG' && (
        <div className="space-y-4">
          <div className={UI.filterBar}>
            <input
              type="text"
              value={supplementalReason}
              onChange={(e) => setSupplementalReason(e.target.value)}
              placeholder="Lý do gọi bổ sung *"
              className={`${UI.input} flex-1 min-w-[220px]`}
            />
            <button
              type="button"
              disabled={selectedDuBiIds.length === 0 || !supplementalReason.trim()}
              onClick={() => setConfirmSuppOpen(true)}
              className={UI.btnPrimary}
            >
              <span>Duyệt ({selectedDuBiIds.length})</span>
            </button>
          </div>

          <div className={UI.tableWrap}>
            <div className="overflow-x-auto">
              <table className="w-full text-[13px] border-collapse">
                <thead>
                  <tr className={UI.tableHeadRow}>
                    <th className="py-2.5 px-3 w-10">
                      <input
                        type="checkbox"
                        aria-label="Chọn tất cả dự bị"
                        checked={allDuBiSelected}
                        onChange={() =>
                          setSelectedDuBiIds(
                            allDuBiSelected ? [] : duBiCandidates.map((h) => h.MaHS)
                          )
                        }
                        className="w-4 h-4 accent-[#1F3D2B]"
                      />
                    </th>
                    <th className="py-2.5 px-3">Mã HS</th>
                    <th className="py-2.5 px-3">{scoreOnlyMode ? 'Mã TS' : 'Họ tên'}</th>
                    <th className="py-2.5 px-3">Ngành</th>
                    <th className="py-2.5 px-3 text-right">ĐXT</th>
                    <th className="py-2.5 px-3 text-right">Ngày nhận</th>
                    <th className="py-2.5 px-3">Trạng thái</th>
                  </tr>
                </thead>
                <tbody>
                  {duBiCandidates.length === 0 ? (
                    <EmptyTableRow colSpan={7} />
                  ) : (
                    duBiCandidates.map((h) => {
                      const ts = tsCbMap.get(h.MaTS);
                      const checked = selectedDuBiIds.includes(h.MaHS);
                      return (
                        <tr key={h.MaHS} className={UI.tableRow}>
                          <td className="py-2 px-3">
                            <input
                              type="checkbox"
                              aria-label={`Chọn ${h.MaHS}`}
                              checked={checked}
                              onChange={() =>
                                setSelectedDuBiIds((prev) =>
                                  checked ? prev.filter((id) => id !== h.MaHS) : [...prev, h.MaHS]
                                )
                              }
                              className="w-4 h-4 accent-[#1F3D2B]"
                            />
                          </td>
                          <td className="py-2 px-3 font-mono font-medium text-[#1F3D2B]">
                            {h.MaHS}
                          </td>
                          <td className="py-2 px-3">
                            {scoreOnlyMode ? h.MaTS : (ts?.HoTen ?? h.MaTS)}
                          </td>
                          <td className="py-2 px-3">{h.MaNganh}</td>
                          <td className={`py-2 px-3 font-semibold ${UI.numCell}`}>
                            {(diemXtMap.get(h.MaHS) ?? 0).toFixed(2)}
                          </td>
                          <td className={`py-2 px-3 text-[#4B5563] ${UI.numCell}`}>
                            {formatDateVN(h.NgayNhan)}
                          </td>
                          <td className="py-2 px-3">
                            <StatusChip status={h.TrangThai} compact />
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {supplementalRequests.length > 0 && (
            <div className={`${UI.tableWrap} p-4 space-y-3`}>
              <div className="font-semibold text-[14px] text-[#1F2937]">
                Đề xuất gọi bổ sung chờ xác nhận
              </div>
              {suppError && <ErrorBanner message={suppError} onRetry={() => setSuppError(null)} />}
              {supplementalRequests.map((req) => (
                <div
                  key={req.MaDeXuat}
                  className="p-3 border border-[#E5E7EB] rounded-[6px] flex flex-wrap items-center justify-between gap-2 text-[13px]"
                >
                  <div>
                    <span className="font-mono font-semibold text-[#1F3D2B]">{req.MaDeXuat}</span> ·{' '}
                    <span className="font-mono tabular-nums">{req.DanhSachMaHS.length} HS</span> ·{' '}
                    <span className="text-[#4B5563]">{req.TrangThai}</span>
                  </div>
                  {req.TrangThai !== 'DA_DUYET' && (
                    <div className="flex items-center gap-2">
                      {!req.approver1 ? (
                        <button
                          type="button"
                          onClick={async () => {
                            const res = await onApproveSupplementalCallStep(req.MaDeXuat);
                            if (!res.ok && res.error) setSuppError(res.error);
                          }}
                          className={UI.btnPrimary}
                        >
                          Duyệt 1
                        </button>
                      ) : (
                        <>
                          <select
                            aria-label="Cán bộ duyệt 2"
                            value={secondApproverUser}
                            onChange={(e) => setSecondApproverUser(e.target.value)}
                            className={UI.select}
                          >
                            {db.NGUOIDUNG.filter((u) => u.MaND !== req.approver1?.MaND).map((u) => (
                              <option key={u.MaND} value={u.TenDangNhap}>
                                {u.TenDangNhap}
                              </option>
                            ))}
                          </select>
                          <input
                            type="password"
                            value={secondApproverPass}
                            onChange={(e) => setSecondApproverPass(e.target.value)}
                            placeholder="Mật khẩu *"
                            className={`${UI.input} w-36`}
                          />
                          <button
                            type="button"
                            disabled={!secondApproverPass}
                            onClick={async () => {
                              setSuppError(null);
                              const res = await onApproveSupplementalCallStep(req.MaDeXuat, {
                                username: secondApproverUser,
                                password: secondApproverPass,
                              });
                              if (!res.ok && res.error) setSuppError(res.error);
                              else setSecondApproverPass('');
                            }}
                            className={UI.btnPrimary}
                          >
                            Duyệt 2
                          </button>
                        </>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Printable BQP Proposal Modal */}
      {showProposalModal && (
        <div className="fixed inset-0 z-50 bg-[#111827]/45 flex items-center justify-center p-4">
          <div className="bg-white rounded-[6px] max-w-3xl w-full max-h-[90vh] flex flex-col overflow-hidden border border-[#E5E7EB]">
            <div className="px-4 py-3 border-b border-[#E5E7EB] flex items-center justify-between no-print">
              <span className="font-semibold text-[15px]">Văn bản đề nghị duyệt điểm chuẩn</span>
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => window.print()} className={UI.btnPrimary}>
                  <Printer className="w-3.5 h-3.5" />
                  <span>In</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowProposalModal(false)}
                  className={UI.btnSecondary}
                >
                  Đóng
                </button>
              </div>
            </div>
            <div className="p-6 overflow-y-auto">
              <div className="mta-print-sheet print-a4-portrait mta-admin-serif text-black space-y-4">
                <div className="flex justify-between text-[13px]">
                  <div className="text-center">
                    <div className="font-bold">BỘ QUỐC PHÒNG</div>
                    <div className="font-bold underline">HỌC VIỆN KỸ THUẬT QUÂN SỰ</div>
                    <div>Số: {proposalNoInput}</div>
                  </div>
                  <div className="text-center">
                    <div className="font-bold">CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</div>
                    <div className="font-bold underline">Độc lập - Tự do - Hạnh phúc</div>
                    <div className="italic">
                      Hà Nội, ngày {formatDateVN(systemDate).replace(/(\d{2})\/(\d{2})\/(\d{4})/, '$1 tháng $2 năm $3')}
                    </div>
                  </div>
                </div>
                <h2 className="text-center font-bold text-[15px] pt-2">
                  TỜ TRÌNH ĐỀ NGHỊ PHÊ DUYỆT ĐIỂM CHUẨN TUYỂN SINH {selectedDot}
                </h2>
                <table className="w-full text-[13px] border border-black border-collapse">
                  <thead>
                    <tr>
                      <th className="border border-black p-1.5">Ngành</th>
                      <th className="border border-black p-1.5">Vùng</th>
                      <th className="border border-black p-1.5">Giới tính</th>
                      <th className="border border-black p-1.5 text-right">Chỉ tiêu</th>
                      <th className="border border-black p-1.5 text-right">Điểm chuẩn</th>
                    </tr>
                  </thead>
                  <tbody>
                    {allSimRows.map((r) => (
                      <tr key={makeQuotaKey(r.MaNganh, r.MaVung, r.GioiTinh)}>
                        <td className="border border-black p-1.5">
                          {nganhMap.get(r.MaNganh) ?? r.MaNganh}
                        </td>
                        <td className="border border-black p-1.5">{LABELS_VUNG[r.MaVung]}</td>
                        <td className="border border-black p-1.5">{LABELS_GIOITINH[r.GioiTinh]}</td>
                        <td className="border border-black p-1.5 text-right font-mono">
                          {r.SoLuong}
                        </td>
                        <td className="border border-black p-1.5 text-right font-mono font-bold">
                          {r.DiemChuanDeXuat.toFixed(2)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <div className="flex justify-between pt-6 text-[13px]">
                  <div className="text-[12px] w-60">
                    <div className="font-bold italic">Nơi nhận:</div>
                    <div>- Ban Tuyển sinh Quân sự BQP;</div>
                    <div>- Ban Giám đốc Học viện;</div>
                    <div>- Lưu: VT, Phòng Đào tạo.</div>
                  </div>
                  <div className="text-center w-64">
                    <div className="font-bold">CHỦ TỊCH HỘI ĐỒNG TUYỂN SINH</div>
                    <div className="italic">(Ký, ghi rõ họ tên và đóng dấu)</div>
                    <div className="pt-12 font-bold">{currentUser.HoTen}</div>
                  </div>
                </div>
                <div className="pt-6 border-t border-black/20 text-center text-[11px] text-black/45 tracking-widest">
                  MẪU – DỮ LIỆU GIẢ LẬP
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Dialogs */}
      <ConfirmDialog
        open={confirmApproveOpen}
        title="Phê duyệt điểm chuẩn?"
        message={`Xác nhận phê duyệt điểm chuẩn đợt ${selectedDot} (${maLanChay}) và chuyển sang bước xác thực lần hai.`}
        onCancel={() => setConfirmApproveOpen(false)}
        onConfirm={() => {
          setConfirmApproveOpen(false);
          setPendingStepUpAction({
            summary: `Phê duyệt điểm chuẩn đợt ${selectedDot} (${maLanChay})`,
            run: async () => {
              await onApproveCutoffPlan(
                selectedDot,
                currentCutoffsMap,
                bqpNumberInput || '186/QĐ-BQP'
              );
            },
          });
        }}
      />

      <ConfirmDialog
        open={confirmPublishOpen}
        title="Công bố và khóa dữ liệu điểm chuẩn?"
        message="Sau khi xác nhận lần hai, dữ liệu điểm chuẩn đợt này sẽ bị khóa và công bố ra cổng tra cứu."
        onCancel={() => setConfirmPublishOpen(false)}
        onConfirm={async () => {
          setConfirmPublishOpen(false);
          setConfirmError(null);
          const res = await onConfirmPublishStep(selectedDot, {
            username: secondUsername,
            password: secondPassword,
          });
          if (!res.ok && res.error) setConfirmError(res.error);
          else setSecondPassword('');
        }}
      />

      <ConfirmDialog
        open={confirmSuppOpen}
        title={`Tạo đề xuất gọi bổ sung (${selectedDuBiIds.length} thí sinh)?`}
        message={supplementalReason}
        onCancel={() => setConfirmSuppOpen(false)}
        onConfirm={async () => {
          setConfirmSuppOpen(false);
          const ok = await onCreateSupplementalCall(
            selectedDot,
            selectedDuBiIds,
            supplementalReason
          );
          if (ok) setSelectedDuBiIds([]);
        }}
      />

      {pendingStepUpAction && (
        <StepUpAuthModal
          open={true}
          actionType="DUYET_DIEM_CHUAN"
          actionTitle="Xác thực phê duyệt điểm chuẩn"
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

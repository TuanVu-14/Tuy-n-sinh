import React, { useMemo, useRef, useState } from 'react';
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
import {
  EmptyTableRow,
  PageHeader,
  StatusChip,
  TabBar,
  UI,
} from '../ui/AdminUi';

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

type XetTuyenTab = 'DIEM_CHUAN' | 'NHAP_DIEM' | 'PHE_DUYET';
type DiscrepancyTab = 'MATCHED' | 'L1' | 'L2' | 'L3' | 'L4';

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
  const [activeTab, setActiveTab] = useState<XetTuyenTab>('DIEM_CHUAN');
  const [selectedDot, setSelectedDot] = useState(db.DOTTS[0]?.MaDot ?? 'DOT2026');
  const [filterNganh, setFilterNganh] = useState(db.NGANH[0]?.MaNganh ?? 'CNTT');
  const [filterVung, setFilterVung] = useState<VungTuyenSinh>('MienBac');
  const [filterGioiTinh, setFilterGioiTinh] = useState<GioiTinh>('Nam');

  const [overrides, setOverrides] = useState<Record<string, number>>({});
  const [tieuChiPhuOrder, setTieuChiPhuOrder] = useState<TieBreakerCriterionKey[]>(
    DEFAULT_TIEU_CHI_PHU_ORDER
  );
  const [runCounter, setRunCounter] = useState<number>(1);
  const [selectedSlot, setSelectedSlot] = useState<1 | 2 | 3>(1);

  // Import state
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [importFileName, setImportFileName] = useState('');
  const [parsedImport, setParsedImport] = useState<ParsedImportResult | null>(null);
  const [reconciliation, setReconciliation] = useState<FourWayReconciliationResult | null>(null);
  const [discrepancyTab, setDiscrepancyTab] = useState<DiscrepancyTab>('MATCHED');
  const [isApplyingImport, setIsApplyingImport] = useState(false);

  // Approval state
  const [proposalNoInput, setProposalNoInput] = useState('142/TTr-HĐTS');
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

  const maLanChay = useMemo(() => generateRunId(selectedDot, runCounter), [selectedDot, runCounter]);

  const allSimRows = useMemo(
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
      exact ??
      db.CHITIEU.find((c) => c.MaDot === selectedDot) ?? {
        MaDot: selectedDot,
        MaNganh: filterNganh,
        MaVung: filterVung,
        GioiTinh: filterGioiTinh,
        SoChiTieu: 0,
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

  const handleTriggerApprove = () => {
    if (!permissions.canApproveCutoff || isLocked) return;
    setPendingStepUpAction({
      summary: `Phê duyệt điểm chuẩn đợt ${selectedDot} (${maLanChay})`,
      run: async (verification) => {
        await onApproveCutoffPlan(
          selectedDot,
          currentCutoffsMap,
          `PA ${selectedSlot} (${maLanChay})`,
          selectedSlot,
          verification
        );
      },
    });
  };

  // Import handlers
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

  const handleUploadImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      setImportFileName(file.name);
      const parsed = await parseAndVerifyScoreImportFile(text, file.name);
      setParsedImport(parsed);
      if (parsed.ok) {
        setReconciliation(reconcileScoreAndWishlistImport(db, selectedDot, parsed.records));
      } else {
        setReconciliation(null);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  // Determine exact index where red cutoff threshold line sits (first non-admitted candidate)
  const cutoffBreakIndex = useMemo(() => {
    const idx = catResult.candidates.findIndex((c) => c.projectedStatus !== 'TRUNG_TUYEN');
    return idx;
  }, [catResult.candidates]);

  return (
    <div>
      <PageHeader
        title="Xét tuyển"
        cnCode={
          activeTab === 'DIEM_CHUAN'
            ? 'CN3.4'
            : activeTab === 'NHAP_DIEM'
              ? 'CN3.1–3.3'
              : 'CN3.5'
        }
        actions={
          <>
            {isLocked && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[6px] bg-[#FEF2F2] text-[#B91C1C] text-[12px] font-semibold">
                <Lock className="w-3.5 h-3.5" />
                <span>Đã khóa</span>
              </span>
            )}
            {permissions.canApproveCutoff && !isLocked && (
              <button
                type="button"
                onClick={handleTriggerApprove}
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
        onChange={setActiveTab}
        tabs={[
          { key: 'DIEM_CHUAN', label: 'Điểm chuẩn' },
          { key: 'NHAP_DIEM', label: 'Nhập điểm' },
          { key: 'PHE_DUYET', label: 'Phê duyệt' },
        ]}
      />

      {/* ================================================================ */}
      {/* TAB 1: ĐIỂM CHUẨN (SCREEN 5)                                     */}
      {/* ================================================================ */}
      {activeTab === 'DIEM_CHUAN' && (
        <div className="space-y-4">
          {/* Single-Row Filter: Ngành · Vùng · Giới tính (+ Đợt) */}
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
              <option value="MienBac">{LABELS_VUNG.MienBac}</option>
              <option value="MienNam">{LABELS_VUNG.MienNam}</option>
            </select>

            <select
              aria-label="Giới tính"
              value={filterGioiTinh}
              onChange={(e) => setFilterGioiTinh(e.target.value as GioiTinh)}
              className={UI.select}
            >
              <option value="Nam">{LABELS_GIOITINH.Nam}</option>
              <option value="Nu">{LABELS_GIOITINH.Nu}</option>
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

            <div className="ml-auto flex items-center gap-3 text-[13px] font-mono text-[#4B5563]">
              <span>Chỉ tiêu: <strong className="text-[#1F2937]">{activeChiTieu.SoChiTieu}</strong></span>
              <span>Trúng tuyển: <strong className="text-[#1F3D2B]">{catResult.trungTuyen.length}</strong></span>
              <span>Dự bị: <strong className="text-[#6B21A8]">{catResult.duBi.length}</strong></span>
            </div>
          </div>

          {/* Left: Ranked Candidates with Red Cutoff Line | Right: Cutoff Card + 3 Plans */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
            {/* LEFT: Candidate Ranking Table */}
            <div className={`${UI.tableWrap} xl:col-span-7`}>
              <div className="overflow-x-auto max-h-[560px]">
                <table className="w-full text-[13px] border-collapse">
                  <thead>
                    <tr className={UI.tableHeadRow}>
                      <th className="py-2.5 px-3 whitespace-nowrap">#</th>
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
                                    <span className="font-mono">
                                      {catResult.DiemChuanApDung.toFixed(2)}
                                    </span>
                                  </div>
                                </td>
                              </tr>
                            )}
                            <tr className={UI.tableRow}>
                              <td className="py-2 px-3 font-mono text-[#6B7280]">{idx + 1}</td>
                              <td className="py-2 px-3 font-mono font-medium text-[#1F3D2B] whitespace-nowrap">
                                {cand.MaHS}
                              </td>
                              <td className="py-2 px-3 text-[#1F2937] max-w-[170px] truncate">
                                {scoreOnlyMode ? cand.ToHop : cand.HoTen}
                              </td>
                              <td className="py-2 px-3 text-right font-mono text-[#4B5563]">
                                {cand.diemToan.toFixed(2)}
                              </td>
                              <td className="py-2 px-3 text-right font-mono text-[#4B5563]">
                                {cand.thuTuNV}
                              </td>
                              <td className="py-2 px-3 text-right font-mono font-bold text-[#1F2937]">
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

            {/* RIGHT: Điểm chuẩn Card + 3 Plans Side by Side */}
            <div className="xl:col-span-5 space-y-4">
              {/* Cutoff Control Card */}
              <section className={`${UI.card} p-4 space-y-4`}>
                <div className="flex items-center justify-between">
                  <h2 className="text-[15px] font-semibold text-[#1F2937]">Điểm chuẩn</h2>
                  <span className="font-mono text-[12px] text-[#6B7280]">{maLanChay}</span>
                </div>

                <div className="flex items-end gap-2.5">
                  <div className="flex-1">
                    <label
                      htmlFor="cutoff-score-input"
                      className="block text-[13px] font-medium text-[#374151] mb-1"
                    >
                      Mức điểm *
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
                      className={`${UI.input} w-full h-9 font-mono text-[16px] font-bold text-[#1F3D2B]`}
                    />
                  </div>
                  <button
                    type="button"
                    disabled={!permissions.canRunCutoffSimulation || isLocked}
                    onClick={handleAutoComputeCutoff}
                    className={`${UI.btnSecondary} h-9`}
                  >
                    <Calculator className="w-3.5 h-3.5" />
                    <span>Tính điểm chuẩn</span>
                  </button>
                </div>

                {catResult.CanHDTS && (
                  <div className="px-3 py-2 rounded-[6px] bg-[#FEF9C3] text-[#854D0E] text-[12px] font-medium">
                    Đồng điểm tại ngưỡng ({catResult.soBangDiemNguong} HS) — Cần HĐTS quyết định
                  </div>
                )}

                {/* Tie-breaker Order */}
                <div className="space-y-1.5 pt-2 border-t border-[#F3F4F6]">
                  <div className="text-[12px] font-medium text-[#6B7280]">Thứ tự tiêu chí phụ</div>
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

                {/* Save Plan & Lãnh đạo Approve */}
                <div className="pt-3 border-t border-[#E5E7EB] flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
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
                        void onSaveCutoffPlan(selectedSlot, selectedDot, currentCutoffsMap)
                      }
                      className={UI.btnSecondary}
                    >
                      Lưu
                    </button>
                  </div>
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
                        <div className="mt-1.5 font-mono text-[18px] font-bold text-[#1F3D2B]">
                          {typeof score === 'number' ? score.toFixed(2) : '—'}
                        </div>
                        <div className="text-[11px] text-[#6B7280] mt-0.5 truncate">
                          {plan ? plan.createdAt : 'Chưa lưu'}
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
                                plan.cutoffs,
                                `PA ${slot}`,
                                maLanChay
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
        </div>
      )}

      {/* ================================================================ */}
      {/* TAB 2: NHẬP ĐIỂM & ĐỐI CHIẾU (CN3.1–3.3)                         */}
      {/* ================================================================ */}
      {activeTab === 'NHAP_DIEM' && (
        <div className="space-y-4">
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,.csv"
            onChange={handleUploadImportFile}
            className="hidden"
          />
          <div className={UI.filterBar}>
            <button
              type="button"
              onClick={() => void handleLoadSampleImport('JSON', false)}
              className={UI.btnSecondary}
            >
              <Download className="w-3.5 h-3.5" />
              <span>Mẫu JSON</span>
            </button>
            <button
              type="button"
              onClick={() => void handleLoadSampleImport('CSV', false)}
              className={UI.btnSecondary}
            >
              <Download className="w-3.5 h-3.5" />
              <span>Mẫu CSV</span>
            </button>
            <button
              type="button"
              onClick={() => void handleLoadSampleImport('JSON', true)}
              className={UI.btnDanger}
            >
              <span>Mẫu lỗi hash</span>
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className={UI.btnSecondary}
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Tải tệp</span>
            </button>

            {parsedImport && (
              <span
                className={`px-2 py-0.5 rounded-[4px] text-[12px] font-semibold ${
                  parsedImport.ok && parsedImport.checksumValid
                    ? 'bg-[#DCFCE7] text-[#166534]'
                    : 'bg-[#FEE2E2] text-[#B91C1C]'
                }`}
              >
                {parsedImport.ok && parsedImport.checksumValid
                  ? `Hợp lệ (${parsedImport.records.length})`
                  : 'Sai tổng kiểm tra'}
              </span>
            )}

            <button
              type="button"
              disabled={
                !permissions.canRunCutoffSimulation ||
                isLocked ||
                !parsedImport?.ok ||
                !parsedImport.checksumValid ||
                !reconciliation ||
                reconciliation.matchedValid.length === 0 ||
                isApplyingImport
              }
              onClick={async () => {
                if (!parsedImport?.ok || !reconciliation) return;
                setIsApplyingImport(true);
                await onApplyScoreImport(
                  selectedDot,
                  reconciliation.matchedValid,
                  importFileName || 'diem_bo_gd.json',
                  parsedImport.computedChecksum
                );
                setIsApplyingImport(false);
              }}
              className={`${UI.btnPrimary} ml-auto`}
            >
              <span>{isApplyingImport ? 'Đang lưu...' : 'Lưu điểm'}</span>
            </button>
          </div>

          {reconciliation ? (
            <>
              <TabBar<DiscrepancyTab>
                activeKey={discrepancyTab}
                onChange={setDiscrepancyTab}
                tabs={[
                  { key: 'MATCHED', label: 'Hợp lệ', count: reconciliation.matchedValid.length },
                  { key: 'L1', label: 'Thiếu tệp', count: reconciliation.list1_MissingInImport.length },
                  { key: 'L2', label: 'Thiếu sơ tuyển', count: reconciliation.list2_MissingInPreliminary.length },
                  { key: 'L3', label: 'Lệch ngành/TH', count: reconciliation.list3_MajorOrComboMismatch.length },
                  { key: 'L4', label: 'Bất thường', count: reconciliation.list4_ProfileOrScoreAnomaly.length },
                ]}
              />

              <div className={UI.tableWrap}>
                <div className="overflow-x-auto">
                  {discrepancyTab === 'MATCHED' ? (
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
                        {reconciliation.matchedValid.length === 0 ? (
                          <EmptyTableRow colSpan={6} />
                        ) : (
                          reconciliation.matchedValid.map((item) => (
                            <tr key={item.row.MaHS} className={UI.tableRow}>
                              <td className="py-2 px-3 font-mono font-medium text-[#1F3D2B]">
                                {item.row.MaHS}
                              </td>
                              <td className="py-2 px-3 font-mono text-[12px]">
                                {item.row.MaNganh} ({item.row.MaToHop})
                              </td>
                              <td className="py-2 px-3 text-right font-mono">
                                {item.diemToHop.toFixed(2)}
                              </td>
                              <td className="py-2 px-3 text-right font-mono">
                                {item.diemUuTienQuyDoi.toFixed(2)}
                              </td>
                              <td className="py-2 px-3 font-mono text-[12px] text-[#4B5563]">
                                {item.formulaBranch}
                              </td>
                              <td className="py-2 px-3 text-right font-mono font-bold text-[#1F3D2B]">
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
                          <th className="py-2.5 px-3">Mã HS / SBD</th>
                          <th className="py-2.5 px-3">Chi tiết lệch</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(discrepancyTab === 'L1'
                          ? reconciliation.list1_MissingInImport
                          : discrepancyTab === 'L2'
                            ? reconciliation.list2_MissingInPreliminary
                            : discrepancyTab === 'L3'
                              ? reconciliation.list3_MajorOrComboMismatch
                              : reconciliation.list4_ProfileOrScoreAnomaly
                        ).map((item, idx) => (
                          <tr key={`${item.MaHS}-${idx}`} className={UI.tableRow}>
                            <td className="py-2 px-3 font-mono font-medium text-[#1F3D2B] whitespace-nowrap">
                              {item.MaHS}
                            </td>
                            <td className="py-2 px-3 text-[#4B5563]">
                              {item.MaNganh} ({item.MaToHop}) — {item.chiTietLech}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              </div>
            </>
          ) : (
            <div className={`${UI.card} py-10 text-center text-[14px] text-[#6B7280]`}>
              Chưa có dữ liệu
            </div>
          )}
        </div>
      )}

      {/* ================================================================ */}
      {/* TAB 3: PHÊ DUYỆT & CÔNG BỐ (CN3.5)                               */}
      {/* ================================================================ */}
      {activeTab === 'PHE_DUYET' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Step 1 & 2 */}
          <section className={`${UI.card} p-4 space-y-3`}>
            <div className="flex items-center justify-between">
              <h2 className="text-[15px] font-semibold text-[#1F2937]">1. Đề nghị phê duyệt</h2>
              {workflow.proposalPrintedAt && (
                <span className="text-[12px] font-medium text-[#166534]">Đã in</span>
              )}
            </div>
            <div className="text-[13px] text-[#4B5563]">
              Phương án chọn:{' '}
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

          {/* Step 3 */}
          <section className={`${UI.card} p-4 space-y-3`}>
            <div className="flex items-center justify-between">
              <h2 className="text-[15px] font-semibold text-[#1F2937]">2. Quyết định BQP</h2>
              {workflow.bqpDecisionNumber && (
                <span className="font-mono text-[12px] font-semibold text-[#166534]">
                  {workflow.bqpDecisionNumber}
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={bqpNumberInput}
                onChange={(e) => setBqpNumberInput(e.target.value)}
                placeholder="Số quyết định *"
                disabled={isLocked}
                className={`${UI.input} flex-1 font-mono`}
              />
              <input
                type="date"
                value={bqpDateInput}
                onChange={(e) => setBqpDateInput(e.target.value)}
                disabled={isLocked}
                className={`${UI.input} font-mono`}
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

          {/* Step 4: Dual Approval & Lock */}
          <section className={`${UI.card} p-4 space-y-3 lg:col-span-2`}>
            <div className="flex items-center justify-between">
              <h2 className="text-[15px] font-semibold text-[#1F2937]">
                3. Công bố &amp; Khóa dữ liệu
              </h2>
              {isLocked && (
                <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#166534]">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Đã công bố</span>
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-[13px]">
              <div className="p-3 bg-[#F9FAFB] border border-[#E5E7EB] rounded-[6px]">
                <div className="text-[#6B7280] text-[12px]">Xác nhận 1</div>
                <div className="font-medium text-[#1F2937] mt-0.5">
                  {workflow.publishConfirm1
                    ? `${workflow.publishConfirm1.HoTen} (${workflow.publishConfirm1.ThoiGian})`
                    : 'Chưa xác nhận'}
                </div>
              </div>
              <div className="p-3 bg-[#F9FAFB] border border-[#E5E7EB] rounded-[6px]">
                <div className="text-[#6B7280] text-[12px]">Xác nhận 2</div>
                <div className="font-medium text-[#1F2937] mt-0.5">
                  {workflow.publishConfirm2
                    ? `${workflow.publishConfirm2.HoTen} (${workflow.publishConfirm2.ThoiGian})`
                    : 'Chưa xác nhận'}
                </div>
              </div>
            </div>

            {confirmError && (
              <div className="text-[13px] text-[#B91C1C] font-medium">{confirmError}</div>
            )}

            {!isLocked && workflow.bqpDecisionNumber && (
              <div className="flex flex-wrap items-center gap-2 pt-2">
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
                      className={UI.select}
                    >
                      {db.NGUOIDUNG.filter(
                        (u) => u.MaND !== workflow.publishConfirm1?.MaND
                      ).map((u) => (
                        <option key={u.MaND} value={u.TenDangNhap}>
                          {u.TenDangNhap} — {u.HoTen}
                        </option>
                      ))}
                    </select>
                    <input
                      type="password"
                      value={secondPassword}
                      onChange={(e) => setSecondPassword(e.target.value)}
                      placeholder="Mật khẩu *"
                      className={`${UI.input} w-44`}
                    />
                    <button
                      type="button"
                      onClick={async () => {
                        setConfirmError(null);
                        const res = await onConfirmPublishStep(selectedDot, {
                          username: secondUsername,
                          password: secondPassword,
                        });
                        if (!res.ok && res.error) {
                          setConfirmError(res.error);
                        } else {
                          setSecondPassword('');
                        }
                      }}
                      className={UI.btnPrimary}
                    >
                      Xác nhận 2 &amp; Công bố
                    </button>
                  </>
                )}
              </div>
            )}
          </section>
        </div>
      )}

      {/* Printable BQP Proposal Modal */}
      {showProposalModal && (
        <div className="fixed inset-0 z-50 bg-[#111827]/45 flex items-center justify-center p-4">
          <div className="bg-white rounded-[6px] max-w-3xl w-full max-h-[90vh] flex flex-col overflow-hidden border border-[#E5E7EB]">
            <div className="px-4 py-3 border-b border-[#E5E7EB] flex items-center justify-between no-print">
              <span className="font-semibold text-[15px]">Văn bản đề nghị duyệt điểm chuẩn</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className={UI.btnPrimary}
                >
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
                    <div className="italic">Hà Nội, ngày {systemDate}</div>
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
                      <th className="border border-black p-1.5">Chỉ tiêu</th>
                      <th className="border border-black p-1.5">Điểm chuẩn</th>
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
                        <td className="border border-black p-1.5 text-center">{r.SoChiTieu}</td>
                        <td className="border border-black p-1.5 text-center font-bold">
                          {r.DiemChuanDeXuat.toFixed(2)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <div className="flex justify-end pt-6">
                  <div className="text-center text-[13px] w-60">
                    <div className="font-bold">CHỦ TỊCH HỘI ĐỒNG TUYỂN SINH</div>
                    <div className="italic">(Ký, ghi rõ họ tên và đóng dấu)</div>
                    <div className="pt-12 font-bold">{currentUser.HoTen}</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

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

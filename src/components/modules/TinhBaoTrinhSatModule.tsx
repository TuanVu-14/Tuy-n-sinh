import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  FileCheck2,
  FileText,
  Lock,
  Play,
  Plus,
  Radar,
  ShieldAlert,
  Unlock,
} from 'lucide-react';
import type {
  BANTIN_TB,
  DatabaseState,
  DAUHIEU_NGHIVAN,
  KETQUA_TS,
  MucDoCanhBao,
  NGUOIDUNG,
  NHIEMVU_TS,
} from '../../types/schema';
import {
  LABELS_KET_LUAN_TS,
  LABELS_LOAI_DAU_HIEU,
  LABELS_MUC_DO_CANH_BAO,
  LABELS_NHOM_QUYEN,
} from '../../types/schema';
import { decryptAesGcm } from '../../utils/crypto';
import {
  ISR_DISCLAIMER_TEXT,
  RECON_PROPOSAL_THRESHOLD,
  computeRuleFeedbackStats,
} from '../../utils/isrEngine';
import {
  canApproveIsrRuleWeight,
  canAssignIsrTask,
  canViewIsrTechnicalTasksOnly,
  toRoleCode,
} from '../../utils/rbac';
import {
  AlertDot,
  DetailDrawer,
  EmptyTableRow,
  PageHeader,
  TabBar,
  UI,
  formatDateVN,
} from '../ui/AdminUi';

export interface TinhBaoTrinhSatModuleProps {
  db: DatabaseState;
  currentUser: NGUOIDUNG;
  systemDate: string;
  onAddTinBao: (input: {
    maNguon: number;
    noiDung: string;
    mucDo: MucDoCanhBao;
    maHS?: string;
    maDV?: string;
  }) => Promise<boolean>;
  onRunIntelligenceRules: () => Promise<{
    addedCount: number;
    flaggedCount: number;
    proposedReconCount: number;
  }>;
  onUpdateQuyTac: (
    maQT: string,
    patch: { HieuLuc?: 0 | 1; TrongSo?: number }
  ) => Promise<boolean>;
  onCreateWeeklyBanTin: (
    maDot: string,
    options?: { kyBaoCao?: string; doMat?: BANTIN_TB['DoMat']; customText?: string }
  ) => Promise<{ ok: boolean; error?: string; record?: BANTIN_TB }>;
  onApproveBanTin: (maBT: number) => Promise<{ ok: boolean; error?: string }>;
  onAssignReconTask: (input: {
    loaiNV: NHIEMVU_TS['LoaiNV'];
    maHS?: string;
    mucTieu: string;
    nguoiThucHien: number;
    hanHoanThanh: string;
    ghiChu?: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  onRecordReconResult: (input: {
    maNVTS: number;
    phuongPhap: string;
    ketLuan: KETQUA_TS['KetLuan'];
    chiTietPlain: string;
    tepMinhChung?: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  onLogAuditView: (tenBang: string, maBanGhi: string, detail?: string) => Promise<void>;
}

type MainSection = 'I' | 'R';
type IntelSubTab = 'TIN_BAO' | 'DAU_HIEU' | 'BAN_TIN';
type ReconSubTab = 'NHIEM_VU' | 'KET_QUA';

function addDaysIsoLocal(isoDate: string, days: number): string {
  const base = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(base.getTime())) return isoDate;
  base.setUTCDate(base.getUTCDate() + days);
  return base.toISOString().slice(0, 10);
}

export function TinhBaoTrinhSatModule({
  db,
  currentUser,
  systemDate,
  onAddTinBao,
  onRunIntelligenceRules,
  onUpdateQuyTac,
  onCreateWeeklyBanTin,
  onApproveBanTin,
  onAssignReconTask,
  onRecordReconResult,
  onLogAuditView,
}: TinhBaoTrinhSatModuleProps) {
  const isTechOnly = canViewIsrTechnicalTasksOnly(currentUser.MaNhom);
  const canAssign = canAssignIsrTask(currentUser.MaNhom);
  const canEditWeight = canApproveIsrRuleWeight(currentUser.MaNhom);

  const [mainSection, setMainSection] = useState<MainSection>(isTechOnly ? 'R' : 'I');
  const [intelTab, setIntelTab] = useState<IntelSubTab>('DAU_HIEU');
  const [reconTab, setReconTab] = useState<ReconSubTab>('NHIEM_VU');

  // Tin báo state
  const [tbMaNguon, setTbMaNguon] = useState<number>(db.NGUONTIN[0]?.MaNguon ?? 1);
  const [tbMucDo, setTbMucDo] = useState<MucDoCanhBao>(2);
  const [tbMaHS, setTbMaHS] = useState<string>('');
  const [tbMaDV, setTbMaDV] = useState<string>('');
  const [tbNoiDung, setTbNoiDung] = useState<string>('');
  const [tbBusy, setTbBusy] = useState(false);
  const [decryptedTinMap, setDecryptedTinMap] = useState<Record<number, string>>({});

  // Dấu hiệu & Quy tắc state
  const [runningRules, setRunningRules] = useState(false);
  const [editingWeights, setEditingWeights] = useState<Record<string, string>>({});
  const [viewedDauHieu, setViewedDauHieu] = useState<DAUHIEU_NGHIVAN | null>(null);
  const [filterDhStatus, setFilterDhStatus] = useState<string>('ALL');

  // Bản tin state
  const [btDot, setBtDot] = useState<string>(db.DOTTS[0]?.MaDot ?? 'DOT2026');
  const [btKy, setBtKy] = useState<string>(`Tuần ${systemDate}`);
  const [btDoMat, setBtDoMat] = useState<BANTIN_TB['DoMat']>('MAT');
  const [btNote, setBtNote] = useState<string>('');
  const [btBusy, setBtBusy] = useState(false);
  const [viewedBanTin, setViewedBanTin] = useState<BANTIN_TB | null>(null);

  // Nhiệm vụ trinh sát state
  const [nvLoai, setNvLoai] = useState<NHIEMVU_TS['LoaiNV']>('HO_SO');
  const [nvMaHS, setNvMaHS] = useState<string>('');
  const [nvMucTieu, setNvMucTieu] = useState<string>('');
  const [nvNguoiTH, setNvNguoiTH] = useState<number>(
    db.NGUOIDUNG.find((u) => toRoleCode(u.MaNhom) === 'BAN_THAM_TRA')?.MaND ?? 7
  );
  const [nvHan, setNvHan] = useState<string>(() => addDaysIsoLocal(systemDate, 5));
  const [nvYeuCau, setNvYeuCau] = useState<string>('');
  const [nvBusy, setNvBusy] = useState(false);

  // Kết quả trinh sát state
  const [kqMaNVTS, setKqMaNVTS] = useState<number>(0);
  const [kqPhuongPhap, setKqPhuongPhap] = useState<string>('Xác minh chéo hồ sơ gốc & đơn vị sơ tuyển');
  const [kqKetLuan, setKqKetLuan] = useState<KETQUA_TS['KetLuan']>('CHUA_RO');
  const [kqChiTiet, setKqChiTiet] = useState<string>('');
  const [kqTep, setKqTep] = useState<string>('');
  const [kqBusy, setKqBusy] = useState(false);
  const [decryptedKqMap, setDecryptedKqMap] = useState<Record<number, string>>({});

  const userMap = useMemo(
    () => new Map(db.NGUOIDUNG.map((u) => [u.MaND, u])),
    [db.NGUOIDUNG]
  );
  const nguonMap = useMemo(
    () => new Map(db.NGUONTIN.map((n) => [n.MaNguon, n])),
    [db.NGUONTIN]
  );
  const ruleMap = useMemo(
    () => new Map(db.QUYTAC_DAUHIEU.map((q) => [q.MaQT, q])),
    [db.QUYTAC_DAUHIEU]
  );
  const tsMap = useMemo(
    () => new Map(db.THISINH_CB.map((t) => [t.MaTS, t])),
    [db.THISINH_CB]
  );
  const hosoMap = useMemo(
    () => new Map(db.HOSO.map((h) => [h.MaHS, h])),
    [db.HOSO]
  );

  // Nhiệm vụ hiển thị theo quyền: QUAN_TRI chỉ thấy KY_THUAT
  const visibleTasks = useMemo(() => {
    const base = isTechOnly
      ? db.NHIEMVU_TS.filter((t) => t.LoaiNV === 'KY_THUAT')
      : db.NHIEMVU_TS;
    return [...base].sort((a, b) => b.MaNVTS - a.MaNVTS);
  }, [db.NHIEMVU_TS, isTechOnly]);

  const visibleTaskIds = useMemo(
    () => new Set(visibleTasks.map((t) => t.MaNVTS)),
    [visibleTasks]
  );

  const visibleResults = useMemo(() => {
    return db.KETQUA_TS.filter((k) => visibleTaskIds.has(k.MaNVTS)).sort(
      (a, b) => b.MaKQ - a.MaKQ
    );
  }, [db.KETQUA_TS, visibleTaskIds]);

  const openTasksForResult = useMemo(
    () =>
      visibleTasks.filter(
        (t) => t.TrangThai !== 'XONG' && t.NguoiGiao !== currentUser.MaND
      ),
    [visibleTasks, currentUser.MaND]
  );

  const reconCandidates = useMemo(
    () =>
      db.HOSO.filter((h) => (h.DiemRuiRo ?? 0) >= RECON_PROPOSAL_THRESHOLD).sort(
        (a, b) => (b.DiemRuiRo ?? 0) - (a.DiemRuiRo ?? 0)
      ),
    [db.HOSO]
  );

  const filteredDauHieu = useMemo(() => {
    const list =
      filterDhStatus === 'ALL'
        ? db.DAUHIEU_NGHIVAN
        : db.DAUHIEU_NGHIVAN.filter((d) => d.TrangThai === filterDhStatus);
    return [...list].sort((a, b) => b.MaDH - a.MaDH);
  }, [db.DAUHIEU_NGHIVAN, filterDhStatus]);

  const ruleFeedbackStats = useMemo(() => computeRuleFeedbackStats(db), [db]);

  const assignableUsers = useMemo(() => {
    return db.NGUOIDUNG.filter((u) => {
      if (u.MaND === currentUser.MaND || u.TrangThai !== 1) return false;
      const code = toRoleCode(u.MaNhom);
      if (nvLoai === 'KY_THUAT') {
        return code === 'QUAN_TRI' || code === 'BAN_THAM_TRA';
      }
      return code === 'BAN_THAM_TRA' || code === 'BAN_TIEP_NHAN' || code === 'TO_TIEP_NHAN';
    });
  }, [db.NGUOIDUNG, currentUser.MaND, nvLoai]);

  const handleDecryptTin = async (maTin: number, cipher: string) => {
    const plain = await decryptAesGcm(cipher);
    setDecryptedTinMap((prev) => ({ ...prev, [maTin]: plain }));
    await onLogAuditView('TINBAO', String(maTin), 'Giải mã xem nội dung tin báo');
  };

  const handleDecryptKq = async (maKQ: number, cipher: string) => {
    const plain = await decryptAesGcm(cipher);
    setDecryptedKqMap((prev) => ({ ...prev, [maKQ]: plain }));
    await onLogAuditView('KETQUA_TS', String(maKQ), 'Giải mã xem chi tiết kết quả trinh sát');
  };

  const handleOpenDauHieu = async (dh: DAUHIEU_NGHIVAN) => {
    setViewedDauHieu(dh);
    await onLogAuditView(
      'DAUHIEU_NGHIVAN',
      String(dh.MaDH),
      `Xem dấu hiệu #${dh.MaDH} (${dh.MaQT ?? ''})`
    );
  };

  const handleOpenBanTin = async (bt: BANTIN_TB) => {
    setViewedBanTin(bt);
    await onLogAuditView(
      'BANTIN_TB',
      String(bt.MaBT),
      `Xem bản tin ${bt.KyBaoCao} (${bt.DoMat})`
    );
  };

  const handleSubmitTinBao = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tbNoiDung.trim()) return;
    setTbBusy(true);
    const ok = await onAddTinBao({
      maNguon: tbMaNguon,
      noiDung: tbNoiDung.trim(),
      mucDo: tbMucDo,
      maHS: tbMaHS.trim() || undefined,
      maDV: tbMaDV.trim() || undefined,
    });
    setTbBusy(false);
    if (ok) {
      setTbNoiDung('');
      setTbMaHS('');
      setTbMaDV('');
    }
  };

  const handleCreateBanTin = async (e: React.FormEvent) => {
    e.preventDefault();
    setBtBusy(true);
    const res = await onCreateWeeklyBanTin(btDot, {
      kyBaoCao: btKy.trim() || `Tuần ${systemDate}`,
      doMat: btDoMat,
      customText: btNote.trim() || undefined,
    });
    setBtBusy(false);
    if (res.ok) {
      setBtNote('');
    }
  };

  const handleAssignTask = async (e: React.FormEvent) => {
    e.preventDefault();
    setNvBusy(true);
    const res = await onAssignReconTask({
      loaiNV: nvLoai,
      maHS: nvLoai === 'HO_SO' ? nvMaHS.trim() : undefined,
      mucTieu:
        nvLoai === 'HO_SO'
          ? `Trinh sát xác minh hồ sơ ${nvMaHS.trim()}`
          : nvMucTieu.trim(),
      nguoiThucHien: nvNguoiTH,
      hanHoanThanh: nvHan,
      ghiChu: nvYeuCau.trim() || undefined,
    });
    setNvBusy(false);
    if (res.ok) {
      setNvMaHS('');
      setNvMucTieu('');
      setNvYeuCau('');
    }
  };

  const handleSubmitReconResult = async (e: React.FormEvent) => {
    e.preventDefault();
    const chosenId = kqMaNVTS || openTasksForResult[0]?.MaNVTS || 0;
    if (!chosenId || !kqChiTiet.trim()) return;
    setKqBusy(true);
    const res = await onRecordReconResult({
      maNVTS: chosenId,
      phuongPhap: kqPhuongPhap.trim() || 'Xác minh thực tế',
      ketLuan: kqKetLuan,
      chiTietPlain: kqChiTiet.trim(),
      tepMinhChung: kqTep.trim() || undefined,
    });
    setKqBusy(false);
    if (res.ok) {
      setKqChiTiet('');
      setKqTep('');
      setKqMaNVTS(0);
    }
  };

  const handleQuickAssignFromProposal = (maHS: string) => {
    setMainSection('R');
    setReconTab('NHIEM_VU');
    setNvLoai('HO_SO');
    setNvMaHS(maHS);
    setNvYeuCau(`Xác minh chéo dấu hiệu rủi ro cao của hồ sơ ${maHS}`);
  };

  return (
    <div>
      <PageHeader
        title="Tình báo – Trinh sát"
        cnCode={mainSection === 'I' ? 'CN5.4' : 'CN5.6'}
        actions={
          !isTechOnly && (
            <div className="inline-flex rounded-[6px] border border-[#D1D5DB] bg-white p-0.5">
              <button
                type="button"
                onClick={() => setMainSection('I')}
                className={`h-8 px-3 rounded-[4px] text-[13px] font-medium cursor-pointer ${
                  mainSection === 'I'
                    ? 'bg-[#1F3D2B] text-white'
                    : 'text-[#374151] hover:bg-[#F3F4F6]'
                }`}
              >
                I – Tình báo
              </button>
              <button
                type="button"
                onClick={() => setMainSection('R')}
                className={`h-8 px-3 rounded-[4px] text-[13px] font-medium cursor-pointer ${
                  mainSection === 'R'
                    ? 'bg-[#1F3D2B] text-white'
                    : 'text-[#374151] hover:bg-[#F3F4F6]'
                }`}
              >
                R – Trinh sát
              </button>
            </div>
          )
        }
      />

      {/* Khuyến cáo bắt buộc theo Mục 5.10 */}
      <div
        role="note"
        className="mb-4 px-3.5 py-2.5 rounded-[6px] border border-[#F59E0B] bg-[#FFFBEB] text-[#78350F] text-[13px] flex items-center justify-between gap-3"
      >
        <div className="flex items-center gap-2 font-semibold">
          <ShieldAlert className="w-4 h-4 shrink-0 text-[#B45309]" />
          <span>{ISR_DISCLAIMER_TEXT}</span>
        </div>
        <span className="text-[12px] text-[#92400E] shrink-0">
          Mọi lượt xem dấu hiệu/bản tin đều ghi NHATKY (VIEW)
        </span>
      </div>

      {/* ================================================================== */}
      {/* CHẾ ĐỘ QUẢN TRỊ / CNTT: CHỈ NHIỆM VỤ KỸ THUẬT (KHÔNG PII)         */}
      {/* ================================================================== */}
      {isTechOnly && (
        <div className="mb-4 px-3.5 py-2 rounded-[6px] border border-[#CBD5E1] bg-[#F8FAFC] text-[#334155] text-[13px]">
          Phạm vi Quản trị / CNTT: Chỉ hiển thị nhiệm vụ trinh sát kỹ thuật (LoaiNV = KY_THUAT). Toàn bộ hồ sơ thí sinh, tin báo và dấu hiệu PII được tách biệt.
        </div>
      )}

      {/* ================================================================== */}
      {/* PHẦN I – TÌNH BÁO (3 TAB CON: TIN BÁO · DẤU HIỆU · BẢN TIN)       */}
      {/* ================================================================== */}
      {!isTechOnly && mainSection === 'I' && (
        <div>
          <TabBar<IntelSubTab>
            activeKey={intelTab}
            onChange={setIntelTab}
            tabs={[
              { key: 'TIN_BAO', label: 'Tin báo', count: db.TINBAO.length },
              { key: 'DAU_HIEU', label: 'Dấu hiệu', count: db.DAUHIEU_NGHIVAN.length },
              { key: 'BAN_TIN', label: 'Bản tin', count: db.BANTIN_TB.length },
            ]}
          />

          {/* I.1 — TIN BÁO (TINBAO + NGUONTIN) */}
          {intelTab === 'TIN_BAO' && (
            <div className="space-y-4">
              <form
                onSubmit={handleSubmitTinBao}
                className={`${UI.card} p-4 space-y-3`}
              >
                <div className="text-[14px] font-semibold text-[#1F2937] flex items-center gap-2">
                  <Lock className="w-4 h-4 text-[#1F3D2B]" />
                  <span>Tiếp nhận tin báo (mã hóa AES-256-GCM)</span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-[12px] font-medium text-[#374151] mb-1">
                      Nguồn tin (độ tin cậy A–E)
                    </label>
                    <select
                      value={tbMaNguon}
                      onChange={(e) => setTbMaNguon(Number(e.target.value))}
                      className={`${UI.select} w-full`}
                    >
                      {db.NGUONTIN.map((n) => (
                        <option key={n.MaNguon} value={n.MaNguon}>
                          [{n.DoTinCay}] {n.TenNguon}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[12px] font-medium text-[#374151] mb-1">
                      Mức độ
                    </label>
                    <select
                      value={tbMucDo}
                      onChange={(e) => setTbMucDo(Number(e.target.value) as MucDoCanhBao)}
                      className={`${UI.select} w-full`}
                    >
                      <option value={1}>{LABELS_MUC_DO_CANH_BAO[1]}</option>
                      <option value={2}>{LABELS_MUC_DO_CANH_BAO[2]}</option>
                      <option value={3}>{LABELS_MUC_DO_CANH_BAO[3]}</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[12px] font-medium text-[#374151] mb-1">
                      Gắn mã hồ sơ (tuỳ chọn)
                    </label>
                    <input
                      type="text"
                      value={tbMaHS}
                      onChange={(e) => setTbMaHS(e.target.value)}
                      placeholder="VD: HS26-0002"
                      className={`${UI.input} w-full font-mono`}
                    />
                  </div>
                  <div>
                    <label className="block text-[12px] font-medium text-[#374151] mb-1">
                      Gắn đơn vị sơ tuyển (tuỳ chọn)
                    </label>
                    <select
                      value={tbMaDV}
                      onChange={(e) => setTbMaDV(e.target.value)}
                      className={`${UI.select} w-full`}
                    >
                      <option value="">-- Không chọn --</option>
                      {db.DONVI_ST.map((d) => (
                        <option key={d.MaDV} value={d.MaDV}>
                          {d.MaDV} – {d.TenDV}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-[12px] font-medium text-[#374151] mb-1">
                    Nội dung tin báo (sẽ mã hóa AES-256-GCM trước khi lưu)
                  </label>
                  <textarea
                    rows={2}
                    value={tbNoiDung}
                    onChange={(e) => setTbNoiDung(e.target.value)}
                    placeholder="Nhập tóm tắt thông tin phản ánh, chứng cứ ban đầu..."
                    className="w-full px-3 py-2 text-[13px] bg-white border border-[#D1D5DB] rounded-[6px] text-[#1F2937]"
                  />
                </div>
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={tbBusy || !tbNoiDung.trim()}
                    className={UI.btnPrimary}
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{tbBusy ? 'Đang mã hóa...' : 'Lưu tin báo'}</span>
                  </button>
                </div>
              </form>

              <div className={UI.tableWrap}>
                <div className="px-4 py-2.5 border-b border-[#E5E7EB] text-[14px] font-semibold">
                  Danh sách tin báo ({db.TINBAO.length})
                </div>
                <table className="w-full text-[13px] border-collapse">
                  <thead>
                    <tr className={UI.tableHeadRow}>
                      <th className="py-2.5 px-3">Mã</th>
                      <th className="py-2.5 px-3">Nguồn (A–E)</th>
                      <th className="py-2.5 px-3">Đối tượng</th>
                      <th className="py-2.5 px-3">Mức</th>
                      <th className="py-2.5 px-3">Nội dung (AES-256-GCM)</th>
                      <th className="py-2.5 px-3 text-right">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody>
                    {db.TINBAO.length === 0 ? (
                      <EmptyTableRow colSpan={6} />
                    ) : (
                      db.TINBAO.map((tin) => {
                        const nguon = nguonMap.get(tin.MaNguon);
                        const decrypted = decryptedTinMap[tin.MaTin];
                        return (
                          <tr key={tin.MaTin} className={UI.tableRow}>
                            <td className="py-2 px-3 font-mono font-medium text-[#1F3D2B]">
                              TB#{tin.MaTin}
                            </td>
                            <td className="py-2 px-3">
                              <span className="inline-block px-1.5 py-0.5 rounded-[4px] bg-[#E8EFEA] text-[#1F3D2B] font-mono text-[11px] font-semibold mr-1.5">
                                {nguon?.DoTinCay ?? '?'}
                              </span>
                              <span>{nguon?.TenNguon ?? `Nguồn #${tin.MaNguon}`}</span>
                            </td>
                            <td className="py-2 px-3 font-mono text-[12px]">
                              {tin.MaHS ? <div>HS: {tin.MaHS}</div> : null}
                              {tin.MaDV ? <div className="text-[#4B5563]">ĐV: {tin.MaDV}</div> : null}
                              {!tin.MaHS && !tin.MaDV ? '—' : null}
                            </td>
                            <td className="py-2 px-3">
                              <AlertDot
                                level={tin.MucDo === 3 ? 'red' : tin.MucDo === 2 ? 'yellow' : 'green'}
                                label={`Mức ${tin.MucDo}`}
                              />
                            </td>
                            <td className="py-2 px-3 max-w-[360px]">
                              {decrypted ? (
                                <div className="text-[#1F2937] whitespace-pre-wrap break-words bg-[#F9FAFB] border border-[#E5E7EB] rounded-[4px] px-2.5 py-1.5 text-[12px]">
                                  {decrypted}
                                </div>
                              ) : (
                                <span className="font-mono text-[11px] text-[#6B7280] break-all">
                                  {tin.NoiDung_MaHoa.slice(0, 44)}...
                                </span>
                              )}
                            </td>
                            <td className="py-2 px-3 text-right">
                              <button
                                type="button"
                                onClick={() => handleDecryptTin(tin.MaTin, tin.NoiDung_MaHoa)}
                                className={UI.btnSecondary}
                              >
                                <Unlock className="w-3.5 h-3.5" />
                                <span>{decrypted ? 'Đã giải mã' : 'Giải mã'}</span>
                              </button>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* I.2 — DẤU HIỆU & QUY TẮC I01–I06 */}
          {intelTab === 'DAU_HIEU' && (
            <div className="space-y-4">
              {/* Thanh chạy quy tắc */}
              <div className={`${UI.card} p-3.5 flex flex-wrap items-center justify-between gap-3`}>
                <div className="text-[13px] text-[#374151]">
                  Đánh giá 6 quy tắc <span className="font-mono font-semibold">I01–I06</span> theo Ngày hệ thống{' '}
                  <span className="font-mono font-semibold">{formatDateVN(systemDate)}</span>. Công thức:{' '}
                  <span className="font-mono">DiemRuiRo = 1 - Π(1 - w_i)</span>. Không sử dụng dân tộc/giới tính/vùng miền; không tự đổi trạng thái hồ sơ.
                </div>
                <button
                  type="button"
                  disabled={runningRules}
                  onClick={async () => {
                    setRunningRules(true);
                    await onRunIntelligenceRules();
                    setRunningRules(false);
                  }}
                  className={UI.btnPrimary}
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>{runningRules ? 'Đang chạy...' : 'Chạy quy tắc'}</span>
                </button>
              </div>

              {/* Đề nghị trinh sát (DiemRuiRo >= 0.6) */}
              <div className={UI.tableWrap}>
                <div className="px-4 py-2.5 border-b border-[#E5E7EB] flex items-center justify-between">
                  <span className="text-[14px] font-semibold">
                    Danh sách đề nghị trinh sát (DiemRuiRo ≥ {RECON_PROPOSAL_THRESHOLD.toFixed(2)}) — {reconCandidates.length} hồ sơ
                  </span>
                </div>
                <table className="w-full text-[13px] border-collapse">
                  <thead>
                    <tr className={UI.tableHeadRow}>
                      <th className="py-2.5 px-3">Mã HS</th>
                      <th className="py-2.5 px-3">Họ tên</th>
                      <th className="py-2.5 px-3">Đơn vị</th>
                      <th className="py-2.5 px-3 text-right">DiemRuiRo</th>
                      <th className="py-2.5 px-3">Trạng thái xác minh</th>
                      <th className="py-2.5 px-3 text-right">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody>
                    {reconCandidates.length === 0 ? (
                      <EmptyTableRow colSpan={6} message="Chưa có hồ sơ đạt ngưỡng ≥ 0.60." />
                    ) : (
                      reconCandidates.map((hs) => {
                        const ts = tsMap.get(hs.MaTS);
                        return (
                          <tr key={hs.MaHS} className={UI.tableRow}>
                            <td className="py-2 px-3 font-mono font-semibold text-[#1F3D2B]">
                              {hs.MaHS}
                            </td>
                            <td className="py-2 px-3">{ts?.HoTen ?? `TS#${hs.MaTS}`}</td>
                            <td className="py-2 px-3 font-mono text-[12px]">{hs.MaDV}</td>
                            <td className="py-2 px-3 text-right font-mono font-bold text-[#B91C1C]">
                              {(hs.DiemRuiRo ?? 0).toFixed(3)}
                            </td>
                            <td className="py-2 px-3">
                              <AlertDot
                                level={hs.DangXacMinh === 1 ? 'red' : 'yellow'}
                                label={
                                  hs.DangXacMinh === 1
                                    ? 'Đang xác minh (DangXacMinh=1)'
                                    : 'Chờ giao trinh sát'
                                }
                              />
                            </td>
                            <td className="py-2 px-3 text-right">
                              {canAssign ? (
                                <button
                                  type="button"
                                  onClick={() => handleQuickAssignFromProposal(hs.MaHS)}
                                  className={UI.btnSecondary}
                                >
                                  <Radar className="w-3.5 h-3.5" />
                                  <span>Giao trinh sát</span>
                                </button>
                              ) : (
                                <span className="text-[12px] text-[#6B7280]">Chờ Lãnh đạo giao</span>
                              )}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {/* 6 Quy tắc dấu hiệu */}
              <div className={UI.tableWrap}>
                <div className="px-4 py-2.5 border-b border-[#E5E7EB] flex items-center justify-between">
                  <span className="text-[14px] font-semibold">
                    Bảng quy tắc phát hiện dấu hiệu (QUYTAC_DAUHIEU)
                  </span>
                  <span className="text-[12px] text-[#6B7280]">
                    {canEditWeight
                      ? 'Lãnh đạo HĐTS được phép điều chỉnh trọng số'
                      : 'Chỉ Lãnh đạo HĐTS mới được sửa trọng số'}
                  </span>
                </div>
                <table className="w-full text-[13px] border-collapse">
                  <thead>
                    <tr className={UI.tableHeadRow}>
                      <th className="py-2.5 px-3">Mã QT</th>
                      <th className="py-2.5 px-3">Tên quy tắc</th>
                      <th className="py-2.5 px-3">Loại</th>
                      <th className="py-2.5 px-3 text-right">Trọng số</th>
                      <th className="py-2.5 px-3">Hiệu lực</th>
                    </tr>
                  </thead>
                  <tbody>
                    {db.QUYTAC_DAUHIEU.map((qt) => {
                      const draftVal = editingWeights[qt.MaQT] ?? qt.TrongSo.toFixed(2);
                      return (
                        <tr key={qt.MaQT} className={UI.tableRow}>
                          <td className="py-2 px-3 font-mono font-semibold text-[#1F3D2B]">
                            {qt.MaQT}
                          </td>
                          <td className="py-2 px-3">{qt.TenQT}</td>
                          <td className="py-2 px-3 text-[12px] text-[#4B5563]">
                            {LABELS_LOAI_DAU_HIEU[qt.LoaiDauHieu]}
                          </td>
                          <td className="py-2 px-3 text-right">
                            {canEditWeight ? (
                              <div className="inline-flex items-center gap-1.5">
                                <input
                                  type="number"
                                  step="0.05"
                                  min="0.05"
                                  max="0.95"
                                  aria-label={`Trọng số ${qt.MaQT}`}
                                  value={draftVal}
                                  onChange={(e) =>
                                    setEditingWeights((prev) => ({
                                      ...prev,
                                      [qt.MaQT]: e.target.value,
                                    }))
                                  }
                                  className="w-16 h-7 px-1.5 text-right font-mono text-[12px] border border-[#D1D5DB] rounded-[4px]"
                                />
                                <button
                                  type="button"
                                  onClick={async () => {
                                    const num = parseFloat(draftVal);
                                    if (Number.isFinite(num)) {
                                      await onUpdateQuyTac(qt.MaQT, { TrongSo: num });
                                    }
                                  }}
                                  className="h-7 px-2 rounded-[4px] border border-[#D1D5DB] text-[12px] hover:bg-[#F3F4F6] cursor-pointer"
                                >
                                  Lưu
                                </button>
                              </div>
                            ) : (
                              <span className="font-mono font-semibold">{qt.TrongSo.toFixed(2)}</span>
                            )}
                          </td>
                          <td className="py-2 px-3">
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateQuyTac(qt.MaQT, { HieuLuc: qt.HieuLuc === 1 ? 0 : 1 })
                              }
                              className={`h-7 px-2.5 rounded-[4px] border text-[12px] font-medium cursor-pointer ${
                                qt.HieuLuc === 1
                                  ? 'border-[#2F6B45] bg-[#E8EFEA] text-[#1F3D2B]'
                                  : 'border-[#D1D5DB] bg-[#F9FAFB] text-[#6B7280]'
                              }`}
                            >
                              {qt.HieuLuc === 1 ? 'Đang bật' : 'Đã tắt'}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Danh sách DAUHIEU_NGHIVAN */}
              <div className={UI.tableWrap}>
                <div className="px-4 py-2.5 border-b border-[#E5E7EB] flex items-center justify-between gap-2">
                  <span className="text-[14px] font-semibold">
                    Dấu hiệu nghi vấn đã phát hiện ({filteredDauHieu.length})
                  </span>
                  <select
                    aria-label="Lọc trạng thái dấu hiệu"
                    value={filterDhStatus}
                    onChange={(e) => setFilterDhStatus(e.target.value)}
                    className={UI.select}
                  >
                    <option value="ALL">Tất cả trạng thái</option>
                    <option value="MOI">Mới (MOI)</option>
                    <option value="DA_GIAO_TRINH_SAT">Đã giao trinh sát</option>
                    <option value="XAC_NHAN">Xác nhận</option>
                    <option value="LOAI_TRU">Loại trừ</option>
                  </select>
                </div>
                <table className="w-full text-[13px] border-collapse">
                  <thead>
                    <tr className={UI.tableHeadRow}>
                      <th className="py-2.5 px-3">Mã DH</th>
                      <th className="py-2.5 px-3">Quy tắc</th>
                      <th className="py-2.5 px-3">Hồ sơ / Đơn vị</th>
                      <th className="py-2.5 px-3 text-right">Giá trị đo</th>
                      <th className="py-2.5 px-3">Thời điểm</th>
                      <th className="py-2.5 px-3">Trạng thái</th>
                      <th className="py-2.5 px-3 text-right">Chi tiết</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredDauHieu.length === 0 ? (
                      <EmptyTableRow colSpan={7} />
                    ) : (
                      filteredDauHieu.map((dh) => {
                        const qt = dh.MaQT ? ruleMap.get(dh.MaQT) : undefined;
                        return (
                          <tr key={dh.MaDH} className={UI.tableRow}>
                            <td className="py-2 px-3 font-mono font-medium">DH#{dh.MaDH}</td>
                            <td className="py-2 px-3">
                              <span className="font-mono font-semibold text-[#1F3D2B] mr-1.5">
                                {dh.MaQT ?? '—'}
                              </span>
                              <span className="text-[12px] text-[#4B5563]">
                                {qt?.TenQT ?? ''}
                              </span>
                            </td>
                            <td className="py-2 px-3 font-mono text-[12px]">
                              {dh.MaHS ?? dh.MaDV ?? '—'}
                            </td>
                            <td className="py-2 px-3 text-right font-mono">
                              {dh.GiaTriDo ?? '—'}
                            </td>
                            <td className="py-2 px-3 font-mono text-[12px] text-[#6B7280]">
                              {dh.ThoiDiemPhatHien}
                            </td>
                            <td className="py-2 px-3">
                              <AlertDot
                                level={
                                  dh.TrangThai === 'XAC_NHAN'
                                    ? 'red'
                                    : dh.TrangThai === 'LOAI_TRU'
                                      ? 'green'
                                      : 'yellow'
                                }
                                label={dh.TrangThai}
                              />
                            </td>
                            <td className="py-2 px-3 text-right">
                              <button
                                type="button"
                                onClick={() => handleOpenDauHieu(dh)}
                                className={UI.btnSecondary}
                              >
                                <Eye className="w-3.5 h-3.5" />
                                <span>Xem</span>
                              </button>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* I.3 — BẢN TIN TÌNH BÁO TUẦN (BANTIN_TB) */}
          {intelTab === 'BAN_TIN' && (
            <div className="space-y-4">
              <form
                onSubmit={handleCreateBanTin}
                className={`${UI.card} p-4 space-y-3`}
              >
                <div className="text-[14px] font-semibold text-[#1F2937] flex items-center gap-2">
                  <FileText className="w-4 h-4 text-[#1F3D2B]" />
                  <span>Tạo Bản tin tình báo tuần (BANTIN_TB)</span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[12px] font-medium text-[#374151] mb-1">
                      Đợt tuyển sinh
                    </label>
                    <select
                      value={btDot}
                      onChange={(e) => setBtDot(e.target.value)}
                      className={`${UI.select} w-full font-mono`}
                    >
                      {db.DOTTS.map((d) => (
                        <option key={d.MaDot} value={d.MaDot}>
                          {d.MaDot}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[12px] font-medium text-[#374151] mb-1">
                      Kỳ báo cáo
                    </label>
                    <input
                      type="text"
                      value={btKy}
                      onChange={(e) => setBtKy(e.target.value)}
                      className={`${UI.input} w-full`}
                    />
                  </div>
                  <div>
                    <label className="block text-[12px] font-medium text-[#374151] mb-1">
                      Độ mật
                    </label>
                    <select
                      value={btDoMat}
                      onChange={(e) => setBtDoMat(e.target.value as BANTIN_TB['DoMat'])}
                      className={`${UI.select} w-full`}
                    >
                      <option value="MAT">MẬT (MAT)</option>
                      <option value="NOI_BO">Nội bộ (NOI_BO)</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-[12px] font-medium text-[#374151] mb-1">
                    Ghi chú bổ sung (tuỳ chọn — hệ thống tự tổng hợp dấu hiệu theo loại, đơn vị, danh sách đề nghị trinh sát)
                  </label>
                  <input
                    type="text"
                    value={btNote}
                    onChange={(e) => setBtNote(e.target.value)}
                    placeholder="VD: Kiến nghị tập trung hậu kiểm đợt 1..."
                    className={`${UI.input} w-full`}
                  />
                </div>
                <div className="flex justify-end">
                  <button type="submit" disabled={btBusy} className={UI.btnPrimary}>
                    <Plus className="w-3.5 h-3.5" />
                    <span>{btBusy ? 'Đang tạo...' : 'Tạo bản tin tuần'}</span>
                  </button>
                </div>
              </form>

              <div className={UI.tableWrap}>
                <div className="px-4 py-2.5 border-b border-[#E5E7EB] text-[14px] font-semibold">
                  Danh sách bản tin tình báo ({db.BANTIN_TB.length})
                </div>
                <table className="w-full text-[13px] border-collapse">
                  <thead>
                    <tr className={UI.tableHeadRow}>
                      <th className="py-2.5 px-3">Mã BT</th>
                      <th className="py-2.5 px-3">Kỳ báo cáo</th>
                      <th className="py-2.5 px-3">Độ mật</th>
                      <th className="py-2.5 px-3">Ngày lập</th>
                      <th className="py-2.5 px-3">Người lập / Duyệt</th>
                      <th className="py-2.5 px-3 text-right">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody>
                    {db.BANTIN_TB.length === 0 ? (
                      <EmptyTableRow colSpan={6} />
                    ) : (
                      db.BANTIN_TB.map((bt) => {
                        const lap = userMap.get(bt.NguoiLap)?.HoTen ?? `ND#${bt.NguoiLap}`;
                        const duyet = bt.NguoiDuyet
                          ? userMap.get(bt.NguoiDuyet)?.HoTen ?? `ND#${bt.NguoiDuyet}`
                          : null;
                        const canApproveThis =
                          canAssign && !bt.NguoiDuyet && bt.NguoiLap !== currentUser.MaND;
                        return (
                          <tr key={bt.MaBT} className={UI.tableRow}>
                            <td className="py-2 px-3 font-mono font-semibold text-[#1F3D2B]">
                              BT#{bt.MaBT}
                            </td>
                            <td className="py-2 px-3 font-medium">{bt.KyBaoCao}</td>
                            <td className="py-2 px-3">
                              <span
                                className={`inline-block px-2 py-0.5 rounded-[4px] font-mono text-[11px] font-semibold ${
                                  bt.DoMat === 'MAT'
                                    ? 'bg-[#FEE2E2] text-[#991B1B]'
                                    : 'bg-[#E5E7EB] text-[#374151]'
                                }`}
                              >
                                {bt.DoMat}
                              </span>
                            </td>
                            <td className="py-2 px-3 font-mono text-[12px]">
                              {formatDateVN(bt.NgayLap)}
                            </td>
                            <td className="py-2 px-3 text-[12px]">
                              <div>Lập: {lap}</div>
                              <div className={duyet ? 'text-[#2F6B45]' : 'text-[#B45309]'}>
                                {duyet ? `Duyệt: ${duyet}` : 'Chưa duyệt (cần SoD khác người lập)'}
                              </div>
                            </td>
                            <td className="py-2 px-3 text-right space-x-1.5 whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => handleOpenBanTin(bt)}
                                className={UI.btnSecondary}
                              >
                                <Eye className="w-3.5 h-3.5" />
                                <span>Xem</span>
                              </button>
                              {!bt.NguoiDuyet && canAssign && (
                                <button
                                  type="button"
                                  disabled={!canApproveThis}
                                  title={
                                    bt.NguoiLap === currentUser.MaND
                                      ? 'Người lập không được tự phê duyệt (SoD)'
                                      : 'Phê duyệt bản tin'
                                  }
                                  onClick={() => onApproveBanTin(bt.MaBT)}
                                  className={UI.btnPrimary}
                                >
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  <span>Phê duyệt</span>
                                </button>
                              )}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ================================================================== */}
      {/* PHẦN R – TRINH SÁT (2 TAB CON: NHIỆM VỤ · KẾT QUẢ)                 */}
      {/* ================================================================== */}
      {(isTechOnly || mainSection === 'R') && (
        <div>
          <TabBar<ReconSubTab>
            activeKey={reconTab}
            onChange={setReconTab}
            tabs={[
              { key: 'NHIEM_VU', label: 'Nhiệm vụ', count: visibleTasks.length },
              { key: 'KET_QUA', label: 'Kết quả', count: visibleResults.length },
            ]}
          />

          {/* R.1 — NHIỆM VỤ TRINH SÁT (NHIEMVU_TS) */}
          {reconTab === 'NHIEM_VU' && (
            <div className="space-y-4">
              {canAssign && !isTechOnly && (
                <form
                  onSubmit={handleAssignTask}
                  className={`${UI.card} p-4 space-y-3`}
                >
                  <div className="text-[14px] font-semibold text-[#1F2937] flex items-center gap-2">
                    <Radar className="w-4 h-4 text-[#1F3D2B]" />
                    <span>Giao nhiệm vụ trinh sát (NHIEMVU_TS — Lãnh đạo HĐTS)</span>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                    <div>
                      <label className="block text-[12px] font-medium text-[#374151] mb-1">
                        Loại nhiệm vụ
                      </label>
                      <select
                        value={nvLoai}
                        onChange={(e) => {
                          const next = e.target.value as NHIEMVU_TS['LoaiNV'];
                          setNvLoai(next);
                          const defaultExec = db.NGUOIDUNG.find(
                            (u) =>
                              u.MaND !== currentUser.MaND &&
                              (next === 'KY_THUAT'
                                ? toRoleCode(u.MaNhom) === 'QUAN_TRI'
                                : toRoleCode(u.MaNhom) === 'BAN_THAM_TRA')
                          );
                          if (defaultExec) setNvNguoiTH(defaultExec.MaND);
                        }}
                        className={`${UI.select} w-full`}
                      >
                        <option value="HO_SO">Hồ sơ (gắn DangXacMinh=1)</option>
                        <option value="KY_THUAT">Kỹ thuật (CNTT / ATTT)</option>
                      </select>
                    </div>
                    {nvLoai === 'HO_SO' ? (
                      <div>
                        <label className="block text-[12px] font-medium text-[#374151] mb-1">
                          Mã hồ sơ (MaHS)
                        </label>
                        <input
                          type="text"
                          value={nvMaHS}
                          onChange={(e) => setNvMaHS(e.target.value)}
                          placeholder="VD: HS26-0002"
                          className={`${UI.input} w-full font-mono`}
                        />
                      </div>
                    ) : (
                      <div>
                        <label className="block text-[12px] font-medium text-[#374151] mb-1">
                          Mục tiêu kỹ thuật
                        </label>
                        <input
                          type="text"
                          value={nvMucTieu}
                          onChange={(e) => setNvMucTieu(e.target.value)}
                          placeholder="VD: Kiểm tra phiên đăng nhập ngoài giờ / xuất tệp"
                          className={`${UI.input} w-full`}
                        />
                      </div>
                    )}
                    <div>
                      <label className="block text-[12px] font-medium text-[#374151] mb-1">
                        Người thực hiện (≠ Người giao)
                      </label>
                      <select
                        value={nvNguoiTH}
                        onChange={(e) => setNvNguoiTH(Number(e.target.value))}
                        className={`${UI.select} w-full`}
                      >
                        {assignableUsers.map((u) => (
                          <option key={u.MaND} value={u.MaND}>
                            {u.HoTen} ({LABELS_NHOM_QUYEN[u.MaNhom]})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[12px] font-medium text-[#374151] mb-1">
                        Hạn hoàn thành
                      </label>
                      <input
                        type="date"
                        value={nvHan}
                        onChange={(e) => setNvHan(e.target.value)}
                        className={`${UI.input} w-full font-mono`}
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-[12px] font-medium text-[#374151] mb-1">
                      Nội dung yêu cầu trinh sát
                    </label>
                    <input
                      type="text"
                      value={nvYeuCau}
                      onChange={(e) => setNvYeuCau(e.target.value)}
                      placeholder="Nêu rõ yêu cầu xác minh, đối chiếu hoặc kiểm tra kỹ thuật..."
                      className={`${UI.input} w-full`}
                    />
                  </div>
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={
                        nvBusy ||
                        (nvLoai === 'HO_SO' ? !nvMaHS.trim() : !nvMucTieu.trim())
                      }
                      className={UI.btnPrimary}
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>{nvBusy ? 'Đang giao...' : 'Giao nhiệm vụ'}</span>
                    </button>
                  </div>
                </form>
              )}

              <div className={UI.tableWrap}>
                <div className="px-4 py-2.5 border-b border-[#E5E7EB] text-[14px] font-semibold">
                  Danh sách nhiệm vụ trinh sát ({visibleTasks.length})
                </div>
                <table className="w-full text-[13px] border-collapse">
                  <thead>
                    <tr className={UI.tableHeadRow}>
                      <th className="py-2.5 px-3">Mã NV</th>
                      <th className="py-2.5 px-3">Loại</th>
                      <th className="py-2.5 px-3">Đối tượng / Mục tiêu</th>
                      <th className="py-2.5 px-3">Nội dung yêu cầu</th>
                      <th className="py-2.5 px-3">Giao / Thực hiện</th>
                      <th className="py-2.5 px-3">Hạn</th>
                      <th className="py-2.5 px-3">Trạng thái</th>
                      <th className="py-2.5 px-3 text-right">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleTasks.length === 0 ? (
                      <EmptyTableRow colSpan={8} />
                    ) : (
                      visibleTasks.map((nv) => (
                        <tr key={nv.MaNVTS} className={UI.tableRow}>
                          <td className="py-2 px-3 font-mono font-semibold text-[#1F3D2B]">
                            NV#{nv.MaNVTS}
                          </td>
                          <td className="py-2 px-3">
                            <span
                              className={`inline-block px-2 py-0.5 rounded-[4px] font-mono text-[11px] font-semibold ${
                                nv.LoaiNV === 'KY_THUAT'
                                  ? 'bg-[#DBEAFE] text-[#1E40AF]'
                                  : 'bg-[#E8EFEA] text-[#1F3D2B]'
                              }`}
                            >
                              {nv.LoaiNV}
                            </span>
                          </td>
                          <td className="py-2 px-3 font-mono text-[12px]">
                            {nv.LoaiNV === 'HO_SO' ? nv.MaHS ?? '—' : nv.MucTieuKyThuat ?? '—'}
                          </td>
                          <td className="py-2 px-3 max-w-[260px] whitespace-pre-wrap break-words">
                            {nv.NoiDungYeuCau}
                          </td>
                          <td className="py-2 px-3 text-[12px]">
                            <div>Giao: {userMap.get(nv.NguoiGiao)?.HoTen ?? `ND#${nv.NguoiGiao}`}</div>
                            <div className="text-[#4B5563]">
                              TH: {userMap.get(nv.NguoiThucHien)?.HoTen ?? `ND#${nv.NguoiThucHien}`}
                            </div>
                          </td>
                          <td className="py-2 px-3 font-mono text-[12px]">
                            {formatDateVN(nv.HanHoanThanh)}
                          </td>
                          <td className="py-2 px-3">
                            <AlertDot
                              level={nv.TrangThai === 'XONG' ? 'green' : 'yellow'}
                              label={nv.TrangThai}
                            />
                          </td>
                          <td className="py-2 px-3 text-right">
                            {nv.TrangThai !== 'XONG' && nv.NguoiGiao !== currentUser.MaND ? (
                              <button
                                type="button"
                                onClick={() => {
                                  setKqMaNVTS(nv.MaNVTS);
                                  setReconTab('KET_QUA');
                                }}
                                className={UI.btnSecondary}
                              >
                                <FileCheck2 className="w-3.5 h-3.5" />
                                <span>Ghi kết quả</span>
                              </button>
                            ) : (
                              <span className="text-[12px] text-[#6B7280]">
                                {nv.TrangThai === 'XONG' ? 'Đã hoàn thành' : 'Chờ người TH'}
                              </span>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* R.2 — KẾT QUẢ TRINH SÁT (KETQUA_TS) & PHẢN HỒI QUY TẮC */}
          {reconTab === 'KET_QUA' && (
            <div className="space-y-4">
              <form
                onSubmit={handleSubmitReconResult}
                className={`${UI.card} p-4 space-y-3`}
              >
                <div className="text-[14px] font-semibold text-[#1F2937] flex items-center gap-2">
                  <FileCheck2 className="w-4 h-4 text-[#1F3D2B]" />
                  <span>Ghi kết quả trinh sát (KETQUA_TS — mã hóa chi tiết & băm SHA-256)</span>
                </div>
                <div className="text-[12px] text-[#4B5563] bg-[#F9FAFB] border border-[#E5E7EB] rounded-[4px] px-3 py-2">
                  Quy tắc tự động: Kết luận <strong>XAC_NHAN</strong> tự lập phiếu{' '}
                  <span className="font-mono">YEUCAU_THAYDOI</span> 2 người (không tự đổi{' '}
                  <span className="font-mono">HOSO.TrangThai</span>). Kết luận{' '}
                  <strong>LOAI_TRU</strong> tự gỡ <span className="font-mono">DangXacMinh = 0</span>{' '}
                  và đóng dấu hiệu liên quan.
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[12px] font-medium text-[#374151] mb-1">
                      Nhiệm vụ thực hiện
                    </label>
                    <select
                      value={kqMaNVTS || openTasksForResult[0]?.MaNVTS || 0}
                      onChange={(e) => setKqMaNVTS(Number(e.target.value))}
                      className={`${UI.select} w-full`}
                    >
                      {openTasksForResult.length === 0 ? (
                        <option value={0}>-- Không có nhiệm vụ mở cho tài khoản này --</option>
                      ) : (
                        openTasksForResult.map((nv) => (
                          <option key={nv.MaNVTS} value={nv.MaNVTS}>
                            NV#{nv.MaNVTS} ({nv.LoaiNV}) — {nv.MaHS ?? nv.MucTieuKyThuat}
                          </option>
                        ))
                      )}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[12px] font-medium text-[#374151] mb-1">
                      Phương pháp xác minh
                    </label>
                    <input
                      type="text"
                      value={kqPhuongPhap}
                      onChange={(e) => setKqPhuongPhap(e.target.value)}
                      className={`${UI.input} w-full`}
                    />
                  </div>
                  <div>
                    <label className="block text-[12px] font-medium text-[#374151] mb-1">
                      Kết luận
                    </label>
                    <select
                      value={kqKetLuan}
                      onChange={(e) => setKqKetLuan(e.target.value as KETQUA_TS['KetLuan'])}
                      className={`${UI.select} w-full`}
                    >
                      <option value="XAC_NHAN">{LABELS_KET_LUAN_TS.XAC_NHAN}</option>
                      <option value="LOAI_TRU">{LABELS_KET_LUAN_TS.LOAI_TRU}</option>
                      <option value="CHUA_RO">{LABELS_KET_LUAN_TS.CHUA_RO}</option>
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div className="md:col-span-2">
                    <label className="block text-[12px] font-medium text-[#374151] mb-1">
                      Chi tiết kết quả (sẽ mã hóa AES-256-GCM vào ChiTiet_MaHoa)
                    </label>
                    <textarea
                      rows={2}
                      value={kqChiTiet}
                      onChange={(e) => setKqChiTiet(e.target.value)}
                      placeholder="Ghi kết quả đối chiếu, nguồn xác minh, đề xuất xử lý..."
                      className="w-full px-3 py-2 text-[13px] bg-white border border-[#D1D5DB] rounded-[6px] text-[#1F2937]"
                    />
                  </div>
                  <div>
                    <label className="block text-[12px] font-medium text-[#374151] mb-1">
                      Tệp minh chứng (tuỳ chọn)
                    </label>
                    <input
                      type="text"
                      value={kqTep}
                      onChange={(e) => setKqTep(e.target.value)}
                      placeholder="VD: bien_ban_xm_01.pdf"
                      className={`${UI.input} w-full font-mono`}
                    />
                  </div>
                </div>
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={kqBusy || openTasksForResult.length === 0 || !kqChiTiet.trim()}
                    className={UI.btnPrimary}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>{kqBusy ? 'Đang ghi...' : 'Lưu kết quả trinh sát'}</span>
                  </button>
                </div>
              </form>

              <div className={UI.tableWrap}>
                <div className="px-4 py-2.5 border-b border-[#E5E7EB] text-[14px] font-semibold">
                  Kết quả trinh sát đã ghi ({visibleResults.length})
                </div>
                <table className="w-full text-[13px] border-collapse">
                  <thead>
                    <tr className={UI.tableHeadRow}>
                      <th className="py-2.5 px-3">Mã KQ / NV</th>
                      <th className="py-2.5 px-3">Ngày TH</th>
                      <th className="py-2.5 px-3">Phương pháp</th>
                      <th className="py-2.5 px-3">Kết luận</th>
                      <th className="py-2.5 px-3">Chi tiết (AES-256-GCM) & Mã băm</th>
                      <th className="py-2.5 px-3 text-right">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleResults.length === 0 ? (
                      <EmptyTableRow colSpan={6} />
                    ) : (
                      visibleResults.map((kq) => {
                        const decrypted = decryptedKqMap[kq.MaKQ];
                        return (
                          <tr key={kq.MaKQ} className={UI.tableRow}>
                            <td className="py-2 px-3 font-mono font-medium text-[#1F3D2B]">
                              KQ#{kq.MaKQ} / NV#{kq.MaNVTS}
                            </td>
                            <td className="py-2 px-3 font-mono text-[12px]">
                              {formatDateVN(kq.NgayThucHien)}
                            </td>
                            <td className="py-2 px-3">{kq.PhuongPhap}</td>
                            <td className="py-2 px-3">
                              <AlertDot
                                level={
                                  kq.KetLuan === 'XAC_NHAN'
                                    ? 'red'
                                    : kq.KetLuan === 'LOAI_TRU'
                                      ? 'green'
                                      : 'yellow'
                                }
                                label={LABELS_KET_LUAN_TS[kq.KetLuan]}
                              />
                            </td>
                            <td className="py-2 px-3 max-w-[320px]">
                              {decrypted ? (
                                <div className="text-[12px] text-[#1F2937] whitespace-pre-wrap break-words bg-[#F9FAFB] border border-[#E5E7EB] rounded-[4px] px-2 py-1 mb-1">
                                  {decrypted}
                                </div>
                              ) : (
                                <div className="font-mono text-[11px] text-[#6B7280] truncate">
                                  {kq.ChiTiet_MaHoa ? `${kq.ChiTiet_MaHoa.slice(0, 36)}...` : '—'}
                                </div>
                              )}
                              <div className="font-mono text-[10px] text-[#6B7280] truncate">
                                SHA-256: {kq.MaBam.slice(0, 24)}...
                              </div>
                            </td>
                            <td className="py-2 px-3 text-right">
                              {kq.ChiTiet_MaHoa && (
                                <button
                                  type="button"
                                  onClick={() => handleDecryptKq(kq.MaKQ, kq.ChiTiet_MaHoa!)}
                                  className={UI.btnSecondary}
                                >
                                  <Unlock className="w-3.5 h-3.5" />
                                  <span>{decrypted ? 'Đã giải mã' : 'Giải mã'}</span>
                                </button>
                              )}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {/* Phản hồi hiệu chỉnh trọng số quy tắc (chỉ hiện với Lãnh đạo / Ban Thẩm tra) */}
              {!isTechOnly && (
                <div className={UI.tableWrap}>
                  <div className="px-4 py-2.5 border-b border-[#E5E7EB] text-[14px] font-semibold">
                    Thống kê tỷ lệ xác nhận theo quy tắc & gợi ý chỉnh trọng số
                  </div>
                  <table className="w-full text-[13px] border-collapse">
                    <thead>
                      <tr className={UI.tableHeadRow}>
                        <th className="py-2.5 px-3">Quy tắc</th>
                        <th className="py-2.5 px-3 text-right">Trọng số</th>
                        <th className="py-2.5 px-3 text-right">Tổng DH</th>
                        <th className="py-2.5 px-3 text-right">Xác nhận</th>
                        <th className="py-2.5 px-3 text-right">Loại trừ</th>
                        <th className="py-2.5 px-3 text-right">Tỷ lệ XN</th>
                        <th className="py-2.5 px-3">Gợi ý điều chỉnh</th>
                      </tr>
                    </thead>
                    <tbody>
                      {ruleFeedbackStats.map((st) => (
                        <tr key={st.MaQT} className={UI.tableRow}>
                          <td className="py-2 px-3">
                            <span className="font-mono font-semibold text-[#1F3D2B] mr-1.5">
                              {st.MaQT}
                            </span>
                            <span className="text-[12px] text-[#4B5563]">{st.TenQT}</span>
                          </td>
                          <td className="py-2 px-3 text-right font-mono">
                            {st.TrongSo.toFixed(2)}
                          </td>
                          <td className="py-2 px-3 text-right font-mono">{st.tongDauHieu}</td>
                          <td className="py-2 px-3 text-right font-mono text-[#B91C1C]">
                            {st.soXacNhan}
                          </td>
                          <td className="py-2 px-3 text-right font-mono text-[#2F6B45]">
                            {st.soLoaiTru}
                          </td>
                          <td className="py-2 px-3 text-right font-mono font-semibold">
                            {st.tyLeXacNhan !== null
                              ? `${(st.tyLeXacNhan * 100).toFixed(0)}%`
                              : '—'}
                          </td>
                          <td className="py-2 px-3 text-[12px] text-[#374151]">
                            {st.goiYText}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Drawer xem chi tiết DAUHIEU_NGHIVAN (đã ghi NHATKY VIEW) */}
      <DetailDrawer
        open={viewedDauHieu !== null}
        title={viewedDauHieu ? `Chi tiết dấu hiệu DH#${viewedDauHieu.MaDH}` : ''}
        subtitle={ISR_DISCLAIMER_TEXT}
        onClose={() => setViewedDauHieu(null)}
      >
        {viewedDauHieu && (
          <div className="space-y-3 text-[13px]">
            <div className="grid grid-cols-2 gap-3 p-3 bg-[#F9FAFB] border border-[#E5E7EB] rounded-[6px]">
              <div>
                <div className="text-[11px] text-[#6B7280]">Quy tắc</div>
                <div className="font-mono font-semibold text-[#1F3D2B]">
                  {viewedDauHieu.MaQT ?? '—'}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[#6B7280]">Giá trị đo</div>
                <div className="font-mono font-semibold">{viewedDauHieu.GiaTriDo ?? '—'}</div>
              </div>
              <div>
                <div className="text-[11px] text-[#6B7280]">Mã hồ sơ</div>
                <div className="font-mono">{viewedDauHieu.MaHS ?? '—'}</div>
              </div>
              <div>
                <div className="text-[11px] text-[#6B7280]">Đơn vị</div>
                <div className="font-mono">{viewedDauHieu.MaDV ?? '—'}</div>
              </div>
              <div>
                <div className="text-[11px] text-[#6B7280]">Trạng thái</div>
                <div className="font-medium">{viewedDauHieu.TrangThai}</div>
              </div>
              <div>
                <div className="text-[11px] text-[#6B7280]">Thời điểm phát hiện</div>
                <div className="font-mono text-[12px]">{viewedDauHieu.ThoiDiemPhatHien}</div>
              </div>
            </div>
            {viewedDauHieu.MaQT && ruleMap.get(viewedDauHieu.MaQT) && (
              <div className="p-3 border border-[#E5E7EB] rounded-[6px]">
                <div className="text-[12px] font-semibold text-[#1F2937]">Mô tả quy tắc</div>
                <div className="mt-1 text-[#374151]">
                  {ruleMap.get(viewedDauHieu.MaQT)!.TenQT} (trọng số{' '}
                  {ruleMap.get(viewedDauHieu.MaQT)!.TrongSo.toFixed(2)}).
                </div>
              </div>
            )}
            {viewedDauHieu.MaHS && hosoMap.get(viewedDauHieu.MaHS) && (
              <div className="p-3 border border-[#E5E7EB] rounded-[6px]">
                <div className="text-[12px] font-semibold text-[#1F2937]">Thông tin hồ sơ liên quan</div>
                <div className="mt-1 text-[#374151]">
                  Điểm rủi ro tổng hợp:{' '}
                  <span className="font-mono font-bold">
                    {(hosoMap.get(viewedDauHieu.MaHS)!.DiemRuiRo ?? 0).toFixed(3)}
                  </span>{' '}
                  · Trạng thái hiện tại:{' '}
                  <span className="font-mono">{hosoMap.get(viewedDauHieu.MaHS)!.TrangThai}</span>
                </div>
              </div>
            )}
          </div>
        )}
      </DetailDrawer>

      {/* Drawer xem chi tiết BANTIN_TB (đã ghi NHATKY VIEW) */}
      <DetailDrawer
        open={viewedBanTin !== null}
        title={viewedBanTin ? `Bản tin tình báo BT#${viewedBanTin.MaBT}` : ''}
        subtitle={viewedBanTin ? `${viewedBanTin.KyBaoCao} · Độ mật: ${viewedBanTin.DoMat}` : ''}
        onClose={() => setViewedBanTin(null)}
      >
        {viewedBanTin && (
          <div className="space-y-3 text-[13px]">
            <div className="grid grid-cols-2 gap-3 p-3 bg-[#F9FAFB] border border-[#E5E7EB] rounded-[6px]">
              <div>
                <div className="text-[11px] text-[#6B7280]">Đợt</div>
                <div className="font-mono font-semibold">{viewedBanTin.MaDot}</div>
              </div>
              <div>
                <div className="text-[11px] text-[#6B7280]">Ngày lập</div>
                <div className="font-mono">{formatDateVN(viewedBanTin.NgayLap)}</div>
              </div>
              <div>
                <div className="text-[11px] text-[#6B7280]">Người lập</div>
                <div>{userMap.get(viewedBanTin.NguoiLap)?.HoTen ?? `ND#${viewedBanTin.NguoiLap}`}</div>
              </div>
              <div>
                <div className="text-[11px] text-[#6B7280]">Người duyệt</div>
                <div>
                  {viewedBanTin.NguoiDuyet
                    ? userMap.get(viewedBanTin.NguoiDuyet)?.HoTen ?? `ND#${viewedBanTin.NguoiDuyet}`
                    : 'Chưa phê duyệt'}
                </div>
              </div>
            </div>
            <div className="p-3.5 border border-[#E5E7EB] rounded-[6px] bg-white whitespace-pre-wrap break-words leading-relaxed text-[#1F2937]">
              {viewedBanTin.NoiDungTomTat}
            </div>
          </div>
        )}
      </DetailDrawer>
    </div>
  );
}

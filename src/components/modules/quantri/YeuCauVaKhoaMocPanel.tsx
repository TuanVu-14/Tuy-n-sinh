import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  Clock,
  Download,
  Lock,
  Plus,
  Unlock,
} from 'lucide-react';
import type {
  DatabaseState,
  MilestoneLockRecord,
  NGUOIDUNG,
  StepUpAuthVerification,
} from '../../../types/schema';
import { getNguoiDungHoTen } from '../../../utils/schemaHelpers';
import { countTotalExportRecords } from '../../../utils/securityMonitor';
import { StepUpAuthModal } from '../../StepUpAuthModal';
import {
  ConfirmDialog,
  EmptyTableRow,
  ErrorBanner,
  FieldError,
  RightDrawer,
  UI,
  formatDateVN,
} from '../../ui/AdminUi';

interface YeuCauVaKhoaMocPanelProps {
  db: DatabaseState;
  currentUser: NGUOIDUNG;
  systemDate: string;
  lockedMilestones: MilestoneLockRecord[];
  sessionRemainingSeconds: number;
  accountExpiry: { expired: boolean; reason: string | null };
  onCreateYeuCau: (input: {
    TenBang: string;
    MaBanGhi: string;
    GiaTriCu: string;
    GiaTriMoi: string;
    LyDo: string;
    CanCu: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  onResolveYeuCau: (
    maYC: number,
    decision: 'DA_DUYET' | 'TU_CHOI',
    ghiChuDuyet?: string
  ) => Promise<{ ok: boolean; error?: string }>;
  onToggleMilestoneLock: (
    maDot: string,
    maMoc: string,
    lock: boolean
  ) => Promise<boolean>;
  onSimulateEditAfterLock: () => Promise<void>;
  onApplyRetentionPolicy: () => Promise<{ anonymizedCount: number }>;
  onSimulateSessionExpire: () => Promise<void>;
  onExportBackup: (stepUp?: StepUpAuthVerification) => Promise<void>;
}

const TEN_BANG_OPTIONS = [
  'HOSO',
  'THISINH_CB',
  'DIEMTHI',
  'DIEMCHUAN',
  'CHITIEU',
  'NHAPHOC',
  'KEHOACH_MOC',
];

const STATUS_LABEL: Record<string, { label: string; cls: string }> = {
  CHO_DUYET: { label: 'Chờ duyệt', cls: 'bg-[#FEF3C7] text-[#92400E]' },
  DA_DUYET: { label: 'Đã duyệt', cls: 'bg-[#DCFCE7] text-[#166534]' },
  TU_CHOI: { label: 'Từ chối', cls: 'bg-[#FEE2E2] text-[#B91C1C]' },
};

export function YeuCauVaKhoaMocPanel({
  db,
  currentUser,
  lockedMilestones,
  sessionRemainingSeconds,
  accountExpiry,
  onCreateYeuCau,
  onResolveYeuCau,
  onToggleMilestoneLock,
  onSimulateEditAfterLock,
  onApplyRetentionPolicy,
  onSimulateSessionExpire,
  onExportBackup,
}: YeuCauVaKhoaMocPanelProps) {
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'CHO_DUYET' | 'DA_DUYET' | 'TU_CHOI'>(
    'ALL'
  );
  const [searchQuery, setSearchQuery] = useState('');

  // Drawer create form (Schema v2 YEUCAU_THAYDOI fields)
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [tenBangInput, setTenBangInput] = useState('HOSO');
  const [maBanGhiInput, setMaBanGhiInput] = useState(db.HOSO[0]?.MaHS ?? 'HS26-0001');
  const [giaTriCuInput, setGiaTriCuInput] = useState('MaDTUT=00');
  const [giaTriMoiInput, setGiaTriMoiInput] = useState('MaDTUT=01');
  const [lyDoInput, setLyDoInput] = useState('');
  const [canCuInput, setCanCuInput] = useState('Công văn bổ sung hồ sơ ưu tiên');
  const [touched, setTouched] = useState<Record<string, boolean>>({});

  const formErrors = useMemo(() => {
    const errs: Record<string, string> = {};
    if (!maBanGhiInput.trim()) errs.maBanGhi = 'Vui lòng nhập mã bản ghi.';
    if (lyDoInput.trim().length < 5) errs.lyDo = 'Nhập lý do đề xuất (tối thiểu 5 ký tự).';
    if (canCuInput.trim().length < 3) errs.canCu = 'Nhập căn cứ văn bản.';
    return errs;
  }, [maBanGhiInput, lyDoInput, canCuInput]);

  const isFormValid = Object.keys(formErrors).length === 0;

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  // Confirm Dialog for Duyệt / Từ chối / Khóa mốc
  const [pendingDecision, setPendingDecision] = useState<{
    maYC: number;
    decision: 'DA_DUYET' | 'TU_CHOI';
  } | null>(null);
  const [pendingLockMoc, setPendingLockMoc] = useState<{
    maDot: string;
    maMoc: string;
    tenMoc: string;
  } | null>(null);

  // Step-Up Auth Modal
  const [stepUpRequest, setStepUpRequest] = useState<{
    actionType: 'MO_KHOA_HO_SO' | 'XUAT_HANG_LOAT';
    summary: string;
    onDone: (v: StepUpAuthVerification) => Promise<void>;
  } | null>(null);

  const [retentionResult, setRetentionResult] = useState<string | null>(null);

  const totalExportCount = useMemo(() => countTotalExportRecords(db), [db]);
  const failedAppsStats = useMemo(() => {
    const failed = db.HOSO.filter((h) => h.TrangThai === 'KHONG_TRUNG_TUYEN');
    const cbMap = new Map(db.THISINH_CB.map((t) => [t.MaTS, t]));
    const anonymized = failed.filter((h) =>
      (cbMap.get(h.MaTS)?.HoTen ?? '').startsWith('Đã ẩn danh [')
    ).length;
    return { total: failed.length, anonymized, pending: failed.length - anonymized };
  }, [db.HOSO, db.THISINH_CB]);

  const filteredRequests = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return db.YEUCAU_THAYDOI.filter((yc) => {
      if (statusFilter !== 'ALL' && yc.TrangThai !== statusFilter) return false;
      if (q) {
        const proposerName = getNguoiDungHoTen(db.NGUOIDUNG, yc.NguoiDeXuat);
        const approverName = yc.NguoiDuyet ? getNguoiDungHoTen(db.NGUOIDUNG, yc.NguoiDuyet) : '';
        const hay = `${yc.MaYC} ${yc.TenBang} ${yc.MaBanGhi} ${yc.LyDo} ${yc.CanCu} ${proposerName} ${approverName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [db.YEUCAU_THAYDOI, db.NGUOIDUNG, searchQuery, statusFilter]);

  const mins = Math.floor(sessionRemainingSeconds / 60);
  const secs = sessionRemainingSeconds % 60;

  return (
    <div className="space-y-5">
      {errorMsg && <ErrorBanner message={errorMsg} onRetry={() => setErrorMsg(null)} />}
      {infoMsg && (
        <div
          role="status"
          className="px-3.5 py-2 bg-[#F0FDF4] border border-[#BBF7D0] rounded-[6px] text-[13px] text-[#166534] flex items-center justify-between gap-3"
        >
          <span>{infoMsg}</span>
          <button
            type="button"
            onClick={() => setInfoMsg(null)}
            className="text-[12px] font-medium underline cursor-pointer"
          >
            Đóng
          </button>
        </div>
      )}

      {/* ==================================================================== */}
      {/* 1. YEUCAU_THAYDOI (SoD: Người đề xuất ≠ Người duyệt)                 */}
      {/* ==================================================================== */}
      <section className="space-y-3">
        <div className={UI.filterBar}>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Tìm mã YC, bảng, bản ghi, lý do..."
            className={`${UI.input} w-64`}
          />
          <select
            aria-label="Lọc trạng thái yêu cầu"
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as 'ALL' | 'CHO_DUYET' | 'DA_DUYET' | 'TU_CHOI')
            }
            className={UI.select}
          >
            <option value="ALL">Tất cả trạng thái ({db.YEUCAU_THAYDOI.length})</option>
            <option value="CHO_DUYET">
              Chờ duyệt ({db.YEUCAU_THAYDOI.filter((y) => y.TrangThai === 'CHO_DUYET').length})
            </option>
            <option value="DA_DUYET">Đã duyệt</option>
            <option value="TU_CHOI">Từ chối</option>
          </select>

          <button
            type="button"
            disabled={accountExpiry.expired}
            onClick={() => {
              setTouched({});
              setDrawerOpen(true);
            }}
            className={`${UI.btnPrimary} ml-auto`}
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Tạo yêu cầu</span>
          </button>
        </div>

        <div className={UI.tableWrap}>
          <div className="overflow-x-auto">
            <table className="w-full text-[13px] border-collapse">
              <thead>
                <tr className={UI.tableHeadRow}>
                  <th className="py-2.5 px-3 whitespace-nowrap">Mã YC</th>
                  <th className="py-2.5 px-3 whitespace-nowrap">Bảng / Bản ghi</th>
                  <th className="py-2.5 px-3">Thay đổi &amp; Lý do</th>
                  <th className="py-2.5 px-3 whitespace-nowrap">Người đề xuất</th>
                  <th className="py-2.5 px-3 whitespace-nowrap">Người duyệt</th>
                  <th className="py-2.5 px-3 whitespace-nowrap">Trạng thái</th>
                  <th className="py-2.5 px-3 text-right whitespace-nowrap">Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {filteredRequests.length === 0 ? (
                  <EmptyTableRow colSpan={7} />
                ) : (
                  filteredRequests.map((yc) => {
                    const isSelfProposal = yc.NguoiDeXuat === currentUser.MaND;
                    const proposerName = getNguoiDungHoTen(db.NGUOIDUNG, yc.NguoiDeXuat);
                    const approverName = yc.NguoiDuyet
                      ? getNguoiDungHoTen(db.NGUOIDUNG, yc.NguoiDuyet)
                      : null;
                    const st = STATUS_LABEL[yc.TrangThai] ?? {
                      label: yc.TrangThai,
                      cls: 'bg-[#F3F4F6] text-[#374151]',
                    };
                    return (
                      <tr key={yc.MaYC} className={UI.tableRow}>
                        <td className="py-2 px-3 font-mono font-medium text-[#1F3D2B] whitespace-nowrap">
                          {yc.MaYC}
                        </td>
                        <td className="py-2 px-3 font-mono text-[#374151] whitespace-nowrap">
                          <div>{yc.TenBang}</div>
                          <div className="text-[11px] text-[#4B5563]">{yc.MaBanGhi}</div>
                        </td>
                        <td className="py-2 px-3 text-[#1F2937] max-w-sm">
                          <div className="truncate" title={yc.LyDo}>
                            {yc.LyDo}
                          </div>
                          <div className="text-[11px] font-mono text-[#4B5563] truncate">
                            {yc.GiaTriCu} → {yc.GiaTriMoi} · {yc.CanCu}
                          </div>
                        </td>
                        <td className="py-2 px-3 whitespace-nowrap">
                          <div className="font-medium text-[#1F2937]">
                            {proposerName}
                            {isSelfProposal && (
                              <span className="ml-1.5 text-[11px] font-mono text-[#92400E]">
                                (Bạn)
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] font-mono text-[#4B5563]">
                            {formatDateVN(yc.NgayDeXuat)}
                          </div>
                        </td>
                        <td className="py-2 px-3 whitespace-nowrap">
                          {approverName ? (
                            <>
                              <div className="font-medium text-[#1F2937]">{approverName}</div>
                              <div className="text-[11px] font-mono text-[#4B5563]">
                                {formatDateVN(yc.NgayDuyet)}
                              </div>
                            </>
                          ) : (
                            <span className="text-[#6B7280]">—</span>
                          )}
                        </td>
                        <td className="py-2 px-3 whitespace-nowrap">
                          <span
                            className={`inline-flex px-2 py-0.5 rounded-[4px] text-[12px] font-semibold ${st.cls}`}
                          >
                            {st.label}
                          </span>
                        </td>
                        <td className="py-2 px-3 text-right whitespace-nowrap">
                          {yc.TrangThai === 'CHO_DUYET' ? (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() =>
                                  setPendingDecision({ maYC: yc.MaYC, decision: 'DA_DUYET' })
                                }
                                className="h-7 px-2.5 text-[12px] font-medium bg-[#1F3D2B] hover:bg-[#173021] text-white rounded-[4px] cursor-pointer"
                              >
                                Duyệt
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setPendingDecision({ maYC: yc.MaYC, decision: 'TU_CHOI' })
                                }
                                className="h-7 px-2.5 text-[12px] font-medium bg-white text-[#B91C1C] border border-[#FCA5A5] hover:bg-[#FEF2F2] rounded-[4px] cursor-pointer"
                              >
                                Từ chối
                              </button>
                            </div>
                          ) : (
                            <span className="text-[12px] text-[#6B7280]">—</span>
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
      </section>

      {/* ==================================================================== */}
      {/* 2. KHÓA DỮ LIỆU THEO MỐC (KEHOACH_MOC)                               */}
      {/* ==================================================================== */}
      <section className={UI.tableWrap}>
        <div className="px-4 py-3 border-b border-[#E5E7EB] flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-[14px] font-semibold text-[#1F2937] flex items-center gap-2">
            <Lock className="w-4 h-4 text-[#1F3D2B]" />
            <span>Khóa dữ liệu theo mốc (KEHOACH_MOC)</span>
          </h2>
          <button
            type="button"
            onClick={() => void onSimulateEditAfterLock()}
            className={UI.btnDanger}
          >
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>Thử sửa sau khóa</span>
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-[13px] border-collapse">
            <thead>
              <tr className={UI.tableHeadRow}>
                <th className="py-2.5 px-3 whitespace-nowrap">Đợt / Mã mốc</th>
                <th className="py-2.5 px-3">Tên mốc</th>
                <th className="py-2.5 px-3 text-right whitespace-nowrap">Ngày kế hoạch</th>
                <th className="py-2.5 px-3 text-right whitespace-nowrap">SL kế hoạch</th>
                <th className="py-2.5 px-3 whitespace-nowrap">Bộ phận phụ trách</th>
                <th className="py-2.5 px-3 whitespace-nowrap">Trạng thái</th>
                <th className="py-2.5 px-3 text-right whitespace-nowrap">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {db.KEHOACH_MOC.map((moc) => {
                const lockRec = lockedMilestones.find(
                  (l) => l.maDot === moc.MaDot && l.maMoc === moc.MaMoc
                );
                const locked = Boolean(lockRec);
                return (
                  <tr key={`${moc.MaDot}-${moc.MaMoc}`} className={UI.tableRow}>
                    <td className="py-2 px-3 font-mono font-medium text-[#1F3D2B] whitespace-nowrap">
                      {moc.MaDot} · {moc.MaMoc}
                    </td>
                    <td className="py-2 px-3 font-medium text-[#1F2937]">{moc.TenMoc}</td>
                    <td className={`py-2 px-3 text-[#4B5563] whitespace-nowrap ${UI.numCell}`}>
                      {formatDateVN(moc.NgayKeHoach)}
                    </td>
                    <td className={`py-2 px-3 text-[#4B5563] whitespace-nowrap ${UI.numCell}`}>
                      {moc.SoLuongKeHoach}
                    </td>
                    <td className="py-2 px-3 text-[#374151] whitespace-nowrap">
                      {moc.BoPhanPhuTrach}
                    </td>
                    <td className="py-2 px-3 whitespace-nowrap">
                      <span
                        className={`inline-flex px-2 py-0.5 rounded-[4px] text-[12px] font-semibold ${
                          locked ? 'bg-[#FEE2E2] text-[#B91C1C]' : 'bg-[#DCFCE7] text-[#166534]'
                        }`}
                      >
                        {locked ? 'Đã khóa' : 'Đang mở'}
                      </span>
                    </td>
                    <td className="py-2 px-3 text-right whitespace-nowrap">
                      {locked ? (
                        <button
                          type="button"
                          onClick={() =>
                            setStepUpRequest({
                              actionType: 'MO_KHOA_HO_SO',
                              summary: `Mở khóa mốc dữ liệu ${moc.MaDot}/${moc.MaMoc} (${moc.TenMoc})`,
                              onDone: async () => {
                                await onToggleMilestoneLock(moc.MaDot, moc.MaMoc, false);
                              },
                            })
                          }
                          className={UI.btnSecondary}
                        >
                          <Unlock className="w-3.5 h-3.5" />
                          <span>Mở khóa</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() =>
                            setPendingLockMoc({
                              maDot: moc.MaDot,
                              maMoc: moc.MaMoc,
                              tenMoc: moc.TenMoc,
                            })
                          }
                          className={UI.btnPrimary}
                        >
                          <Lock className="w-3.5 h-3.5" />
                          <span>Khóa</span>
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* ==================================================================== */}
      {/* 3. CHÍNH SÁCH LƯU TRỮ · PHIÊN 15 PHÚT · XUẤT HÀNG LOẠT               */}
      {/* ==================================================================== */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <section className={`${UI.card} p-4 flex flex-col justify-between space-y-3`}>
          <div className="space-y-2">
            <h3 className="text-[14px] font-semibold text-[#1F2937] flex items-center gap-1.5">
              <Archive className="w-4 h-4 text-[#1F3D2B]" />
              <span>Thời hạn lưu trữ</span>
            </h3>
            <div className="text-[13px] font-mono text-[#374151] tabular-nums">
              Không trúng tuyển: <strong>{failedAppsStats.total}</strong> · Đã ẩn danh:{' '}
              <strong className="text-[#166534]">{failedAppsStats.anonymized}</strong>
            </div>
            {retentionResult && (
              <div className="text-[12px] text-[#166534] font-medium">{retentionResult}</div>
            )}
          </div>
          <button
            type="button"
            onClick={async () => {
              const res = await onApplyRetentionPolicy();
              setRetentionResult(
                res.anonymizedCount > 0
                  ? `Đã ẩn danh ${res.anonymizedCount} hồ sơ không trúng tuyển.`
                  : 'Tất cả hồ sơ không trúng tuyển đã được ẩn danh.'
              );
            }}
            className={UI.btnPrimary}
          >
            Áp dụng thời hạn lưu trữ
          </button>
        </section>

        <section className={`${UI.card} p-4 flex flex-col justify-between space-y-3`}>
          <div className="space-y-2">
            <h3 className="text-[14px] font-semibold text-[#1F2937] flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-[#1F3D2B]" />
              <span>Phiên làm việc (15 phút)</span>
            </h3>
            <div className="text-[13px] font-mono text-[#374151] tabular-nums">
              Còn lại:{' '}
              <strong>
                {String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')}
              </strong>{' '}
              · Hạn TK: <strong>{formatDateVN(currentUser.HieuLucDen)}</strong>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void onSimulateSessionExpire()}
            className={UI.btnDanger}
          >
            Giả lập hết hạn phiên
          </button>
        </section>

        <section className={`${UI.card} p-4 flex flex-col justify-between space-y-3`}>
          <div className="space-y-2">
            <h3 className="text-[14px] font-semibold text-[#1F2937] flex items-center gap-1.5">
              <Download className="w-4 h-4 text-[#1F3D2B]" />
              <span>Xuất dữ liệu hàng loạt</span>
            </h3>
            <div className="text-[13px] font-mono text-[#374151] tabular-nums">
              Tổng bản ghi: <strong>{totalExportCount}</strong> (ngưỡng cảnh báo: 500)
            </div>
          </div>
          <button
            type="button"
            onClick={() =>
              setStepUpRequest({
                actionType: 'XUAT_HANG_LOAT',
                summary: `Xuất hàng loạt ${totalExportCount} bản ghi toàn CSDL`,
                onDone: async (verification) => {
                  await onExportBackup(verification);
                },
              })
            }
            className={UI.btnPrimary}
          >
            Xuất hàng loạt ({totalExportCount})
          </button>
        </section>
      </div>

      {/* RightDrawer: Tạo yêu cầu thay đổi */}
      <RightDrawer
        open={drawerOpen}
        title="Tạo yêu cầu thay đổi (YEUCAU_THAYDOI)"
        onClose={() => setDrawerOpen(false)}
        footer={
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              className={UI.btnSecondary}
            >
              Hủy
            </button>
            <button
              type="button"
              disabled={!isFormValid || accountExpiry.expired}
              onClick={async () => {
                setTouched({ maBanGhi: true, lyDo: true, canCu: true });
                if (!isFormValid) return;
                setErrorMsg(null);
                const res = await onCreateYeuCau({
                  TenBang: tenBangInput,
                  MaBanGhi: maBanGhiInput.trim(),
                  GiaTriCu: giaTriCuInput.trim() || '—',
                  GiaTriMoi: giaTriMoiInput.trim() || '—',
                  LyDo: lyDoInput.trim(),
                  CanCu: canCuInput.trim(),
                });
                if (res.ok) {
                  setLyDoInput('');
                  setTouched({});
                  setDrawerOpen(false);
                  setInfoMsg(`Đã tạo yêu cầu thay đổi cho ${tenBangInput} (${maBanGhiInput.trim()}).`);
                } else {
                  setErrorMsg(res.error ?? 'Không thể tạo yêu cầu thay đổi.');
                }
              }}
              className={UI.btnPrimary}
            >
              Lưu
            </button>
          </div>
        }
      >
        <div className="space-y-3.5">
          <div>
            <label htmlFor="yc-bang" className="block text-[13px] font-medium text-[#374151] mb-1">
              Tên bảng (TenBang) *
            </label>
            <select
              id="yc-bang"
              value={tenBangInput}
              onChange={(e) => setTenBangInput(e.target.value)}
              className={`${UI.select} w-full font-mono`}
            >
              {TEN_BANG_OPTIONS.map((tb) => (
                <option key={tb} value={tb}>
                  {tb}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="yc-mabg" className="block text-[13px] font-medium text-[#374151] mb-1">
              Mã bản ghi (MaBanGhi) *
            </label>
            <input
              id="yc-mabg"
              type="text"
              value={maBanGhiInput}
              onChange={(e) => setMaBanGhiInput(e.target.value)}
              onBlur={() => setTouched((p) => ({ ...p, maBanGhi: true }))}
              placeholder="HS26-0001"
              className={`${touched.maBanGhi && formErrors.maBanGhi ? UI.inputError : UI.input} w-full font-mono`}
            />
            <FieldError message={touched.maBanGhi ? formErrors.maBanGhi : null} />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="yc-cu" className="block text-[13px] font-medium text-[#374151] mb-1">
                Giá trị cũ
              </label>
              <input
                id="yc-cu"
                type="text"
                value={giaTriCuInput}
                onChange={(e) => setGiaTriCuInput(e.target.value)}
                className={`${UI.input} w-full font-mono`}
              />
            </div>
            <div>
              <label htmlFor="yc-moi" className="block text-[13px] font-medium text-[#374151] mb-1">
                Giá trị mới
              </label>
              <input
                id="yc-moi"
                type="text"
                value={giaTriMoiInput}
                onChange={(e) => setGiaTriMoiInput(e.target.value)}
                className={`${UI.input} w-full font-mono`}
              />
            </div>
          </div>

          <div>
            <label htmlFor="yc-cancu" className="block text-[13px] font-medium text-[#374151] mb-1">
              Căn cứ văn bản *
            </label>
            <input
              id="yc-cancu"
              type="text"
              value={canCuInput}
              onChange={(e) => setCanCuInput(e.target.value)}
              onBlur={() => setTouched((p) => ({ ...p, canCu: true }))}
              className={`${touched.canCu && formErrors.canCu ? UI.inputError : UI.input} w-full`}
            />
            <FieldError message={touched.canCu ? formErrors.canCu : null} />
          </div>

          <div>
            <label htmlFor="yc-lydo" className="block text-[13px] font-medium text-[#374151] mb-1">
              Lý do đề xuất *
            </label>
            <textarea
              id="yc-lydo"
              rows={3}
              value={lyDoInput}
              onChange={(e) => setLyDoInput(e.target.value)}
              onBlur={() => setTouched((p) => ({ ...p, lyDo: true }))}
              placeholder="Nhập lý do cần điều chỉnh dữ liệu..."
              className={`w-full px-3 py-2 text-[14px] bg-white rounded-[6px] border text-[#1F2937] focus:outline-none ${
                touched.lyDo && formErrors.lyDo
                  ? 'border-[#DC2626] focus:border-[#DC2626]'
                  : 'border-[#D1D5DB] focus:border-[#1F3D2B]'
              }`}
            />
            <FieldError message={touched.lyDo ? formErrors.lyDo : null} />
          </div>
        </div>
      </RightDrawer>

      {/* Confirm Duyệt / Từ chối */}
      <ConfirmDialog
        open={Boolean(pendingDecision)}
        title={
          pendingDecision?.decision === 'DA_DUYET'
            ? `Phê duyệt yêu cầu ${pendingDecision?.maYC}?`
            : `Từ chối yêu cầu ${pendingDecision?.maYC}?`
        }
        message="Hệ thống sẽ kiểm tra nguyên tắc phân tách nhiệm vụ (Người đề xuất ≠ Người duyệt) và ghi nhật ký."
        confirmLabel={pendingDecision?.decision === 'DA_DUYET' ? 'Duyệt' : 'Từ chối'}
        danger={pendingDecision?.decision === 'TU_CHOI'}
        onCancel={() => setPendingDecision(null)}
        onConfirm={async () => {
          if (!pendingDecision) return;
          const target = pendingDecision;
          setPendingDecision(null);
          setErrorMsg(null);
          setInfoMsg(null);
          const res = await onResolveYeuCau(target.maYC, target.decision);
          if (!res.ok) {
            setErrorMsg(res.error ?? 'Thao tác phê duyệt bị từ chối.');
          } else {
            setInfoMsg(
              target.decision === 'DA_DUYET'
                ? `Đã phê duyệt ${target.maYC}.`
                : `Đã từ chối ${target.maYC}.`
            );
          }
        }}
      />

      {/* Confirm Khóa mốc */}
      <ConfirmDialog
        open={Boolean(pendingLockMoc)}
        title={`Khóa mốc ${pendingLockMoc?.maMoc}?`}
        message={`Sau khi khóa "${pendingLockMoc?.tenMoc}", mọi chỉnh sửa hồ sơ trong giai đoạn này sẽ bị chặn.`}
        confirmLabel="Khóa mốc"
        danger
        onCancel={() => setPendingLockMoc(null)}
        onConfirm={() => {
          if (!pendingLockMoc) return;
          const m = pendingLockMoc;
          setPendingLockMoc(null);
          void onToggleMilestoneLock(m.maDot, m.maMoc, true);
        }}
      />

      {/* Step-Up Auth Modal */}
      {stepUpRequest && (
        <StepUpAuthModal
          open={true}
          actionType={stepUpRequest.actionType}
          actionTitle={
            stepUpRequest.actionType === 'MO_KHOA_HO_SO'
              ? 'Xác thực 2 lớp mở khóa mốc'
              : 'Xác thực 2 lớp xuất dữ liệu hàng loạt'
          }
          actionDescription={stepUpRequest.summary}
          currentUser={currentUser}
          onCancel={() => setStepUpRequest(null)}
          onVerified={async (verification) => {
            const fn = stepUpRequest.onDone;
            setStepUpRequest(null);
            await fn(verification);
          }}
        />
      )}
    </div>
  );
}

import React, { useEffect, useMemo, useState } from 'react';
import {
  Ban,
  Check,
  Eye,
  EyeOff,
  Printer,
  QrCode,
  ShieldCheck,
} from 'lucide-react';
import type { ReceivedApplicationSummary } from '../../../hooks/useAdmissionStore';
import type { DatabaseState, NGUOIDUNG, TrangThaiHoSo } from '../../../types/schema';
import { LABELS_GIOITINH, LABELS_VUNG } from '../../../types/schema';
import { decryptAesGcm } from '../../../utils/crypto';
import {
  LIFECYCLE_STAGES,
  evaluateSupplementReminders,
  getLifecycleStageIndex,
} from '../../../utils/intakeValidation';
import {
  type RunIsrReconError,
  type RunIsrReconOptions,
  type RunIsrReconResult,
  getApplicationReconSummary,
} from '../../../utils/isrEngine';
import { parseAndLookupQrCode } from '../../../utils/qrLookup';
import {
  type RolePermissionSet,
  canViewDangXacMinhDetail,
  canViewDiemRuiRo,
  canViewPhanLoaiSK,
  filterHosoByRoleScope,
  formatDangXacMinhForRole,
  isScoreOnlyScopedRole,
} from '../../../utils/rbac';
import {
  buildDiemXetTuyenMap,
  getCandidateVung,
  getHosoMissingDocLabels,
  getNguoiDungHoTen,
  getOpenPhieuBoSung,
  getTinhName,
} from '../../../utils/schemaHelpers';
import { getAllowedNextStatusesFromTable } from '../../../utils/stateMachine';
import { IsrVerifyModal } from '../../isr/IsrVerifyModal';
import {
  ConfirmDialog,
  EmptyTableRow,
  PaginationBar,
  RightDrawer,
  STATUS_CHIP_META,
  StatusChip,
  UI,
  formatDateVN,
} from '../../ui/AdminUi';
import { PrintDocumentModal, type PrintDocumentType } from './PrintDocumentModal';

interface TheoDoiHoSoViewProps {
  db: DatabaseState;
  permissions: RolePermissionSet;
  currentUser: NGUOIDUNG;
  systemDate: string;
  maskedCccdMap: Record<number, string>;
  initialSelectedMaHS?: string | null;
  onUpdateStatus: (
    maHS: string,
    nextStatus: TrangThaiHoSo,
    ghiChu: string,
    options?: { hanBoSung?: string; skipLockCheck?: boolean }
  ) => Promise<{ ok: boolean; error?: string }>;
  onCancelApplication: (
    maHS: string,
    lyDo: string
  ) => Promise<{ ok: boolean; error?: string }>;
  onResolveYeuCau: (
    maYC: number,
    decision: 'DA_DUYET' | 'TU_CHOI'
  ) => Promise<{ ok: boolean; error?: string }>;
  onVerifyIsrApplication: (
    maHS: string,
    options?: RunIsrReconOptions
  ) => Promise<RunIsrReconResult | RunIsrReconError>;
  onClearDangXacMinh: (
    maHS: string,
    lyDo: string
  ) => Promise<boolean>;
}

const ALL_STATUSES: TrangThaiHoSo[] = [
  'KHOI_TAO',
  'DA_NHAN',
  'HOP_LE',
  'CHO_BO_SUNG',
  'TRA_LAI',
  'DU_DK_XET',
  'TRUNG_TUYEN',
  'DU_BI',
  'KHONG_TRUNG_TUYEN',
  'CHO_PHUC_TRA',
  'DA_NHAP_HOC',
  'KHONG_NHAP_HOC',
];

const PAGE_SIZE = 50;

export function TheoDoiHoSoView({
  db,
  permissions,
  currentUser,
  systemDate,
  maskedCccdMap,
  initialSelectedMaHS,
  onUpdateStatus,
  onCancelApplication,
  onVerifyIsrApplication,
  onClearDangXacMinh,
}: TheoDoiHoSoViewProps) {
  const scoreOnlyMode = useMemo(
    () => isScoreOnlyScopedRole(currentUser.MaNhom),
    [currentUser.MaNhom]
  );
  const scopedHosoList = useMemo(
    () => filterHosoByRoleScope(db.HOSO, currentUser.MaNhom),
    [db.HOSO, currentUser.MaNhom]
  );
  const showPhanLoaiSK = canViewPhanLoaiSK(currentUser.MaNhom);
  const showDiemRuiRo = canViewDiemRuiRo(currentUser.MaNhom);
  const showXacMinhDetail = canViewDangXacMinhDetail(currentUser.MaNhom);

  const [filterCode, setFilterCode] = useState('');
  const [filterName, setFilterName] = useState('');
  const [filterDV, setFilterDV] = useState('ALL');
  const [filterNganh, setFilterNganh] = useState('ALL');
  const [filterStatus, setFilterStatus] = useState<string>('ALL');
  const [page, setPage] = useState(1);

  const [showQrBox, setShowQrBox] = useState(false);
  const [qrInput, setQrInput] = useState('');
  const [qrMsg, setQrMsg] = useState<string | null>(null);

  const [drawerMaHS, setDrawerMaHS] = useState<string | null>(initialSelectedMaHS ?? null);
  const [showDecrypted, setShowDecrypted] = useState(false);
  const [decryptedData, setDecryptedData] = useState<{
    diaChi: string;
    soDienThoai: string;
    email: string;
  } | null>(null);
  const [nextStatus, setNextStatus] = useState<TrangThaiHoSo | ''>('');
  const [statusNote, setStatusNote] = useState('');
  const [isUpdating, setIsUpdating] = useState(false);
  const [confirmCancelOpen, setConfirmCancelOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [isrVerifyMaHS, setIsrVerifyMaHS] = useState<string | null>(null);
  const [printPreview, setPrintPreview] = useState<{
    docType: PrintDocumentType;
    items: ReceivedApplicationSummary[];
  } | null>(null);

  useEffect(() => {
    if (initialSelectedMaHS) setDrawerMaHS(initialSelectedMaHS);
  }, [initialSelectedMaHS]);

  useEffect(() => {
    setPage(1);
  }, [filterCode, filterName, filterDV, filterNganh, filterStatus]);

  useEffect(() => {
    setShowDecrypted(false);
    setDecryptedData(null);
    setNextStatus('');
    setStatusNote('');
    setConfirmCancelOpen(false);
    setCancelReason('');
  }, [drawerMaHS]);

  const tsCbMap = useMemo(
    () => new Map(db.THISINH_CB.map((t) => [t.MaTS, t])),
    [db.THISINH_CB]
  );
  const tsBmMap = useMemo(
    () => new Map(db.THISINH_BM.map((t) => [t.MaTS, t])),
    [db.THISINH_BM]
  );
  const nganhMap = useMemo(
    () => new Map(db.NGANH.map((n) => [n.MaNganh, n.TenNganh])),
    [db.NGANH]
  );
  const dvMap = useMemo(
    () => new Map(db.DONVI_ST.map((d) => [d.MaDV, d.TenDV])),
    [db.DONVI_ST]
  );
  const loaiGtMap = useMemo(
    () => new Map(db.LOAIGIAYTO.map((g) => [g.MaLoaiGT, g.TenLoaiGT])),
    [db.LOAIGIAYTO]
  );
  const monMap = useMemo(
    () => new Map(db.MONTHI.map((m) => [m.MaMon, m.TenMon])),
    [db.MONTHI]
  );
  const diemXtMap = useMemo(
    () => buildDiemXetTuyenMap(db.NGUYENVONG),
    [db.NGUYENVONG]
  );

  const supplementReminders = useMemo(
    () => evaluateSupplementReminders(db, systemDate),
    [db, systemDate]
  );

  const filteredRows = useMemo(() => {
    const codeQ = filterCode.trim().toLowerCase();
    const nameQ = filterName.trim().toLowerCase();
    return scopedHosoList.filter((hs) => {
      const ts = tsCbMap.get(hs.MaTS);
      if (filterDV !== 'ALL' && hs.MaDV !== filterDV) return false;
      if (filterNganh !== 'ALL' && hs.MaNganh !== filterNganh) return false;
      if (filterStatus !== 'ALL' && hs.TrangThai !== filterStatus) return false;
      if (codeQ && !hs.MaHS.toLowerCase().includes(codeQ)) return false;
      if (nameQ && !scoreOnlyMode) {
        const hay = `${ts?.HoTen ?? ''} ${hs.MaTS}`.toLowerCase();
        if (!hay.includes(nameQ)) return false;
      }
      return true;
    });
  }, [
    filterCode,
    filterDV,
    filterName,
    filterNganh,
    filterStatus,
    scopedHosoList,
    scoreOnlyMode,
    tsCbMap,
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageRows = useMemo(
    () => filteredRows.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE),
    [filteredRows, safePage]
  );

  const selectedHs = useMemo(
    () => (drawerMaHS ? scopedHosoList.find((h) => h.MaHS === drawerMaHS) ?? null : null),
    [drawerMaHS, scopedHosoList]
  );
  const selectedTs = selectedHs ? tsCbMap.get(selectedHs.MaTS) ?? null : null;
  const selectedBm = selectedHs ? tsBmMap.get(selectedHs.MaTS) ?? null : null;
  const selectedOpenPhieu = selectedHs ? getOpenPhieuBoSung(db, selectedHs.MaHS) : undefined;

  const selectedHistory = useMemo(() => {
    if (!selectedHs) return [];
    return db.THEODOI_HS.filter((t) => t.MaHS === selectedHs.MaHS);
  }, [db.THEODOI_HS, selectedHs]);

  const selectedScores = useMemo(() => {
    if (!selectedHs) return [];
    return db.DIEMTHI.filter((d) => d.MaTS === selectedHs.MaTS);
  }, [db.DIEMTHI, selectedHs]);

  const selectedDocs = useMemo(() => {
    if (!selectedHs) return [];
    return db.HOSO_GIAYTO.filter((g) => g.MaHS === selectedHs.MaHS);
  }, [db.HOSO_GIAYTO, selectedHs]);

  const allowedNextStatuses = useMemo(() => {
    if (!selectedHs) return [];
    return getAllowedNextStatusesFromTable(
      db.CHUYEN_TRANGTHAI_HOPLE,
      selectedHs.TrangThai,
      currentUser.MaNhom
    );
  }, [currentUser.MaNhom, db.CHUYEN_TRANGTHAI_HOPLE, selectedHs]);

  const activeStageIndex = selectedHs ? getLifecycleStageIndex(selectedHs.TrangThai) : 0;

  const isrSummary = useMemo(
    () => (selectedHs ? getApplicationReconSummary(db, selectedHs.MaHS) : null),
    [db, selectedHs]
  );

  const handleToggleDecrypt = async () => {
    if (!selectedBm || !permissions.canViewSensitiveDecrypted) return;
    if (showDecrypted) {
      setShowDecrypted(false);
      return;
    }
    const [diaChi, soDienThoai, email] = await Promise.all([
      decryptAesGcm(selectedBm.DiaChi_MaHoa),
      decryptAesGcm(selectedBm.SoDienThoai_MaHoa),
      selectedBm.Email_MaHoa ? decryptAesGcm(selectedBm.Email_MaHoa) : Promise.resolve('—'),
    ]);
    setDecryptedData({ diaChi, soDienThoai, email });
    setShowDecrypted(true);
  };

  const handleQrSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = parseAndLookupQrCode(qrInput, db);
    if (res.found && res.hoso) {
      setQrMsg(
        res.integrityVerified ? `Khớp ${res.hoso.MaHS}` : `${res.hoso.MaHS} (mã kiểm tra lệch)`
      );
      setDrawerMaHS(res.hoso.MaHS);
    } else {
      setQrMsg('Không tìm thấy hồ sơ');
    }
  };

  const openPrintForHs = (hs: DatabaseState['HOSO'][number], docType: PrintDocumentType) => {
    const ts = tsCbMap.get(hs.MaTS);
    const phieu = getOpenPhieuBoSung(db, hs.MaHS);
    setPrintPreview({
      docType,
      items: [
        {
          MaHS: hs.MaHS,
          MaTS: hs.MaTS,
          HoTen: scoreOnlyMode ? '[Ẩn]' : (ts?.HoTen ?? String(hs.MaTS)),
          CCCD_Masked: maskedCccdMap[hs.MaTS] ?? '************',
          MaDot: hs.MaDot,
          MaDV: hs.MaDV,
          SoCongVan: '',
          MaNganh: hs.MaNganh,
          MaToHop: hs.MaToHop,
          DiemXetTuyen: diemXtMap.get(hs.MaHS) ?? 0,
          TrangThai: hs.TrangThai,
          NgayNhan: hs.NgayNhan,
          HanBoSung: phieu?.HanBoSung,
          GiayToThieu: getHosoMissingDocLabels(db, hs.MaHS),
          LyDo: getHosoMissingDocLabels(db, hs.MaHS).join(', '),
        },
      ],
    });
  };

  return (
    <div className="space-y-4">
      <div className={UI.filterBar}>
        <input
          type="text"
          aria-label="Lọc theo mã hồ sơ"
          value={filterCode}
          onChange={(e) => setFilterCode(e.target.value)}
          placeholder="Mã HS"
          className={`${UI.input} w-28 font-mono`}
        />
        {!scoreOnlyMode && (
          <input
            type="text"
            aria-label="Lọc theo họ tên"
            value={filterName}
            onChange={(e) => setFilterName(e.target.value)}
            placeholder="Họ tên"
            className={`${UI.input} w-44`}
          />
        )}
        <select
          aria-label="Lọc đơn vị"
          value={filterDV}
          onChange={(e) => setFilterDV(e.target.value)}
          className={UI.select}
        >
          <option value="ALL">Tất cả đơn vị</option>
          {db.DONVI_ST.map((d) => (
            <option key={d.MaDV} value={d.MaDV}>
              {d.TenDV}
            </option>
          ))}
        </select>
        <select
          aria-label="Lọc ngành"
          value={filterNganh}
          onChange={(e) => setFilterNganh(e.target.value)}
          className={UI.select}
        >
          <option value="ALL">Tất cả ngành</option>
          {db.NGANH.map((n) => (
            <option key={n.MaNganh} value={n.MaNganh}>
              {n.MaNganh} — {n.TenNganh}
            </option>
          ))}
        </select>
        <select
          aria-label="Lọc trạng thái"
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value)}
          className={UI.select}
        >
          <option value="ALL">Tất cả trạng thái</option>
          {ALL_STATUSES.map((st) => (
            <option key={st} value={st}>
              {STATUS_CHIP_META[st].label}
            </option>
          ))}
        </select>

        <div className="ml-auto flex items-center gap-2">
          {supplementReminders.quaHanCount + supplementReminders.ganHanCount > 0 && (
            <button
              type="button"
              onClick={() => setFilterStatus('CHO_BO_SUNG')}
              className="h-8 px-2.5 rounded-[6px] bg-[#FEF9C3] text-[#854D0E] text-[12px] font-medium cursor-pointer whitespace-nowrap"
            >
              Sắp/quá hạn BS: {supplementReminders.quaHanCount + supplementReminders.ganHanCount}
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowQrBox((v) => !v)}
            className={UI.btnSecondary}
          >
            <QrCode className="w-3.5 h-3.5" />
            <span>Tra QR</span>
          </button>
        </div>
      </div>

      {showQrBox && (
        <form onSubmit={handleQrSubmit} className={`${UI.filterBar} -mt-2`}>
          <input
            type="text"
            value={qrInput}
            onChange={(e) => setQrInput(e.target.value)}
            placeholder="MTA|GBNH|HS26-0001|... hoặc Mã HS"
            className={`${UI.input} flex-1 font-mono`}
          />
          <button type="submit" className={UI.btnPrimary}>
            Tra cứu
          </button>
          {qrMsg && <span className="text-[12px] text-[#4B5563]">{qrMsg}</span>}
        </form>
      )}

      <div className={UI.tableWrap}>
        <div className="overflow-x-auto max-h-[620px]">
          <table className="w-full text-[13px] border-collapse">
            <thead>
              <tr className={UI.tableHeadRow}>
                <th className="py-2.5 px-3 whitespace-nowrap">Mã HS</th>
                <th className="py-2.5 px-3 whitespace-nowrap">
                  {scoreOnlyMode ? 'Mã TS' : 'Họ tên'}
                </th>
                {!scoreOnlyMode && <th className="py-2.5 px-3 whitespace-nowrap">CCCD</th>}
                <th className="py-2.5 px-3 whitespace-nowrap">Đơn vị</th>
                <th className="py-2.5 px-3 whitespace-nowrap">Ngành</th>
                <th className="py-2.5 px-3 whitespace-nowrap">Tổ hợp</th>
                <th className="py-2.5 px-3 text-right whitespace-nowrap">ĐXT</th>
                <th className="py-2.5 px-3 whitespace-nowrap">Trạng thái</th>
                <th className="py-2.5 px-3 text-right whitespace-nowrap">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {pageRows.length === 0 ? (
                <EmptyTableRow colSpan={scoreOnlyMode ? 8 : 9} />
              ) : (
                pageRows.map((hs) => {
                  const ts = tsCbMap.get(hs.MaTS);
                  const dxt = diemXtMap.get(hs.MaHS) ?? 0;
                  const xmLabel = formatDangXacMinhForRole(hs.DangXacMinh, currentUser.MaNhom);
                  return (
                    <tr
                      key={hs.MaHS}
                      onClick={() => setDrawerMaHS(hs.MaHS)}
                      className={`${UI.tableRow} cursor-pointer ${
                        drawerMaHS === hs.MaHS ? 'bg-[#ECFDF5]' : ''
                      }`}
                    >
                      <td className="py-2 px-3 font-mono font-medium text-[#1F3D2B] whitespace-nowrap">
                        {hs.MaHS}
                      </td>
                      <td className="py-2 px-3 font-medium text-[#1F2937] max-w-[180px] truncate">
                        {scoreOnlyMode ? hs.MaTS : (ts?.HoTen ?? hs.MaTS)}
                      </td>
                      {!scoreOnlyMode && (
                        <td className="py-2 px-3 font-mono text-[12px] text-[#6B7280] whitespace-nowrap">
                          {maskedCccdMap[hs.MaTS] ?? '—'}
                        </td>
                      )}
                      <td className="py-2 px-3 text-[#4B5563] max-w-[150px] truncate">
                        {dvMap.get(hs.MaDV) ?? hs.MaDV}
                      </td>
                      <td className="py-2 px-3 text-[#4B5563] whitespace-nowrap">
                        {hs.MaNganh}
                      </td>
                      <td className="py-2 px-3 font-mono text-[12px] text-[#4B5563] whitespace-nowrap">
                        {hs.MaToHop}
                      </td>
                      <td className="py-2 px-3 text-right font-mono font-semibold text-[#1F2937] whitespace-nowrap">
                        {dxt.toFixed(2)}
                      </td>
                      <td className="py-2 px-3 whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <StatusChip status={hs.TrangThai} compact />
                          {xmLabel && (
                            <span className="px-1.5 py-0.5 rounded text-[11px] font-medium bg-[#FEF3C7] text-[#92400E]">
                              {xmLabel}
                            </span>
                          )}
                        </div>
                      </td>
                      <td
                        className="py-2 px-3 text-right whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          title="Chi tiết"
                          aria-label={`Chi tiết ${hs.MaHS}`}
                          onClick={() => setDrawerMaHS(hs.MaHS)}
                          className={UI.btnIcon}
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          title="In"
                          aria-label={`In ${hs.MaHS}`}
                          onClick={() =>
                            openPrintForHs(
                              hs,
                              hs.TrangThai === 'CHO_BO_SUNG' ? 'PHIEU_BO_SUNG' : 'BIEN_NHAN'
                            )
                          }
                          className={UI.btnIcon}
                        >
                          <Printer className="w-4 h-4" />
                        </button>
                        {permissions.canVerifyIsrHoSo && (
                          <button
                            type="button"
                            title="Xác minh"
                            aria-label={`Xác minh ${hs.MaHS}`}
                            onClick={() => setIsrVerifyMaHS(hs.MaHS)}
                            className={UI.btnIcon}
                          >
                            <ShieldCheck className="w-4 h-4" />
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
        <PaginationBar
          page={safePage}
          totalPages={totalPages}
          totalItems={filteredRows.length}
          pageSize={PAGE_SIZE}
          onPageChange={setPage}
        />
      </div>

      <RightDrawer
        open={Boolean(selectedHs)}
        title={
          selectedHs
            ? `${selectedHs.MaHS}${!scoreOnlyMode && selectedTs ? ` · ${selectedTs.HoTen}` : ''}`
            : ''
        }
        subtitle={
          selectedHs ? `${selectedHs.MaDot} · ${dvMap.get(selectedHs.MaDV) ?? selectedHs.MaDV}` : undefined
        }
        onClose={() => setDrawerMaHS(null)}
        headerActions={
          selectedHs && (
            <>
              <button
                type="button"
                onClick={() =>
                  openPrintForHs(
                    selectedHs,
                    selectedHs.TrangThai === 'CHO_BO_SUNG' ? 'PHIEU_BO_SUNG' : 'BIEN_NHAN'
                  )
                }
                className={UI.btnSecondary}
              >
                <Printer className="w-3.5 h-3.5" />
                <span>In</span>
              </button>
              {permissions.canVerifyIsrHoSo && (
                <button
                  type="button"
                  onClick={() => setIsrVerifyMaHS(selectedHs.MaHS)}
                  className={UI.btnSecondary}
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Xác minh</span>
                </button>
              )}
            </>
          )
        }
      >
        {selectedHs && (
          <div className="space-y-5">
            <section className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <StatusChip status={selectedHs.TrangThai} />
                  {formatDangXacMinhForRole(selectedHs.DangXacMinh, currentUser.MaNhom) && (
                    <span className="px-2 py-0.5 rounded-[4px] text-[12px] font-semibold bg-[#FEF3C7] text-[#92400E]">
                      {formatDangXacMinhForRole(selectedHs.DangXacMinh, currentUser.MaNhom)}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  {isrSummary && isrSummary.ketQuaList.length > 0 && showXacMinhDetail && (
                    <span className="text-[12px] font-mono text-[#4B5563]">
                      TS:{' '}
                      {isrSummary.isFlagged
                        ? `Nghi vấn (${isrSummary.dauHieuList.length || 1})`
                        : 'Khớp'}
                    </span>
                  )}
                  {selectedHs.DangXacMinh === 1 && showXacMinhDetail && (
                    <button
                      type="button"
                      onClick={() =>
                        void onClearDangXacMinh(
                          selectedHs.MaHS,
                          'Đã hoàn thành đối chiếu, gỡ cờ xác minh'
                        )
                      }
                      className={UI.btnSecondary}
                    >
                      Gỡ cờ xác minh
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-[13px] bg-[#F9FAFB] border border-[#E5E7EB] rounded-[6px] p-3.5">
                {!scoreOnlyMode && selectedTs && (
                  <>
                    <div>
                      <span className="text-[#6B7280] text-[12px] block">Họ tên</span>
                      <span className="font-semibold text-[#1F2937]">{selectedTs.HoTen}</span>
                    </div>
                    <div>
                      <span className="text-[#6B7280] text-[12px] block">CCCD</span>
                      <span className="font-mono text-[#1F2937]">
                        {maskedCccdMap[selectedHs.MaTS] ?? '—'}
                      </span>
                    </div>
                    <div>
                      <span className="text-[#4B5563] text-[12px] block">Ngày sinh / Giới tính</span>
                      <span>
                        {formatDateVN(selectedTs.NgaySinh)} · {LABELS_GIOITINH[selectedTs.GioiTinh]}
                      </span>
                    </div>
                    <div>
                      <span className="text-[#4B5563] text-[12px] block">Tỉnh / Vùng</span>
                      <span>
                        {getTinhName(db.TINH, selectedTs.MaTinh)} (
                        {LABELS_VUNG[getCandidateVung(db.TINH, selectedTs.MaTinh)]})
                      </span>
                    </div>
                  </>
                )}
                <div>
                  <span className="text-[#4B5563] text-[12px] block">Ngành / Tổ hợp</span>
                  <span className="font-medium">
                    {nganhMap.get(selectedHs.MaNganh) ?? selectedHs.MaNganh} ({selectedHs.MaToHop})
                  </span>
                </div>
                <div>
                  <span className="text-[#4B5563] text-[12px] block">Điểm xét tuyển</span>
                  <span className="font-mono font-bold text-[#1F3D2B] tabular-nums">
                    {(diemXtMap.get(selectedHs.MaHS) ?? 0).toFixed(2)}
                  </span>
                </div>
                <div>
                  <span className="text-[#4B5563] text-[12px] block">Ngày nhận</span>
                  <span className="font-mono tabular-nums">{formatDateVN(selectedHs.NgayNhan)}</span>
                </div>
                {selectedOpenPhieu && (
                  <div>
                    <span className="text-[#4B5563] text-[12px] block">Hạn bổ sung</span>
                    <span className="font-mono text-[#92400E] font-medium tabular-nums">
                      {formatDateVN(selectedOpenPhieu.HanBoSung)}
                    </span>
                  </div>
                )}
                {showPhanLoaiSK && (
                  <div>
                    <span className="text-[#4B5563] text-[12px] block">Phân loại sức khỏe</span>
                    <span className="font-mono font-semibold text-[#1F2937]">
                      Loại {selectedHs.PhanLoaiSK} ({selectedHs.KQSucKhoe})
                    </span>
                  </div>
                )}
                {showDiemRuiRo && (
                  <div>
                    <span className="text-[#4B5563] text-[12px] block">Điểm rủi ro</span>
                    <span className="font-mono font-semibold text-[#1F2937]">
                      {selectedHs.DiemRuiRo}/100
                    </span>
                  </div>
                )}
              </div>

              {!scoreOnlyMode && selectedBm && (
                <div className="border border-[#E5E7EB] rounded-[6px] p-3 text-[13px] space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-[#374151]">Thông tin bảo mật (THISINH_BM)</span>
                    {permissions.canViewSensitiveDecrypted && (
                      <button
                        type="button"
                        onClick={() => void handleToggleDecrypt()}
                        className="text-[12px] font-medium text-[#1F3D2B] hover:text-[#2F6B45] inline-flex items-center gap-1 cursor-pointer"
                      >
                        {showDecrypted ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                        <span>{showDecrypted ? 'Ẩn bản rõ' : 'Giải mã'}</span>
                      </button>
                    )}
                  </div>
                  {showDecrypted && decryptedData ? (
                    <div className="space-y-1 text-[13px] text-[#1F2937]">
                      <div><span className="text-[#6B7280]">Địa chỉ:</span> {decryptedData.diaChi}</div>
                      <div><span className="text-[#6B7280]">Số điện thoại:</span> {decryptedData.soDienThoai}</div>
                      <div><span className="text-[#6B7280]">Email:</span> {decryptedData.email}</div>
                    </div>
                  ) : (
                    <div className="space-y-1 font-mono text-[11px] text-[#6B7280]">
                      <div className="truncate">DiaChi_MaHoa: {selectedBm.DiaChi_MaHoa}</div>
                      <div className="truncate">SoDienThoai_MaHoa: {selectedBm.SoDienThoai_MaHoa}</div>
                      <div className="truncate">SoCCCD_Bam: {selectedBm.SoCCCD_Bam}</div>
                    </div>
                  )}
                </div>
              )}
            </section>

            <section className="space-y-2">
              <h3 className="text-[13px] font-semibold text-[#374151]">Tiến trình hồ sơ</h3>
              <div className="border border-[#E5E7EB] rounded-[6px] p-3.5 overflow-x-auto">
                <ol className="flex items-center justify-between min-w-[460px] gap-1">
                  {LIFECYCLE_STAGES.map((stage, idx) => {
                    const isDone = idx < activeStageIndex;
                    const isCurrent = idx === activeStageIndex;
                    return (
                      <li key={stage.stepNumber} className="flex-1 flex flex-col items-center relative">
                        <div className="flex items-center w-full">
                          <div
                            className={`h-0.5 flex-1 ${
                              idx === 0
                                ? 'bg-transparent'
                                : isDone || isCurrent
                                  ? 'bg-[#2F6B45]'
                                  : 'bg-[#E5E7EB]'
                            }`}
                          />
                          <div
                            className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-semibold shrink-0 ${
                              isCurrent
                                ? 'bg-[#1F3D2B] text-white ring-2 ring-[#2F6B45]/25'
                                : isDone
                                  ? 'bg-[#2F6B45] text-white'
                                  : 'bg-[#F3F4F6] text-[#9CA3AF] border border-[#E5E7EB]'
                            }`}
                          >
                            {isDone ? <Check className="w-3.5 h-3.5" /> : idx + 1}
                          </div>
                          <div
                            className={`h-0.5 flex-1 ${
                              idx === LIFECYCLE_STAGES.length - 1
                                ? 'bg-transparent'
                                : isDone
                                  ? 'bg-[#2F6B45]'
                                  : 'bg-[#E5E7EB]'
                            }`}
                          />
                        </div>
                        <span
                          className={`mt-1.5 text-[11px] text-center leading-tight ${
                            isCurrent
                              ? 'font-semibold text-[#1F3D2B]'
                              : isDone
                                ? 'text-[#2F6B45]'
                                : 'text-[#9CA3AF]'
                          }`}
                        >
                          {stage.title}
                        </span>
                      </li>
                    );
                  })}
                </ol>
              </div>
            </section>

            {(selectedScores.length > 0 || selectedDocs.length > 0) && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[12px]">
                {selectedScores.length > 0 && (
                  <div className="border border-[#E5E7EB] rounded-[6px] p-3">
                    <div className="font-semibold text-[#374151] mb-1.5">Điểm thi</div>
                    <div className="space-y-1">
                      {selectedScores.map((s) => (
                        <div key={`${s.MaTS}-${s.NamThi}-${s.MaMon}`} className="flex justify-between">
                          <span className="text-[#4B5563]">{monMap.get(s.MaMon) ?? s.MaMon}</span>
                          <span className="font-mono font-semibold">{s.Diem.toFixed(2)}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                {selectedDocs.length > 0 && (
                  <div className="border border-[#E5E7EB] rounded-[6px] p-3">
                    <div className="font-semibold text-[#374151] mb-1.5">Giấy tờ</div>
                    <div className="space-y-1">
                      {selectedDocs.map((g) => (
                        <div key={g.MaLoaiGT} className="flex justify-between gap-2">
                          <span className="text-[#4B5563] truncate">
                            {loaiGtMap.get(g.MaLoaiGT) ?? g.MaLoaiGT}
                          </span>
                          <span
                            className={`font-medium shrink-0 ${
                              g.TinhTrang === 'HOP_LE' ? 'text-[#166534]' : 'text-[#B91C1C]'
                            }`}
                          >
                            {g.TinhTrang === 'HOP_LE'
                              ? 'Đủ'
                              : g.TinhTrang === 'KHONG_HOP_LE'
                                ? 'Không hợp lệ'
                                : 'Thiếu'}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {permissions.canUpdateApplicationStatus && allowedNextStatuses.length > 0 && (
              <section className="border border-[#E5E7EB] rounded-[6px] p-3.5 space-y-2.5 bg-[#FAFBFB]">
                <div className="text-[13px] font-semibold text-[#374151]">Cập nhật trạng thái</div>
                <div className="flex flex-wrap gap-2">
                  <select
                    aria-label="Trạng thái mới"
                    value={nextStatus}
                    onChange={(e) => setNextStatus(e.target.value as TrangThaiHoSo)}
                    className={`${UI.select} flex-1 min-w-[160px]`}
                  >
                    <option value="">Chọn trạng thái</option>
                    {allowedNextStatuses.map((st) => (
                      <option key={st} value={st}>
                        {STATUS_CHIP_META[st].label}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={statusNote}
                    onChange={(e) => setStatusNote(e.target.value)}
                    placeholder="Ghi chú"
                    className={`${UI.input} flex-1 min-w-[160px]`}
                  />
                  <button
                    type="button"
                    disabled={!nextStatus || isUpdating}
                    onClick={async () => {
                      if (!nextStatus) return;
                      setIsUpdating(true);
                      await onUpdateStatus(
                        selectedHs.MaHS,
                        nextStatus,
                        statusNote || 'Cập nhật trạng thái'
                      );
                      setIsUpdating(false);
                      setNextStatus('');
                      setStatusNote('');
                    }}
                    className={UI.btnPrimary}
                  >
                    Lưu
                  </button>
                </div>

                {selectedHs.TrangThai !== 'TRA_LAI' &&
                  allowedNextStatuses.includes('TRA_LAI') && (
                    <div className="pt-2 border-t border-[#E5E7EB]">
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          type="text"
                          value={cancelReason}
                          onChange={(e) => setCancelReason(e.target.value)}
                          placeholder="Lý do hủy hồ sơ *"
                          className={`${UI.input} flex-1 min-w-[180px]`}
                        />
                        <button
                          type="button"
                          disabled={!cancelReason.trim()}
                          onClick={() => setConfirmCancelOpen(true)}
                          className={UI.btnDanger}
                        >
                          <Ban className="w-3.5 h-3.5" />
                          <span>Hủy hồ sơ</span>
                        </button>
                      </div>
                    </div>
                  )}
              </section>
            )}

            <section className="space-y-2">
              <h3 className="text-[13px] font-semibold text-[#374151]">
                Lịch sử xử lý ({selectedHistory.length})
              </h3>
              <div className="border border-[#E5E7EB] rounded-[6px] overflow-hidden">
                <table className="w-full text-[12px] border-collapse">
                  <thead>
                    <tr className="bg-[#F9FAFB] border-b border-[#E5E7EB] text-left font-semibold text-[#374151]">
                      <th className="py-2 px-3 text-right whitespace-nowrap">Thời điểm</th>
                      <th className="py-2 px-3 whitespace-nowrap">Trạng thái</th>
                      <th className="py-2 px-3 whitespace-nowrap">Người thực hiện</th>
                      <th className="py-2 px-3">Ghi chú</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selectedHistory.length === 0 ? (
                      <EmptyTableRow colSpan={4} />
                    ) : (
                      selectedHistory.map((td) => (
                        <tr key={td.MaTD} className={UI.tableRow}>
                          <td className="py-2 px-3 text-right font-mono text-[#4B5563] whitespace-nowrap tabular-nums">
                            {formatDateVN(td.ThoiDiem, true)}
                          </td>
                          <td className="py-2 px-3 whitespace-nowrap">
                            <StatusChip status={td.TrangThaiMoi} compact />
                          </td>
                          <td className="py-2 px-3 text-[#374151] whitespace-nowrap">
                            {getNguoiDungHoTen(db.NGUOIDUNG, td.NguoiThucHien)}
                          </td>
                          <td className="py-2 px-3 text-[#4B5563]">{td.GhiChu ?? ''}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        )}
      </RightDrawer>

      <ConfirmDialog
        open={confirmCancelOpen && Boolean(selectedHs)}
        title={`Hủy hồ sơ ${selectedHs?.MaHS ?? ''}?`}
        message={`Hồ sơ sẽ chuyển sang trạng thái Đã hủy (không xóa vật lý). Lý do: ${cancelReason}`}
        confirmLabel="Xác nhận"
        danger
        onCancel={() => setConfirmCancelOpen(false)}
        onConfirm={async () => {
          if (!selectedHs) return;
          await onCancelApplication(selectedHs.MaHS, cancelReason);
          setConfirmCancelOpen(false);
          setCancelReason('');
        }}
      />

      {printPreview && (
        <PrintDocumentModal
          docType={printPreview.docType}
          items={printPreview.items}
          officerName={currentUser.HoTen}
          nganhMap={nganhMap}
          donViTen={dvMap.get(printPreview.items[0]?.MaDV ?? '') ?? ''}
          onClose={() => setPrintPreview(null)}
        />
      )}

      <IsrVerifyModal
        isOpen={Boolean(isrVerifyMaHS)}
        maHS={isrVerifyMaHS}
        db={db}
        currentUser={currentUser}
        onVerifyIsrApplication={onVerifyIsrApplication}
        onClose={() => setIsrVerifyMaHS(null)}
      />
    </div>
  );
}

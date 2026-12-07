import React, { useEffect, useMemo, useState } from 'react';
import type { ReceivedApplicationSummary } from '../../hooks/useAdmissionStore';
import type {
  DatabaseState,
  GioiTinh,
  NGUOIDUNG,
  ToHopXetTuyen,
  TrangThaiHoSo,
} from '../../types/schema';
import type {
  RunIsrReconError,
  RunIsrReconOptions,
  RunIsrReconResult,
} from '../../utils/isrEngine';
import { type RolePermissionSet, filterHosoByRoleScope } from '../../utils/rbac';
import { PageHeader, TabBar } from '../ui/AdminUi';
import { TheoDoiHoSoView } from './hoso/TheoDoiHoSoView';
import { TiepNhanHoSoView } from './hoso/TiepNhanHoSoView';

export interface SingleIntakeInput {
  MaDot: string;
  MaDV: string;
  SoCongVan: string;
  HoTen: string;
  NgaySinh: string;
  GioiTinh: GioiTinh;
  SoCCCD: string;
  MaTinh: string;
  MaKV: string;
  MaDT?: string;
  DiaChi: string;
  SoDienThoai: string;
  Email?: string;
  MaNganh: string;
  MaToHop: ToHopXetTuyen;
  KQLyLich: 'DAT' | 'KHONG_DAT';
  PhanLoaiSK: number;
  KQSucKhoe: 'DAT' | 'KHONG_DAT';
  DiemMon1: number;
  DiemMon2: number;
  DiemMon3: number;
  GiayToCoSan: string[];
  GhiChu?: string;
}

export interface BatchIntakeRowInput {
  HoTen: string;
  NgaySinh: string;
  GioiTinh: GioiTinh;
  SoCCCD: string;
  MaTinh: string;
  MaKV: string;
  MaDT?: string;
  MaNganh: string;
  MaToHop: ToHopXetTuyen;
  KQLyLich: 'DAT' | 'KHONG_DAT';
  PhanLoaiSK: number;
  KQSucKhoe: 'DAT' | 'KHONG_DAT';
  DiemMon1: number;
  DiemMon2: number;
  DiemMon3: number;
  DuGiayTo: boolean;
}

interface HoSoModuleProps {
  db: DatabaseState;
  permissions: RolePermissionSet;
  currentUser: NGUOIDUNG;
  systemDate: string;
  maskedCccdMap: Record<number, string>;
  requestedSubTab?: string | null;
  onSubTabChange?: (sub: string) => void;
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

type HoSoSubScreen = 'TIEP_NHAN' | 'THEO_DOI';

export function HoSoModule({
  db,
  permissions,
  currentUser,
  systemDate,
  maskedCccdMap,
  requestedSubTab,
  onSubTabChange,
  onReceiveSingle,
  onReceiveBatch,
  onUpdateStatus,
  onCancelApplication,
  onResolveYeuCau,
  onVerifyIsrApplication,
  onClearDangXacMinh,
}: HoSoModuleProps) {
  const [subScreen, setSubScreen] = useState<HoSoSubScreen>(
    requestedSubTab === 'theo_doi'
      ? 'THEO_DOI'
      : requestedSubTab === 'tiep_nhan'
        ? 'TIEP_NHAN'
        : permissions.canReceiveApplication
          ? 'TIEP_NHAN'
          : 'THEO_DOI'
  );
  const [focusMaHS, setFocusMaHS] = useState<string | null>(null);

  useEffect(() => {
    if (requestedSubTab === 'tiep_nhan') setSubScreen('TIEP_NHAN');
    else if (requestedSubTab === 'theo_doi') setSubScreen('THEO_DOI');
  }, [requestedSubTab]);

  const handleChangeSub = (next: HoSoSubScreen) => {
    setSubScreen(next);
    onSubTabChange?.(next === 'TIEP_NHAN' ? 'tiep_nhan' : 'theo_doi');
  };

  const scopedCount = useMemo(
    () => filterHosoByRoleScope(db.HOSO, currentUser.MaNhom).length,
    [db.HOSO, currentUser.MaNhom]
  );

  return (
    <div>
      <PageHeader
        title={subScreen === 'TIEP_NHAN' ? 'Tiếp nhận hồ sơ' : 'Theo dõi hồ sơ'}
        cnCode={subScreen === 'TIEP_NHAN' ? 'CN2.1–2.2' : 'CN2.3–2.4'}
      />

      <TabBar<HoSoSubScreen>
        activeKey={subScreen}
        onChange={handleChangeSub}
        tabs={[
          { key: 'TIEP_NHAN', label: 'Tiếp nhận' },
          { key: 'THEO_DOI', label: 'Theo dõi', count: scopedCount },
        ]}
      />

      {subScreen === 'TIEP_NHAN' ? (
        <TiepNhanHoSoView
          db={db}
          officerName={currentUser.HoTen}
          systemDate={systemDate}
          canReceive={permissions.canReceiveApplication}
          onReceiveSingle={onReceiveSingle}
          onReceiveBatch={onReceiveBatch}
          onInspectCreated={(maHS) => {
            setFocusMaHS(maHS);
            handleChangeSub('THEO_DOI');
          }}
        />
      ) : (
        <TheoDoiHoSoView
          db={db}
          permissions={permissions}
          currentUser={currentUser}
          systemDate={systemDate}
          maskedCccdMap={maskedCccdMap}
          initialSelectedMaHS={focusMaHS}
          onUpdateStatus={onUpdateStatus}
          onCancelApplication={onCancelApplication}
          onResolveYeuCau={onResolveYeuCau}
          onVerifyIsrApplication={onVerifyIsrApplication}
          onClearDangXacMinh={onClearDangXacMinh}
        />
      )}
    </div>
  );
}

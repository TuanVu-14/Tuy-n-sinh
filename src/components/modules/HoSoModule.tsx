import React, { useEffect, useMemo, useState } from 'react';
import type { ReceivedApplicationSummary } from '../../hooks/useAdmissionStore';
import type { DatabaseState, NGUOIDUNG, TrangThaiHoSo } from '../../types/schema';
import type { IntakeCandidateDraft } from '../../utils/intakeValidation';
import type {
  RunIsrVerificationError,
  RunIsrVerificationOptions,
  RunIsrVerificationResult,
} from '../../utils/isrEngine';
import { type RolePermissions, filterHosoByRoleScope } from '../../utils/rbac';
import { PageHeader, TabBar } from '../ui/AdminUi';
import { TheoDoiHoSoView } from './hoso/TheoDoiHoSoView';
import { TiepNhanHoSoView } from './hoso/TiepNhanHoSoView';

interface HoSoModuleProps {
  db: DatabaseState;
  permissions: RolePermissions;
  currentUser: NGUOIDUNG;
  systemDate: string;
  requestedSubTab?: string | null;
  onSubTabChange?: (sub: string) => void;
  onReceiveSingle: (
    draft: IntakeCandidateDraft
  ) => Promise<{ ok: boolean; error?: string; received?: ReceivedApplicationSummary }>;
  onReceiveBatch: (
    drafts: IntakeCandidateDraft[],
    batchFileName: string,
    declaredDispatchCount?: number
  ) => Promise<ReceivedApplicationSummary[]>;
  onUpdateStatus: (
    maHS: string,
    nextStatus: TrangThaiHoSo,
    ghiChu: string,
    updatedScore?: number
  ) => Promise<boolean>;
  onCancelApplication: (
    maHS: string,
    lyDo: string
  ) => Promise<{ ok: true } | { ok: false; error: string }>;
  onResolveYeuCau: (
    maYC: string,
    decision: 'DA_DUYET' | 'TU_CHOI'
  ) => Promise<{ ok: true } | { ok: false; error: string }>;
  onVerifyIsrApplication: (
    maHS: string,
    options?: RunIsrVerificationOptions
  ) => Promise<RunIsrVerificationResult | RunIsrVerificationError>;
}

type HoSoSubScreen = 'TIEP_NHAN' | 'THEO_DOI';

export function HoSoModule({
  db,
  permissions,
  currentUser,
  systemDate,
  requestedSubTab,
  onSubTabChange,
  onReceiveSingle,
  onReceiveBatch,
  onUpdateStatus,
  onCancelApplication,
  onResolveYeuCau,
  onVerifyIsrApplication,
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
          initialSelectedMaHS={focusMaHS}
          onUpdateStatus={onUpdateStatus}
          onCancelApplication={onCancelApplication}
          onResolveYeuCau={onResolveYeuCau}
          onVerifyIsrApplication={onVerifyIsrApplication}
        />
      )}
    </div>
  );
}

import React, { useMemo, useState } from 'react';
import { ClipboardCheck, FileInput } from 'lucide-react';
import type { ReceivedApplicationSummary } from '../../hooks/useAdmissionStore';
import type { DatabaseState, NGUOIDUNG, TrangThaiHoSo } from '../../types/schema';
import type { IntakeCandidateDraft } from '../../utils/intakeValidation';
import type {
  RunIsrVerificationError,
  RunIsrVerificationOptions,
  RunIsrVerificationResult,
} from '../../utils/isrEngine';
import { type RolePermissions, filterHosoByRoleScope } from '../../utils/rbac';
import { TheoDoiHoSoView } from './hoso/TheoDoiHoSoView';
import { TiepNhanHoSoView } from './hoso/TiepNhanHoSoView';

interface HoSoModuleProps {
  db: DatabaseState;
  permissions: RolePermissions;
  currentUser: NGUOIDUNG;
  systemDate: string;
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
  onReceiveSingle,
  onReceiveBatch,
  onUpdateStatus,
  onCancelApplication,
  onResolveYeuCau,
  onVerifyIsrApplication,
}: HoSoModuleProps) {
  const [subScreen, setSubScreen] = useState<HoSoSubScreen>(
    permissions.canReceiveApplication ? 'TIEP_NHAN' : 'THEO_DOI'
  );
  const [focusMaHS, setFocusMaHS] = useState<string | null>(null);

  const scopedCount = useMemo(
    () => filterHosoByRoleScope(db.HOSO, currentUser.MaNhom).length,
    [db.HOSO, currentUser.MaNhom]
  );

  return (
    <div className="space-y-5">
      {/* Module Title & 2-Screen Switcher */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#111C17]">
            Hồ sơ Sơ tuyển — Tiếp nhận &amp; Theo dõi{' '}
            <span className="font-mono text-sm font-semibold text-[#1B3B2B]">
              [CN2.1–CN2.4]
            </span>
          </h2>
          <p className="text-sm text-[#4F5F56] mt-0.5">
            Tiếp nhận đơn lẻ/theo lô sinh mã <span className="font-mono text-xs">HS26-0001</span>{' '}
            và kiểm tra đủ 8 cột bảng quyết định (CN2.1/2.2); theo dõi vòng đời, nhắc hạn bổ sung
            &amp; tra cứu mã QR (CN2.3/2.4).
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Màn hình Hồ sơ sơ tuyển"
          className="flex items-center gap-1 p-1 bg-[#E7ECE9] rounded-md self-start lg:self-auto"
        >
          <button
            role="tab"
            aria-selected={subScreen === 'TIEP_NHAN'}
            type="button"
            onClick={() => setSubScreen('TIEP_NHAN')}
            className={`px-3.5 py-2 text-xs font-medium rounded flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              subScreen === 'TIEP_NHAN'
                ? 'bg-white text-[#1B3B2B] font-semibold shadow-xs'
                : 'text-[#44564C] hover:text-[#111C17]'
            }`}
          >
            <FileInput className="w-3.5 h-3.5" />
            <span>Tiếp nhận &amp; Kiểm tra [CN2.1 · CN2.2]</span>
          </button>
          <button
            role="tab"
            aria-selected={subScreen === 'THEO_DOI'}
            type="button"
            onClick={() => setSubScreen('THEO_DOI')}
            className={`px-3.5 py-2 text-xs font-medium rounded flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              subScreen === 'THEO_DOI'
                ? 'bg-white text-[#1B3B2B] font-semibold shadow-xs'
                : 'text-[#44564C] hover:text-[#111C17]'
            }`}
          >
            <ClipboardCheck className="w-3.5 h-3.5" />
            <span>Theo dõi &amp; Bổ sung [CN2.3 · CN2.4] ({scopedCount})</span>
          </button>
        </div>
      </div>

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
            setSubScreen('THEO_DOI');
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

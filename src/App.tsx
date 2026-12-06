import { useEffect, useState } from 'react';
import { AppShell } from './components/AppShell';
import { LoginScreen } from './components/LoginScreen';
import { PublicLookupPortal } from './components/PublicLookupPortal';
import { BaoCaoDssModule } from './components/modules/BaoCaoDssModule';
import { ChucNangTrangThaiPage } from './components/modules/ChucNangTrangThaiPage';
import { DanhMucModule } from './components/modules/DanhMucModule';
import { HoSoModule } from './components/modules/HoSoModule';
import { KichBanDemoPage } from './components/modules/KichBanDemoPage';
import { NhapHocModule } from './components/modules/NhapHocModule';
import { QuanTriModule } from './components/modules/QuanTriModule';
import { TongQuanModule } from './components/modules/TongQuanModule';
import { XetTuyenModule } from './components/modules/XetTuyenModule';
import { UiPrefsProvider } from './components/ui/AdminUi';
import { useAdmissionStore } from './hooks/useAdmissionStore';
import type { MenuKey } from './types/schema';
import {
  ROLE_PERMISSIONS,
  canAccessMenu,
  getDefaultMenuForRole,
} from './utils/rbac';

const ACTIVE_MENU_KEY = 'mta_tsqs_active_menu_v2';

export default function App() {
  const store = useAdmissionStore();
  const currentUser = store.currentUser;

  const [activeMenu, setActiveMenu] = useState<MenuKey>(() => {
    try {
      const saved = sessionStorage.getItem(ACTIVE_MENU_KEY) as MenuKey | null;
      if (saved && currentUser && canAccessMenu(currentUser.MaNhom, saved)) {
        return saved;
      }
    } catch {
      // Ignore storage errors
    }
    return currentUser ? getDefaultMenuForRole(currentUser.MaNhom) : 'tong_quan';
  });

  useEffect(() => {
    if (!currentUser) return;
    if (!canAccessMenu(currentUser.MaNhom, activeMenu)) {
      const fallback = getDefaultMenuForRole(currentUser.MaNhom);
      setActiveMenu(fallback);
      try {
        sessionStorage.setItem(ACTIVE_MENU_KEY, fallback);
      } catch {
        // Ignore
      }
      return;
    }
    try {
      sessionStorage.setItem(ACTIVE_MENU_KEY, activeMenu);
    } catch {
      // Ignore
    }
  }, [currentUser, activeMenu]);

  const [publicLookupOpen, setPublicLookupOpen] = useState(false);
  const [extraView, setExtraView] = useState<'chuc_nang_20' | 'kich_ban_demo' | null>(null);

  const handleSelectMenu = (menu: MenuKey) => {
    setExtraView(null);
    setActiveMenu(menu);
    try {
      sessionStorage.setItem(ACTIVE_MENU_KEY, menu);
    } catch {
      // Ignore
    }
  };

  if (store.isInitializing || !store.db) {
    return (
      <div className="min-h-screen bg-[#F4F6F5] flex items-center justify-center p-6">
        <div className="bg-white border border-[#E5E7EB] rounded-[6px] px-8 py-6 max-w-xs w-full text-center">
          <div className="text-[14px] font-medium text-[#1F2937]">Đang tải dữ liệu...</div>
        </div>
      </div>
    );
  }

  if (publicLookupOpen) {
    return (
      <PublicLookupPortal
        db={store.db}
        systemDate={store.systemDate}
        onBack={() => setPublicLookupOpen(false)}
        backLabel={currentUser ? 'Quay lại' : 'Đăng nhập'}
      />
    );
  }

  if (!currentUser || !store.session) {
    return (
      <LoginScreen
        users={store.db.NGUOIDUNG}
        nhomNds={store.db.NHOMND}
        lockState={store.lockState}
        systemDate={store.systemDate}
        onLogin={async (username, password, usePkiToken, pkiSerial) => {
          const result = await store.login(username, password, usePkiToken, pkiSerial);
          if (result.ok) {
            handleSelectMenu(getDefaultMenuForRole(result.user.MaNhom));
          }
          return result;
        }}
        onUnlockDemo={store.unlockLoginForDemo}
        onOpenPublicLookup={() => setPublicLookupOpen(true)}
      />
    );
  }

  const permissions = ROLE_PERMISSIONS[currentUser.MaNhom];
  const safeActiveMenu: MenuKey = canAccessMenu(currentUser.MaNhom, activeMenu)
    ? activeMenu
    : getDefaultMenuForRole(currentUser.MaNhom);

  const offlinePendingCount = store.offlineQueue.filter(
    (q) => q.status === 'PENDING' || q.status === 'CONFLICT'
  ).length;

  return (
    <UiPrefsProvider>
      <AppShell
        currentUser={currentUser}
        usedPkiToken={store.session.usedPkiToken}
        activeMenu={safeActiveMenu}
        extraView={extraView}
        systemDate={store.systemDate}
        sessionRemainingSeconds={store.sessionRemainingSeconds}
        accountExpiry={store.accountExpiry}
        isOfflineMode={store.isOfflineMode}
        offlinePendingCount={offlinePendingCount}
        unsynced24hStatus={store.unsynced24hStatus}
        onToggleOfflineMode={() => store.toggleOfflineMode(!store.isOfflineMode)}
        onChangeSystemDate={store.setSystemDate}
        onSelectMenu={handleSelectMenu}
        onSelectExtraView={setExtraView}
        onOpenPublicLookup={() => setPublicLookupOpen(true)}
        onLogout={store.logout}
        onExportBackup={store.exportBackupJson}
        onImportBackup={store.importBackupJson}
        onRestoreSeed={store.restoreSeedData}
        toast={store.toast}
        onClearToast={store.clearToast}
      >
        {extraView === 'chuc_nang_20' && (
          <ChucNangTrangThaiPage
            currentRole={currentUser.MaNhom}
            onNavigateMenu={handleSelectMenu}
            onOpenPublicLookup={() => setPublicLookupOpen(true)}
          />
        )}

        {extraView === 'kich_ban_demo' && (
          <KichBanDemoPage
            currentRole={currentUser.MaNhom}
            onNavigateMenu={handleSelectMenu}
            onOpenPublicLookup={() => setPublicLookupOpen(true)}
            onResetToDemoState={store.restoreSeedData}
          />
        )}

        {!extraView && safeActiveMenu === 'tong_quan' && permissions.canReadBusinessData && (
          <TongQuanModule
            db={store.db}
            currentUser={currentUser}
            permissions={permissions}
            systemDate={store.systemDate}
            onNavigateMenu={handleSelectMenu}
          />
        )}

        {!extraView && safeActiveMenu === 'danh_muc' && permissions.canReadBusinessData && (
          <DanhMucModule
            db={store.db}
            permissions={permissions}
            onAddNganh={store.addNganh}
            onAddDotTS={store.addDotTS}
            onUpdateDotStatus={store.updateDotStatus}
            onAddDonVi={store.addDonVi}
            onUpsertChiTieu={store.upsertChiTieu}
            onUpsertKeHoach={store.upsertKeHoach}
            onUpsertMonThi={store.upsertMonThi}
            onUpsertToHop={store.upsertToHop}
            onToggleNganhToHop={store.toggleNganhToHop}
            onUpsertTinh={store.upsertTinh}
            onUpsertDoiTuongUT={store.upsertDoiTuongUT}
            onUpsertKhuVucUT={store.upsertKhuVucUT}
            onUpsertKeHoachMoc={store.upsertKeHoachMoc}
            onUpdateThamSo={store.updateThamSo}
          />
        )}

        {!extraView && safeActiveMenu === 'ho_so' && permissions.canReadBusinessData && (
          <HoSoModule
            db={store.db}
            permissions={permissions}
            currentUser={currentUser}
            systemDate={store.systemDate}
            onReceiveSingle={store.receiveSingleApplication}
            onReceiveBatch={store.receiveBatchApplications}
            onUpdateStatus={store.updateApplicationStatus}
            onCancelApplication={store.cancelApplicationByStatus}
            onResolveYeuCau={store.resolveYeuCauThayDoi}
            onVerifyIsrApplication={store.verifyIsrApplication}
          />
        )}

        {!extraView && safeActiveMenu === 'xet_tuyen' && permissions.canReadBusinessData && (
          <XetTuyenModule
            db={store.db}
            currentUser={currentUser}
            systemDate={store.systemDate}
            cutoffPlans={store.cutoffPlans}
            cutoffWorkflows={store.cutoffWorkflows}
            permissions={permissions}
            onSaveCutoffPlan={store.saveCutoffPlanSlot}
            onApproveCutoffPlan={store.approveCutoffPlan}
            onApplyScoreImport={store.applyScoreWishlistImport}
            onSelectPlanForApproval={store.selectCutoffPlanForApproval}
            onMarkProposalPrinted={store.markProposalPrinted}
            onRecordBqpDecision={store.recordBqpDecision}
            onConfirmPublishStep={store.confirmPublishStep}
          />
        )}

        {!extraView && safeActiveMenu === 'nhap_hoc' && permissions.canReadBusinessData && (
          <NhapHocModule
            db={store.db}
            currentUser={currentUser}
            permissions={permissions}
            systemDate={store.systemDate}
            supplementalRequests={store.supplementalRequests}
            isOfflineMode={store.isOfflineMode}
            offlineQueue={store.offlineQueue}
            unsynced24hStatus={store.unsynced24hStatus}
            lastSyncedAtMs={store.lastSyncedAtMs}
            onToggleOfflineMode={store.toggleOfflineMode}
            onSyncOfflineQueue={store.syncOfflineQueue}
            onResendOfflineOp={store.resendOfflineOperation}
            onResolveOfflineConflict={store.resolveOfflineConflict}
            onSimulateTwoDeviceConflict={store.simulateTwoDeviceConflict}
            onSimulateUnsyncedOver24h={store.simulateUnsyncedOver24h}
            onUpdateNhapHoc={store.updateNhapHoc}
            onCreateSupplementalCall={store.createSupplementalCall}
            onApproveSupplementalCallStep={store.approveSupplementalCallStep}
            onUpdateHeTieuDoan={store.updateHeTieuDoan}
            onVerifyIsrApplication={store.verifyIsrApplication}
          />
        )}

        {!extraView && safeActiveMenu === 'bao_cao' && permissions.canReadBusinessData && (
          <BaoCaoDssModule
            db={store.db}
            systemDate={store.systemDate}
            currentUser={currentUser}
            permissions={permissions}
            runtimeAlerts={store.runtimeAlerts}
            onAggregateIsrTongHop={store.aggregateIsrTongHop}
            onUpdateIsrQuyTac={store.updateIsrQuyTac}
            onScanIsrAlerts={store.scanIsrAlerts}
            onUpdateIsrCanhBaoStatus={store.updateIsrCanhBaoStatus}
            onVerifyIsrApplication={store.verifyIsrApplication}
          />
        )}

        {!extraView && safeActiveMenu === 'quan_tri' && (
          <QuanTriModule
            db={store.db}
            currentUser={currentUser}
            systemDate={store.systemDate}
            sessionRemainingSeconds={store.sessionRemainingSeconds}
            accountExpiry={store.accountExpiry}
            runtimeAlerts={store.runtimeAlerts}
            isAuditTamperedDemo={store.isAuditTamperedDemo}
            permissions={permissions}
            onAddUser={store.addUser}
            onUpdateUser={store.updateUserRoleOrStatus}
            onUpdateThamSo={store.updateThamSo}
            onCreateYeuCau={store.createYeuCauThayDoi}
            onResolveYeuCau={store.resolveYeuCauThayDoi}
            onToggleMilestoneLock={store.toggleMilestoneLock}
            onSimulateEditAfterLock={store.simulateEditAfterLockAttempt}
            onSimulateTamperAudit={store.simulateTamperAuditLog}
            onRestoreCleanAudit={store.restoreCleanAuditLog}
            onSimulateOffHoursLogin={store.simulateOffHoursLogin}
            onApplyRetentionPolicy={store.applyRetentionPolicy}
            onSimulateSessionExpire={store.simulateSessionExpire}
            onExportBackup={store.exportBackupJson}
            onCancelApplication={store.cancelApplicationByStatus}
            onNavigateMenu={handleSelectMenu}
          />
        )}
      </AppShell>
    </UiPrefsProvider>
  );
}

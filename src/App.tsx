import { useEffect, useState } from 'react';
import { AppShell, getDefaultSubTabForMenu } from './components/AppShell';
import { LoginScreen } from './components/LoginScreen';
import { PublicLookupPortal } from './components/PublicLookupPortal';
import { BaoCaoDssModule } from './components/modules/BaoCaoDssModule';
import { ChucNangTrangThaiPage } from './components/modules/ChucNangTrangThaiPage';
import { DanhMucModule } from './components/modules/DanhMucModule';
import { HoSoModule } from './components/modules/HoSoModule';
import { KichBanDemoPage } from './components/modules/KichBanDemoPage';
import { NhapHocModule } from './components/modules/NhapHocModule';
import { QuanTriModule } from './components/modules/QuanTriModule';
import { TinhBaoTrinhSatModule } from './components/modules/TinhBaoTrinhSatModule';
import { TongQuanModule } from './components/modules/TongQuanModule';
import { XetTuyenModule } from './components/modules/XetTuyenModule';
import { TableSkeleton, UiPrefsProvider } from './components/ui/AdminUi';
import { useAdmissionStore } from './hooks/useAdmissionStore';
import type { MenuKey } from './types/schema';
import {
  canAccessMenu,
  getDefaultMenuForRole,
  getPermissions,
} from './utils/rbac';

const ACTIVE_MENU_KEY = 'mta_tsqs_active_menu_v3';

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

  const [activeSubTab, setActiveSubTab] = useState<string | null>(() =>
    getDefaultSubTabForMenu(activeMenu)
  );

  useEffect(() => {
    if (!currentUser) return;
    if (!canAccessMenu(currentUser.MaNhom, activeMenu)) {
      const fallback = getDefaultMenuForRole(currentUser.MaNhom);
      setActiveMenu(fallback);
      setActiveSubTab(getDefaultSubTabForMenu(fallback));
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

  const handleSelectNav = (menu: MenuKey, subTab?: string | null) => {
    setActiveMenu(menu);
    setActiveSubTab(subTab !== undefined ? subTab : getDefaultSubTabForMenu(menu));
    try {
      sessionStorage.setItem(ACTIVE_MENU_KEY, menu);
    } catch {
      // Ignore
    }
  };

  const handleSelectMenu = (menu: MenuKey) => {
    handleSelectNav(menu, getDefaultSubTabForMenu(menu));
  };

  if (store.isInitializing || !store.db) {
    return (
      <div className="min-h-screen bg-[#F4F6F5] p-6">
        <div className="max-w-[1200px] mx-auto space-y-4">
          <div className="h-6 w-56 bg-[#E5E7EB] rounded-[6px]" />
          <TableSkeleton rows={8} cols={6} />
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
        schemaResetNotice={store.schemaResetNotice}
        onDismissSchemaResetNotice={store.dismissSchemaResetNotice}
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

  const permissions = getPermissions(currentUser.MaNhom);
  const safeActiveMenu: MenuKey = canAccessMenu(currentUser.MaNhom, activeMenu)
    ? activeMenu
    : getDefaultMenuForRole(currentUser.MaNhom);

  const offlinePendingCount = store.offlineQueue.filter(
    (q) => q.status === 'PENDING' || q.status === 'CONFLICT'
  ).length;

  const isQuanTriChucNang = safeActiveMenu === 'quan_tri' && activeSubTab === 'chuc_nang';
  const isQuanTriDemo = safeActiveMenu === 'quan_tri' && activeSubTab === 'kich_ban_demo';

  const handleDownloadBackup = async () => {
    const json = await store.exportBackupJson();
    if (!json) return;
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `hvktqs-tsqs-v3-backup-${store.systemDate}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <UiPrefsProvider>
      <AppShell
        currentUser={currentUser}
        usedPkiToken={store.session.usedPkiToken}
        activeMenu={safeActiveMenu}
        activeSubTab={activeSubTab}
        systemDate={store.systemDate}
        sessionRemainingSeconds={store.sessionRemainingSeconds}
        isSessionLocked={store.isSessionLocked}
        accountExpiry={store.accountExpiry}
        schemaResetNotice={store.schemaResetNotice}
        onDismissSchemaResetNotice={store.dismissSchemaResetNotice}
        isOfflineMode={store.isOfflineMode}
        offlinePendingCount={offlinePendingCount}
        unsynced24hStatus={store.unsynced24hStatus}
        onToggleOfflineMode={store.toggleOfflineMode}
        onChangeSystemDate={store.setSystemDate}
        onSelectNav={handleSelectNav}
        onOpenPublicLookup={() => setPublicLookupOpen(true)}
        onUnlockSession={store.unlockSession}
        onLogout={store.logout}
        onExportBackup={handleDownloadBackup}
        onImportBackup={async (jsonText) => {
          const res = await store.importBackupJson(jsonText);
          return res.ok;
        }}
        onRestoreSeed={store.restoreSeedData}
        toast={store.toast}
        onClearToast={store.clearToast}
      >
        {safeActiveMenu === 'tong_quan' && permissions.canReadBusinessData && (
          <TongQuanModule
            db={store.db}
            currentUser={currentUser}
            permissions={permissions}
            systemDate={store.systemDate}
            onNavigateMenu={handleSelectMenu}
          />
        )}

        {safeActiveMenu === 'danh_muc' && permissions.canReadBusinessData && (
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

        {safeActiveMenu === 'ho_so' && permissions.canReadBusinessData && (
          <HoSoModule
            db={store.db}
            permissions={permissions}
            currentUser={currentUser}
            systemDate={store.systemDate}
            maskedCccdMap={store.maskedCccdMap}
            requestedSubTab={activeSubTab}
            onSubTabChange={(sub) => setActiveSubTab(sub)}
            onReceiveSingle={store.receiveSingleApplication}
            onReceiveBatch={store.receiveBatchApplications}
            onUpdateStatus={store.updateApplicationStatus}
            onCancelApplication={store.cancelApplicationByStatus}
            onResolveYeuCau={store.resolveYeuCauThayDoi}
            onVerifyIsrApplication={store.verifyIsrApplication}
            onClearDangXacMinh={store.clearHosoDangXacMinh}
          />
        )}

        {safeActiveMenu === 'xet_tuyen' && permissions.canReadBusinessData && (
          <XetTuyenModule
            db={store.db}
            currentUser={currentUser}
            systemDate={store.systemDate}
            maskedCccdMap={store.maskedCccdMap}
            cutoffPlans={store.cutoffPlans}
            cutoffWorkflows={store.cutoffWorkflows}
            supplementalRequests={store.supplementalRequests}
            permissions={permissions}
            requestedSubTab={activeSubTab}
            onSubTabChange={(sub) => setActiveSubTab(sub)}
            onSaveCutoffPlan={store.saveCutoffPlanSlot}
            onApproveCutoffPlan={store.approveCutoffPlan}
            onApplyScoreImport={store.applyScoreWishlistImport}
            onSelectPlanForApproval={store.selectCutoffPlanForApproval}
            onMarkProposalPrinted={store.markProposalPrinted}
            onRecordBqpDecision={store.recordBqpDecision}
            onConfirmPublishStep={store.confirmPublishStep}
            onCreateSupplementalCall={store.createSupplementalCall}
            onApproveSupplementalCallStep={store.approveSupplementalCallStep}
          />
        )}

        {safeActiveMenu === 'nhap_hoc' && permissions.canReadBusinessData && (
          <NhapHocModule
            db={store.db}
            currentUser={currentUser}
            permissions={permissions}
            systemDate={store.systemDate}
            maskedCccdMap={store.maskedCccdMap}
            supplementalRequests={store.supplementalRequests}
            isOfflineMode={store.isOfflineMode}
            offlineQueue={store.offlineQueue}
            unsynced24hStatus={store.unsynced24hStatus}
            lastSyncedAtMs={store.lastSyncedAtMs}
            requestedSubTab={activeSubTab}
            onSubTabChange={(sub) => setActiveSubTab(sub)}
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

        {safeActiveMenu === 'bao_cao' && permissions.canReadBusinessData && (
          <BaoCaoDssModule
            db={store.db}
            systemDate={store.systemDate}
            currentUser={currentUser}
            permissions={permissions}
            runtimeAlerts={store.runtimeAlerts}
            onScanIsrAlerts={store.scanIsrAlerts}
            onUpdateIsrCanhBaoStatus={store.updateIsrCanhBaoStatus}
          />
        )}

        {safeActiveMenu === 'tinh_bao' &&
          (permissions.canAccessIsrIntelligence || permissions.canViewIsrTechnicalTasksOnly) && (
            <TinhBaoTrinhSatModule
              db={store.db}
              currentUser={currentUser}
              systemDate={store.systemDate}
              onAddTinBao={store.addIsrTinBao}
              onRunIntelligenceRules={store.runIntelligenceRules}
              onUpdateQuyTac={store.updateIsrQuyTac}
              onCreateWeeklyBanTin={store.createWeeklyBanTinTb}
              onApproveBanTin={store.approveBanTinTbAction}
              onAssignReconTask={store.assignReconTask}
              onRecordReconResult={store.recordReconResult}
              onLogAuditView={store.logAuditView}
            />
          )}

        {isQuanTriChucNang && (
          <ChucNangTrangThaiPage
            db={store.db}
            currentRole={currentUser.MaNhom}
            onNavigateMenu={handleSelectMenu}
            onOpenPublicLookup={() => setPublicLookupOpen(true)}
          />
        )}

        {isQuanTriDemo && (
          <KichBanDemoPage
            currentRole={currentUser.MaNhom}
            onNavigateMenu={handleSelectMenu}
            onOpenPublicLookup={() => setPublicLookupOpen(true)}
            onResetToDemoState={store.restoreSeedData}
          />
        )}

        {safeActiveMenu === 'quan_tri' && !isQuanTriChucNang && !isQuanTriDemo && (
          <QuanTriModule
            db={store.db}
            currentUser={currentUser}
            systemDate={store.systemDate}
            lockedMilestones={store.lockedMilestones}
            maskedCccdMap={store.maskedCccdMap}
            sessionRemainingSeconds={store.sessionRemainingSeconds}
            accountExpiry={store.accountExpiry}
            runtimeAlerts={store.runtimeAlerts}
            isAuditTamperedDemo={store.isAuditTamperedDemo}
            permissions={permissions}
            requestedSubTab={activeSubTab}
            onSubTabChange={(sub) => setActiveSubTab(sub)}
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
            onExportBackup={handleDownloadBackup}
            onCancelApplication={store.cancelApplicationByStatus}
            onNavigateMenu={handleSelectMenu}
            dataSourceMode={store.dataSourceMode}
            sqlBridgeUrl={store.sqlBridgeUrl}
            bridgeStatusMessage={store.sqlBridgeMessage}
            lastBridgeHealth={store.sqlBridgeHealth}
            lastBridgeAuditVerify={store.sqlBridgeAuditVerify}
            onChangeDataSourceMode={store.setDataSourceMode}
            onChangeSqlBridgeUrl={store.setSqlBridgeUrl}
            onTestSqlBridge={store.testSqlBridge}
            onPushToSqlServer={store.pushToSqlServer}
            onPullFromSqlServer={store.pullFromSqlServer}
            onVerifyNhatKyOnSqlServer={store.verifyNhatKyOnSqlServer}
          />
        )}
      </AppShell>
    </UiPrefsProvider>
  );
}

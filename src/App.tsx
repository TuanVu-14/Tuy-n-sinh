import { useEffect, useState } from 'react';
import { AppShell } from './components/AppShell';
import { LoginScreen } from './components/LoginScreen';
import { BaoCaoDssModule } from './components/modules/BaoCaoDssModule';
import { DanhMucModule } from './components/modules/DanhMucModule';
import { HoSoModule } from './components/modules/HoSoModule';
import { NhapHocModule } from './components/modules/NhapHocModule';
import { QuanTriModule } from './components/modules/QuanTriModule';
import { XetTuyenModule } from './components/modules/XetTuyenModule';
import { useAdmissionStore } from './hooks/useAdmissionStore';
import type { MenuKey } from './types/schema';
import { ROLE_PERMISSIONS, canAccessMenu } from './utils/rbac';

const ACTIVE_MENU_KEY = 'mta_tsqs_active_menu_v1';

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
    return currentUser ? ROLE_PERMISSIONS[currentUser.MaNhom].defaultMenu : 'bao_cao';
  });

  useEffect(() => {
    if (!currentUser) return;
    if (!canAccessMenu(currentUser.MaNhom, activeMenu)) {
      const fallback = ROLE_PERMISSIONS[currentUser.MaNhom].defaultMenu;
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

  const handleSelectMenu = (menu: MenuKey) => {
    setActiveMenu(menu);
    try {
      sessionStorage.setItem(ACTIVE_MENU_KEY, menu);
    } catch {
      // Ignore
    }
  };

  if (!currentUser || !store.session) {
    return (
      <LoginScreen
        users={store.db.NGUOIDUNG}
        lockState={store.lockState}
        onLogin={(username, password, usePkiToken, pkiSerial) => {
          const result = store.login(username, password, usePkiToken, pkiSerial);
          if (result.ok && result.user) {
            handleSelectMenu(ROLE_PERMISSIONS[result.user.MaNhom].defaultMenu);
          }
          return result;
        }}
        onUnlockDemo={store.unlockLoginForDemo}
      />
    );
  }

  const permissions = ROLE_PERMISSIONS[currentUser.MaNhom];
  const safeActiveMenu: MenuKey = canAccessMenu(currentUser.MaNhom, activeMenu)
    ? activeMenu
    : permissions.defaultMenu;

  return (
    <AppShell
      currentUser={currentUser}
      usedPkiToken={store.session.usedPkiToken}
      activeMenu={safeActiveMenu}
      onSelectMenu={handleSelectMenu}
      onLogout={store.logout}
      onExportBackup={store.exportBackupJson}
      onImportBackup={store.importBackupJson}
      onRestoreSeed={store.restoreSeedData}
      toast={store.toast}
      onClearToast={store.clearToast}
    >
      {safeActiveMenu === 'danh_muc' && (
        <DanhMucModule
          db={store.db}
          permissions={permissions}
          onAddNganh={store.addNganh}
          onAddDotTS={store.addDotTS}
          onUpdateDotStatus={store.updateDotStatus}
          onAddDonVi={store.addDonVi}
          onUpsertChiTieu={store.upsertChiTieu}
          onUpsertKeHoach={store.upsertKeHoach}
        />
      )}

      {safeActiveMenu === 'ho_so' && (
        <HoSoModule
          db={store.db}
          permissions={permissions}
          officerName={currentUser.HoTen}
          onReceiveSingle={store.receiveSingleApplication}
          onReceiveBatch={store.receiveBatchApplications}
          onUpdateStatus={store.updateApplicationStatus}
        />
      )}

      {safeActiveMenu === 'xet_tuyen' && (
        <XetTuyenModule
          db={store.db}
          cutoffPlans={store.cutoffPlans}
          permissions={permissions}
          onSaveCutoffPlan={store.saveCutoffPlanSlot}
          onApproveCutoffPlan={store.approveCutoffPlan}
        />
      )}

      {safeActiveMenu === 'nhap_hoc' && (
        <NhapHocModule
          db={store.db}
          permissions={permissions}
          onUpdateNhapHoc={store.updateNhapHoc}
        />
      )}

      {safeActiveMenu === 'bao_cao' && <BaoCaoDssModule db={store.db} />}

      {safeActiveMenu === 'quan_tri' && (
        <QuanTriModule
          db={store.db}
          currentMaND={currentUser.MaND}
          onAddUser={store.addUser}
          onUpdateUser={store.updateUserRoleOrStatus}
        />
      )}
    </AppShell>
  );
}

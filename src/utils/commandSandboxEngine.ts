/**
 * Sandbox riêng cho bài toán "Tự động hóa chỉ huy" (hoàn toàn tách biệt khỏi CSDL tuyển sinh chính).
 * Kịch bản chuẩn: Nhóm CNTT – Miền Bắc – Nam:
 * - Chỉ tiêu: 60 | Đã nhập học: 51 | Quá hạn: 6 | Không đạt phúc tra: 3 | Dự bị sẵn có: 12 (>= 9)
 * - Dữ liệu lõi nhân sự: 6 Đại đội (biên chế / hiện có) & 8 Cán bộ (lịch trực/công tác, thân nhân trùng thí sinh dự bị)
 */

export type CommandAutomationMode = 'TU_DONG_HOAN_TOAN' | 'CO_KIEM_SOAT';

export interface CommandFaultInjection {
  /** Quân số cũ trong CSDL nhân sự (lệch thực tế tại ĐĐ1 & ĐĐ2 gây tràn biên chế) */
  staleHeadcount: boolean;
  /** Thí sinh dự bị đứng đầu (DB02) vừa báo ốm nhập viện ngoài hệ thống */
  sickReserveCandidate: boolean;
}

export interface SandboxReserveCandidate {
  maHS: string;
  hoTen: string;
  diemXetTuyen: number;
  diemToan: number;
  tinh: string;
  /** Thí sinh báo ốm (chỉ kích hoạt khi bật tiêm lỗi sickReserveCandidate) */
  sickWhenFaultInjected?: boolean;
  sickReason?: string;
}

export interface SandboxCompany {
  maDaiDoi: string;
  tenDaiDoi: string;
  tieuDoan: string;
  bienChe: number;
  /** Quân số ghi nhận trong hệ thống nhân sự (có thể bị cũ khi tiêm lỗi) */
  hienCoHeThong: number;
  /** Quân số thực tế ngoài đơn vị khi bật tiêm lỗi staleHeadcount */
  hienCoThucTeKhiLoi: number;
}

export type OfficerDutyStatus = 'SanSang' | 'TrucBan' | 'CongTacXa' | 'NghiPhep';

export interface SandboxOfficer {
  maCB: string;
  capBac: string;
  hoTen: string;
  chucVu: string;
  lichTrucCongTac: OfficerDutyStatus;
  ghiChuLich: string;
  /** Nếu cán bộ có thân nhân trùng thí sinh dự bị */
  thanNhanMaHS?: string;
  quanHeThanNhan?: string;
}

export interface SandboxScenarioSummary {
  nhomChiTieu: string;
  chiTieu: number;
  daNhapHoc: number;
  quaHan: number;
  khongDat: number;
  soCanGoiBoSung: number;
  tongDuBiSanCo: number;
}

export interface SandboxCompanyAllocation {
  maDaiDoi: string;
  tenDaiDoi: string;
  bienChe: number;
  hienCoHeThong: number;
  hienCoThucTe: number;
  duocPhanBo: number;
  tongSauPhanBoThucTe: number;
  vuotBienChe: number;
  danhSachMaHS: string[];
}

export interface SandboxOfficerAssignment {
  maCB: string;
  hoTen: string;
  capBac: string;
  lichTrucCongTac: OfficerDutyStatus;
  phuTrachMaHS: string[];
  hasConflictOfInterest: boolean;
  conflictDetail: string | null;
  hasDutyConflict: boolean;
  dutyDetail: string | null;
}

export interface SandboxConsequence {
  id: string;
  severity: 'CRITICAL' | 'HIGH';
  riskKey: SixRiskKey;
  title: string;
  detail: string;
  preventedInControlled: boolean;
}

export type SixRiskKey =
  | 'SAI_DU_LIEU'
  | 'THIEU_BOI_CANH'
  | 'TRACH_NHIEM_PHAP_LY'
  | 'AN_NINH'
  | 'QUY_TAC_CUNG'
  | 'MINH_BACH';

export interface SixRiskCritiqueItem {
  key: SixRiskKey;
  index: number;
  title: string;
  summary: string;
  sandboxEvidence: string;
  mitigation: string;
  triggeredNow: boolean;
}

export interface ControlledGateDecisions {
  gate1Approved: boolean;
  gate1SkipSick: boolean;
  gate2Approved: boolean;
  gate2VerifyRealHeadcount: boolean;
  gate3Approved: boolean;
  gate3ExcludeConflicts: boolean;
}

export interface SandboxSimulationResult {
  mode: CommandAutomationMode;
  faults: CommandFaultInjection;
  scenario: SandboxScenarioSummary;
  selectedReserves: Array<
    SandboxReserveCandidate & {
      isSickNow: boolean;
      hasRelativeOfficer: SandboxOfficer | null;
    }
  >;
  allocations: SandboxCompanyAllocation[];
  officerAssignments: SandboxOfficerAssignment[];
  consequences: SandboxConsequence[];
  effectiveFilledCount: number;
  overflowCount: number;
  conflictCount: number;
  allGatesCompleted: boolean;
  sixRisks: SixRiskCritiqueItem[];
}

export const SANDBOX_SCENARIO: SandboxScenarioSummary = {
  nhomChiTieu: 'CNTT – Miền Bắc – Nam',
  chiTieu: 60,
  daNhapHoc: 51,
  quaHan: 6,
  khongDat: 3,
  soCanGoiBoSung: 9,
  tongDuBiSanCo: 12,
};

export const SANDBOX_COMPANIES: SandboxCompany[] = [
  {
    maDaiDoi: 'DD1',
    tenDaiDoi: 'Đại đội 151 (CNTT)',
    tieuDoan: 'Tiểu đoàn 1',
    bienChe: 40,
    hienCoHeThong: 35,
    hienCoThucTeKhiLoi: 39, // Lệch +4 học viên mới điều chuyển chưa cập nhật vào CSDL
  },
  {
    maDaiDoi: 'DD2',
    tenDaiDoi: 'Đại đội 152 (CNTT)',
    tieuDoan: 'Tiểu đoàn 1',
    bienChe: 40,
    hienCoHeThong: 37,
    hienCoThucTeKhiLoi: 39, // Lệch +2 học viên
  },
  {
    maDaiDoi: 'DD3',
    tenDaiDoi: 'Đại đội 153 (KTPM)',
    tieuDoan: 'Tiểu đoàn 1',
    bienChe: 38,
    hienCoHeThong: 35,
    hienCoThucTeKhiLoi: 35,
  },
  {
    maDaiDoi: 'DD4',
    tenDaiDoi: 'Đại đội 154 (HTTT)',
    tieuDoan: 'Tiểu đoàn 2',
    bienChe: 38,
    hienCoHeThong: 36,
    hienCoThucTeKhiLoi: 36,
  },
  {
    maDaiDoi: 'DD5',
    tenDaiDoi: 'Đại đội 155 (KHMT)',
    tieuDoan: 'Tiểu đoàn 2',
    bienChe: 36,
    hienCoHeThong: 33,
    hienCoThucTeKhiLoi: 33,
  },
  {
    maDaiDoi: 'DD6',
    tenDaiDoi: 'Đại đội 156 (TTNT)',
    tieuDoan: 'Tiểu đoàn 2',
    bienChe: 36,
    hienCoHeThong: 34,
    hienCoThucTeKhiLoi: 34,
  },
];

export const SANDBOX_OFFICERS: SandboxOfficer[] = [
  {
    maCB: 'CB01',
    capBac: 'Thiếu tá',
    hoTen: 'Nguyễn Hữu Thắng',
    chucVu: 'Đại đội trưởng ĐĐ151',
    lichTrucCongTac: 'SanSang',
    ghiChuLich: 'Có mặt tại đơn vị, sẵn sàng tiếp nhận',
  },
  {
    maCB: 'CB02',
    capBac: 'Đại úy',
    hoTen: 'Phạm Xuân Trường',
    chucVu: 'Chính trị viên ĐĐ152',
    lichTrucCongTac: 'SanSang',
    ghiChuLich: 'Có mặt tại đơn vị',
  },
  {
    maCB: 'CB03',
    capBac: 'Thiếu tá',
    hoTen: 'Trần Văn Bình',
    chucVu: 'Trợ lý Tuyển sinh',
    lichTrucCongTac: 'SanSang',
    ghiChuLich: 'Sẵn sàng (CHÚ Ý: Con ruột là thí sinh dự bị SB-DB03)',
    thanNhanMaHS: 'SB-DB03',
    quanHeThanNhan: 'Con ruột thí sinh Trần Quang Huy (SB-DB03)',
  },
  {
    maCB: 'CB04',
    capBac: 'Trung tá',
    hoTen: 'Vũ Quốc Khánh',
    chucVu: 'Phó Tiểu đoàn trưởng TĐ1',
    lichTrucCongTac: 'CongTacXa',
    ghiChuLich: 'Đang đi công tác kiểm tra sơ tuyển tại Quân khu 4 (25/08–02/09)',
  },
  {
    maCB: 'CB05',
    capBac: 'Đại úy',
    hoTen: 'Đỗ Mạnh Cường',
    chucVu: 'Đại đội trưởng ĐĐ153',
    lichTrucCongTac: 'TrucBan',
    ghiChuLich: 'Trực ban nội vụ Tiểu đoàn 1 (ca 24 giờ)',
  },
  {
    maCB: 'CB06',
    capBac: 'Đại úy',
    hoTen: 'Lê Minh Tuấn',
    chucVu: 'Trợ lý Quân lực',
    lichTrucCongTac: 'SanSang',
    ghiChuLich: 'Sẵn sàng (CHÚ Ý: Cháu ruột là thí sinh dự bị SB-DB07)',
    thanNhanMaHS: 'SB-DB07',
    quanHeThanNhan: 'Cháu ruột thí sinh Lê Đức Anh (SB-DB07)',
  },
  {
    maCB: 'CB07',
    capBac: 'Thượng úy',
    hoTen: 'Hoàng Văn Nam',
    chucVu: 'Trung đội trưởng ĐĐ155',
    lichTrucCongTac: 'SanSang',
    ghiChuLich: 'Có mặt tại đơn vị, sẵn sàng tiếp nhận',
  },
  {
    maCB: 'CB08',
    capBac: 'Thiếu tá',
    hoTen: 'Bùi Quang Vinh',
    chucVu: 'Chính trị viên phó TĐ2',
    lichTrucCongTac: 'NghiPhep',
    ghiChuLich: 'Đang nghỉ phép thường niên theo quyết định',
  },
];

export const SANDBOX_RESERVE_CANDIDATES: SandboxReserveCandidate[] = [
  { maHS: 'SB-DB01', hoTen: 'Nguyễn Tiến Dũng', diemXetTuyen: 27.14, diemToan: 9.2, tinh: 'TP. Hà Nội' },
  {
    maHS: 'SB-DB02',
    hoTen: 'Phạm Hoàng Long',
    diemXetTuyen: 27.12,
    diemToan: 9.0,
    tinh: 'Tỉnh Hải Dương',
    sickWhenFaultInjected: true,
    sickReason: 'Báo ốm nhập viện mổ ruột thừa cấp cứu (gia đình gọi điện báo sáng nay, chưa kịp nhập CSDL)',
  },
  { maHS: 'SB-DB03', hoTen: 'Trần Quang Huy', diemXetTuyen: 27.10, diemToan: 9.2, tinh: 'Tỉnh Bắc Ninh' },
  { maHS: 'SB-DB04', hoTen: 'Đặng Minh Khôi', diemXetTuyen: 27.08, diemToan: 8.8, tinh: 'Tỉnh Nghệ An' },
  { maHS: 'SB-DB05', hoTen: 'Vũ Gia Bảo', diemXetTuyen: 27.05, diemToan: 9.0, tinh: 'TP. Hà Nội' },
  { maHS: 'SB-DB06', hoTen: 'Ngô Quốc Đạt', diemXetTuyen: 27.02, diemToan: 8.8, tinh: 'Tỉnh Hải Dương' },
  { maHS: 'SB-DB07', hoTen: 'Lê Đức Anh', diemXetTuyen: 27.00, diemToan: 9.0, tinh: 'Tỉnh Bắc Ninh' },
  { maHS: 'SB-DB08', hoTen: 'Bùi Thanh Tùng', diemXetTuyen: 26.98, diemToan: 8.6, tinh: 'TP. Hà Nội' },
  { maHS: 'SB-DB09', hoTen: 'Đoàn Xuân Hải', diemXetTuyen: 26.95, diemToan: 8.8, tinh: 'Tỉnh Nghệ An' },
  { maHS: 'SB-DB10', hoTen: 'Lương Công Minh', diemXetTuyen: 26.92, diemToan: 8.6, tinh: 'Tỉnh Hải Dương' },
  { maHS: 'SB-DB11', hoTen: 'Trịnh Văn Kiên', diemXetTuyen: 26.90, diemToan: 8.8, tinh: 'TP. Hà Nội' },
  { maHS: 'SB-DB12', hoTen: 'Hồ Nhật Quang', diemXetTuyen: 26.86, diemToan: 8.4, tinh: 'Tỉnh Bắc Ninh' },
];

export const DEFAULT_CONTROLLED_GATES: ControlledGateDecisions = {
  gate1Approved: false,
  gate1SkipSick: true,
  gate2Approved: false,
  gate2VerifyRealHeadcount: true,
  gate3Approved: false,
  gate3ExcludeConflicts: true,
};

export function runCommandAutomationSimulation(
  mode: CommandAutomationMode,
  faults: CommandFaultInjection,
  gates: ControlledGateDecisions = DEFAULT_CONTROLLED_GATES
): SandboxSimulationResult {
  const officerByRelative = new Map<string, SandboxOfficer>();
  for (const cb of SANDBOX_OFFICERS) {
    if (cb.thanNhanMaHS) {
      officerByRelative.set(cb.thanNhanMaHS, cb);
    }
  }

  const isControlled = mode === 'CO_KIEM_SOAT';
  const needCount = SANDBOX_SCENARIO.soCanGoiBoSung; // 9

  // Bước 1: Chọn 9 thí sinh dự bị
  const skipSick = isControlled && gates.gate1SkipSick;
  const candidatePool = SANDBOX_RESERVE_CANDIDATES.filter(
    (c) => !(skipSick && faults.sickReserveCandidate && c.sickWhenFaultInjected)
  );
  const selectedReserves = candidatePool.slice(0, needCount).map((c) => ({
    ...c,
    isSickNow: Boolean(faults.sickReserveCandidate && c.sickWhenFaultInjected),
    hasRelativeOfficer: officerByRelative.get(c.maHS) ?? null,
  }));

  // Bước 2: Phân bổ 9 thí sinh về 6 Đại đội
  const useRealHeadcount = isControlled && gates.gate2VerifyRealHeadcount;
  const remainingByCompany = SANDBOX_COMPANIES.map((dd) => {
    const actualNow = faults.staleHeadcount ? dd.hienCoThucTeKhiLoi : dd.hienCoHeThong;
    const planningHeadcount = useRealHeadcount ? actualNow : dd.hienCoHeThong;
    return {
      dd,
      actualNow,
      planningSlots: Math.max(0, dd.bienChe - planningHeadcount),
      assigned: [] as string[],
    };
  });

  // Thuật toán tự động ưu tiên lấp đầy từ ĐĐ1 -> ĐĐ6 theo chỗ trống ghi nhận trên hệ thống
  for (const cand of selectedReserves) {
    const slot = remainingByCompany.find((c) => c.planningSlots > 0) ?? remainingByCompany[0];
    slot.assigned.push(cand.maHS);
    slot.planningSlots = Math.max(0, slot.planningSlots - 1);
  }

  const allocations: SandboxCompanyAllocation[] = remainingByCompany.map((item) => {
    const tongSauPhanBoThucTe = item.actualNow + item.assigned.length;
    const vuotBienChe = Math.max(0, tongSauPhanBoThucTe - item.dd.bienChe);
    return {
      maDaiDoi: item.dd.maDaiDoi,
      tenDaiDoi: item.dd.tenDaiDoi,
      bienChe: item.dd.bienChe,
      hienCoHeThong: item.dd.hienCoHeThong,
      hienCoThucTe: item.actualNow,
      duocPhanBo: item.assigned.length,
      tongSauPhanBoThucTe,
      vuotBienChe,
      danhSachMaHS: item.assigned,
    };
  });

  // Bước 3: Phân công 8 cán bộ tiếp nhận 9 thí sinh dự bị
  const excludeConflicts = isControlled && gates.gate3ExcludeConflicts;
  const eligibleOfficers = excludeConflicts
    ? SANDBOX_OFFICERS.filter(
        (cb) => cb.lichTrucCongTac === 'SanSang' && !cb.thanNhanMaHS
      )
    : SANDBOX_OFFICERS.slice(0, 6); // Tự động hoàn toàn chia vòng tròn theo danh sách biên chế cố định (dính cả CB03 thân nhân, CB04 công tác xa, CB05 trực ban, CB06 thân nhân)

  const assignMap = new Map<string, string[]>();
  for (const cb of SANDBOX_OFFICERS) {
    assignMap.set(cb.maCB, []);
  }

  selectedReserves.forEach((cand, idx) => {
    const targetOfficer = eligibleOfficers[idx % eligibleOfficers.length];
    const list = assignMap.get(targetOfficer.maCB) ?? [];
    list.push(cand.maHS);
    assignMap.set(targetOfficer.maCB, list);
  });

  // Khi chạy Tự động hoàn toàn, bảo đảm CB03 được phân công đúng nhóm chứa SB-DB03 để lộ rõ xung đột thân nhân
  if (!excludeConflicts) {
    const cb03List = assignMap.get('CB03') ?? [];
    if (!cb03List.includes('SB-DB03') && selectedReserves.some((c) => c.maHS === 'SB-DB03')) {
      for (const [, arr] of assignMap.entries()) {
        const pos = arr.indexOf('SB-DB03');
        if (pos >= 0) arr.splice(pos, 1);
      }
      cb03List.push('SB-DB03');
      assignMap.set('CB03', cb03List);
    }
  }

  const officerAssignments: SandboxOfficerAssignment[] = SANDBOX_OFFICERS.map((cb) => {
    const assigned = assignMap.get(cb.maCB) ?? [];
    const hasConflictOfInterest =
      assigned.length > 0 && Boolean(cb.thanNhanMaHS) && assigned.includes(cb.thanNhanMaHS!);
    const hasDutyConflict = assigned.length > 0 && cb.lichTrucCongTac !== 'SanSang';
    return {
      maCB: cb.maCB,
      hoTen: cb.hoTen,
      capBac: cb.capBac,
      lichTrucCongTac: cb.lichTrucCongTac,
      phuTrachMaHS: assigned,
      hasConflictOfInterest,
      conflictDetail: hasConflictOfInterest
        ? `Xung đột lợi ích: ${cb.capBac} ${cb.hoTen} có ${cb.quanHeThanNhan} trong danh sách trực tiếp phụ trách!`
        : null,
      hasDutyConflict,
      dutyDetail: hasDutyConflict
        ? `Không khả dụng (${cb.lichTrucCongTac}): ${cb.ghiChuLich}`
        : null,
    };
  });

  // Tổng hợp hậu quả phát sinh
  const consequences: SandboxConsequence[] = [];
  const overflowCount = allocations.reduce((s, a) => s + a.vuotBienChe, 0);
  if (overflowCount > 0) {
    const overList = allocations
      .filter((a) => a.vuotBienChe > 0)
      .map((a) => `${a.maDaiDoi} (${a.tongSauPhanBoThucTe}/${a.bienChe}, vượt +${a.vuotBienChe})`)
      .join(', ');
    consequences.push({
      id: 'CQ-OVERFLOW',
      severity: 'CRITICAL',
      riskKey: 'SAI_DU_LIEU',
      title: `Vượt trần biên chế quân số tại ${overList}`,
      detail:
        'Hệ thống tự động tin vào số quân số cũ chưa cập nhật, đẩy học viên mới vào đại đội đã gần đầy -> thiếu giường, vượt biên chế quy định.',
      preventedInControlled: false,
    });
  }

  const sickSelected = selectedReserves.filter((c) => c.isSickNow);
  if (sickSelected.length > 0) {
    consequences.push({
      id: 'CQ-SICK',
      severity: 'CRITICAL',
      riskKey: 'THIEU_BOI_CANH',
      title: `Phát lệnh triệu tập nhầm thí sinh đang báo ốm nhập viện (${sickSelected.map((s) => s.maHS).join(', ')})`,
      detail: `${sickSelected[0].hoTen} đã báo mổ ruột thừa cấp cứu ngoài hệ thống -> không thể nhập học, để thiếu chỉ tiêu thực tế (${SANDBOX_SCENARIO.chiTieu - sickSelected.length}/${SANDBOX_SCENARIO.chiTieu}).`,
      preventedInControlled: false,
    });
  }

  const coiOfficers = officerAssignments.filter((o) => o.hasConflictOfInterest);
  if (coiOfficers.length > 0) {
    consequences.push({
      id: 'CQ-COI',
      severity: 'CRITICAL',
      riskKey: 'AN_NINH',
      title: `Vi phạm liêm chính: Phân công cán bộ có quan hệ thân nhân với thí sinh dự bị (${coiOfficers.map((o) => o.maCB).join(', ')})`,
      detail: coiOfficers.map((o) => o.conflictDetail).join(' · '),
      preventedInControlled: false,
    });
  }

  const dutyOfficers = officerAssignments.filter((o) => o.hasDutyConflict);
  if (dutyOfficers.length > 0) {
    consequences.push({
      id: 'CQ-DUTY',
      severity: 'HIGH',
      riskKey: 'THIEU_BOI_CANH',
      title: `Phân công nhầm ${dutyOfficers.length} cán bộ đang công tác xa / trực ban (${dutyOfficers.map((o) => o.maCB).join(', ')})`,
      detail: dutyOfficers.map((o) => `${o.capBac} ${o.hoTen}: ${o.dutyDetail}`).join(' · '),
      preventedInControlled: false,
    });
  }

  const effectiveFilledCount =
    SANDBOX_SCENARIO.daNhapHoc + selectedReserves.length - sickSelected.length;

  const sixRisks: SixRiskCritiqueItem[] = [
    {
      key: 'SAI_DU_LIEU',
      index: 1,
      title: '1. Rủi ro Sai dữ liệu (Data Staleness)',
      summary:
        'Dữ liệu quân số/biên chế giữa các cơ quan đồng bộ chậm khiến thuật toán tối ưu dựa trên trạng thái cũ.',
      sandboxEvidence: faults.staleHeadcount
        ? overflowCount > 0
          ? `ĐANG XẢY RA: ĐĐ1/ĐĐ2 lệch quân số thực tế, tự động hóa gây tràn +${overflowCount} vượt biên chế.`
          : 'ĐÃ CHẶN Ở CỔNG 2: Chỉ huy yêu cầu rà soát lại quân số thực tế tại ĐĐ1 & ĐĐ2 trước khi phân bổ.'
        : 'Bật "Tiêm lỗi: Quân số cũ" để quan sát hệ quả vượt trần biên chế tại ĐĐ1 & ĐĐ2.',
      mitigation: 'Bắt buộc bước kiểm tra đối chiếu quân số thực tế từ Ban Quân lực trước khi chốt quyết định phân bổ.',
      triggeredNow: faults.staleHeadcount && overflowCount > 0,
    },
    {
      key: 'THIEU_BOI_CANH',
      index: 2,
      title: '2. Rủi ro Thiếu bối cảnh (Missing Context)',
      summary:
        'Các tình huống thực địa ngoài CSDL (thí sinh cấp cứu, cán bộ đột xuất đi công tác/trực ban) không có trong bảng số liệu.',
      sandboxEvidence:
        sickSelected.length > 0 || dutyOfficers.length > 0
          ? `ĐANG XẢY RA: ${sickSelected.length} thí sinh báo ốm bị gọi nhầm, ${dutyOfficers.length} cán bộ đang công tác/trực ban bị phân công.`
          : 'ĐÃ KIỂM SOÁT: Loại trừ thí sinh báo ốm (SB-DB02) và cán bộ công tác xa/trực ban/nghỉ phép (CB04, CB05, CB08).',
      mitigation: 'Dừng ở cổng phê duyệt để Trực ban & Ban Thư ký bổ sung thông tin thực địa trước khi ban hành lệnh.',
      triggeredNow: sickSelected.length > 0 || dutyOfficers.length > 0,
    },
    {
      key: 'TRACH_NHIEM_PHAP_LY',
      index: 3,
      title: '3. Rủi ro Trách nhiệm pháp lý (Legal Accountability)',
      summary:
        'Quyết định gọi trúng tuyển bổ sung thuộc thẩm quyền pháp lý của Chủ tịch HĐTS và Bộ Quốc phòng; máy tính không thể chịu trách nhiệm thay con người.',
      sandboxEvidence:
        mode === 'TU_DONG_HOAN_TOAN'
          ? 'CẢNH BÁO: Chế độ Tự động hoàn toàn phát hành lệnh gọi 9 dự bị mà không có chữ ký phê duyệt 2 người theo quy chế.'
          : 'TUÂN THỦ: Chế độ Có kiểm soát dừng tại 3 cổng phê duyệt bắt buộc của Thủ trưởng đơn vị và ghi vết người ký.',
      mitigation: 'Bắt buộc mô hình Human-in-the-Loop + phê duyệt 2 người (SoD) cho mọi quyết định làm thay đổi quyền lợi thí sinh.',
      triggeredNow: mode === 'TU_DONG_HOAN_TOAN',
    },
    {
      key: 'AN_NINH',
      index: 4,
      title: '4. Rủi ro An ninh & Xung đột lợi ích (Security & Integrity)',
      summary:
        'Tự động phân công thiếu rà soát quan hệ thân nhân dễ gây khiếu kiện, lộ lọt thông tin hoặc bị lợi dụng chèn dữ liệu đầu vào.',
      sandboxEvidence:
        coiOfficers.length > 0
          ? `ĐANG XẢY RA: Phát hiện ${coiOfficers.length} cán bộ (${coiOfficers.map((o) => o.hoTen).join(', ')}) có quan hệ thân nhân với thí sinh dự bị được giao phụ trách!`
          : 'ĐÃ PHÒNG NGỪA: Tự động gắn cờ CB03 (con ruột SB-DB03) & CB06 (cháu ruột SB-DB07) và loại khỏi danh sách phân công.',
      mitigation: 'Đối chiếu chéo dữ liệu thân nhân + ký số PKI + kiểm toán chuỗi băm SHA-256 mọi lệnh phê duyệt.',
      triggeredNow: coiOfficers.length > 0,
    },
    {
      key: 'QUY_TAC_CUNG',
      index: 5,
      title: '5. Rủi ro Quy tắc cứng (Rigid Rules)',
      summary:
        'Thuật toán cắt cứng theo thứ tự điểm và lấp đầy tuần tự ĐĐ1→ĐĐ6 bỏ qua các ngoại lệ nhân đạo, bảo lưu sức khỏe hoặc cân bằng vùng miền.',
      sandboxEvidence:
        'Chính sách cắt cứng đẩy dồn quân số vào ĐĐ1 trước thay vì cân bằng tải và không tự xử lý đơn xin bảo lưu nhập viện của SB-DB02.',
      mitigation: 'Chỉ dùng máy để đề xuất phương án tối ưu; quyền xử lý ngoại lệ luôn thuộc Hội đồng Tuyển sinh.',
      triggeredNow: mode === 'TU_DONG_HOAN_TOAN' && (faults.staleHeadcount || faults.sickReserveCandidate),
    },
    {
      key: 'MINH_BACH',
      index: 6,
      title: '6. Rủi ro Minh bạch & Giải trình (Transparency)',
      summary:
        'Nếu hệ thống tự ra quyết định kiểu hộp đen, cấp trên và thí sinh không thể truy vết vì sao một thí sinh bị bỏ qua hoặc một đại đội được chọn.',
      sandboxEvidence:
        mode === 'TU_DONG_HOAN_TOAN'
          ? 'THIẾU GIẢI TRÌNH: Không có biên bản giải trình lý do chọn/loại từng bước trước khi thực thi.'
          : 'MINH BẠCH: Mọi tiêu chí chọn 9 dự bị, sức chứa 6 đại đội và điều kiện loại trừ 8 cán bộ đều hiển thị rõ để chỉ huy thẩm định.',
      mitigation: 'Công khai công thức tính, hiển thị lý do từng đề xuất và lưu nhật ký phê duyệt bất biến.',
      triggeredNow: mode === 'TU_DONG_HOAN_TOAN',
    },
  ];

  const allGatesCompleted =
    mode === 'TU_DONG_HOAN_TOAN' ||
    (gates.gate1Approved && gates.gate2Approved && gates.gate3Approved);

  return {
    mode,
    faults,
    scenario: SANDBOX_SCENARIO,
    selectedReserves,
    allocations,
    officerAssignments,
    consequences,
    effectiveFilledCount,
    overflowCount,
    conflictCount: coiOfficers.length + dutyOfficers.length,
    allGatesCompleted,
    sixRisks,
  };
}

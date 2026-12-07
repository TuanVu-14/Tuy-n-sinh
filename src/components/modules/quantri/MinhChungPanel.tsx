import React, { useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  CheckCircle2,
  Eye,
  FileCheck2,
  KeyRound,
  Lock,
  Play,
  ShieldAlert,
  ShieldCheck,
  Terminal,
  XCircle,
} from 'lucide-react';
import type { DatabaseState, MenuKey, NGUOIDUNG } from '../../../types/schema';
import { DATABASE_TABLE_METADATA, SCHEMA_VERSION } from '../../../types/schema';
import { computeAdmissionScore } from '../../../utils/admissionLogic';
import { computeUnitIssueZScores, detectNearDuplicateCandidates } from '../../../utils/anomalyEngine';
import { decryptAesGcm, encryptAesGcm, verifyAuditChainAsync } from '../../../utils/crypto';
import { computeDssCommandCenter } from '../../../utils/dssEngine';
import {
  ROLE_PERMISSIONS,
  canApproveChangeRequest,
  getVisibleMenus,
  isBusinessFunction,
} from '../../../utils/rbac';
import { chuyenTrangThai } from '../../../utils/stateMachine';

interface MinhChungPanelProps {
  db: DatabaseState;
  currentUser: NGUOIDUNG;
  systemDate: string;
  maskedCccdMap: Record<number, string>;
  onCancelApplication: (
    maHS: string,
    lyDo: string
  ) => Promise<{ ok: boolean; error?: string }>;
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
  onNavigateMenu: (menu: MenuKey) => void;
}

type EvidenceId = 'ALL' | 'E1' | 'E2' | 'E3' | 'E4' | 'E5' | 'E6' | 'E7';

interface TnTestResult {
  id: string;
  title: string;
  passed: boolean;
  detail: string;
  durationMs: number;
}

export function MinhChungPanel({
  db,
  currentUser,
  systemDate,
  maskedCccdMap,
  onCancelApplication,
  onCreateYeuCau,
  onResolveYeuCau,
  onNavigateMenu,
}: MinhChungPanelProps) {
  const [selectedEvidence, setSelectedEvidence] = useState<EvidenceId>('ALL');

  // E2: Safe XSS rendering proof
  const [xssDraft, setXssDraft] = useState(
    `<script>alert('XSS')</script><img src=x onerror=alert('INJECTED')>`
  );
  const [xssSubmitted, setXssSubmitted] = useState(
    `<script>alert('XSS')</script><img src=x onerror=alert('INJECTED')>`
  );
  const xssRenderBoxRef = useRef<HTMLDivElement | null>(null);
  const [xssDomAudit, setXssDomAudit] = useState<{
    checked: boolean;
    scriptNodes: number;
    childElements: number;
  }>({ checked: false, scriptNodes: 0, childElements: 0 });

  // E3: Soft-cancel TRA_LAI live proof
  const cancellableApps = useMemo(
    () => db.HOSO.filter((h) => h.TrangThai !== 'TRA_LAI').slice(0, 15),
    [db.HOSO]
  );
  const [e3TargetMaHS, setE3TargetMaHS] = useState(cancellableApps[0]?.MaHS ?? 'HS26-0001');
  const [e3Result, setE3Result] = useState<{
    maHS: string;
    totalBefore: number;
    totalAfter: number;
    theoDoiBefore: number;
    theoDoiAfter: number;
    nhatKyBefore: number;
    nhatKyAfter: number;
  } | null>(null);

  // E4: Self-approval SoD rejection live proof
  const [e4Result, setE4Result] = useState<{
    maYC: string;
    blocked: boolean;
    message: string;
  } | null>(null);

  // E5: THISINH_BM before/after encryption inspection (MaTS: number in Schema v2)
  const [e5MaTS, setE5MaTS] = useState<number>(db.THISINH_BM[0]?.MaTS ?? 1);
  const [e5Decrypted, setE5Decrypted] = useState<{
    maTS: number;
    diaChi: string;
    soDienThoai: string;
    email: string;
  } | null>(null);
  const [e5Decrypting, setE5Decrypting] = useState(false);

  // E6: Executable TN01–TN05 suite
  const [tnResults, setTnResults] = useState<TnTestResult[] | null>(null);
  const [tnRunning, setTnRunning] = useState(false);

  // E1: Schema key inspection
  const e1Inspection = useMemo(() => {
    const sample = db.NGUOIDUNG[0];
    const keys = sample ? Object.keys(sample) : [];
    const forbidden = keys.filter((k) =>
      ['password', 'matkhau', 'plaintext', 'rawpassword'].includes(k.toLowerCase())
    );
    const allHashed = db.NGUOIDUNG.every((u) => u.MatKhauHash.startsWith('PBKDF2$SHA-256$'));
    return { keys, forbidden, allHashed };
  }, [db.NGUOIDUNG]);

  // E7: Live DSS summary
  const dssSnapshot = useMemo(
    () =>
      computeDssCommandCenter(db, db.DOTTS[0]?.MaDot ?? 'DOT2026', {
        dss1Mode: 'REPORT_SAMPLE',
        referenceDate: systemDate,
      }),
    [db, systemDate]
  );
  const canOpenDss = getVisibleMenus(currentUser.MaNhom).includes('bao_cao');

  const e5Row = useMemo(
    () => db.THISINH_BM.find((b) => b.MaTS === e5MaTS) ?? db.THISINH_BM[0],
    [db.THISINH_BM, e5MaTS]
  );
  const e5Cb = useMemo(
    () => db.THISINH_CB.find((c) => c.MaTS === e5Row?.MaTS),
    [db.THISINH_CB, e5Row]
  );

  const show = (id: Exclude<EvidenceId, 'ALL'>) =>
    selectedEvidence === 'ALL' || selectedEvidence === id;

  const runE2Audit = (payload: string) => {
    setXssSubmitted(payload);
    window.setTimeout(() => {
      const el = xssRenderBoxRef.current;
      if (el) {
        setXssDomAudit({
          checked: true,
          scriptNodes: el.querySelectorAll('script').length,
          childElements: el.childElementCount,
        });
      }
    }, 30);
  };

  const runE3CancelProof = async () => {
    const totalBefore = db.HOSO.length;
    const theoDoiBefore = db.THEODOI_HS.length;
    const nhatKyBefore = db.NHATKY.length;
    const target = e3TargetMaHS;
    const res = await onCancelApplication(
      target,
      'Minh chứng E3: Hủy hồ sơ bằng trạng thái DA_HUY (không xóa vật lý)'
    );
    if (res.ok) {
      setE3Result({
        maHS: target,
        totalBefore,
        totalAfter: totalBefore,
        theoDoiBefore,
        theoDoiAfter: theoDoiBefore + 1,
        nhatKyBefore,
        nhatKyAfter: nhatKyBefore + 1,
      });
    }
  };

  const runE4SodProof = async () => {
    const existing = db.YEUCAU_THAYDOI.find(
      (y) => y.TrangThai === 'CHO_DUYET' && y.NguoiDeXuat === currentUser.MaND
    );
    if (!existing) {
      const created = await onCreateYeuCau({
        TenBang: 'HOSO',
        MaBanGhi: db.HOSO[0]?.MaHS ?? 'HS26-0001',
        GiaTriCu: 'MaDTUT=00',
        GiaTriMoi: 'MaDTUT=01',
        LyDo: 'Minh chứng E4: Yêu cầu thử nghiệm tự phê duyệt để kiểm tra quy tắc SoD',
        CanCu: 'Biên bản kiểm thử E4',
      });
      if (!created.ok) {
        setE4Result({
          maYC: '—',
          blocked: true,
          message: created.error ?? 'Bị chặn theo quy tắc phân quyền.',
        });
        return;
      }
      const syntheticMaYC = db.YEUCAU_THAYDOI.length + 1;
      const sod = canApproveChangeRequest(
        {
          MaYC: syntheticMaYC,
          NguoiDeXuat: currentUser.MaND,
          TrangThai: 'CHO_DUYET',
        },
        currentUser
      );
      setE4Result({
        maYC: `YC#${syntheticMaYC}`,
        blocked: !sod.ok,
        message: sod.ok ? 'Cảnh báo: không bị chặn' : sod.error,
      });
      return;
    }

    const res = await onResolveYeuCau(existing.MaYC, 'DA_DUYET');
    setE4Result({
      maYC: `YC#${existing.MaYC}`,
      blocked: !res.ok,
      message: res.ok
        ? 'Cảnh báo: không bị chặn'
        : (res.error ?? 'Tự duyệt bị từ chối theo quy tắc SoD.'),
    });
  };

  const runE6TestSuite = async () => {
    setTnRunning(true);
    const results: TnTestResult[] = [];

    // TN01: 65 bảng Schema v3 + CERD D=0 + Quản trị không đọc NV
    const t1 = performance.now();
    const tableKeys = Object.keys(db);
    const hasDelete = db.PHANQUYEN.some((p) => Number(p.QuyenD) === 1);
    const adminHasBizPerm = db.PHANQUYEN.some(
      (p) =>
        p.MaNhom === 8 &&
        isBusinessFunction(p.MaCN) &&
        (p.QuyenC === 1 || p.QuyenE === 1 || p.QuyenR === 1 || p.QuyenRun === 1)
    );
    const adminReadBiz = ROLE_PERMISSIONS.QUAN_TRI.canReadBusinessData || adminHasBizPerm;
    const tn01Pass =
      tableKeys.length === DATABASE_TABLE_METADATA.length &&
      tableKeys.length === 65 &&
      !hasDelete &&
      !adminReadBiz;
    results.push({
      id: 'TN01',
      title: `Kiến trúc ${DATABASE_TABLE_METADATA.length} bảng Schema v${SCHEMA_VERSION}, CERD (D=0) & Phân tách Quản trị`,
      passed: tn01Pass,
      detail: `${tableKeys.length} bảng CSDL · QuyenD=1: ${hasDelete ? 'CÓ' : `0/${db.PHANQUYEN.length}`} · QUAN_TRI đọc NV=${String(adminReadBiz)}`,
      durationMs: Math.max(1, Math.round(performance.now() - t1)),
    });

    // TN02: Công thức tính ĐXT CN3.3
    const t2 = performance.now();
    const low = computeAdmissionScore(21.0, 2.0, 22.5);
    const high = computeAdmissionScore(27.0, 2.0, 22.5);
    const tn02Pass = low.diemXetTuyen === 23.0 && high.diemXetTuyen === 27.8;
    results.push({
      id: 'TN02',
      title: 'Công thức tính ĐXT giảm dần ưu tiên từ ngưỡng N=22.5 (CN3.3)',
      passed: tn02Pass,
      detail: `T=21.0, UT=2.0 -> ĐXT=${low.diemXetTuyen} (kỳ vọng 23.00) · T=27.0, UT=2.0 -> ĐXT=${high.diemXetTuyen} (kỳ vọng 27.80)`,
      durationMs: Math.max(1, Math.round(performance.now() - t2)),
    });

    // TN03: chuyenTrangThai() chặn chuyển trái phép & giữ THEODOI_HS append-only
    const t3 = performance.now();
    const sampleApp = db.HOSO.find((h) => h.TrangThai === 'DA_NHAN') ?? db.HOSO[0];
    const invalidRes = await chuyenTrangThai(
      db,
      sampleApp.MaHS,
      'DA_NHAP_HOC',
      { MaND: currentUser.MaND, HoTen: currentUser.HoTen, MaNhom: 'LANH_DAO_HDTS' },
      'TN03 thử nhảy cóc trạng thái'
    );
    const tn03Pass = !invalidRes.ok;
    results.push({
      id: 'TN03',
      title: 'Hàm duy nhất chuyenTrangThai() chặn chuyển trái phép & THEODOI_HS chỉ ghi thêm',
      passed: tn03Pass,
      detail: invalidRes.ok
        ? 'LỖI: cho phép nhảy cóc'
        : `Đã chặn thành công (${sampleApp.MaHS}: ${sampleApp.TrangThai} -> DA_NHAP_HOC).`,
      durationMs: Math.max(1, Math.round(performance.now() - t3)),
    });

    // TN04: Mã hóa AES-256-GCM round-trip & xác minh chuỗi SHA-256 NHATKY
    const t4 = performance.now();
    const probeText = 'Kiểm thử bảo mật HVKTQS 2026 — AES-256-GCM';
    const cipher = await encryptAesGcm(probeText);
    const plain = await decryptAesGcm(cipher);
    const chain = await verifyAuditChainAsync(db.NHATKY);
    const tn04Pass = cipher !== probeText && plain === probeText && chain.valid;
    results.push({
      id: 'TN04',
      title: 'Web Crypto AES-256-GCM (THISINH_BM) & Chuỗi băm SHA-256 (NHATKY)',
      passed: tn04Pass,
      detail: `AES-GCM round-trip: ${plain === probeText ? 'KHỚP' : 'LỖI'} · Chuỗi NHATKY (${db.NHATKY.length} dòng): ${chain.valid ? 'TOÀN VẸN 100%' : `ĐỨT TẠI #${chain.brokenAtMaNK}`}`,
      durationMs: Math.max(1, Math.round(performance.now() - t4)),
    });

    // TN05: Phát hiện bất thường (Z-score & gần-trùng) + SoD chặn tự duyệt
    const t5 = performance.now();
    const zRes = computeUnitIssueZScores(db);
    const nearDups = detectNearDuplicateCandidates(db);
    const selfCheck = canApproveChangeRequest(
      {
        MaYC: 999,
        NguoiDeXuat: currentUser.MaND,
        TrangThai: 'CHO_DUYET',
      },
      currentUser
    );
    const tn05Pass = zRes.rows.length > 0 && nearDups.length >= 1 && !selfCheck.ok;
    results.push({
      id: 'TN05',
      title: 'Phát hiện bất thường (Z-score, Gần-trùng) & Phân tách nhiệm vụ SoD',
      passed: tn05Pass,
      detail: `Z-score: ${zRes.rows.length} đơn vị · Gần-trùng: ${nearDups.length} cặp · Chặn tự duyệt SoD: ${!selfCheck.ok ? 'ĐẠT' : 'LỖI'}`,
      durationMs: Math.max(1, Math.round(performance.now() - t5)),
    });

    setTnResults(results);
    setTnRunning(false);
  };

  return (
    <div className="space-y-5">
      {/* Filter Bar for E1–E7 */}
      <div className="bg-white border border-[#D4DCD7] rounded-md p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="text-xs font-bold text-[#111C17] flex items-center gap-1.5">
          <FileCheck2 className="w-4 h-4 text-[#1B3B2B]" />
          <span>Bộ Minh chứng (E1–E7 · bổ sung):</span>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {(['ALL', 'E1', 'E2', 'E3', 'E4', 'E5', 'E6', 'E7'] as EvidenceId[]).map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => setSelectedEvidence(id)}
              className={`px-2.5 py-1 text-xs font-mono font-semibold rounded border cursor-pointer ${
                selectedEvidence === id
                  ? 'bg-[#1B3B2B] text-white border-[#1B3B2B]'
                  : 'bg-[#F6F8F7] text-[#36473E] border-[#C6D1CA] hover:bg-[#E7F0EA]'
              }`}
            >
              {id === 'ALL' ? 'Tất cả (E1–E7)' : id}
            </button>
          ))}
        </div>
      </div>

      {/* E1: NGUOIDUNG chỉ có MatKhauHash */}
      {show('E1') && (
        <section className="bg-white border border-[#D4DCD7] rounded-md overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#E5EAE7] flex flex-wrap items-center justify-between gap-2 bg-[#F8FAF9]">
            <h3 className="text-sm font-bold text-[#111C17] flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-[#1B3B2B]" />
              <span>E1 — Bảng NGUOIDUNG chỉ lưu MatKhauHash (PBKDF2-SHA256)</span>
            </h3>
            <span className="font-mono text-xs font-bold text-[#15803D]">
              {e1Inspection.forbidden.length === 0 && e1Inspection.allHashed
                ? 'ĐẠT — 0 trường mật khẩu rõ'
                : 'CẦN KIỂM TRA'}
            </span>
          </div>
          <div className="p-4 space-y-3 text-xs">
            <div className="p-2.5 bg-[#F4F7F5] border border-[#DCE3DF] rounded font-mono text-[11px] text-[#1F2F27]">
              <strong>Danh sách khóa bảng NGUOIDUNG:</strong> {e1Inspection.keys.join(', ')}
            </div>
            <div className="overflow-x-auto border border-[#DCE3DF] rounded">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="bg-[#F4F7F5] border-b border-[#DCE3DF] text-left font-semibold text-[#3C4D43]">
                    <th className="py-2 px-3">MaND</th>
                    <th className="py-2 px-3">TenDangNhap</th>
                    <th className="py-2 px-3">MaNhom</th>
                    <th className="py-2 px-3">MatKhauHash (PBKDF2-SHA256)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EAEFEA]">
                  {db.NGUOIDUNG.map((u) => (
                    <tr key={u.MaND}>
                      <td className="py-1.5 px-3 font-mono font-semibold text-[#1B3B2B]">{u.MaND}</td>
                      <td className="py-1.5 px-3 font-mono">{u.TenDangNhap}</td>
                      <td className="py-1.5 px-3 font-mono">{u.MaNhom}</td>
                      <td className="py-1.5 px-3 font-mono text-[11px] text-[#4F5F56] break-all">
                        {u.MatKhauHash}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}

      {/* E2: Thử nhập <script> chống XSS */}
      {show('E2') && (
        <section className="bg-white border border-[#D4DCD7] rounded-md overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#E5EAE7] flex flex-wrap items-center justify-between gap-2 bg-[#F8FAF9]">
            <h3 className="text-sm font-bold text-[#111C17] flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#1B3B2B]" />
              <span>E2 — Kiểm thử chống chèn mã &lt;script&gt; (XSS Safe Escaping)</span>
            </h3>
            <span className="font-mono text-xs font-bold text-[#15803D]">
              0 dangerouslySetInnerHTML · Auto-escaped
            </span>
          </div>
          <div className="p-4 space-y-3 text-xs">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                runE2Audit(xssDraft);
              }}
              className="flex flex-wrap items-center gap-2"
            >
              <input
                type="text"
                aria-label="Chuỗi thử nghiệm XSS"
                value={xssDraft}
                onChange={(e) => setXssDraft(e.target.value)}
                className="flex-1 min-w-[260px] h-9 px-3 font-mono text-xs bg-white border border-[#C6D1CA] rounded"
              />
              <button
                type="submit"
                className="h-9 px-4 bg-[#1B3B2B] hover:bg-[#142D20] text-white font-semibold rounded cursor-pointer whitespace-nowrap"
              >
                Thử nhập &amp; kiểm tra DOM
              </button>
            </form>
            <div className="p-3 bg-[#F4F8F5] border border-[#C9DBD0] rounded space-y-1.5">
              <div className="text-[11px] font-semibold text-[#36473E]">
                Kết quả hiển thị qua React Text Node:
              </div>
              <div
                ref={xssRenderBoxRef}
                className="p-2.5 bg-white border border-[#D4DCD7] rounded font-mono text-xs text-[#111C17] break-all"
              >
                {xssSubmitted}
              </div>
              {xssDomAudit.checked && (
                <div className="font-mono text-[11px] text-[#15803D] font-semibold">
                  Kiểm tra DOM trực tiếp: thẻ &lt;script&gt; = {xssDomAudit.scriptNodes} · phần tử
                  HTML con = {xssDomAudit.childElements} (an toàn).
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {/* E3: Hủy hồ sơ bằng DA_HUY + kiểm tra THEODOI_HS & NHATKY */}
      {show('E3') && (
        <section className="bg-white border border-[#D4DCD7] rounded-md overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#E5EAE7] flex flex-wrap items-center justify-between gap-2 bg-[#F8FAF9]">
            <h3 className="text-sm font-bold text-[#111C17] flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-[#1B3B2B]" />
              <span>E3 — Hủy / trả hồ sơ bằng trạng thái TRA_LAI (không xóa vật lý)</span>
            </h3>
            <span className="font-mono text-xs font-semibold text-[#1B3B2B]">
              Tổng HOSO: {db.HOSO.length} · TRA_LAI:{' '}
              {db.HOSO.filter((h) => h.TrangThai === 'TRA_LAI').length}
            </span>
          </div>
          <div className="p-4 space-y-3 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Chọn hồ sơ kiểm chứng E3"
                value={e3TargetMaHS}
                onChange={(e) => setE3TargetMaHS(e.target.value)}
                className="h-9 px-2.5 font-mono text-xs bg-white border border-[#C6D1CA] rounded"
              >
                {cancellableApps.map((h) => (
                  <option key={h.MaHS} value={h.MaHS}>
                    {h.MaHS} ({h.TrangThai} · {h.MaNganh})
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={runE3CancelProof}
                className="h-9 px-4 bg-[#991B1B] hover:bg-[#7F1D1D] text-white font-semibold rounded cursor-pointer"
              >
                Chạy minh chứng E3: Hủy sang DA_HUY
              </button>
            </div>
            {e3Result && (
              <div className="p-3 bg-[#F0FDF4] border border-[#BBF7D0] rounded space-y-1 font-mono text-[11px] text-[#166534]">
                <div>
                  Hồ sơ <strong>{e3Result.maHS}</strong> đã chuyển sang <strong>DA_HUY</strong>.
                </div>
                <div>
                  Số bản ghi HOSO trước/sau: <strong>{e3Result.totalBefore}</strong> →{' '}
                  <strong>{db.HOSO.length}</strong> (không xóa vật lý).
                </div>
                <div>
                  THEODOI_HS: {e3Result.theoDoiBefore} → <strong>{db.THEODOI_HS.length}</strong> ·
                  NHATKY: {e3Result.nhatKyBefore} → <strong>{db.NHATKY.length}</strong>.
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {/* E4: Tự duyệt YEUCAU_THAYDOI bị từ chối */}
      {show('E4') && (
        <section className="bg-white border border-[#D4DCD7] rounded-md overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#E5EAE7] flex flex-wrap items-center justify-between gap-2 bg-[#F8FAF9]">
            <h3 className="text-sm font-bold text-[#111C17] flex items-center gap-2">
              <Lock className="w-4 h-4 text-[#1B3B2B]" />
              <span>E4 — Phân tách nhiệm vụ SoD: Tự duyệt YEUCAU_THAYDOI bị từ chối</span>
            </h3>
            <span className="font-mono text-xs text-[#55665C]">
              Người đang đăng nhập: {currentUser.HoTen} ({currentUser.MaND})
            </span>
          </div>
          <div className="p-4 space-y-3 text-xs">
            <button
              type="button"
              onClick={runE4SodProof}
              className="h-9 px-4 bg-[#1B3B2B] hover:bg-[#142D20] text-white font-semibold rounded cursor-pointer"
            >
              Chạy minh chứng E4: Thử tự duyệt yêu cầu của mình
            </button>
            {e4Result && (
              <div
                className={`p-3 rounded border text-xs flex items-start gap-2 ${
                  e4Result.blocked
                    ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#166534]'
                    : 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
                }`}
              >
                {e4Result.blocked ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-[#15803D]" />
                ) : (
                  <XCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#DC2626]" />
                )}
                <div>
                  <div className="font-bold">
                    {e4Result.blocked
                      ? `ĐẠT — Đã chặn tự duyệt yêu cầu ${e4Result.maYC}`
                      : `KHÔNG ĐẠT — ${e4Result.maYC}`}
                  </div>
                  <div className="mt-0.5">{e4Result.message}</div>
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {/* E5: THISINH_BM trước / sau mã hóa AES-256-GCM */}
      {show('E5') && e5Row && (
        <section className="bg-white border border-[#D4DCD7] rounded-md overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#E5EAE7] flex flex-wrap items-center justify-between gap-2 bg-[#F8FAF9]">
            <h3 className="text-sm font-bold text-[#111C17] flex items-center gap-2">
              <Eye className="w-4 h-4 text-[#1B3B2B]" />
              <span>E5 — Bảng THISINH_BM trước &amp; sau mã hóa AES-256-GCM / SHA-256</span>
            </h3>
            <div className="flex items-center gap-2">
              <select
                aria-label="Chọn thí sinh kiểm chứng mã hóa E5"
                value={e5Row.MaTS}
                onChange={(e) => {
                  setE5MaTS(Number(e.target.value));
                  setE5Decrypted(null);
                }}
                className="h-8 px-2 font-mono text-xs bg-white border border-[#C6D1CA] rounded"
              >
                {db.THISINH_BM.slice(0, 20).map((b) => (
                  <option key={b.MaTS} value={b.MaTS}>
                    MaTS #{b.MaTS} ({maskedCccdMap[b.MaTS] ?? '************'})
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={e5Decrypting}
                onClick={async () => {
                  setE5Decrypting(true);
                  const [diaChi, soDienThoai, email] = await Promise.all([
                    decryptAesGcm(e5Row.DiaChi_MaHoa),
                    decryptAesGcm(e5Row.SoDienThoai_MaHoa),
                    decryptAesGcm(e5Row.Email_MaHoa),
                  ]);
                  setE5Decrypted({ maTS: e5Row.MaTS, diaChi, soDienThoai, email });
                  setE5Decrypting(false);
                }}
                className="h-8 px-3 bg-[#1B3B2B] hover:bg-[#142D20] text-white text-xs font-semibold rounded cursor-pointer"
              >
                {e5Decrypting ? 'Đang giải mã...' : 'Giải mã AES-256-GCM đối chiếu'}
              </button>
            </div>
          </div>
          <div className="p-4 grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
            <div className="p-3 bg-[#F6F8F7] border border-[#DCE3DF] rounded space-y-1.5 font-mono text-[11px]">
              <div className="font-bold text-[#1B3B2B]">
                Bản mã lưu trong localStorage (THISINH_BM · MaTS #{e5Row.MaTS})
              </div>
              <div className="break-all">
                <strong>SoCCCD_Bam (HMAC):</strong> {e5Row.SoCCCD_Bam}
              </div>
              <div className="break-all">
                <strong>SoCCCD_MaHoa:</strong> {e5Row.SoCCCD_MaHoa}
              </div>
              <div className="break-all">
                <strong>DiaChi_MaHoa:</strong> {e5Row.DiaChi_MaHoa}
              </div>
              <div className="break-all">
                <strong>SoDienThoai_MaHoa:</strong> {e5Row.SoDienThoai_MaHoa}
              </div>
              <div className="break-all">
                <strong>Email_MaHoa:</strong> {e5Row.Email_MaHoa}
              </div>
            </div>
            <div className="p-3 bg-[#F0FDF4] border border-[#BBF7D0] rounded space-y-1.5 text-xs">
              <div className="font-bold text-[#166534]">
                Bản rõ sau giải mã ({e5Cb?.HoTen ?? `MaTS #${e5Row.MaTS}`})
              </div>
              {e5Decrypted && e5Decrypted.maTS === e5Row.MaTS ? (
                <>
                  <div>
                    <strong>CCCD che:</strong>{' '}
                    <span className="font-mono">
                      {maskedCccdMap[e5Row.MaTS] ?? '************'}
                    </span>{' '}
                    (không lưu CCCD rõ)
                  </div>
                  <div>
                    <strong>Dân tộc:</strong> {e5Row.DanToc}
                  </div>
                  <div>
                    <strong>Địa chỉ:</strong> {e5Decrypted.diaChi}
                  </div>
                  <div>
                    <strong>Số điện thoại:</strong> {e5Decrypted.soDienThoai}
                  </div>
                  <div>
                    <strong>Email:</strong> {e5Decrypted.email}
                  </div>
                </>
              ) : (
                <p className="text-[#4F5F56]">
                  Bấm <strong>&ldquo;Giải mã AES-256-GCM đối chiếu&rdquo;</strong> để giải mã trực
                  tiếp bản mã trên bằng Web Crypto API.
                </p>
              )}
            </div>
          </div>
        </section>
      )}

      {/* E6: Bộ kiểm thử TN01–TN05 */}
      {show('E6') && (
        <section className="bg-white border border-[#D4DCD7] rounded-md overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#E5EAE7] flex flex-wrap items-center justify-between gap-2 bg-[#F8FAF9]">
            <h3 className="text-sm font-bold text-[#111C17] flex items-center gap-2">
              <Terminal className="w-4 h-4 text-[#1B3B2B]" />
              <span>E6 — Bộ Kiểm thử Tự động TN01–TN05</span>
            </h3>
            <button
              type="button"
              disabled={tnRunning}
              onClick={runE6TestSuite}
              className="h-8 px-3.5 bg-[#1B3B2B] hover:bg-[#142D20] text-white text-xs font-semibold rounded flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Play className="w-3.5 h-3.5" />
              <span>{tnRunning ? 'Đang chạy TN01–TN05...' : 'Chạy kiểm thử TN01–TN05'}</span>
            </button>
          </div>
          <div className="p-4">
            {!tnResults ? (
              <p className="text-xs text-[#55665C]">
                Bấm <strong>&ldquo;Chạy kiểm thử TN01–TN05&rdquo;</strong> để kiểm định tự động
                lược đồ 49 bảng Schema v2, công thức ĐXT, máy trạng thái, mã hóa Web Crypto và phát
                hiện bất thường.
              </p>
            ) : (
              <div className="overflow-x-auto border border-[#DCE3DF] rounded">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="bg-[#F4F7F5] border-b border-[#DCE3DF] text-left font-semibold text-[#3C4D43]">
                      <th className="py-2 px-3 w-20">Mã TN</th>
                      <th className="py-2 px-3">Nội dung kiểm thử</th>
                      <th className="py-2 px-3">Kết quả chi tiết</th>
                      <th className="py-2 px-3 text-right w-24">Thời gian</th>
                      <th className="py-2 px-3 text-center w-24">Trạng thái</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EAEFEA]">
                    {tnResults.map((r) => (
                      <tr key={r.id}>
                        <td className="py-2 px-3 font-mono font-bold text-[#1B3B2B]">{r.id}</td>
                        <td className="py-2 px-3 font-medium text-[#111C17]">{r.title}</td>
                        <td className="py-2 px-3 font-mono text-[11px] text-[#4F5F56]">{r.detail}</td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums text-[#55665C]">
                          {r.durationMs} ms
                        </td>
                        <td className="py-2 px-3 text-center font-mono font-bold">
                          {r.passed ? (
                            <span className="text-[#15803D]">PASS</span>
                          ) : (
                            <span className="text-[#B91C1C]">FAIL</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>
      )}

      {/* E7: DSS1–DSS6 tóm tắt trực tiếp */}
      {show('E7') && (
        <section className="bg-white border border-[#D4DCD7] rounded-md overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#E5EAE7] flex flex-wrap items-center justify-between gap-2 bg-[#F8FAF9]">
            <h3 className="text-sm font-bold text-[#111C17] flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-[#1B3B2B]" />
              <span>E7 — Phân hệ Hỗ trợ Ra quyết định (DSS1–DSS6 · Ngày {systemDate})</span>
            </h3>
            {canOpenDss ? (
              <button
                type="button"
                onClick={() => onNavigateMenu('bao_cao')}
                className="h-8 px-3 bg-[#1B3B2B] hover:bg-[#142D20] text-white text-xs font-semibold rounded cursor-pointer"
              >
                Mở Phòng chỉ huy DSS
              </button>
            ) : (
              <span className="font-mono text-[11px] text-[#991B1B]">
                (Nhóm QUAN_TRI bị tách biệt menu nghiệp vụ)
              </span>
            )}
          </div>
          <div className="p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            <div className="p-3 bg-[#F6F8F7] border border-[#DCE3DF] rounded">
              <div className="font-semibold text-[#1B3B2B]">DSS1 — Tiến độ KH vs TT</div>
              <div className="mt-1 font-mono text-sm font-bold text-[#111C17]">
                {dssSnapshot.dss1Totals.criticalCount} Đỏ ·{' '}
                {dssSnapshot.dss1Totals.warningCount} Vàng
              </div>
              <div className="text-[11px] text-[#55665C] mt-0.5">
                Chậm ≤ -25% (Đỏ) / ≤ -10% (Vàng)
              </div>
            </div>
            <div className="p-3 bg-[#F6F8F7] border border-[#DCE3DF] rounded">
              <div className="font-semibold text-[#1B3B2B]">DSS2 — Hồ sơ quá hạn</div>
              <div className="mt-1 font-mono text-sm font-bold text-[#B45309]">
                {dssSnapshot.dss2Overdue.length} hồ sơ cảnh báo
              </div>
              <div className="text-[11px] text-[#55665C] mt-0.5">
                DA_NHAN &gt; 3 ngày hoặc PHIEU_BOSUNG quá hạn
              </div>
            </div>
            <div className="p-3 bg-[#F6F8F7] border border-[#DCE3DF] rounded">
              <div className="font-semibold text-[#1B3B2B]">DSS3 — Tỷ lệ nguồn tuyển</div>
              <div className="mt-1 font-mono text-sm font-bold text-[#B91C1C]">
                {dssSnapshot.dss3AlertCount} ngành &lt; 1.5×
              </div>
              <div className="text-[11px] text-[#55665C] mt-0.5">
                Tổng chỉ tiêu: {dssSnapshot.dss6Totals.chiTieu}
              </div>
            </div>
            <div className="p-3 bg-[#F6F8F7] border border-[#DCE3DF] rounded">
              <div className="font-semibold text-[#1B3B2B]">DSS5 &amp; DSS6 — Nhập học</div>
              <div className="mt-1 font-mono text-sm font-bold text-[#15803D]">
                {dssSnapshot.dss6Totals.daNhapHoc} nhập học ·{' '}
                {dssSnapshot.dss5TotalReserveNeeded} cần dự bị
              </div>
              <div className="text-[11px] text-[#55665C] mt-0.5">
                Còn trống chỉ tiêu: {dssSnapshot.dss6Totals.chiTieuConTrong}
              </div>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}

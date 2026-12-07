import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Database,
  Download,
  FileCode2,
  HardDrive,
  RefreshCw,
  Server,
  ShieldCheck,
  Upload,
  XCircle,
} from 'lucide-react';
import {
  SCHEMA_CATALOG,
  SCHEMA_GROUP_LABELS,
  compareAppDatabaseWithSchema,
  type SchemaGroupKey,
} from '../../../data/schemaCatalog';
import { APP_TABLE_FIELDS, SCHEMA_VERSION, type DatabaseState } from '../../../types/schema';
import type {
  BridgeHealthResult,
  BridgeVerifyAuditResult,
  DataSourceMode,
} from '../../../utils/sqlBridgeClient';
import { generateDataSqlScript } from '../../../utils/sqlExportEngine';
import { getAuthoritativeSchemaSql } from '../../../utils/schemaSqlRaw';
import { AlertDot, EmptyTableRow, UI } from '../../ui/AdminUi';

export interface CsdlComparisonTabProps {
  db: DatabaseState;
  systemDate: string;
}

function downloadTextFile(filename: string, content: string, mime = 'text/sql;charset=utf-8') {
  const blob = new Blob(['\uFEFF' + content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function CsdlComparisonTab({ db, systemDate }: CsdlComparisonTabProps) {
  const [groupFilter, setGroupFilter] = useState<'ALL' | SchemaGroupKey>('ALL');
  const [search, setSearch] = useState('');
  const [exportNotice, setExportNotice] = useState<string | null>(null);

  const comparisonRows = useMemo(
    () =>
      compareAppDatabaseWithSchema(
        db as unknown as Record<string, unknown[]>,
        APP_TABLE_FIELDS
      ),
    [db]
  );

  const matchedCount = useMemo(
    () => comparisonRows.filter((r) => r.matched).length,
    [comparisonRows]
  );

  const totalSampleRows = useMemo(
    () => comparisonRows.reduce((sum, r) => sum + r.sampleRowCount, 0),
    [comparisonRows]
  );

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return comparisonRows.filter((r) => {
      if (groupFilter !== 'ALL' && r.group !== groupFilter) return false;
      if (q && !r.tableName.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [comparisonRows, groupFilter, search]);

  const handleExportDataSql = () => {
    const sql = generateDataSqlScript(db);
    downloadTextFile(`data_${systemDate}.sql`, sql);
    setExportNotice(
      `Đã xuất tệp data_${systemDate}.sql (${sql.length.toLocaleString('vi-VN')} ký tự, 65 bảng đúng thứ tự cha→con).`
    );
  };

  const handleDownloadSchemaSql = () => {
    const sql = getAuthoritativeSchemaSql();
    downloadTextFile('schema.sql', sql);
    setExportNotice(
      `Đã tải bản gốc database/schema.sql (${sql.length.toLocaleString('vi-VN')} ký tự, 65 bảng TUYENSINH_MTA).`
    );
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className={`${UI.card} p-4`}>
          <div className="text-[12px] text-[#6B7280]">Tổng số bảng chuẩn</div>
          <div className="mt-1 text-[22px] font-bold font-mono text-[#1F3D2B]">
            {SCHEMA_CATALOG.length}
          </div>
        </div>
        <div className={`${UI.card} p-4`}>
          <div className="text-[12px] text-[#6B7280]">Đối chiếu lược đồ</div>
          <div
            className={`mt-1 text-[22px] font-bold font-mono ${
              matchedCount === SCHEMA_CATALOG.length ? 'text-[#2F6B45]' : 'text-[#B91C1C]'
            }`}
          >
            {matchedCount}/{SCHEMA_CATALOG.length} khớp
          </div>
        </div>
        <div className={`${UI.card} p-4`}>
          <div className="text-[12px] text-[#6B7280]">Tổng bản ghi mẫu hiện có</div>
          <div className="mt-1 text-[22px] font-bold font-mono text-[#1F2937]">
            {totalSampleRows.toLocaleString('vi-VN')}
          </div>
        </div>
        <div className={`${UI.card} p-4`}>
          <div className="text-[12px] text-[#6B7280]">Phiên bản lược đồ</div>
          <div className="mt-1 text-[22px] font-bold font-mono text-[#1F2937]">
            v{SCHEMA_VERSION}
          </div>
        </div>
      </div>

      <div className={UI.filterBar}>
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Tìm tên bảng (VD: HOSO, NHATKY)"
          className={`${UI.input} min-w-[240px] w-64`}
        />
        <select
          aria-label="Lọc nhóm bảng"
          value={groupFilter}
          onChange={(e) => setGroupFilter(e.target.value as 'ALL' | SchemaGroupKey)}
          className={UI.select}
        >
          <option value="ALL">Tất cả 10 nhóm ({SCHEMA_CATALOG.length} bảng)</option>
          {(Object.keys(SCHEMA_GROUP_LABELS) as SchemaGroupKey[]).map((k) => (
            <option key={k} value={k}>
              {SCHEMA_GROUP_LABELS[k]}
            </option>
          ))}
        </select>

        <div className="flex items-center gap-2 ml-auto flex-wrap">
          <button
            type="button"
            onClick={handleExportDataSql}
            className={UI.btnPrimary}
          >
            <FileCode2 className="w-3.5 h-3.5" />
            <span>Xuất script SQL dữ liệu</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadSchemaSql}
            className={UI.btnSecondary}
          >
            <Download className="w-3.5 h-3.5" />
            <span>Tải schema.sql</span>
          </button>
        </div>
      </div>

      {exportNotice && (
        <div
          role="status"
          className="px-3.5 py-2 rounded-[6px] border border-[#2F6B45] bg-[#ECFDF5] text-[#065F46] text-[13px] flex items-center gap-2"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{exportNotice}</span>
        </div>
      )}

      <div className={UI.tableWrap}>
        <div className="px-4 py-2.5 border-b border-[#E5E7EB] flex items-center justify-between text-[13px]">
          <span className="font-semibold text-[#1F2937]">
            Đối chiếu 65 bảng giữa database/schema.sql (TUYENSINH_MTA) và ứng dụng
          </span>
          <span className="text-[12px] text-[#6B7280]">
            Hiển thị {filteredRows.length}/{comparisonRows.length} bảng
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-[13px] border-collapse">
            <thead>
              <tr className={UI.tableHeadRow}>
                <th className="py-2.5 px-3 text-right">#</th>
                <th className="py-2.5 px-3">Tên bảng</th>
                <th className="py-2.5 px-3">Nhóm</th>
                <th className="py-2.5 px-3 text-right">Trường schema</th>
                <th className="py-2.5 px-3 text-right">Trường app</th>
                <th className="py-2.5 px-3 text-right">Bản ghi mẫu</th>
                <th className="py-2.5 px-3">Thuộc tính SQL</th>
                <th className="py-2.5 px-3">Kết quả đối chiếu</th>
              </tr>
            </thead>
            <tbody>
              {filteredRows.length === 0 ? (
                <EmptyTableRow colSpan={8} />
              ) : (
                filteredRows.map((row) => (
                  <tr key={row.tableName} className={UI.tableRow}>
                    <td className="py-2 px-3 text-right font-mono text-[12px] text-[#6B7280]">
                      {row.order}
                    </td>
                    <td className="py-2 px-3 font-mono font-semibold text-[#1F3D2B]">
                      {row.tableName}
                    </td>
                    <td className="py-2 px-3 text-[12px] text-[#4B5563]">
                      {SCHEMA_GROUP_LABELS[row.group]}
                    </td>
                    <td className="py-2 px-3 text-right font-mono">{row.schemaFieldCount}</td>
                    <td className="py-2 px-3 text-right font-mono">{row.appFieldCount}</td>
                    <td className="py-2 px-3 text-right font-mono font-semibold">
                      {row.sampleRowCount}
                    </td>
                    <td className="py-2 px-3 text-[11px] font-mono text-[#4B5563] space-x-1">
                      {row.hasIdentity && (
                        <span className="inline-block px-1.5 py-0.5 rounded-[4px] bg-[#E8EFEA] text-[#1F3D2B]">
                          IDENTITY
                        </span>
                      )}
                      {row.preSeededInSchemaSql && (
                        <span className="inline-block px-1.5 py-0.5 rounded-[4px] bg-[#DBEAFE] text-[#1E40AF]">
                          PRE-SEED
                        </span>
                      )}
                      {!row.hasIdentity && !row.preSeededInSchemaSql && '—'}
                    </td>
                    <td className="py-2 px-3">
                      {row.matched ? (
                        <span className="inline-flex items-center gap-1 text-[#2F6B45] font-medium">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>✓ khớp</span>
                        </span>
                      ) : (
                        <div className="text-[#B91C1C] text-[12px]">
                          <div className="inline-flex items-center gap-1 font-semibold">
                            <XCircle className="w-3.5 h-3.5" />
                            <span>✗ lệch</span>
                          </div>
                          {row.missingInApp.length > 0 && (
                            <div className="font-mono text-[11px]">
                              Thiếu: {row.missingInApp.join(', ')}
                            </div>
                          )}
                          {row.extraInApp.length > 0 && (
                            <div className="font-mono text-[11px]">
                              Thừa: {row.extraInApp.join(', ')}
                            </div>
                          )}
                        </div>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// TAB "NGUỒN DỮ LIỆU" — CẦU NỐI SQL SERVER CỤC BỘ (TÙY CHỌN, MẶC ĐỊNH TẮT)
// ============================================================================

export interface DataSourceBridgeTabProps {
  dataSourceMode: DataSourceMode;
  sqlBridgeUrl: string;
  bridgeStatusMessage: string | null;
  lastBridgeHealth: BridgeHealthResult | null;
  lastBridgeAuditVerify: BridgeVerifyAuditResult | null;
  onChangeDataSourceMode: (mode: DataSourceMode) => void;
  onChangeSqlBridgeUrl: (url: string) => void;
  onTestSqlBridge: () => Promise<BridgeHealthResult>;
  onPushToSqlServer: () => Promise<{ ok: boolean; error?: string }>;
  onPullFromSqlServer: () => Promise<{ ok: boolean; error?: string }>;
  onVerifyNhatKyOnSqlServer: () => Promise<BridgeVerifyAuditResult>;
}

export function DataSourceBridgeTab({
  dataSourceMode,
  sqlBridgeUrl,
  bridgeStatusMessage,
  lastBridgeHealth,
  lastBridgeAuditVerify,
  onChangeDataSourceMode,
  onChangeSqlBridgeUrl,
  onTestSqlBridge,
  onPushToSqlServer,
  onPullFromSqlServer,
  onVerifyNhatKyOnSqlServer,
}: DataSourceBridgeTabProps) {
  const [busyAction, setBusyAction] = useState<string | null>(null);

  const runAction = async (key: string, fn: () => Promise<unknown>) => {
    setBusyAction(key);
    try {
      await fn();
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className={`${UI.card} p-4 space-y-4`}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="text-[15px] font-semibold text-[#1F2937] flex items-center gap-2">
              <Database className="w-4 h-4 text-[#1F3D2B]" />
              <span>Nguồn dữ liệu vận hành</span>
            </div>
            <div className="text-[13px] text-[#4B5563] mt-0.5">
              Mặc định ứng dụng chạy hoàn toàn ngoại tuyến bằng bộ nhớ trình duyệt (localStorage). Cầu nối SQL Server cục bộ là tùy chọn chỉ dùng khi chứng minh trên SQL Server thật.
            </div>
          </div>
          <AlertDot
            level={
              dataSourceMode === 'SQL_SERVER'
                ? lastBridgeHealth?.ok
                  ? 'green'
                  : 'yellow'
                : 'green'
            }
            label={
              dataSourceMode === 'SQL_SERVER'
                ? 'Chế độ SQL Server cục bộ'
                : 'Trình duyệt (localStorage)'
            }
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => onChangeDataSourceMode('BROWSER')}
            className={`p-3.5 rounded-[6px] border text-left cursor-pointer ${
              dataSourceMode === 'BROWSER'
                ? 'border-[#1F3D2B] bg-[#E8EFEA]/50'
                : 'border-[#E5E7EB] bg-white hover:bg-[#F9FAFB]'
            }`}
          >
            <div className="flex items-center gap-2 font-semibold text-[14px] text-[#1F2937]">
              <HardDrive className="w-4 h-4 text-[#1F3D2B]" />
              <span>Trình duyệt (mặc định, offline)</span>
            </div>
            <div className="text-[12px] text-[#4B5563] mt-1">
              Lưu cục bộ tại localStorage (lược đồ v{SCHEMA_VERSION}), không gọi mạng, không cần cài đặt máy chủ.
            </div>
          </button>

          <button
            type="button"
            onClick={() => onChangeDataSourceMode('SQL_SERVER')}
            className={`p-3.5 rounded-[6px] border text-left cursor-pointer ${
              dataSourceMode === 'SQL_SERVER'
                ? 'border-[#1F3D2B] bg-[#E8EFEA]/50'
                : 'border-[#E5E7EB] bg-white hover:bg-[#F9FAFB]'
            }`}
          >
            <div className="flex items-center gap-2 font-semibold text-[14px] text-[#1F2937]">
              <Server className="w-4 h-4 text-[#1F3D2B]" />
              <span>SQL Server cục bộ (http://127.0.0.1:3001)</span>
            </div>
            <div className="text-[12px] text-[#4B5563] mt-1">
              Kết nối cầu nối Node.js tại thư mục <span className="font-mono">/server</span> vào CSDL <span className="font-mono">TUYENSINH_MTA</span>. Nếu cầu nối tắt, tự động quay về trình duyệt.
            </div>
          </button>
        </div>

        <div className="pt-2 border-t border-[#E5E7EB] space-y-3">
          <div className="flex flex-wrap items-end gap-3">
            <div className="flex-1 min-w-[240px]">
              <label
                htmlFor="sql-bridge-url"
                className="block text-[12px] font-medium text-[#374151] mb-1"
              >
                Địa chỉ cầu nối cục bộ (chỉ cho phép 127.0.0.1 / localhost)
              </label>
              <input
                id="sql-bridge-url"
                type="text"
                value={sqlBridgeUrl}
                onChange={(e) => onChangeSqlBridgeUrl(e.target.value)}
                className={`${UI.input} w-full font-mono`}
              />
            </div>

            <button
              type="button"
              disabled={busyAction !== null}
              onClick={() => runAction('health', onTestSqlBridge)}
              className={UI.btnSecondary}
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>{busyAction === 'health' ? 'Đang thử...' : 'Kết nối thử'}</span>
            </button>

            <button
              type="button"
              disabled={busyAction !== null}
              onClick={() => runAction('push', onPushToSqlServer)}
              className={UI.btnPrimary}
            >
              <Upload className="w-3.5 h-3.5" />
              <span>{busyAction === 'push' ? 'Đang đẩy...' : 'Đẩy dữ liệu'}</span>
            </button>

            <button
              type="button"
              disabled={busyAction !== null}
              onClick={() => runAction('pull', onPullFromSqlServer)}
              className={UI.btnSecondary}
            >
              <Download className="w-3.5 h-3.5" />
              <span>{busyAction === 'pull' ? 'Đang nạp...' : 'Nạp dữ liệu'}</span>
            </button>

            <button
              type="button"
              disabled={busyAction !== null}
              onClick={() => runAction('audit', onVerifyNhatKyOnSqlServer)}
              className={UI.btnSecondary}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>
                {busyAction === 'audit'
                  ? 'Đang kiểm tra...'
                  : 'Kiểm tra chuỗi nhật ký trên SQL Server'}
              </span>
            </button>
          </div>

          {bridgeStatusMessage && (
            <div
              role="status"
              className={`px-3.5 py-2 rounded-[6px] border text-[13px] ${
                lastBridgeHealth?.ok === false && bridgeStatusMessage.includes('Không kết nối')
                  ? 'border-[#F59E0B] bg-[#FFFBEB] text-[#78350F]'
                  : 'border-[#D1D5DB] bg-[#F9FAFB] text-[#1F2937]'
              }`}
            >
              {bridgeStatusMessage}
            </div>
          )}

          {lastBridgeHealth?.ok && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-[12px] bg-[#ECFDF5] border border-[#6EE7B7] rounded-[6px] p-3 text-[#065F46]">
              <div>
                <span className="text-[#047857]">CSDL:</span>{' '}
                <span className="font-mono font-semibold">{lastBridgeHealth.database ?? 'TUYENSINH_MTA'}</span>
              </div>
              <div>
                <span className="text-[#047857]">Số bảng trong SQL Server:</span>{' '}
                <span className="font-mono font-semibold">{lastBridgeHealth.tableCount ?? 65}</span>
              </div>
              <div className="truncate">
                <span className="text-[#047857]">Phiên bản:</span>{' '}
                <span className="font-mono">{lastBridgeHealth.serverVersion ?? 'SQL Server'}</span>
              </div>
            </div>
          )}

          {lastBridgeAuditVerify && lastBridgeAuditVerify.ok && (
            <div
              className={`p-3 rounded-[6px] border text-[13px] ${
                lastBridgeAuditVerify.valid
                  ? 'border-[#2F6B45] bg-[#ECFDF5] text-[#065F46]'
                  : 'border-[#FCA5A5] bg-[#FEF2F2] text-[#991B1B]'
              }`}
            >
              <div className="font-semibold">
                Kết quả EXEC dbo.sp_KiemTraChuoiNhatKy:{' '}
                {lastBridgeAuditVerify.valid
                  ? `TOÀN VẸN 100% (${lastBridgeAuditVerify.totalRows ?? 0} dòng NHATKY, 0 dòng sai lệch)`
                  : `PHÁT HIỆN ${lastBridgeAuditVerify.brokenRows?.length ?? 0} DÒNG ĐỨT CHUỖI`}
              </div>
              {lastBridgeAuditVerify.brokenRows && lastBridgeAuditVerify.brokenRows.length > 0 && (
                <div className="mt-1.5 font-mono text-[11px] space-y-0.5">
                  {lastBridgeAuditVerify.brokenRows.slice(0, 5).map((r) => (
                    <div key={r.MaNK}>
                      MaNK={r.MaNK}: {r.Loi}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      <div className={`${UI.card} p-4 text-[13px] text-[#374151] space-y-1.5`}>
        <div className="font-semibold text-[#1F2937]">Hướng dẫn chạy nhanh trên máy cục bộ</div>
        <div>1. Tạo CSDL trên SQL Server bằng tệp gốc <span className="font-mono">database/schema.sql</span>.</div>
        <div>2. Cách A (chỉ SQL): tải <span className="font-mono">data.sql</span> từ tab <strong>CSDL</strong> rồi chạy trong SSMS / sqlcmd.</div>
        <div>3. Cách B (cầu nối Node): cấu hình <span className="font-mono">server/.env</span> từ <span className="font-mono">server/.env.example</span>, chạy <span className="font-mono">npm install &amp;&amp; npm start</span> trong thư mục <span className="font-mono">server/</span>, sau đó bấm <strong>Kết nối thử</strong> → <strong>Đẩy dữ liệu</strong> → <strong>Kiểm tra chuỗi nhật ký trên SQL Server</strong>.</div>
      </div>
    </div>
  );
}

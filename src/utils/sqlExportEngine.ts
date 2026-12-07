import {
  SCHEMA_CATALOG,
  type SchemaColumnSpec,
  type SchemaTableSpec,
} from '../data/schemaCatalog';
import type { DatabaseState } from '../types/schema';
import {
  aesGcmToSqlVarBinaryHex,
  formatSqlDateOnly,
  formatSqlDateTimeMs,
  formatSqlDateTimeSec,
} from './crypto';

/**
 * Escape chuỗi an toàn theo chuẩn SQL Server T-SQL.
 */
export function escapeSqlString(value: string): string {
  return value.replace(/'/g, "''");
}

/**
 * Chuyển đổi một giá trị JS sang literal T-SQL đúng kiểu cột trong schema.sql.
 */
export function formatSqlLiteral(value: unknown, col: SchemaColumnSpec): string {
  if (value === null || value === undefined) {
    return 'NULL';
  }

  if (col.isVarBinary) {
    const rawStr = String(value);
    if (col.sqlType.toUpperCase() === 'BINARY(8)') {
      const cleanHex = rawStr.replace(/^0x/i, '').padStart(16, '0').slice(0, 16).toUpperCase();
      return `0x${cleanHex}`;
    }
    const hex = aesGcmToSqlVarBinaryHex(rawStr);
    return hex ? `0x${hex}` : '0x';
  }

  if (col.tsType === 'bit') {
    return value === true || value === 1 || value === '1' ? '1' : '0';
  }

  if (col.tsType === 'number') {
    const num = typeof value === 'number' ? value : Number(value);
    if (!Number.isFinite(num)) return col.nullable ? 'NULL' : '0';
    return String(num);
  }

  const strVal = String(value);
  if (col.isDateOnly) {
    return `'${escapeSqlString(formatSqlDateOnly(strVal))}'`;
  }
  if (col.isDateTimeMs) {
    return `'${escapeSqlString(formatSqlDateTimeMs(strVal))}'`;
  }
  if (col.isDateTime) {
    return `'${escapeSqlString(formatSqlDateTimeSec(strVal))}'`;
  }

  const escaped = escapeSqlString(strVal);
  return col.isUnicode ? `N'${escaped}'` : `'${escaped}'`;
}

function buildPkWhereClause(
  row: Record<string, unknown>,
  table: SchemaTableSpec
): string {
  return table.primaryKey
    .map((pkName) => {
      const col = table.columns.find((c) => c.name === pkName)!;
      return `[${pkName}] = ${formatSqlLiteral(row[pkName], col)}`;
    })
    .join(' AND ');
}

/**
 * Xuất toàn bộ DatabaseState hiện tại thành script T-SQL (data.sql) nạp trực tiếp vào SQL Server TUYENSINH_MTA.
 * - Thực hiện theo đúng thứ tự bảng cha -> con trong SCHEMA_CATALOG (65 bảng).
 * - Bọc SET IDENTITY_INSERT dbo.<Bang> ON / OFF với các bảng có IDENTITY.
 * - Bỏ qua cột ROWVERSION (NHAPHOC.PhienBan).
 * - Với 11 bảng đã có dữ liệu mẫu trong schema.sql: bọc IF NOT EXISTS (SELECT 1 FROM dbo.<Bang> WHERE <PK>).
 * - Giữ nguyên NHATKY.MaBam để EXEC dbo.sp_KiemTraChuoiNhatKy trả về rỗng (toàn vẹn 100%).
 */
export function generateDataSqlScript(
  db: DatabaseState,
  options: { generatedAt?: string; includeHeader?: boolean } = {}
): string {
  const lines: string[] = [];
  const generatedAt = options.generatedAt ?? new Date().toISOString();

  if (options.includeHeader !== false) {
    lines.push('/* =====================================================================');
    lines.push('   TUYENSINH_MTA - Script nap du lieu (data.sql) xuat tu ung dung Web');
    lines.push(`   Thoi diem xuat : ${generatedAt}`);
    lines.push('   Phien ban luoc do: 3 (65 bang)');
    lines.push('   Cach chay      : sqlcmd -f 65001 -i database/schema.sql');
    lines.push('                    sqlcmd -f 65001 -i data.sql');
    lines.push('   Kiem tra nhat ky: EXEC dbo.sp_KiemTraChuoiNhatKy; (ket qua rong = dat)');
    lines.push('   ===================================================================== */');
    lines.push('SET NOCOUNT ON;');
    lines.push('SET XACT_ABORT ON;');
    lines.push('USE TUYENSINH_MTA;');
    lines.push('GO');
    lines.push('');
  }

  for (const table of SCHEMA_CATALOG) {
    const rawRows = (db[table.name as keyof DatabaseState] ?? []) as unknown as Record<string, unknown>[];
    if (!rawRows || rawRows.length === 0) {
      continue;
    }

    // Sắp xếp CHUCNANG và DONVI_QLHV sao cho bản ghi cha luôn đứng trước bản ghi con (self-FK)
    let rows = rawRows;
    if (table.name === 'CHUCNANG') {
      rows = [...rawRows].sort((a, b) => {
        const aHasParent = a.MaCNCha ? 1 : 0;
        const bHasParent = b.MaCNCha ? 1 : 0;
        if (aHasParent !== bHasParent) return aHasParent - bHasParent;
        return String(a.MaCN).localeCompare(String(b.MaCN));
      });
    } else if (table.name === 'DONVI_QLHV') {
      const capOrder: Record<string, number> = { HE: 0, TIEUDOAN: 1, DAIDOI: 2 };
      rows = [...rawRows].sort(
        (a, b) => (capOrder[String(a.Cap)] ?? 9) - (capOrder[String(b.Cap)] ?? 9)
      );
    } else if (table.name === 'NHATKY') {
      rows = [...rawRows].sort((a, b) => Number(a.MaNK) - Number(b.MaNK));
    }

    const insertCols = table.columns.filter((c) => !c.isRowVersion);
    const colListSql = insertCols.map((c) => `[${c.name}]`).join(', ');

    lines.push(`-- [${table.order}/65] dbo.${table.name} (${rows.length} dong)`);
    if (table.hasIdentity) {
      lines.push(`SET IDENTITY_INSERT dbo.[${table.name}] ON;`);
    }

    for (const row of rows) {
      const valuesSql = insertCols.map((col) => formatSqlLiteral(row[col.name], col)).join(', ');
      const insertStmt = `INSERT INTO dbo.[${table.name}] (${colListSql}) VALUES (${valuesSql});`;

      if (table.preSeededInSchemaSql) {
        const wherePk = buildPkWhereClause(row, table);
        lines.push(`IF NOT EXISTS (SELECT 1 FROM dbo.[${table.name}] WHERE ${wherePk}) ${insertStmt}`);
      } else {
        lines.push(insertStmt);
      }
    }

    if (table.hasIdentity) {
      lines.push(`SET IDENTITY_INSERT dbo.[${table.name}] OFF;`);
    }
    lines.push('GO');
    lines.push('');
  }

  lines.push('-- Kiem tra nhanh sau khi nap:');
  lines.push('-- EXEC dbo.sp_KiemTraChuoiNhatKy;');
  lines.push('-- SELECT TOP (10) MaHS, MaKiemTra, dbo.fn_BamHoSo(MaHS) AS BamTinhLai FROM dbo.HOSO;');
  return lines.join('\n');
}

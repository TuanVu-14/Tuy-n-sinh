import dotenv from 'dotenv';
import express from 'express';
import sql from 'mssql';
import { SCHEMA_ALLOWLIST } from './schemaAllowlist.mjs';

dotenv.config();

const HOST = '127.0.0.1';
const PORT = Number.parseInt(process.env.BRIDGE_PORT || '3001', 10) || 3001;

function buildSqlConfig() {
  return {
    server: process.env.SQL_SERVER || 'localhost',
    port: Number.parseInt(process.env.SQL_PORT || '1433', 10) || 1433,
    database: process.env.SQL_DATABASE || 'TUYENSINH_MTA',
    user: process.env.SQL_USER || 'sa',
    password: process.env.SQL_PASSWORD || '',
    options: {
      encrypt: String(process.env.SQL_ENCRYPT || 'false').toLowerCase() === 'true',
      trustServerCertificate:
        String(process.env.SQL_TRUST_SERVER_CERTIFICATE || 'true').toLowerCase() !== 'false',
      enableArithAbort: true,
    },
    pool: {
      max: 5,
      min: 0,
      idleTimeoutMillis: 30000,
    },
    requestTimeout: 30000,
    connectionTimeout: 8000,
  };
}

let sharedPool = null;
async function getPool() {
  if (sharedPool && sharedPool.connected) {
    return sharedPool;
  }
  const cfg = buildSqlConfig();
  if (!cfg.password) {
    throw new Error(
      'Chưa cấu hình SQL_PASSWORD trong tệp server/.env (tham khảo server/.env.example).'
    );
  }
  sharedPool = await sql.connect(cfg);
  return sharedPool;
}

function isAllowedOrigin(origin) {
  if (!origin || origin === 'null') return true; // file:// or direct local client
  return /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin);
}

function resolveMssqlType(col) {
  const upper = col.sqlType.toUpperCase();
  if (upper.startsWith('VARBINARY')) return sql.VarBinary(sql.MAX);
  if (upper.startsWith('BINARY')) return sql.VarBinary(sql.MAX);
  if (upper === 'BIT') return sql.Bit;
  if (upper === 'BIGINT') return sql.BigInt;
  if (upper === 'INT') return sql.Int;
  if (upper === 'SMALLINT') return sql.SmallInt;
  if (upper === 'TINYINT') return sql.TinyInt;
  if (upper.startsWith('DECIMAL') || upper.startsWith('NUMERIC')) {
    const m = upper.match(/\((\d+)\s*,\s*(\d+)\)/);
    if (m) return sql.Decimal(Number(m[1]), Number(m[2]));
    return sql.Decimal(10, 4);
  }
  if (upper === 'DATE') return sql.VarChar(20);
  if (upper.startsWith('DATETIME2')) return sql.VarChar(30);
  if (upper.startsWith('NVARCHAR')) return sql.NVarChar(sql.MAX);
  if (upper.startsWith('NCHAR')) return sql.NVarChar(sql.MAX);
  if (upper.startsWith('VARCHAR')) return sql.VarChar(sql.MAX);
  if (upper.startsWith('CHAR')) return sql.VarChar(sql.MAX);
  return sql.NVarChar(sql.MAX);
}

function coerceValueForSql(col, rawVal) {
  if (rawVal === undefined || rawVal === null || rawVal === '') {
    if (col.nullable) return null;
    if (col.tsType === 'number') return 0;
    if (col.tsType === 'boolean') return false;
    return '';
  }

  const upper = col.sqlType.toUpperCase();
  if (upper.startsWith('VARBINARY') || upper.startsWith('BINARY')) {
    if (Buffer.isBuffer(rawVal)) return rawVal;
    const str = String(rawVal);
    if (/^0x[0-9a-fA-F]+$/.test(str)) {
      return Buffer.from(str.slice(2), 'hex');
    }
    return Buffer.from(str, 'utf8');
  }
  if (upper === 'BIT') {
    return rawVal === true || rawVal === 1 || rawVal === '1' ? 1 : 0;
  }
  if (
    upper === 'BIGINT' ||
    upper === 'INT' ||
    upper === 'SMALLINT' ||
    upper === 'TINYINT'
  ) {
    const n = Number(rawVal);
    return Number.isFinite(n) ? Math.trunc(n) : 0;
  }
  if (upper.startsWith('DECIMAL') || upper.startsWith('NUMERIC')) {
    const n = Number(rawVal);
    return Number.isFinite(n) ? n : 0;
  }
  if (upper === 'DATE') {
    return String(rawVal).slice(0, 10);
  }
  if (upper.startsWith('DATETIME2')) {
    const s = String(rawVal).replace('T', ' ').replace('Z', '');
    if (s.length === 10) return `${s} 00:00:00.000`;
    if (s.length === 16) return `${s}:00.000`;
    return s.slice(0, 23);
  }
  return String(rawVal);
}

function formatSqlDate(dateVal, isDateOnly) {
  if (!(dateVal instanceof Date) || Number.isNaN(dateVal.getTime())) {
    return dateVal == null ? null : String(dateVal);
  }
  const pad = (n, len = 2) => String(n).padStart(len, '0');
  const yyyy = dateVal.getUTCFullYear();
  const mm = pad(dateVal.getUTCMonth() + 1);
  const dd = pad(dateVal.getUTCDate());
  if (isDateOnly) return `${yyyy}-${mm}-${dd}`;
  const hh = pad(dateVal.getUTCHours());
  const mi = pad(dateVal.getUTCMinutes());
  const ss = pad(dateVal.getUTCSeconds());
  const ms = pad(dateVal.getUTCMilliseconds(), 3);
  return `${yyyy}-${mm}-${dd} ${hh}:${mi}:${ss}.${ms}`;
}

function coerceValueFromSql(col, rawVal) {
  if (rawVal === undefined || rawVal === null) return null;
  const upper = col.sqlType.toUpperCase();

  if (upper === 'ROWVERSION') {
    if (Buffer.isBuffer(rawVal) && rawVal.length === 8) {
      const big = rawVal.readBigUInt64BE(0);
      return Number(big <= BigInt(Number.MAX_SAFE_INTEGER) ? big : BigInt(1));
    }
    return Number(rawVal) || 1;
  }
  if (upper.startsWith('VARBINARY') || upper.startsWith('BINARY')) {
    if (Buffer.isBuffer(rawVal)) {
      const asUtf8 = rawVal.toString('utf8');
      if (asUtf8.startsWith('AES-GCM::') || asUtf8.startsWith('PLAIN::')) {
        return asUtf8;
      }
      return `0x${rawVal.toString('hex').toUpperCase()}`;
    }
    return String(rawVal);
  }
  if (upper === 'BIT') {
    return rawVal ? 1 : 0;
  }
  if (upper === 'DATE') {
    return formatSqlDate(rawVal, true);
  }
  if (upper.startsWith('DATETIME2')) {
    return formatSqlDate(rawVal, false);
  }
  if (
    upper === 'BIGINT' ||
    upper === 'INT' ||
    upper === 'SMALLINT' ||
    upper === 'TINYINT' ||
    upper.startsWith('DECIMAL') ||
    upper.startsWith('NUMERIC')
  ) {
    const n = Number(rawVal);
    return Number.isFinite(n) ? n : rawVal;
  }
  return typeof rawVal === 'string' ? rawVal.trimEnd() : rawVal;
}

const app = express();
app.use(express.json({ limit: '50mb' }));

// Strict localhost-only CORS
app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (!isAllowedOrigin(origin)) {
    res.status(403).json({
      ok: false,
      error: 'Cầu nối SQL Server chỉ chấp nhận kết nối từ localhost / 127.0.0.1.',
    });
    return;
  }
  res.setHeader('Access-Control-Allow-Origin', origin && origin !== 'null' ? origin : '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }
  next();
});

// 1) GET /api/health
app.get('/api/health', async (_req, res) => {
  try {
    const pool = await getPool();
    const result = await pool.request().query(`
      SELECT
        DB_NAME() AS DatabaseName,
        CAST(SERVERPROPERTY('ProductVersion') AS NVARCHAR(100)) AS ServerVersion,
        (SELECT COUNT(*) FROM sys.tables WHERE is_ms_shipped = 0) AS TableCount
    `);
    const row = result.recordset[0] || {};
    res.json({
      ok: true,
      database: row.DatabaseName || process.env.SQL_DATABASE || 'TUYENSINH_MTA',
      tableCount: Number(row.TableCount || 0),
      serverVersion: String(row.ServerVersion || ''),
    });
  } catch (err) {
    res.status(503).json({
      ok: false,
      error: err instanceof Error ? err.message : 'Không kết nối được SQL Server cục bộ.',
    });
  }
});

// 2) POST /api/push — đẩy dữ liệu 65 bảng theo đúng thứ tự cha -> con trong 1 giao dịch
app.post('/api/push', async (req, res) => {
  const payloadData = req.body && typeof req.body === 'object' ? req.body.data : null;
  if (!payloadData || typeof payloadData !== 'object') {
    res.status(400).json({ ok: false, error: 'Thiếu trường data chứa dữ liệu 65 bảng.' });
    return;
  }

  let transaction = null;
  try {
    const pool = await getPool();

    // Kiểm tra CSDL đích đã có hồ sơ / thí sinh hay chưa để tránh ghi đè dữ liệu hiện hữu
    const existingCheck = await pool.request().query(`
      SELECT
        (SELECT COUNT(*) FROM dbo.HOSO) AS SoHoSo,
        (SELECT COUNT(*) FROM dbo.THISINH_CB) AS SoThiSinh
    `);
    const existingRow = existingCheck.recordset[0] || {};
    if (Number(existingRow.SoHoSo || 0) > 0 || Number(existingRow.SoThiSinh || 0) > 0) {
      res.status(409).json({
        ok: false,
        error: `CSDL đích đã có dữ liệu (${existingRow.SoHoSo} hồ sơ, ${existingRow.SoThiSinh} thí sinh). Hãy tạo lại CSDL TUYENSINH_MTA sạch từ database/schema.sql trước khi đẩy mới.`,
      });
      return;
    }

    transaction = new sql.Transaction(pool);
    await transaction.begin();

    let insertedTables = 0;
    let insertedRows = 0;
    let skippedPreSeededTables = 0;

    for (const tableSpec of SCHEMA_ALLOWLIST) {
      const rows = Array.isArray(payloadData[tableSpec.name])
        ? payloadData[tableSpec.name]
        : [];
      if (rows.length === 0) continue;

      const insertCols = tableSpec.columns.filter((c) => !c.omitOnInsert);
      const colNamesSql = insertCols.map((c) => `[${c.name}]`).join(', ');
      const paramNamesSql = insertCols.map((_c, i) => `@p${i}`).join(', ');
      const pkCols = tableSpec.primaryKey.filter((pk) =>
        insertCols.some((c) => c.name === pk)
      );

      let tableInserted = 0;

      if (tableSpec.hasIdentity) {
        const onReq = new sql.Request(transaction);
        await onReq.query(`SET IDENTITY_INSERT dbo.[${tableSpec.name}] ON;`);
      }

      try {
        for (const row of rows) {
          if (!row || typeof row !== 'object') continue;
          const rowReq = new sql.Request(transaction);
          insertCols.forEach((col, idx) => {
            const val = coerceValueForSql(col, row[col.name]);
            rowReq.input(`p${idx}`, resolveMssqlType(col), val);
          });

          if (tableSpec.preSeededInSchemaSql && pkCols.length > 0) {
            const whereClause = pkCols
              .map((pk) => {
                const idx = insertCols.findIndex((c) => c.name === pk);
                return `[${pk}] = @p${idx}`;
              })
              .join(' AND ');
            const result = await rowReq.query(`
              IF NOT EXISTS (SELECT 1 FROM dbo.[${tableSpec.name}] WHERE ${whereClause})
              BEGIN
                INSERT INTO dbo.[${tableSpec.name}] (${colNamesSql})
                VALUES (${paramNamesSql});
              END
            `);
            if (result.rowsAffected && result.rowsAffected[0] > 0) {
              tableInserted += 1;
            }
          } else {
            await rowReq.query(`
              INSERT INTO dbo.[${tableSpec.name}] (${colNamesSql})
              VALUES (${paramNamesSql});
            `);
            tableInserted += 1;
          }
        }
      } finally {
        if (tableSpec.hasIdentity) {
          const offReq = new sql.Request(transaction);
          await offReq.query(`SET IDENTITY_INSERT dbo.[${tableSpec.name}] OFF;`);
        }
      }

      if (tableInserted > 0) {
        insertedTables += 1;
        insertedRows += tableInserted;
      } else if (tableSpec.preSeededInSchemaSql) {
        skippedPreSeededTables += 1;
      }
    }

    await transaction.commit();
    res.json({
      ok: true,
      insertedTables,
      insertedRows,
      skippedPreSeededTables,
    });
  } catch (err) {
    if (transaction) {
      try {
        await transaction.rollback();
      } catch {
        // Ignore rollback error
      }
    }
    res.status(500).json({
      ok: false,
      error: err instanceof Error ? err.message : 'Đẩy dữ liệu lên SQL Server thất bại.',
    });
  }
});

// 3) GET /api/pull — đọc toàn bộ 65 bảng từ SQL Server
app.get('/api/pull', async (_req, res) => {
  try {
    const pool = await getPool();
    const outData = {};
    let totalRows = 0;

    for (const tableSpec of SCHEMA_ALLOWLIST) {
      const colsSql = tableSpec.columns.map((c) => `[${c.name}]`).join(', ');
      const orderBySql =
        tableSpec.primaryKey.length > 0
          ? `ORDER BY ${tableSpec.primaryKey.map((pk) => `[${pk}]`).join(', ')}`
          : '';
      const result = await pool
        .request()
        .query(`SELECT ${colsSql} FROM dbo.[${tableSpec.name}] ${orderBySql}`);
      const mapped = (result.recordset || []).map((sqlRow) => {
        const obj = {};
        for (const col of tableSpec.columns) {
          obj[col.name] = coerceValueFromSql(col, sqlRow[col.name]);
        }
        return obj;
      });
      outData[tableSpec.name] = mapped;
      totalRows += mapped.length;
    }

    res.json({
      ok: true,
      data: outData,
      tableCount: SCHEMA_ALLOWLIST.length,
      totalRows,
    });
  } catch (err) {
    res.status(500).json({
      ok: false,
      error: err instanceof Error ? err.message : 'Đọc dữ liệu từ SQL Server thất bại.',
    });
  }
});

// 4) POST /api/chuyen-trang-thai — gọi dbo.sp_ChuyenTrangThai có tham số hóa
app.post('/api/chuyen-trang-thai', async (req, res) => {
  const { maHS, trangThaiMoi, nguoiThucHien, ghiChu, diaChiIP } = req.body || {};
  if (
    typeof maHS !== 'string' ||
    !maHS.trim() ||
    typeof trangThaiMoi !== 'string' ||
    !trangThaiMoi.trim() ||
    !Number.isInteger(Number(nguoiThucHien))
  ) {
    res.status(400).json({
      ok: false,
      error: 'Tham số không hợp lệ: cần maHS, trangThaiMoi và nguoiThucHien (số nguyên).',
    });
    return;
  }

  try {
    const pool = await getPool();
    const request = pool.request();
    request.input('MaHS', sql.VarChar(12), maHS.trim());
    request.input('TrangThaiMoi', sql.VarChar(20), trangThaiMoi.trim());
    request.input('MaND', sql.Int, Number(nguoiThucHien));
    request.input('GhiChu', sql.NVarChar(300), ghiChu ? String(ghiChu).slice(0, 300) : null);
    request.input(
      'DiaChiIP',
      sql.VarChar(45),
      diaChiIP ? String(diaChiIP).slice(0, 45) : '127.0.0.1'
    );
    await request.execute('dbo.sp_ChuyenTrangThai');

    res.json({
      ok: true,
      message: `Đã gọi dbo.sp_ChuyenTrangThai(${maHS.trim()} -> ${trangThaiMoi.trim()}) thành công.`,
    });
  } catch (err) {
    res.status(400).json({
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : 'sp_ChuyenTrangThai từ chối chuyển trạng thái.',
    });
  }
});

// 5) GET /api/kiem-tra-nhatky — gọi dbo.sp_KiemTraChuoiNhatKy
app.get('/api/kiem-tra-nhatky', async (_req, res) => {
  try {
    const pool = await getPool();
    const countRes = await pool
      .request()
      .query('SELECT COUNT(*) AS TotalRows FROM dbo.NHATKY');
    const totalRows = Number(countRes.recordset[0]?.TotalRows || 0);

    const verifyRes = await pool.request().execute('dbo.sp_KiemTraChuoiNhatKy');
    const brokenRows = (verifyRes.recordset || []).map((r) => ({
      MaNK: Number(r.DongBiLoi),
      Loi: 'MaBam không khớp với chuỗi SHA-256 tính lại trên SQL Server',
      MaBamLuu: String(r.BamDaLuu || '').trim(),
      MaBamTinh: String(r.BamTinhLai || '').trim(),
    }));

    res.json({
      ok: true,
      valid: brokenRows.length === 0,
      totalRows,
      brokenRows,
    });
  } catch (err) {
    res.status(500).json({
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : 'Không gọi được dbo.sp_KiemTraChuoiNhatKy.',
    });
  }
});

app.listen(PORT, HOST, () => {
  console.log(
    `[TUYENSINH_MTA SQL Bridge] Đang lắng nghe tại http://${HOST}:${PORT} (chỉ localhost)`
  );
});

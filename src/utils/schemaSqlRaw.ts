import rawSchemaSql from '../../database/schema.sql?raw';

/**
 * Trả về nội dung nguyên bản của database/schema.sql (đóng gói nội tuyến khi build offline bằng Vite).
 */
export function getAuthoritativeSchemaSql(): string {
  return rawSchemaSql;
}

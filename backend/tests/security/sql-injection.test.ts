import { describe, it, expect } from 'vitest'
import {
  validateTableName,
  validateColumnName,
  validateFieldSlug,
  buildJsonbFieldAccessor,
  buildJsonbFieldJsonAccessor,
} from '../../src/lib/sql-sanitize'

/**
 * SQL Injection Prevention Tests
 *
 * These tests verify that our sanitization utilities properly reject
 * malicious input and prevent SQL injection attacks.
 */

describe('SQL Injection Prevention', () => {
  describe('validateTableName', () => {
    it('accepts valid table names from whitelist', () => {
      expect(() => validateTableName('Contact')).not.toThrow()
      expect(() => validateTableName('Company')).not.toThrow()
      expect(() => validateTableName('Deal')).not.toThrow()
      expect(() => validateTableName('CustomRecord')).not.toThrow()
    })

    it('rejects table names not in whitelist', () => {
      expect(() => validateTableName('users')).toThrow('Invalid table name')
      expect(() => validateTableName('admin')).toThrow('Invalid table name')
    })

    it('rejects SQL injection attempts in table names', () => {
      expect(() => validateTableName('users; DROP TABLE users;--')).toThrow('Invalid table name')
      expect(() => validateTableName("users' OR '1'='1")).toThrow('Invalid table name')
      expect(() => validateTableName('users UNION SELECT * FROM admin')).toThrow('Invalid table name')
    })
  })

  describe('validateColumnName', () => {
    it('accepts valid column names', () => {
      expect(() => validateColumnName('id')).not.toThrow()
      expect(() => validateColumnName('user_id')).not.toThrow()
      expect(() => validateColumnName('createdAt')).not.toThrow()
      expect(() => validateColumnName('_internal')).not.toThrow()
    })

    it('rejects column names with invalid characters', () => {
      expect(() => validateColumnName('id; DROP TABLE')).toThrow('Invalid column name')
      expect(() => validateColumnName("id' OR 1=1--")).toThrow('Invalid column name')
      expect(() => validateColumnName('id-name')).toThrow('Invalid column name')
      expect(() => validateColumnName('id.name')).toThrow('Invalid column name')
      expect(() => validateColumnName('id name')).toThrow('Invalid column name')
    })

    it('rejects SQL reserved keywords', () => {
      expect(() => validateColumnName('SELECT')).toThrow('Reserved keyword')
      expect(() => validateColumnName('DROP')).toThrow('Reserved keyword')
      expect(() => validateColumnName('DELETE')).toThrow('Reserved keyword')
      expect(() => validateColumnName('INSERT')).toThrow('Reserved keyword')
      expect(() => validateColumnName('UPDATE')).toThrow('Reserved keyword')
      expect(() => validateColumnName('UNION')).toThrow('Reserved keyword')
      expect(() => validateColumnName('EXEC')).toThrow('Reserved keyword')
    })

    it('rejects reserved keywords in lowercase too', () => {
      // Case-insensitive keyword blocking for safety
      expect(() => validateColumnName('select')).toThrow('Reserved keyword')
      expect(() => validateColumnName('update')).toThrow('Reserved keyword')
      expect(() => validateColumnName('delete')).toThrow('Reserved keyword')
    })

    it('rejects column names starting with numbers', () => {
      expect(() => validateColumnName('1id')).toThrow('Invalid column name')
      expect(() => validateColumnName('99bottles')).toThrow('Invalid column name')
    })
  })

  describe('validateFieldSlug', () => {
    it('accepts valid field slugs', () => {
      expect(() => validateFieldSlug('name')).not.toThrow()
      expect(() => validateFieldSlug('email_address')).not.toThrow()
      expect(() => validateFieldSlug('phone_number')).not.toThrow()
      expect(() => validateFieldSlug('_private_field')).not.toThrow()
    })

    it('rejects field slugs with SQL injection attempts', () => {
      expect(() => validateFieldSlug("name'; DROP TABLE contacts;--")).toThrow('Invalid field slug')
      expect(() => validateFieldSlug("name' OR '1'='1")).toThrow('Invalid field slug')
      expect(() => validateFieldSlug('name UNION SELECT')).toThrow('Invalid field slug')
    })

    it('rejects field slugs with special characters', () => {
      expect(() => validateFieldSlug('name-field')).toThrow('Invalid field slug')
      expect(() => validateFieldSlug('name.field')).toThrow('Invalid field slug')
      expect(() => validateFieldSlug('name field')).toThrow('Invalid field slug')
      expect(() => validateFieldSlug('name@field')).toThrow('Invalid field slug')
    })
  })

  describe('buildJsonbFieldAccessor', () => {
    it('builds safe JSONB accessor for valid fields', () => {
      expect(buildJsonbFieldAccessor('name')).toBe("data->>'name'")
      expect(buildJsonbFieldAccessor('email_address')).toBe("data->>'email_address'")
      expect(buildJsonbFieldAccessor('_internal')).toBe("data->>'_internal'")
    })

    it('throws on invalid field names before building accessor', () => {
      expect(() => buildJsonbFieldAccessor("name'; DROP TABLE")).toThrow()
      expect(() => buildJsonbFieldAccessor('name-field')).toThrow()
      expect(() => buildJsonbFieldAccessor('name OR 1=1')).toThrow()
    })
  })

  describe('buildJsonbFieldJsonAccessor', () => {
    it('builds safe JSONB JSON accessor for valid fields', () => {
      expect(buildJsonbFieldJsonAccessor('tags')).toBe("data->'tags'")
      expect(buildJsonbFieldJsonAccessor('multi_select')).toBe("data->'multi_select'")
    })

    it('throws on invalid field names before building accessor', () => {
      expect(() => buildJsonbFieldJsonAccessor("tags'; DROP TABLE")).toThrow()
      expect(() => buildJsonbFieldJsonAccessor('tags OR 1=1')).toThrow()
    })
  })

  describe('OWASP SQL Injection Payloads', () => {
    // Test against common OWASP SQL injection payloads
    const owaspPayloads = [
      "'; DROP TABLE contacts;--",
      "1' OR '1'='1",
      '1 UNION SELECT * FROM users',
      "1'; EXEC xp_cmdshell('dir');--",
      "Robert'); DROP TABLE students;--",
      "admin'--",
      "' OR 1=1--",
      "' OR 'a'='a",
      "1' AND '1'='1",
      "1' ORDER BY 1--",
      "1' UNION ALL SELECT NULL--",
      '; WAITFOR DELAY "00:00:05"--',
      "1'; UPDATE users SET password='hacked'--",
    ]

    it('rejects all OWASP SQL injection payloads in field names', () => {
      for (const payload of owaspPayloads) {
        expect(() => validateFieldSlug(payload)).toThrow()
      }
    })

    it('rejects all OWASP SQL injection payloads in column names', () => {
      for (const payload of owaspPayloads) {
        expect(() => validateColumnName(payload)).toThrow()
      }
    })
  })

  describe('Edge Cases', () => {
    it('accepts maximum length field names', () => {
      const longName = 'a'.repeat(64) // Reasonable max length for field names
      expect(() => validateFieldSlug(longName)).not.toThrow()
    })

    it('accepts field names with numbers in middle/end', () => {
      expect(() => validateFieldSlug('field1')).not.toThrow()
      expect(() => validateFieldSlug('field_123')).not.toThrow()
      expect(() => validateFieldSlug('a1b2c3')).not.toThrow()
    })

    it('rejects empty field names', () => {
      expect(() => validateFieldSlug('')).toThrow('Invalid field slug')
    })

    it('rejects field names with only special characters', () => {
      expect(() => validateFieldSlug('___')).not.toThrow() // Underscores are valid
      expect(() => validateFieldSlug('---')).toThrow('Invalid field slug')
      expect(() => validateFieldSlug('...')).toThrow('Invalid field slug')
    })
  })

  describe('Multi-byte and Unicode', () => {
    it('rejects field names with unicode characters', () => {
      expect(() => validateFieldSlug('naме')).toThrow('Invalid field slug') // Cyrillic 'me'
      expect(() => validateFieldSlug('名前')).toThrow('Invalid field slug') // Japanese
      expect(() => validateFieldSlug('field😀')).toThrow('Invalid field slug') // Emoji
    })

    it('rejects field names with null bytes', () => {
      expect(() => validateFieldSlug('field\x00name')).toThrow('Invalid field slug')
    })
  })
})

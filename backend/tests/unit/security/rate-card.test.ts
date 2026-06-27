/**
 * Rate card service — pure-function unit tests. No DB, no fixtures.
 */

import { describe, it, expect } from 'vitest'
import { priceForRequest } from '../../../src/modules/security-quoting/rate-card.service'
import { RATE_CARD } from '../../../src/modules/security-quoting/rate-card.config'

const MONDAY_8H = new Date(Date.UTC(2026, 5, 8, 8, 0, 0)) // 2026-06-08 (Mon)
const MONDAY_8H_END = new Date(Date.UTC(2026, 5, 8, 20, 0, 0))
const SUNDAY = new Date(Date.UTC(2026, 5, 7, 8, 0, 0)) // 2026-06-07 (Sun)
const SUNDAY_END = new Date(Date.UTC(2026, 5, 7, 20, 0, 0))
const FREEDOM_DAY = new Date(Date.UTC(2026, 3, 27, 8, 0, 0)) // 2026-04-27 (Mon, Freedom Day)
const FREEDOM_DAY_END = new Date(Date.UTC(2026, 3, 27, 20, 0, 0))

describe('rate-card.priceForRequest', () => {
  describe('per-role base pricing (no surcharges)', () => {
    it.each([
      ['armed_guard', 250, 12],
      ['unarmed_guard', 150, 12],
      ['close_protection', 650, 8],
      ['tactical', 850, 12],
      ['driver', 450, 8],
      ['escort', 550, 8],
    ] as const)('role=%s priced at R%d/h with %dh minimum', (role, expectedRate, expectedMin) => {
      const res = priceForRequest({
        roleType: role,
        personnelCount: 1,
        hours: expectedMin, // exactly the minimum — no floor applied
        startDate: MONDAY_8H,
        endDate: MONDAY_8H_END,
      })
      expect(res.lineItems).toHaveLength(1)
      const li = res.lineItems[0]
      expect(li.quantity).toBe(1)
      expect(li.unitPrice).toBe(expectedRate * expectedMin)
      expect(li.taxRate).toBe(15)
      expect(res.subtotal).toBe(expectedRate * expectedMin)
      expect(res.notes).toEqual([]) // no minimum or surcharge note
    })
  })

  describe('minimum-shift floor', () => {
    it('bills the floor when requested hours are below it', () => {
      const res = priceForRequest({
        roleType: 'armed_guard',
        personnelCount: 4,
        hours: 6, // requested below 12h minimum
        startDate: MONDAY_8H,
        endDate: MONDAY_8H_END,
      })
      // 4 personnel × 250/h × 12h = 12,000
      expect(res.subtotal).toBe(12_000)
      expect(res.lineItems[0].unitPrice).toBe(250 * 12)
      expect(res.notes.some((n) => n.includes('Minimum shift applied'))).toBe(true)
      expect(res.notes[0]).toContain('12h billed for 6h')
    })

    it('does NOT apply a floor when hours meet the minimum', () => {
      const res = priceForRequest({
        roleType: 'close_protection',
        personnelCount: 2,
        hours: 8, // exactly the 8h minimum
        startDate: MONDAY_8H,
        endDate: MONDAY_8H_END,
      })
      expect(res.notes).toEqual([])
    })

    it('bills above the floor when hours exceed it', () => {
      const res = priceForRequest({
        roleType: 'armed_guard',
        personnelCount: 1,
        hours: 16,
        startDate: MONDAY_8H,
        endDate: MONDAY_8H_END,
      })
      // 1 × 250/h × 16h = 4,000
      expect(res.subtotal).toBe(4_000)
      expect(res.notes).toEqual([])
    })
  })

  describe('Sunday multiplier', () => {
    it('applies the 1.25× Sunday rate', () => {
      const res = priceForRequest({
        roleType: 'armed_guard',
        personnelCount: 1,
        hours: 12,
        startDate: SUNDAY,
        endDate: SUNDAY_END,
      })
      // 250 × 1.25 = 312.50 per hour
      expect(res.lineItems[0].unitPrice).toBe(312.5 * 12)
      expect(res.notes.some((n) => n.includes('Sunday rate applied'))).toBe(true)
    })

    it('triggers when ANY day in a multi-day window is Sunday', () => {
      const friday = new Date(Date.UTC(2026, 5, 5, 8, 0, 0)) // 2026-06-05 Fri
      const sunday = new Date(Date.UTC(2026, 5, 7, 20, 0, 0)) // ... thru 2026-06-07 Sun
      const res = priceForRequest({
        roleType: 'armed_guard',
        personnelCount: 1,
        hours: 12,
        startDate: friday,
        endDate: sunday,
      })
      expect(res.notes.some((n) => n.includes('Sunday'))).toBe(true)
    })
  })

  describe('Public holiday multiplier', () => {
    it('applies the 1.5× rate on Freedom Day', () => {
      const res = priceForRequest({
        roleType: 'armed_guard',
        personnelCount: 1,
        hours: 12,
        startDate: FREEDOM_DAY,
        endDate: FREEDOM_DAY_END,
      })
      // 250 × 1.5 = 375/hour
      expect(res.lineItems[0].unitPrice).toBe(375 * 12)
      expect(res.notes.some((n) => n.includes('Public holiday'))).toBe(true)
    })

    it('takes precedence over Sunday when the holiday falls on a Sunday', () => {
      // 2026-12-27 isn't a holiday in our list but 2026-12-25 (Christmas Fri)
      // is. Build a window spanning Christmas and Sun 2026-12-27.
      const start = new Date(Date.UTC(2026, 11, 25, 8, 0, 0))
      const end = new Date(Date.UTC(2026, 11, 27, 20, 0, 0))
      const res = priceForRequest({
        roleType: 'armed_guard',
        personnelCount: 1,
        hours: 12,
        startDate: start,
        endDate: end,
      })
      // Holiday wins
      expect(res.lineItems[0].unitPrice).toBe(375 * 12)
      expect(res.notes.some((n) => n.includes('Public holiday'))).toBe(true)
      expect(res.notes.some((n) => n.includes('Sunday'))).toBe(false)
    })
  })

  describe('VAT calculation', () => {
    it('emits 15% per-line tax rate so quoteService applies VAT correctly', () => {
      const res = priceForRequest({
        roleType: 'armed_guard',
        personnelCount: 4,
        hours: 12,
        startDate: MONDAY_8H,
        endDate: MONDAY_8H_END,
      })
      expect(res.lineItems[0].taxRate).toBe(15)
      // 4 × 3,000 = 12,000 subtotal; 15% VAT = 1,800; total 13,800
      expect(res.subtotal).toBe(12_000)
      expect(res.vatAmount).toBe(1_800)
      expect(res.total).toBe(13_800)
    })
  })

  describe('Vehicle add-on', () => {
    it('appends a vehicle line item at R8/km when vehicleKm is provided', () => {
      const res = priceForRequest({
        roleType: 'driver',
        personnelCount: 1,
        hours: 8,
        startDate: MONDAY_8H,
        endDate: MONDAY_8H_END,
        vehicleKm: 120,
      })
      expect(res.lineItems).toHaveLength(2)
      const vehicleLine = res.lineItems[1]
      expect(vehicleLine.unitPrice).toBe(8)
      expect(vehicleLine.quantity).toBe(120)
      // Base: 1 × 450 × 8 = 3,600. Vehicle: 120 × 8 = 960. Subtotal 4,560.
      expect(res.subtotal).toBe(3_600 + 960)
    })

    it('omits the vehicle line item when vehicleKm is missing or 0', () => {
      const res = priceForRequest({
        roleType: 'driver',
        personnelCount: 1,
        hours: 8,
        vehicleKm: 0,
      })
      expect(res.lineItems).toHaveLength(1)
    })
  })

  describe('rate card version is surfaced', () => {
    it('echoes the version from config', () => {
      const res = priceForRequest({ roleType: 'armed_guard', personnelCount: 1, hours: 12 })
      expect(res.rateCardVersion).toBe(RATE_CARD.version)
      expect(res.currency).toBe('ZAR')
    })
  })

  describe('input validation', () => {
    it('rejects personnelCount < 1', () => {
      expect(() =>
        priceForRequest({ roleType: 'armed_guard', personnelCount: 0, hours: 12 })
      ).toThrow(/personnelCount/)
    })
    it('rejects hours < 1', () => {
      expect(() =>
        priceForRequest({ roleType: 'armed_guard', personnelCount: 1, hours: 0 })
      ).toThrow(/hours/)
    })
  })
})

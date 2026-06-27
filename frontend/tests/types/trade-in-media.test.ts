import { describe, it, expect } from 'vitest'
import {
  PHOTO_SLOT_CONFIGS,
  DOCUMENT_SLOT_CONFIGS,
  PHOTO_GROUP_LABELS,
  getPhotoSlotsByGroup,
  getRequiredPhotoSlots,
  getPhotoSlotConfig,
  getDocumentSlotConfig,
  type TradeInPhotoType,
  type TradeInDocumentType,
  type PhotoSlotConfig,
} from '@/types/trade-in-media'

describe('trade-in-media types', () => {
  describe('PHOTO_SLOT_CONFIGS', () => {
    it('contains all required photo types', () => {
      const requiredTypes: TradeInPhotoType[] = [
        'front_left',
        'front_right',
        'rear_left',
        'rear_right',
        'vin_plate',
        'odometer',
      ]

      requiredTypes.forEach((type) => {
        const config = PHOTO_SLOT_CONFIGS.find((c) => c.type === type)
        expect(config).toBeDefined()
        expect(config?.required).toBe(true)
      })
    })

    it('contains all interior photo types', () => {
      const interiorTypes: TradeInPhotoType[] = ['dashboard', 'interior_front', 'interior_rear', 'cargo']

      interiorTypes.forEach((type) => {
        const config = PHOTO_SLOT_CONFIGS.find((c) => c.type === type)
        expect(config).toBeDefined()
        expect(config?.group).toBe('interior')
      })
    })

    it('contains damage photo type with allowMultiple', () => {
      const damageConfig = PHOTO_SLOT_CONFIGS.find((c) => c.type === 'damage')
      expect(damageConfig).toBeDefined()
      expect(damageConfig?.allowMultiple).toBe(true)
      expect(damageConfig?.group).toBe('damage')
    })

    it('has valid configuration for all configs', () => {
      PHOTO_SLOT_CONFIGS.forEach((config) => {
        expect(config.type).toBeTruthy()
        expect(config.label).toBeTruthy()
        expect(config.description).toBeTruthy()
        expect(typeof config.required).toBe('boolean')
        expect(['corners', 'identity', 'interior', 'exterior', 'damage', 'tires']).toContain(config.group)
      })
    })
  })

  describe('DOCUMENT_SLOT_CONFIGS', () => {
    it('contains all required document types', () => {
      const docTypes: TradeInDocumentType[] = [
        'roadworthy_certificate',
        'finance_clearance_letter',
        'natis_document',
        'registration_document',
        'service_history',
        'purchase_agreement',
        'settlement_letter',
        'other',
      ]

      docTypes.forEach((type) => {
        const config = DOCUMENT_SLOT_CONFIGS.find((c) => c.type === type)
        expect(config).toBeDefined()
      })
    })

    it('has expiry field for roadworthy certificate', () => {
      const rwConfig = DOCUMENT_SLOT_CONFIGS.find((c) => c.type === 'roadworthy_certificate')
      expect(rwConfig?.hasExpiry).toBe(true)
      expect(rwConfig?.expiryLabel).toBe('Valid until')
    })
  })

  describe('getPhotoSlotsByGroup', () => {
    it('groups all photo slots correctly', () => {
      const groups = getPhotoSlotsByGroup()

      expect(groups.corners).toBeDefined()
      expect(groups.corners.length).toBe(4) // front_left, front_right, rear_left, rear_right

      expect(groups.identity).toBeDefined()
      expect(groups.identity.length).toBe(2) // vin_plate, odometer

      expect(groups.interior).toBeDefined()
      expect(groups.interior.length).toBeGreaterThan(0)

      expect(groups.exterior).toBeDefined()
      expect(groups.exterior.length).toBeGreaterThan(0)

      expect(groups.damage).toBeDefined()
      expect(groups.damage.length).toBe(1)

      expect(groups.tires).toBeDefined()
      expect(groups.tires.length).toBe(4)
    })

    it('all configs are assigned to a group', () => {
      const groups = getPhotoSlotsByGroup()
      const totalInGroups = Object.values(groups).reduce((sum, arr) => sum + arr.length, 0)

      expect(totalInGroups).toBe(PHOTO_SLOT_CONFIGS.length)
    })
  })

  describe('getRequiredPhotoSlots', () => {
    it('returns only required slots', () => {
      const requiredSlots = getRequiredPhotoSlots()

      requiredSlots.forEach((slot) => {
        expect(slot.required).toBe(true)
      })
    })

    it('returns exactly 6 required slots', () => {
      const requiredSlots = getRequiredPhotoSlots()
      expect(requiredSlots.length).toBe(6)
    })
  })

  describe('getPhotoSlotConfig', () => {
    it('returns config for valid photo type', () => {
      const config = getPhotoSlotConfig('front_left')
      expect(config).toBeDefined()
      expect(config?.type).toBe('front_left')
      expect(config?.label).toBe('Front Left')
    })

    it('returns undefined for invalid photo type', () => {
      const config = getPhotoSlotConfig('invalid_type' as TradeInPhotoType)
      expect(config).toBeUndefined()
    })
  })

  describe('getDocumentSlotConfig', () => {
    it('returns config for valid document type', () => {
      const config = getDocumentSlotConfig('roadworthy_certificate')
      expect(config).toBeDefined()
      expect(config?.type).toBe('roadworthy_certificate')
      expect(config?.label).toBe('Roadworthy Certificate')
    })

    it('returns undefined for invalid document type', () => {
      const config = getDocumentSlotConfig('invalid_type' as TradeInDocumentType)
      expect(config).toBeUndefined()
    })
  })

  describe('PHOTO_GROUP_LABELS', () => {
    it('has labels for all groups', () => {
      const groups: PhotoSlotConfig['group'][] = ['corners', 'identity', 'interior', 'exterior', 'damage', 'tires']

      groups.forEach((group) => {
        expect(PHOTO_GROUP_LABELS[group]).toBeTruthy()
      })
    })
  })
})

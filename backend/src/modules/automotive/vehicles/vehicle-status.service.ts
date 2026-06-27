import { prisma } from '../../../config/index.js'
import { BadRequestError, NotFoundError } from '../../../utils/errors.js'
import { logger } from '../../../utils/logger.js'

export type VehicleStatus = 'IN_STOCK' | 'RESERVED' | 'SOLD' | 'IN_TRANSIT' | 'IN_WORKSHOP'

export class VehicleStatusService {
  /**
   * Reserve a vehicle for a deal
   * Only allows reservation if vehicle is IN_STOCK or IN_TRANSIT
   */
  async reserveForDeal(vehicleId: string, dealId: string, tenantId: string): Promise<void> {
    const vehicle = await prisma.vehicle.findFirst({
      where: { id: vehicleId, tenantId, deletedAt: null },
    })

    if (!vehicle) {
      throw new NotFoundError('Vehicle', vehicleId)
    }

    // Can only reserve from IN_STOCK or IN_TRANSIT
    if (!['IN_STOCK', 'IN_TRANSIT'].includes(vehicle.status)) {
      throw new BadRequestError(`Vehicle ${vehicle.stockNumber} cannot be reserved. Current status: ${vehicle.status}`)
    }

    await prisma.vehicle.update({
      where: { id: vehicleId },
      data: { status: 'RESERVED' },
    })

    logger.info({ vehicleId, dealId, previousStatus: vehicle.status }, 'Vehicle reserved for deal')
  }

  /**
   * Mark vehicle as sold (deal won)
   */
  async markAsSold(vehicleId: string, dealId: string, tenantId: string): Promise<void> {
    const vehicle = await prisma.vehicle.findFirst({
      where: { id: vehicleId, tenantId, deletedAt: null },
    })

    if (!vehicle) {
      throw new NotFoundError('Vehicle', vehicleId)
    }

    await prisma.vehicle.update({
      where: { id: vehicleId },
      data: {
        status: 'SOLD',
        soldDate: new Date(),
      },
    })

    logger.info({ vehicleId, dealId, previousStatus: vehicle.status }, 'Vehicle marked as sold')
  }

  /**
   * Release reservation (deal lost, deleted, or vehicle removed)
   * Only releases if currently RESERVED
   */
  async releaseReservation(vehicleId: string, dealId: string, tenantId: string): Promise<void> {
    const vehicle = await prisma.vehicle.findFirst({
      where: { id: vehicleId, tenantId, deletedAt: null },
    })

    if (!vehicle) {
      // Vehicle may have been deleted, log and continue
      logger.warn({ vehicleId, dealId }, 'Vehicle not found when releasing reservation')
      return
    }

    // Only release if currently reserved
    if (vehicle.status !== 'RESERVED') {
      logger.debug({ vehicleId, dealId, status: vehicle.status }, 'Vehicle not reserved, skipping release')
      return
    }

    await prisma.vehicle.update({
      where: { id: vehicleId },
      data: { status: 'IN_STOCK' },
    })

    logger.info({ vehicleId, dealId, previousStatus: vehicle.status }, 'Vehicle reservation released')
  }

  /**
   * Check if a vehicle can be added to a deal
   */
  async validateForDeal(vehicleId: string, tenantId: string, excludeDealId?: string): Promise<void> {
    const vehicle = await prisma.vehicle.findFirst({
      where: { id: vehicleId, tenantId, deletedAt: null },
    })

    if (!vehicle) {
      throw new NotFoundError('Vehicle', vehicleId)
    }

    // Cannot add a SOLD vehicle to a new deal
    if (vehicle.status === 'SOLD') {
      throw new BadRequestError(`Vehicle ${vehicle.stockNumber} is already sold and cannot be added to a deal`)
    }

    // Check if vehicle is already on another active deal
    const existingDeal = await prisma.deal.findFirst({
      where: {
        vehicleId,
        tenantId,
        deletedAt: null,
        isWon: { not: true },
        isLost: { not: true },
        ...(excludeDealId && { id: { not: excludeDealId } }),
      },
      select: { id: true, name: true },
    })

    if (existingDeal) {
      throw new BadRequestError(`Vehicle ${vehicle.stockNumber} is already linked to deal "${existingDeal.name}"`)
    }
  }
}

export const vehicleStatusService = new VehicleStatusService()

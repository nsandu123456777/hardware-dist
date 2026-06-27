import type { FastifyRequest } from 'fastify'
import { prisma } from '../../../config/index.js'
import { BadRequestError } from '../../../utils/errors.js'
import type { FinanceType, Prisma } from '../../../generated/prisma/client.js'

// ============================================
// Types
// ============================================

export interface PaymentCalculationInput {
  principal: number
  interestRate: number // Annual percentage (e.g., 11.75)
  termMonths: number
  balloon?: number // Percentage of principal (e.g., 30 for 30%)
  deposit?: number // Cash deposit amount
}

export interface PaymentCalculationResult {
  monthlyPayment: number
  totalRepayment: number
  totalInterest: number
  financeAmount: number
  depositAmount: number
  balloonAmount: number
  effectiveRate: number
  costOfCredit: number // Total interest + fees
}

export interface AffordabilityInput {
  grossIncome: number
  netIncome?: number // If not provided, estimated at 70% of gross
  existingObligations?: number // Monthly debt payments
  vehiclePrice: number
  deposit?: number
  term?: number // Default to 60 months if not provided
  includeInsurance?: boolean // Add estimated insurance to affordability
}

export interface AffordabilityResult {
  maxAffordablePayment: number // Based on 30% of disposable income
  disposableIncome: number
  debtToIncomeRatio: number
  canAfford: boolean
  recommendedDeposit: number
  recommendedTerm: number
  scenarios: PaymentScenario[]
  warnings: string[]
}

export interface PaymentScenario {
  term: number
  deposit: number
  depositPercent: number
  balloon: number
  balloonPercent: number
  monthlyPayment: number
  totalRepayment: number
  isAffordable: boolean
  isRecommended: boolean
}

export interface RateTableEntry {
  id: string
  provider: string
  vehicleType: string
  termMonths: number
  minRate: number
  maxRate: number
  balloonMax: number | null
  effectiveFrom: Date
  effectiveTo: Date | null
}

export interface FinanceComparisonInput {
  vehiclePrice: number
  deposit?: number
  term?: number
  vehicleType?: 'NEW' | 'USED' | 'DEMO'
}

export interface ProviderComparison {
  provider: string
  minRate: number
  maxRate: number
  avgRate: number
  minPayment: number
  maxPayment: number
  balloonMax: number | null
}

// ============================================
// Finance Calculation Service
// ============================================

export class FinanceCalculationService {
  /**
   * Calculate monthly payment using standard PMT formula
   * PMT = P × [r(1+r)^n] / [(1+r)^n – 1]
   * With balloon: Finance only the non-balloon portion
   */
  calculatePayment(input: PaymentCalculationInput): PaymentCalculationResult {
    const { principal, interestRate, termMonths, balloon = 0, deposit = 0 } = input

    // Validate inputs
    if (principal <= 0) throw new BadRequestError('Principal must be positive')
    if (interestRate < 0) throw new BadRequestError('Interest rate cannot be negative')
    if (termMonths <= 0 || termMonths > 84) throw new BadRequestError('Term must be between 1 and 84 months')
    if (balloon < 0 || balloon > 50) throw new BadRequestError('Balloon must be between 0 and 50%')
    if (deposit < 0) throw new BadRequestError('Deposit cannot be negative')

    const depositAmount = deposit
    const balloonAmount = principal * (balloon / 100)
    const financeAmount = principal - depositAmount - balloonAmount

    // Handle 0% interest (cash payment scenario)
    if (interestRate === 0) {
      const monthlyPayment = financeAmount / termMonths
      const totalRepayment = financeAmount + balloonAmount

      return {
        monthlyPayment: this.round(monthlyPayment),
        totalRepayment: this.round(totalRepayment),
        totalInterest: 0,
        financeAmount: this.round(financeAmount),
        depositAmount: this.round(depositAmount),
        balloonAmount: this.round(balloonAmount),
        effectiveRate: 0,
        costOfCredit: 0,
      }
    }

    const monthlyRate = interestRate / 100 / 12
    const compoundFactor = Math.pow(1 + monthlyRate, termMonths)

    // PMT formula
    const monthlyPayment = (financeAmount * (monthlyRate * compoundFactor)) / (compoundFactor - 1)

    const totalRepayment = monthlyPayment * termMonths + balloonAmount
    const totalInterest = totalRepayment - financeAmount - balloonAmount

    // Cost of credit includes total interest paid
    const costOfCredit = totalInterest

    return {
      monthlyPayment: this.round(monthlyPayment),
      totalRepayment: this.round(totalRepayment),
      totalInterest: this.round(totalInterest),
      financeAmount: this.round(financeAmount),
      depositAmount: this.round(depositAmount),
      balloonAmount: this.round(balloonAmount),
      effectiveRate: interestRate,
      costOfCredit: this.round(costOfCredit),
    }
  }

  /**
   * Calculate affordability based on income and existing obligations
   * Uses South African NCR guidelines:
   * - Maximum 30% of disposable income for vehicle payment
   * - Include insurance estimate if applicable
   */
  calculateAffordability(input: AffordabilityInput): AffordabilityResult {
    const {
      grossIncome,
      netIncome,
      existingObligations = 0,
      vehiclePrice,
      deposit = 0,
      term = 60,
      includeInsurance = true,
    } = input

    // Estimate net income at 70% of gross if not provided
    const estimatedNet = netIncome ?? grossIncome * 0.7

    // Calculate disposable income
    const disposableIncome = estimatedNet - existingObligations

    // NCR guideline: max 30% of disposable for vehicle
    const maxAffordablePayment = disposableIncome * 0.3

    // Add insurance estimate (roughly 1.5% of vehicle value per month)
    const insuranceEstimate = includeInsurance ? (vehiclePrice * 0.015) / 12 : 0

    // Effective max payment after insurance
    const effectiveMaxPayment = maxAffordablePayment - insuranceEstimate

    // Calculate debt-to-income ratio
    const debtToIncomeRatio = existingObligations / estimatedNet

    const warnings: string[] = []

    // Generate scenarios for different terms and deposits
    const scenarios = this.generateScenarios(vehiclePrice, effectiveMaxPayment, deposit)

    // Find if any scenario is affordable
    const affordableScenario = scenarios.find((s) => s.isAffordable)
    const canAfford = !!affordableScenario

    // Calculate recommended values
    let recommendedDeposit = deposit
    let recommendedTerm = term

    if (!canAfford) {
      // Calculate minimum deposit needed at max term
      const maxTerm = 72
      const testRate = 12 // Assume 12% for calculation
      const maxFinanceAmount = this.calculateMaxFinance(effectiveMaxPayment, testRate, maxTerm)
      recommendedDeposit = Math.max(0, vehiclePrice - maxFinanceAmount)
      recommendedTerm = maxTerm

      warnings.push(
        `Vehicle may not be affordable at current income level. Consider a ${this.formatCurrency(recommendedDeposit)} deposit.`
      )
    }

    // Add warnings based on ratios
    if (debtToIncomeRatio > 0.4) {
      warnings.push('Debt-to-income ratio is high (>40%). This may affect finance approval.')
    }

    if (deposit < vehiclePrice * 0.1) {
      warnings.push('A deposit of at least 10% is recommended for better interest rates.')
    }

    return {
      maxAffordablePayment: this.round(effectiveMaxPayment),
      disposableIncome: this.round(disposableIncome),
      debtToIncomeRatio: this.round(debtToIncomeRatio * 100) / 100,
      canAfford,
      recommendedDeposit: this.round(recommendedDeposit),
      recommendedTerm,
      scenarios: scenarios.slice(0, 6), // Return top 6 scenarios
      warnings,
    }
  }

  /**
   * Get applicable rates from rate table
   */
  async getRates(request: FastifyRequest, vehicleType?: string, provider?: string): Promise<RateTableEntry[]> {
    const tenantId = (request as any).tenant!.id
    const now = new Date()

    const where: Prisma.FinanceRateTableWhereInput = {
      tenantId,
      effectiveFrom: { lte: now },
      OR: [{ effectiveTo: null }, { effectiveTo: { gte: now } }],
    }

    if (vehicleType) where.vehicleType = vehicleType
    if (provider) where.provider = provider

    const rates = await prisma.financeRateTable.findMany({
      where,
      orderBy: [{ provider: 'asc' }, { termMonths: 'asc' }],
    })

    return rates.map((r) => ({
      id: r.id,
      provider: r.provider,
      vehicleType: r.vehicleType,
      termMonths: r.termMonths,
      minRate: Number(r.minRate),
      maxRate: Number(r.maxRate),
      balloonMax: r.balloonMax ? Number(r.balloonMax) : null,
      effectiveFrom: r.effectiveFrom,
      effectiveTo: r.effectiveTo,
    }))
  }

  /**
   * Compare finance across providers
   */
  async compareProviders(request: FastifyRequest, input: FinanceComparisonInput): Promise<ProviderComparison[]> {
    const { vehiclePrice, deposit = 0, term = 60, vehicleType = 'USED' } = input
    const financeAmount = vehiclePrice - deposit

    const rates = await this.getRates(request, vehicleType)

    // Group by provider
    const byProvider = new Map<string, RateTableEntry[]>()
    for (const rate of rates) {
      if (rate.termMonths === term) {
        const existing = byProvider.get(rate.provider) || []
        existing.push(rate)
        byProvider.set(rate.provider, existing)
      }
    }

    const comparisons: ProviderComparison[] = []

    for (const [provider, providerRates] of byProvider) {
      if (providerRates.length === 0) continue

      const minRate = Math.min(...providerRates.map((r) => r.minRate))
      const maxRate = Math.max(...providerRates.map((r) => r.maxRate))
      const avgRate = (minRate + maxRate) / 2
      const balloonMax = Math.max(...providerRates.map((r) => r.balloonMax ?? 0))

      const minPayment = this.calculatePayment({
        principal: financeAmount,
        interestRate: minRate,
        termMonths: term,
      }).monthlyPayment

      const maxPayment = this.calculatePayment({
        principal: financeAmount,
        interestRate: maxRate,
        termMonths: term,
      }).monthlyPayment

      comparisons.push({
        provider,
        minRate,
        maxRate,
        avgRate: this.round(avgRate),
        minPayment,
        maxPayment,
        balloonMax: balloonMax > 0 ? balloonMax : null,
      })
    }

    // Sort by min payment (best deal first)
    return comparisons.sort((a, b) => a.minPayment - b.minPayment)
  }

  /**
   * Generate multiple payment scenarios for comparison
   */
  generateFinanceOptions(vehiclePrice: number, baseDeposit: number = 0, interestRate: number = 12): PaymentScenario[] {
    const scenarios: PaymentScenario[] = []
    const terms = [36, 48, 60, 72]
    const balloons = [0, 20, 30]

    for (const term of terms) {
      for (const balloon of balloons) {
        const result = this.calculatePayment({
          principal: vehiclePrice,
          interestRate,
          termMonths: term,
          balloon,
          deposit: baseDeposit,
        })

        scenarios.push({
          term,
          deposit: baseDeposit,
          depositPercent: this.round((baseDeposit / vehiclePrice) * 100),
          balloon: result.balloonAmount,
          balloonPercent: balloon,
          monthlyPayment: result.monthlyPayment,
          totalRepayment: result.totalRepayment,
          isAffordable: true, // Would need income context
          isRecommended: term === 60 && balloon === 0, // Default recommendation
        })
      }
    }

    return scenarios.sort((a, b) => a.monthlyPayment - b.monthlyPayment)
  }

  // ============================================
  // Private Helper Methods
  // ============================================

  private round(value: number, decimals: number = 2): number {
    return Math.round(value * Math.pow(10, decimals)) / Math.pow(10, decimals)
  }

  private formatCurrency(value: number): string {
    return `R${value.toLocaleString('en-ZA', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`
  }

  private generateScenarios(vehiclePrice: number, maxPayment: number, baseDeposit: number): PaymentScenario[] {
    const scenarios: PaymentScenario[] = []
    const terms = [48, 60, 72]
    const deposits = [baseDeposit, vehiclePrice * 0.1, vehiclePrice * 0.2]
    const balloons = [0, 20, 30]
    const testRate = 12 // Assume 12% for scenarios

    for (const term of terms) {
      for (const deposit of deposits) {
        for (const balloon of balloons) {
          const result = this.calculatePayment({
            principal: vehiclePrice,
            interestRate: testRate,
            termMonths: term,
            balloon,
            deposit,
          })

          const isAffordable = result.monthlyPayment <= maxPayment

          scenarios.push({
            term,
            deposit,
            depositPercent: this.round((deposit / vehiclePrice) * 100),
            balloon: result.balloonAmount,
            balloonPercent: balloon,
            monthlyPayment: result.monthlyPayment,
            totalRepayment: result.totalRepayment,
            isAffordable,
            isRecommended: isAffordable && term === 60 && balloon === 0,
          })
        }
      }
    }

    // Sort by: affordable first, then by lowest total repayment
    return scenarios.sort((a, b) => {
      if (a.isAffordable !== b.isAffordable) return b.isAffordable ? 1 : -1
      return a.totalRepayment - b.totalRepayment
    })
  }

  private calculateMaxFinance(payment: number, rate: number, term: number): number {
    // Reverse PMT formula to find principal
    const monthlyRate = rate / 100 / 12
    const compoundFactor = Math.pow(1 + monthlyRate, term)

    return (payment * (compoundFactor - 1)) / (monthlyRate * compoundFactor)
  }
}

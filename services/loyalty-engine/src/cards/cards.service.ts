import { Injectable } from '@nestjs/common'
import { CardTier, type CreateLoyaltyCardDto } from '@pointflow/contracts'
import type { LoyaltyCard, PublicCardView, PublicVisit } from '@pointflow/types'
import { randomUUID } from 'crypto'
import { CardsRepository } from './cards.repository'
import { generateLoyaltyCardCode } from '@pointflow/utils'
import { UsersRepository } from 'src/users/users.repository'
import { CustomersRepository } from 'src/customers/customers.repository'
import { TenantsRepository } from 'src/tenants/tenants.repository'
import { VisitsRepository } from 'src/visits/visits.repository'

export type CreateCardCommand = CreateLoyaltyCardDto & {
  tenantId: string
  createdBy: string
}

@Injectable()
export class CardsService {
  constructor(
    private readonly cardsRepository: CardsRepository,
    private readonly usersRepository: UsersRepository,
    private readonly customersRepository: CustomersRepository,
    private readonly tenantsRepository: TenantsRepository,
    private readonly visitsRepository: VisitsRepository,
  ) {}

  async createCard(dto: CreateCardCommand): Promise<LoyaltyCard> {
    const validatedUser = await this.usersRepository.findById(dto.createdBy)
    if (!validatedUser) {
      throw new Error('Creating user not found')
    }

    const isTenantMismatch = validatedUser.tenantId !== dto.tenantId
    if (isTenantMismatch) {
      throw new Error('Creating user does not belong to the specified tenant')
    }

    const existingCustomer = await this.customersRepository.findByPhoneOrEmail({
      phoneNumber: dto.phoneNumber,
      email: dto.email,
      tenantId: dto.tenantId,
    })

    const validatedCustomer =
      existingCustomer ||
      (await this.customersRepository.create({
        tenantId: dto.tenantId,
        phoneNumber: dto.phoneNumber,
        email: dto.email,
        name: dto.name?.trim() || dto.email.split('@')[0] || 'Anonymous',
        createdAt: new Date(),
        updatedAt: new Date(),
      }))

    if (validatedCustomer.tenantId !== dto.tenantId) {
      throw new Error('Customer does not belong to the specified tenant')
    }

    const existingCard = await this.cardsRepository.findByCustomerId({
      customerId: validatedCustomer.id,
      tenantId: dto.tenantId,
    })
    if (existingCard) {
      throw new Error('Customer already has a loyalty card in this tenant')
    }

    return await this.cardsRepository.create({
      id: randomUUID(),
      customerId: validatedCustomer.id,
      tenantId: dto.tenantId,
      createdBy: validatedUser.id,
      pointsBalance: dto.pointsBalance ?? 0,
      code: dto.code || generateLoyaltyCardCode(validatedUser.tenantId),
      tier: dto.tier || CardTier.BRONZE,
      createdAt: dto.createdAt || new Date(),
      updatedAt: dto.updatedAt || new Date(),
    })
  }

  async getAll({ tenantId }: { tenantId: string }): Promise<LoyaltyCard[]> {
    return this.cardsRepository.findAll({ tenantId })
  }

  async getByCardId({ cardId }: { cardId: string }): Promise<LoyaltyCard | null> {
    return this.cardsRepository.findById({ cardId })
  }

  async resolveCard(
    identifier: string,
    tenantId: string,
    phone?: string,
    slug?: string,
  ): Promise<LoyaltyCard> {
    let targetTenantId = tenantId

    // Mapowanie slug -> tenantId dla Portalu Klienta
    if (tenantId === 'public' && slug) {
      const tenant = await this.tenantsRepository.findBySlug(slug)
      if (!tenant) throw new Error('Invalid card data')
      targetTenantId = tenant.id
    }

    const card = await this.cardsRepository.findByCode({
      code: identifier,
      tenantId: targetTenantId,
    })

    if (phone) {
      if (!card) throw new Error('Invalid card data')

      const customer = await this.customersRepository.findById(card.customerId)
      const normalizedPhone = phone.replace(/\D/g, '').slice(-9)
      const dbPhone = customer?.phoneNumber.replace(/\D/g, '').slice(-9)

      if (normalizedPhone !== dbPhone) {
        throw new Error('Invalid card data')
      }
      return card
    }

    if (!card) {
      const userCard = await this.cardsRepository.findByCustomerPhoneOrEmail({
        phoneOrEmail: identifier,
        tenantId: targetTenantId,
      })
      if (!userCard) {
        throw new Error('Card not found')
      }
      return userCard
    }
    return card
  }

  async addPoints(cardId: string, points: number): Promise<Pick<LoyaltyCard, 'pointsBalance'>> {
    return await this.cardsRepository.updatePoints({ id: cardId, pointsDelta: points })
  }

  async resolvePublicCard(
    identifier: string,
    phone: string,
    slug: string,
  ): Promise<PublicCardView> {
    const tenant = await this.tenantsRepository.findBySlug(slug)
    if (!tenant) throw new Error('Invalid card data')

    const card = await this.cardsRepository.findByCode({ code: identifier, tenantId: tenant.id })
    if (!card) throw new Error('Invalid card data')

    const customer = await this.customersRepository.findById(card.customerId)
    const normalizedPhone = phone.replace(/\D/g, '').slice(-9)
    const dbPhone = customer?.phoneNumber.replace(/\D/g, '').slice(-9)

    if (normalizedPhone !== dbPhone) throw new Error('Invalid card data')

    const rawVisits = await this.visitsRepository.findByCardId({ cardId: card.id })
    const visits: PublicVisit[] = rawVisits.slice(0, 10).map((v) => ({
      pointsEarned: v.pointsEarned,
      amountSpent: v.amountSpent,
      currency: v.currency,
      promotionName: v.appliedRuleSnapshot.name,
      occurredAt: v.occurredAt,
    }))

    return {
      code: card.code,
      pointsBalance: card.pointsBalance,
      tier: card.tier,
      customerFirstName: customer?.name?.split(' ')[0] ?? 'Member',
      visits,
    }
  }
}

import {
  beforeEach,
  describe,
  expect,
  it,
  type MockedFunction,
  type MockedObject,
  vi,
} from 'vitest'
import { CardsService } from './cards.service'
import { CardsRepository } from './cards.repository'
import { generateLoyaltyCardCode } from '@pointflow/utils'
import { CardTier } from '@pointflow/contracts'
import type { LoyaltyCard } from '@pointflow/types'
import { UsersRepository } from 'src/users/users.repository'
import { CustomersRepository } from 'src/customers/customers.repository'
import { TenantsRepository } from 'src/tenants/tenants.repository'
import { VisitsRepository } from 'src/visits/visits.repository'

vi.mock('@pointflow/utils', () => ({
  generateLoyaltyCardCode: vi.fn(),
}))

describe('CardsService', () => {
  let service: CardsService
  let mockRepo: MockedObject<CardsRepository>
  let mockUsersRepo: MockedObject<UsersRepository>
  let mockCustomersRepo: MockedObject<CustomersRepository>
  let mockGenerateCode: MockedFunction<typeof generateLoyaltyCardCode>
  type CreateCardCommand = Parameters<CardsService['createCard']>[0]

  const mockCard: LoyaltyCard = {
    id: 'uuid-1234-5678-abcd-efgh',
    customerId: 'customer123',
    tenantId: 'tenant123',
    pointsBalance: 0,
    code: 'T12312345678',
    tier: CardTier.BRONZE,
    createdAt: new Date(),
    updatedAt: new Date(),
  }

  beforeEach(() => {
    vi.clearAllMocks()
    mockRepo = {
      create: vi.fn(),
      findByCode: vi.fn(),
      findByCustomerId: vi.fn(),
      findByCustomerPhoneOrEmail: vi.fn(),
    } satisfies Partial<CardsRepository> as MockedObject<CardsRepository>

    mockUsersRepo = {
      findById: vi.fn(),
    } satisfies Partial<UsersRepository> as MockedObject<UsersRepository>

    mockCustomersRepo = {
      create: vi.fn(),
      findById: vi.fn(),
      findByPhoneOrEmail: vi.fn(),
    } satisfies Partial<CustomersRepository> as MockedObject<CustomersRepository>

    mockGenerateCode = vi.mocked(generateLoyaltyCardCode)
    service = new CardsService(
      mockRepo,
      mockUsersRepo,
      mockCustomersRepo,
      {
        findBySlug: vi.fn(),
        findById: vi.fn(),
      } as unknown as TenantsRepository,
      {
        findByCardId: vi.fn(),
      } as unknown as VisitsRepository,
    )
  })

  it('creates card with all defaults (auto UUID, code, tier=Bronze, points=0)', async () => {
    mockGenerateCode.mockReturnValue('T12312345678')
    mockRepo.create.mockResolvedValue(mockCard)
    mockUsersRepo.findById.mockResolvedValue({ id: 'user123', tenantId: 'tenant123' } as never)
    mockCustomersRepo.findByPhoneOrEmail.mockResolvedValue(null)
    mockCustomersRepo.create.mockResolvedValue({
      id: 'customer123',
      tenantId: 'tenant123',
      name: 'Jane',
      phoneNumber: '123456789',
      email: 'jane@example.com',
      createdAt: new Date(),
      updatedAt: new Date(),
    } as never)

    const dto: CreateCardCommand = {
      phoneNumber: '123456789',
      email: 'jane@example.com',
      tenantId: 'tenant123',
      createdBy: 'user123',
    }

    await service.createCard(dto)

    expect(mockRepo.create).toHaveBeenCalledWith(
      expect.objectContaining({
        customerId: 'customer123',
        tenantId: 'tenant123',
        createdBy: 'user123',
        pointsBalance: 0,
        code: 'T12312345678',
        tier: CardTier.BRONZE,
      }),
    )

    expect(mockGenerateCode).toHaveBeenCalledWith('tenant123')
    expect(mockCustomersRepo.create).toHaveBeenCalledWith(
      expect.objectContaining({
        tenantId: 'tenant123',
        phoneNumber: '123456789',
        email: 'jane@example.com',
        name: 'jane',
      }),
    )
  })

  it('overrides code, tier, pointsBalance when provided in DTO', async () => {
    mockRepo.create.mockResolvedValue(mockCard)
    mockUsersRepo.findById.mockResolvedValue({ id: 'user123', tenantId: 'tenant123' } as never)
    mockCustomersRepo.findByPhoneOrEmail.mockResolvedValue({
      id: 'customer123',
      tenantId: 'tenant123',
      name: 'Jane',
      phoneNumber: '123456789',
      email: 'jane@example.com',
      createdAt: new Date(),
      updatedAt: new Date(),
    } as never)

    const dto: CreateCardCommand = {
      phoneNumber: '123456789',
      email: 'jane@example.com',
      tenantId: 'tenant123',
      createdBy: 'user123',
      code: 'CUSTOM123',
      tier: CardTier.GOLD,
      pointsBalance: 100,
    }

    await service.createCard(dto)

    expect(mockRepo.create).toHaveBeenCalledWith(
      expect.objectContaining({
        customerId: 'customer123',
        tenantId: 'tenant123',
        createdBy: 'user123',
        pointsBalance: 100,
        code: 'CUSTOM123',
        tier: CardTier.GOLD,
      }),
    )

    expect(mockGenerateCode).not.toHaveBeenCalled()
    expect(mockCustomersRepo.create).not.toHaveBeenCalled()
  })

  it('rejects a customer from another tenant', async () => {
    mockUsersRepo.findById.mockResolvedValue({ id: 'user123', tenantId: 'tenant123' } as never)
    mockCustomersRepo.findByPhoneOrEmail.mockResolvedValue({
      id: 'customer123',
      tenantId: 'tenant999',
      name: 'Jane',
      phoneNumber: '123456789',
      email: 'jane@example.com',
      createdAt: new Date(),
      updatedAt: new Date(),
    } as never)

    await expect(
      service.createCard({
        phoneNumber: '123456789',
        email: 'jane@example.com',
        tenantId: 'tenant123',
        createdBy: 'user123',
      }),
    ).rejects.toThrow('Customer does not belong to the specified tenant')
  })

  it('reuses existing customer without creating a duplicate', async () => {
    mockGenerateCode.mockReturnValue('T12312345678')
    mockRepo.create.mockResolvedValue(mockCard)
    mockUsersRepo.findById.mockResolvedValue({ id: 'user123', tenantId: 'tenant123' } as never)
    mockCustomersRepo.findByPhoneOrEmail.mockResolvedValue({
      id: 'customer123',
      tenantId: 'tenant123',
      name: 'Jane Doe',
      phoneNumber: '123456789',
      email: 'jane@example.com',
      createdAt: new Date(),
      updatedAt: new Date(),
    } as never)

    await service.createCard({
      phoneNumber: '123456789',
      email: 'jane@example.com',
      name: 'Jane Doe',
      tenantId: 'tenant123',
      createdBy: 'user123',
    })

    expect(mockCustomersRepo.create).not.toHaveBeenCalled()
    expect(mockRepo.create).toHaveBeenCalledWith(
      expect.objectContaining({
        customerId: 'customer123',
        tenantId: 'tenant123',
      }),
    )
  })

  describe('resolveCard', () => {
    it('resolves by code (direct hit)', async () => {
      const mockCodeCard: LoyaltyCard = {
        id: 'uuid-1234-5678-abcd-efgh',
        customerId: 'customer123',
        tenantId: 'tenant123',
        pointsBalance: 0,
        code: 'T12312345678',
        tier: CardTier.BRONZE,
        createdAt: new Date('2026-03-17T11:28:08.692Z'),
        updatedAt: new Date('2026-03-17T11:28:08.692Z'),
      }

      mockRepo.findByCode.mockResolvedValue(mockCodeCard)

      const card = await service.resolveCard('CODE123', 'tenant123')

      expect(mockRepo.findByCode).toHaveBeenCalledWith({ code: 'CODE123', tenantId: 'tenant123' })
      expect(mockRepo.findByCustomerPhoneOrEmail).not.toHaveBeenCalled()
      expect(card).toBe(mockCodeCard)
    })

    it('fallback: code null → phone/email → success', async () => {
      const mockUserCard: LoyaltyCard = {
        id: 'uuid-1234-5678-abcd-abcd',
        customerId: 'customer321',
        tenantId: 'tenant321',
        pointsBalance: 1000,
        code: 'T32112345678',
        tier: CardTier.GOLD,
        createdAt: new Date('2026-03-17T11:28:08.692Z'),
        updatedAt: new Date('2026-03-17T11:28:08.692Z'),
      }
      mockRepo.findByCode.mockResolvedValue(null)
      mockRepo.findByCustomerPhoneOrEmail.mockResolvedValue(mockUserCard)

      const card = await service.resolveCard('48123456789', 'tenant321') // phone

      expect(mockRepo.findByCode).toHaveBeenCalledWith({
        code: '48123456789',
        tenantId: 'tenant321',
      })
      expect(mockRepo.findByCustomerPhoneOrEmail).toHaveBeenCalledWith({
        phoneOrEmail: '48123456789',
        tenantId: 'tenant321',
      })
      expect(card).toBe(mockUserCard)
    })

    it('throws Card not found (code + fallback fail)', async () => {
      mockRepo.findByCode.mockResolvedValue(null)
      mockRepo.findByCustomerPhoneOrEmail.mockResolvedValue(null)

      await expect(service.resolveCard('NONEXISTENT', 'tenant123')).rejects.toThrow(
        'Card not found',
      )
    })
  })
})

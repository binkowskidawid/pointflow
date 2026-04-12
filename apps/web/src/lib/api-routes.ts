export const API_ROUTES = {
  LOYALTY: {
    VISITS: '/loyalty/visits',
    CARD_VISITS: (cardId: string) => `/loyalty/cards/${cardId}/visits`,
    CARDS: '/loyalty/cards',
    TENANT_VISITS: (tenantId: string) => `/loyalty/visits?tenantId=${tenantId}`,
    PING: '/loyalty/ping',
  },
  AUTH: {
    CREATE_STAFF: '/auth/register',
    LOGIN: '/auth/login',
    LOGOUT: '/auth/logout',
    CSRF: '/auth/csrf',
    ME: '/auth/me',
    PING: '/auth/ping',
  },
  PUBLIC: {
    CARD_STATUS: '/public/loyalty/card-status',
  },
} as const

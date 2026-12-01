import { authApi } from '../../types/api'
import type { ApiResponse } from '../../types/api'
import { AxiosError } from 'axios'
import { writeSessionBalance } from '../../hooks/useUserBalance'

export interface Balance {
  userBalance: number
  totalAvailableAmount: number
  totalLockedAmount: number
}

export interface TodayRelease {
  walletName: string
  releasedAmount: number
  releasedAt: string
}

export interface WalletItem {
  id: number
  walletName: string
  categoryId: number
  categoryName: string
  categoryIcon: string
  targetAmount: number
  status: string
  type: string
  releaseAmount: number
  hasAutomation: boolean
  automationStatus: string | null
}

export interface LockedAmountHistory {
  label: string
  value: number
}

export interface AccountStatus {
  status: string
  statusLabel: string
  statusDescription: string
  restrictionReason: string | null
  restrictionReasonDetails: string | null
  restrictionExpiresAt: string | null
  isHealthy: boolean
}

export interface DailySchedule {
  date: string
  dayLabel: string
  totalAmount: number
  releasedAmount: number
  projectedAmount: number
  releaseCount: number
}

export interface MonthlySchedule {
  label: string
  totalScheduledAmount: number
  totalReleasedAmount: number
  totalProjectedAmount: number
  dailyBreakdown: DailySchedule[]
}

export interface DashboardData {
  balance: Balance
  todayReleased: TodayRelease[]
  wallets: WalletItem[]
  lockedAmountHistory: LockedAmountHistory[]
  accountStatus: AccountStatus
  currentMonthSchedule: MonthlySchedule
}

export const getDashboard = async (): Promise<ApiResponse<DashboardData>> => {
  try {
    const response = await authApi.get<ApiResponse<DashboardData>>(
      '/v1/penniewait/home'
    )

    if (!response.data.is_success) {
      const errorEvent = new CustomEvent('showToast', {
        detail: {
          type: 'error',
          message: response.data.message,
        },
      })
      window.dispatchEvent(errorEvent)
      return response.data
    }

    if (response.data.data?.balance?.userBalance !== undefined) {
      writeSessionBalance(response.data.data.balance.userBalance)
    }

    return response.data
  } catch (error) {
    if (error instanceof AxiosError && error.response) {
      const errorData = error.response.data as ApiResponse<DashboardData>

      const errorEvent = new CustomEvent('showToast', {
        detail: {
          type: 'error',
          message:
            errorData.message || 'Failed to load dashboard. Please try again.',
        },
      })
      window.dispatchEvent(errorEvent)

      return errorData
    }

    const errorEvent = new CustomEvent('showToast', {
      detail: {
        type: 'error',
        message: 'Network error. Please check your connection.',
      },
    })
    window.dispatchEvent(errorEvent)

    return {
      request_id: '',
      message: 'Network error. Please check your connection.',
      is_success: false,
      status_code: 'networkError',
      timestamp: new Date().toISOString(),
      data: null,
    }
  }
}


export interface FeatureFlags {
  wallet: boolean
  trustee: boolean
  circle: boolean
}

export const getFeatureFlags = async (): Promise<ApiResponse<FeatureFlags>> => {
  try {
    const response = await authApi.get<ApiResponse<FeatureFlags>>(
      '/v1/penniewait/feature-flags'
    )

    if (!response.data.is_success) {
      const errorEvent = new CustomEvent('showToast', {
        detail: {
          type: 'error',
          message: response.data.message,
        },
      })
      window.dispatchEvent(errorEvent)
      return response.data
    }

    return response.data
  } catch (error) {
    if (error instanceof AxiosError && error.response) {
      const errorData = error.response.data as ApiResponse<FeatureFlags>

      const errorEvent = new CustomEvent('showToast', {
        detail: {
          type: 'error',
          message:
            errorData.message || 'Failed to load feature flags. Please try again.',
        },
      })
      window.dispatchEvent(errorEvent)

      return errorData
    }

    const errorEvent = new CustomEvent('showToast', {
      detail: {
        type: 'error',
        message: 'Network error. Please check your connection.',
      },
    })
    window.dispatchEvent(errorEvent)

    return {
      request_id: '',
      message: 'Network error. Please check your connection.',
      is_success: false,
      status_code: 'networkError',
      timestamp: new Date().toISOString(),
      data: null,
    }
  }
}
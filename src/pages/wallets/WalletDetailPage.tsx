import {
  ArrowLeft,
  Wallet,
  Clock,
  ArrowUpRight,
  ArrowDownRight,
  Frown,
  CheckCircle,
  AlertCircle,
  AlertTriangle,
  Banknote,
  PlusCircle,
  CalendarDays,
  List,
  Calendar,
  Timer,
  Tag,
  FileText,
  Repeat,
  Unlock,
  Info,
  History,
  Settings,
  Landmark,
  Lock,
  ArrowDownToLine,
  Zap,
  Pause,
  RotateCcw,
  Loader2,
  ChevronDown,
  ChevronUp,
  XCircle,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import AppLayout from '../../components/layout/AppLayout'
import BottomSheet from '../../components/ui/BottomSheet'
import { useTheme } from '../../hooks/useTheme'
import { useBottomSheet } from '../../hooks/useBottomSheet'
import { colors, darkColors } from '../../styles/tokens'
import {
  getWalletDetails,
  getWalletActivities,
  getWalletSchedule,
  getWalletBankAccount,
  getAvailableBanks,
  linkBankToWallet,
  getWalletPayouts,
  restartWallet,
} from '../../services/app/wallet'
import type {
  PayoutDestination,
  WalletDetailData,
  ActivityGroup,
  ScheduleData,
  ScheduleResponse,
  ScheduleRelease,
  ScheduleReleaseRaw,
  BankAccountData,
  AvailableBank,
} from '../../services/app/wallet'
import { useCategoryIcon } from '../../hooks/useCategoryIcon'
import PinModal from '../../components/ui/PinModal'
import { verifyPin } from '../../services/app/pin'
import { PinChallengeType } from '../../types/enums/pinChallengeType'
import ReleaseCalendar from '../../components/ui/ReleaseCalendar'
import { useWalletFees } from '../../hooks/useWalletFees'
import { UseUserBalance } from '../../hooks/useUserBalance'
import {
  formatCurrency,
  formatDate,
  formatUSDateTime as formatDateTime,
  formatUSTime as formatTime,
} from '../../utils/formatting'

type TabType = 'overview' | 'activities' | 'schedule' | 'bank' | 'utility'
type ScheduleViewType = 'list' | 'calendar'
type ActivitiesViewType = 'transactions' | 'payouts'

type TourKey = 'overview' | 'activities' | 'schedule' | 'bank' | 'utility'

interface TabTour {
  title: string
  body: string
  icon: typeof Wallet
}

const TAB_TOURS: Record<TourKey, TabTour> = {
  overview: {
    icon: Wallet,
    title: 'Overview',
    body:
      'See everything about this wallet at a glance. The top of the page shows the money in this wallet right now — what\u2019s still locked, what\u2019s available to use, and what\u2019s been released so far.',
  },
  activities: {
    icon: History,
    title: 'Activities',
    body:
      'Two views here: **Transactions** shows every money movement inside the wallet — deposits, releases, and manual transfers. **Payouts** shows only the moments when money left your wallet and landed in your linked bank account.',
  },
  schedule: {
    icon: CalendarDays,
    title: 'Schedule',
    body:
      'See every past, current, and projected release. Switch between **List** view for a scrollable timeline or **Calendar** view to see releases plotted on a month grid — tap a date to see that day\u2019s releases.',
  },
  bank: {
    icon: Banknote,
    title: 'Bank Account',
    body:
      'The bank account where this wallet sends its releases. You can view the linked account here. If no bank is linked yet, add one so future releases have somewhere to land.',
  },
  utility: {
    icon: Zap,
    title: 'Utility',
    body:
      'This wallet buys a utility for you on every release — data, airtime, cable, or electricity. You can see exactly what will be purchased here.',
  },
}

const TAB_TOUR_SEEN_KEYS: Record<TourKey, string> = {
  overview: 'penniewait_wallet_tab_overview_seen',
  activities: 'penniewait_wallet_tab_activities_seen',
  schedule: 'penniewait_wallet_tab_schedule_seen',
  bank: 'penniewait_wallet_tab_bank_seen',
  utility: 'penniewait_wallet_tab_utility_seen',
}

const TERMINAL_STATUSES = ['completed', 'closed', 'broken']

const isTerminalStatus = (status: string | undefined): boolean =>
  TERMINAL_STATUSES.includes((status ?? '').toLowerCase())

const RESTARTABLE_STATUSES = ['broken', 'completed']

const canRestartStatus = (status: string | undefined): boolean =>
  RESTARTABLE_STATUSES.includes((status ?? '').toLowerCase())

const SCHEDULE_LIST_PAGE_SIZE = 8

const DESTINATION_META: Record<
  PayoutDestination,
  {
    label: string
    shortLabel: string
    description: string
    balanceNote: string
    balanceNoteTone: 'neutral' | 'positive' | 'warn'
    heroNote: string
    heroLabel: string
    icon: typeof Wallet
    color: string
  }
> = {
  bank: {
    label: 'Send to bank account',
    shortLabel: 'Bank',
    description:
      'Every release is sent to your linked bank account automatically.',
    balanceNote:
      'Money here is in transit — it leaves for your bank on each release.',
    balanceNoteTone: 'neutral',
    heroLabel: 'Total released to bank',
    heroNote:
      'Total amount released to your bank account so far. It leaves this wallet on each scheduled release.',
    icon: Landmark,
    color: '#3B82F6',
  },
  wallet: {
    label: 'Keep in wallet balance',
    shortLabel: 'Wallet',
    description:
      'Releases stay in this wallet — pay bills inside PENNIEWAIT or withdraw to your bank.',
    balanceNote:
      '\u201cAvailable to use\u201d is what you can spend or withdraw right now. Each release lands here and stays until you use it.',
    balanceNoteTone: 'positive',
    heroLabel: 'Available to use',
    heroNote:
      'This is money already released from the schedule. You can use it or withdraw it now.',
    icon: Banknote,
    color: '#15B96E',
  },
  main: {
    label: 'Send to main account',
    shortLabel: 'Main balance',
    description:
      'Releases go back to your main PENNIEWAIT account balance — not a separate wallet.',
    balanceNote:
      'The balance here tracks what will move to your main account. It doesn\u2019t sit here.',
    balanceNoteTone: 'neutral',
    heroLabel: 'Total released to main',
    heroNote:
      'Total amount released to your main PENNIEWAIT account so far. It moves straight to your main balance on each release.',
    icon: Lock,
    color: '#F59E0B',
  },
  utilities: {
    label: 'Pay utilities',
    shortLabel: 'Utilities',
    description:
      'Releases auto-fund airtime, data, cable TV, or electricity.',
    balanceNote:
      'Nothing stays in this wallet — each release buys your utility directly.',
    balanceNoteTone: 'warn',
    heroLabel: 'Total spent on utilities',
    heroNote:
      'Total amount spent on utilities from this wallet so far. Each release is used to buy your utility.',
    icon: Zap,
    color: '#8B5CF6',
  },
}

const normalizeDestination = (value: unknown): PayoutDestination => {
  const v = String(value ?? '').trim().toLowerCase()
  if (v === 'bank' || v === 'wallet' || v === 'main' || v === 'utilities') {
    return v
  }
  return 'bank'
}

const normalizeScheduleRelease = (
  raw: ScheduleReleaseRaw
): ScheduleRelease => ({
  scheduledReleaseId: raw.scheduledReleaseId ?? 0,
  scheduled_for: raw.scheduled_for ?? raw.scheduledFor ?? '',
  amount: raw.amount ?? 0,
  is_released: raw.is_released ?? raw.isReleased ?? false,
  released_at: raw.released_at ?? raw.releasedAt ?? '',
  status: raw.status ?? 'scheduled',
  is_projected: raw.is_projected ?? raw.isProjected ?? false,
})

export default function WalletDetailPage() {
  const navigate = useNavigate()
  const { walletId } = useParams<{ walletId: string }>()
  const { isDark } = useTheme()
  const themeColors = isDark ? darkColors : colors
  const getIcon = useCategoryIcon()

  const { userBalance: availableBalance } = UseUserBalance()

  const [activeTab, setActiveTab] = useState<TabType>('overview')
  const [scheduleView, setScheduleView] = useState<ScheduleViewType>('list')
  const [activitiesView, setActivitiesView] =
    useState<ActivitiesViewType>('transactions')
  const [selectedDate, setSelectedDate] = useState<Date | undefined>(undefined)

  const [wallet, setWallet] = useState<WalletDetailData | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  const [schedule, setSchedule] = useState<ScheduleData | null>(null)
  const [isLoadingSchedule, setIsLoadingSchedule] = useState(false)
  const [scheduleLoaded, setScheduleLoaded] = useState(false)

  const [bankAccount, setBankAccount] = useState<BankAccountData | null>(null)
  const [isLoadingBank, setIsLoadingBank] = useState(false)
  const [bankLoaded, setBankLoaded] = useState(false)

  const [availableBanks, setAvailableBanks] = useState<AvailableBank[]>([])
  const [selectedBankId, setSelectedBankId] = useState<number | null>(null)
  const [isLoadingBanks, setIsLoadingBanks] = useState(false)
  const [isLinking, setIsLinking] = useState(false)
  const [showBankList, setShowBankList] = useState(false)
  const [isPinModalOpen, setIsPinModalOpen] = useState(false)
  const [pendingBankId, setPendingBankId] = useState<number | null>(null)

  const [activities, setActivities] = useState<ActivityGroup[]>([])
  const [activitiesPage, setActivitiesPage] = useState(1)
  const [activitiesTotalPages, setActivitiesTotalPages] = useState(0)
  const [isLoadingActivities, setIsLoadingActivities] = useState(false)
  const [activitiesLoaded, setActivitiesLoaded] = useState(false)
  const [isLoadingMoreActivities, setIsLoadingMoreActivities] = useState(false)

  const [payouts, setPayouts] = useState<ActivityGroup[]>([])
  const [payoutsPage, setPayoutsPage] = useState(1)
  const [payoutsTotalPages, setPayoutsTotalPages] = useState(0)
  const [isLoadingPayouts, setIsLoadingPayouts] = useState(false)
  const [payoutsLoaded, setPayoutsLoaded] = useState(false)
  const [isLoadingMorePayouts, setIsLoadingMorePayouts] = useState(false)

  const [showAllReleases, setShowAllReleases] = useState(false)

  const [showRestartConfirm, setShowRestartConfirm] = useState(false)
  const [isRestartPinOpen, setIsRestartPinOpen] = useState(false)
  const [isRestarting, setIsRestarting] = useState(false)

  const tourSheet = useBottomSheet<TourKey>()

  const payoutDestination = normalizeDestination(wallet?.payoutDestination)
  const showBankTab =
    payoutDestination === 'bank' || payoutDestination === 'wallet'
  const showUtilityTab = payoutDestination === 'utilities'

  const restartFees = useWalletFees({
    target: wallet?.targetAmount ?? 0,
    release: wallet?.releaseAmount ?? 0,
    destination: payoutDestination,
  })

  const restartFee = restartFees.totalPennieWaitCharges
  const restartTotalCost = restartFees.totalUpfrontCharge
  const restartRemainingBalance = availableBalance - restartTotalCost
  const restartExceedsBalance =
    (wallet?.targetAmount ?? 0) > 0 && restartTotalCost > availableBalance

  const fetchWalletDetails = async () => {
    setIsLoading(true)
    try {
      const res = await getWalletDetails(Number(walletId))
      if (res.is_success && res.data) {
        setWallet(res.data)
      }
    } catch (error) {
      console.error('Error fetching wallet details:', error)
    } finally {
      setIsLoading(false)
    }
  }

  const fetchActivities = async (page: number) => {
    const isLoadMore = page > 1
    if (isLoadMore) {
      setIsLoadingMoreActivities(true)
    } else {
      setIsLoadingActivities(true)
    }
    try {
      const res = await getWalletActivities(Number(walletId), page)
      if (res.is_success && res.data) {
        const paged = res.data
        if (isLoadMore) {
          setActivities((prev) => [...prev, ...paged.items])
        } else {
          setActivities(paged.items)
          setActivitiesLoaded(true)
        }
        setActivitiesPage(paged.page)
        setActivitiesTotalPages(paged.totalPages)
      }
    } catch (error) {
      console.error('Error fetching activities:', error)
    } finally {
      if (isLoadMore) {
        setIsLoadingMoreActivities(false)
      } else {
        setIsLoadingActivities(false)
      }
    }
  }

  const fetchPayouts = async (page: number) => {
    const isLoadMore = page > 1
    if (isLoadMore) {
      setIsLoadingMorePayouts(true)
    } else {
      setIsLoadingPayouts(true)
    }
    try {
      const res = await getWalletPayouts(Number(walletId), page)
      if (res.is_success && res.data) {
        const paged = res.data
        if (isLoadMore) {
          setPayouts((prev) => [...prev, ...paged.items])
        } else {
          setPayouts(paged.items)
          setPayoutsLoaded(true)
        }
        setPayoutsPage(paged.page)
        setPayoutsTotalPages(paged.totalPages)
      }
    } catch (error) {
      console.error('Error fetching payouts:', error)
    } finally {
      if (isLoadMore) {
        setIsLoadingMorePayouts(false)
      } else {
        setIsLoadingPayouts(false)
      }
    }
  }

  const fetchSchedule = async () => {
    setIsLoadingSchedule(true)
    try {
      const res = await getWalletSchedule(Number(walletId))
      if (res.is_success && res.data) {
        const rawSchedule: ScheduleResponse = res.data
        const normalized: ScheduleData = {
          walletId: rawSchedule.walletId,
          targetAmount: rawSchedule.targetAmount,
          totalReleasedAmount: rawSchedule.totalReleasedAmount,
          remainingLockedAmount: rawSchedule.remainingLockedAmount,
          releases: (rawSchedule.releases ?? []).map(normalizeScheduleRelease),
        }
        setSchedule(normalized)
        setScheduleLoaded(true)
      }
    } catch (error) {
      console.error('Error fetching schedule:', error)
    } finally {
      setIsLoadingSchedule(false)
    }
  }

  const fetchBankAccount = async () => {
    setIsLoadingBank(true)
    try {
      const res = await getWalletBankAccount(Number(walletId))
      if (res.is_success && res.data) {
        setBankAccount(res.data)
      }
      setBankLoaded(true)
    } catch (error) {
      console.error('Error fetching bank account:', error)
    } finally {
      setIsLoadingBank(false)
    }
  }

  useEffect(() => {
    fetchWalletDetails()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [walletId])

  useEffect(() => {
    if (activeTab === 'activities' && !activitiesLoaded && !isLoadingActivities) {
      fetchActivities(1)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, activitiesLoaded])

  useEffect(() => {
    if (activeTab === 'schedule' && !scheduleLoaded && !isLoadingSchedule) {
      fetchSchedule()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, scheduleLoaded])

  useEffect(() => {
    if (activeTab === 'bank' && !bankLoaded && !isLoadingBank) {
      fetchBankAccount()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, bankLoaded])

  useEffect(() => {
    if (
      activeTab === 'activities' &&
      activitiesView === 'payouts' &&
      !payoutsLoaded &&
      !isLoadingPayouts
    ) {
      fetchPayouts(1)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, activitiesView, payoutsLoaded])

  useEffect(() => {
    const seenKey = TAB_TOUR_SEEN_KEYS[activeTab]
    const seen = localStorage.getItem(seenKey)

    if (!seen) {
      const t = setTimeout(() => {
        tourSheet.open(activeTab)
        localStorage.setItem(seenKey, '1')
      }, 700)
      return () => clearTimeout(t)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab])

  useEffect(() => {
    if (activeTab === 'bank' && !showBankTab) setActiveTab('overview')
    if (activeTab === 'utility' && !showUtilityTab) setActiveTab('overview')
  }, [showBankTab, showUtilityTab, activeTab])

  const handleLoadMoreActivities = () => {
    if (isLoadingMoreActivities) return
    if (activitiesPage >= activitiesTotalPages) return
    fetchActivities(activitiesPage + 1)
  }

  const handleLoadMorePayouts = () => {
    if (isLoadingMorePayouts) return
    if (payoutsPage >= payoutsTotalPages) return
    fetchPayouts(payoutsPage + 1)
  }

  const handleAddBank = async () => {
    setIsLoadingBanks(true)
    setShowBankList(false)
    setSelectedBankId(null)
    try {
      const response = await getAvailableBanks()
      if (response.is_success && response.data && response.data.length > 0) {
        setAvailableBanks(response.data)
        setShowBankList(true)
      } else {
        navigate(`/dashboard/bank?walletId=${walletId}`)
      }
    } catch (error) {
      console.error('Error fetching banks:', error)
      navigate(`/dashboard/bank?walletId=${walletId}`)
    } finally {
      setIsLoadingBanks(false)
    }
  }

  const handleSelectBank = (bankId: number) => {
    setSelectedBankId(bankId)
  }

  const handleLinkBankClick = () => {
    if (selectedBankId === null) {
      window.dispatchEvent(
        new CustomEvent('showToast', {
          detail: {
            type: 'error',
            message: 'Please select a bank account first',
          },
        })
      )
      return
    }
    setPendingBankId(selectedBankId)
    setIsPinModalOpen(true)
  }

  const handlePinVerification = async (pin: string) => {
    try {
      const pinResponse = await verifyPin({
        pin,
        platform: 'web',
        pinChallengeType: PinChallengeType.LinkBankAccountToWallet,
      })

      if (!pinResponse.is_success) {
        throw new Error(pinResponse.message || 'Invalid PIN. Please try again.')
      }

      if (pendingBankId === null) {
        throw new Error('No bank account selected')
      }

      setIsLinking(true)

      const response = await linkBankToWallet(Number(walletId), pendingBankId)

      if (response.is_success && response.data) {
        setBankAccount(response.data)
        setShowBankList(false)
        setAvailableBanks([])
        setSelectedBankId(null)
        setPendingBankId(null)

        window.dispatchEvent(
          new CustomEvent('showToast', {
            detail: {
              type: 'success',
              message: 'Bank account linked successfully!',
            },
          })
        )

        setIsPinModalOpen(false)
      } else {
        throw new Error(response.message || 'Failed to link bank account')
      }
    } catch (error) {
      window.dispatchEvent(
        new CustomEvent('showToast', {
          detail: {
            type: 'error',
            message:
              error instanceof Error
                ? error.message
                : 'Failed to link bank account. Please try again.',
          },
        })
      )
      throw error
    } finally {
      setIsLinking(false)
    }
  }

  const handleWithdraw = async () => {
    if (!wallet) return

    let bank = bankAccount
    if (!bank) {
      try {
        const res = await getWalletBankAccount(Number(walletId))
        if (res.is_success && res.data) {
          bank = res.data
          setBankAccount(bank)
          setBankLoaded(true)
        }
      } catch (error) {
        console.error('Error fetching bank account for withdraw:', error)
      }
    }

    navigate('/dashboard/withdraw', {
      state: {
        walletId: wallet.walletId,
        walletName: wallet.name,
        categoryIcon: wallet.categoryIcon,
        availableAmount: wallet.availableAmount,
        lockedAmount: wallet.lockedAmount,
        targetAmount: wallet.targetAmount,
        payoutDestination: normalizeDestination(wallet.payoutDestination),
        bankAccount: bank
          ? {
              id: bank.id,
              accountName: bank.accountName,
              accountNumber: bank.accountNumber,
              bankName: bank.bankName,
              bankImageUrl: bank.bankImageUrl,
            }
          : null,
      },
    })
  }

  const maskAccountNumber = (accountNumber: string): string => {
    if (!accountNumber) return ''
    const last4 = accountNumber.slice(-4)
    const masked = '•'.repeat(Math.max(accountNumber.length - 4, 0))
    return `${masked}${last4}`
  }

  const getStatusColor = (status: string): string => {
    switch (status?.toLowerCase()) {
      case 'active':
        return themeColors.green
      case 'completed':
        return '#3B82F6'
      case 'paused':
        return '#F59E0B'
      case 'cancelled':
        return '#EF4444'
      case 'scheduled':
        return '#60A5FA'
      case 'projected':
        return '#9CA3AF'
      case 'failed':
        return '#EF4444'
      case 'released':
        return themeColors.green
      case 'pending':
        return '#F59E0B'
      case 'processing':
        return '#60A5FA'
      case 'refill':
        return '#8B5CF6'
      case 'successful':
        return themeColors.green
      case 'reversed':
        return '#9CA3AF'
      default:
        return themeColors.mid
    }
  }

  const getStatusBadge = (status: string) => {
    const color = getStatusColor(status)
    return (
      <span
        className="rounded-full px-2.5 py-0.5 text-[10px] font-medium uppercase"
        style={{ backgroundColor: color + '20', color }}
      >
        {status || 'unknown'}
      </span>
    )
  }

  const handleSettings = () => {
    if (!wallet || isTerminalStatus(wallet.status)) return

    navigate(`/dashboard/scheduled/wallet/${walletId}/edit`, {
      state: {
        walletId: wallet.walletId,
        walletName: wallet.name,
        categoryIcon: wallet.categoryIcon,
        walletStatus: wallet.status,
        frequencyConfig: wallet.frequencyConfig,
        lockedAmount: wallet.lockedAmount,
        targetAmount: wallet.targetAmount,
        payoutDestination: normalizeDestination(wallet.payoutDestination),
      },
    })
  }

  const handleBreakWallet = () => {
    if (!wallet || isTerminalStatus(wallet.status)) return

    navigate(`/dashboard/scheduled/wallet/${walletId}/break-wallet`, {
      state: {
        walletId: wallet.walletId,
        walletName: wallet.name,
        categoryIcon: wallet.categoryIcon,
        lockedAmount: wallet.lockedAmount,
        releaseAmount: wallet.releaseAmount,
        walletStatus: wallet.status,
        payoutDestination: normalizeDestination(wallet.payoutDestination),
      },
    })
  }

  const handleAutomation = () => {
    navigate(`/dashboard/scheduled/wallet/${walletId}/automation`)
  }

  const handleRestartClick = () => {
    setShowRestartConfirm(true)
  }

  const handleRestartConfirm = () => {
    if (restartExceedsBalance) {
      window.dispatchEvent(
        new CustomEvent('showToast', {
          detail: {
            type: 'error',
            message:
              'Insufficient balance to restart this wallet. Add funds first.',
          },
        })
      )
      return
    }
    setShowRestartConfirm(false)
    setIsRestartPinOpen(true)
  }

  const handleRestartCancel = () => {
    setShowRestartConfirm(false)
  }

  const handleRestartPinVerification = async (pin: string) => {
    setIsRestarting(true)
    try {
      const pinResponse = await verifyPin({
        pin,
        platform: 'web',
        pinChallengeType: PinChallengeType.RestartWallet,
      })

      if (!pinResponse.is_success) {
        throw new Error(pinResponse.message || 'Invalid PIN. Please try again.')
      }

      const response = await restartWallet(Number(walletId))
      if (!response.is_success) {
        throw new Error(response.message || 'Failed to restart wallet.')
      }

      setActivitiesLoaded(false)
      setScheduleLoaded(false)
      setBankLoaded(false)
      setPayoutsLoaded(false)

      await fetchWalletDetails()

      window.dispatchEvent(
        new CustomEvent('showToast', {
          detail: {
            type: 'success',
            message: 'Wallet restarted successfully.',
          },
        })
      )

      setIsRestartPinOpen(false)
    } catch (err) {
      window.dispatchEvent(
        new CustomEvent('showToast', {
          detail: {
            type: 'error',
            message:
              err instanceof Error
                ? err.message
                : 'Something went wrong. Please try again.',
          },
        })
      )
      throw err
    } finally {
      setIsRestarting(false)
    }
  }

  const handleRestartPinClose = () => {
    setIsRestartPinOpen(false)
  }

  const Icon = wallet ? getIcon(wallet.categoryIcon) : Wallet
  const BankIcon = Banknote

  const currentTour = TAB_TOURS[activeTab as TourKey] ?? TAB_TOURS.overview
  const StepIcon = currentTour.icon

  const TabTourButton = () => (
    <button
      type="button"
      onClick={() => tourSheet.open(activeTab)}
      className="ml-1 flex h-6 w-6 cursor-pointer items-center justify-center rounded-full transition-all hover:opacity-70 active:scale-90"
      style={{
        backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.04)',
        color: themeColors.mid,
      }}
      aria-label="Explain this tab"
    >
      <Info size={12} strokeWidth={2.4} />
    </button>
  )

  if (isLoading) {
    return (
      <AppLayout>
        <div className="flex min-h-[400px] items-center justify-center py-5">
          <div
            className="h-8 w-8 animate-spin rounded-full border-4"
            style={{
              borderColor: themeColors.green,
              borderTopColor: 'transparent',
            }}
          />
        </div>
      </AppLayout>
    )
  }

  if (!wallet) {
    return (
      <AppLayout>
        <div className="flex min-h-[400px] flex-col items-center justify-center py-5 text-center">
          <div
            className="flex h-16 w-16 items-center justify-center rounded-full"
            style={{
              backgroundColor: isDark
                ? 'rgba(15, 185, 110, 0.15)'
                : 'rgba(15, 185, 110, 0.08)',
              color: themeColors.mid,
            }}
          >
            <Frown size={32} strokeWidth={1.5} />
          </div>
          <p
            className="mt-4 text-[15px] font-semibold"
            style={{ color: themeColors.charcoal }}
          >
            Wallet not found
          </p>
          <p className="mt-1 text-[13px]" style={{ color: themeColors.mid }}>
            This wallet may have been deleted or doesn't exist.
          </p>
        </div>
      </AppLayout>
    )
  }

  const destinationMeta = DESTINATION_META[payoutDestination]
  const DestinationIcon = destinationMeta.icon

  const terminal = isTerminalStatus(wallet.status)
  const canWithdraw = wallet.availableAmount > 0
  const canRestart = canRestartStatus(wallet.status)

  const visibleTabs: TabType[] = [
    'overview',
    'activities',
    'schedule',
    ...(showBankTab ? (['bank'] as TabType[]) : []),
    ...(showUtilityTab ? (['utility'] as TabType[]) : []),
  ]

  const allScheduleReleases = schedule?.releases ?? []
  const scheduleHasMore = allScheduleReleases.length > SCHEDULE_LIST_PAGE_SIZE
  const visibleScheduleReleases = showAllReleases
    ? allScheduleReleases
    : allScheduleReleases.slice(0, SCHEDULE_LIST_PAGE_SIZE)
  const hiddenReleaseCount = Math.max(
    0,
    allScheduleReleases.length - SCHEDULE_LIST_PAGE_SIZE
  )

  const stillLocked = wallet.lockedAmount
  const availableToUse = wallet.availableAmount
  const releasedSoFar = wallet.totalReleasedAmount
  const targetAmount = wallet.targetAmount
  const resetAmount = wallet.resetAmount

  const heroDisplayAmount =
    payoutDestination === 'wallet' ? availableToUse : releasedSoFar

  const balanceNoteStyle = (() => {
    switch (destinationMeta.balanceNoteTone) {
      case 'positive':
        return {
          color: themeColors.green,
          bg: isDark ? 'rgba(15, 185, 110, 0.12)' : 'rgba(15, 185, 110, 0.06)',
          border: isDark
            ? 'rgba(15, 185, 110, 0.28)'
            : 'rgba(15, 185, 110, 0.18)',
        }
      case 'warn':
        return {
          color: destinationMeta.color,
          bg: isDark
            ? `${destinationMeta.color}1A`
            : `${destinationMeta.color}0D`,
          border: isDark
            ? `${destinationMeta.color}40`
            : `${destinationMeta.color}2A`,
        }
      default:
        return {
          color: themeColors.charcoal,
          bg: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.03)',
          border: themeColors.border,
        }
    }
  })()

  const renderTabLoader = (label: string) => (
    <div className="flex flex-col items-center justify-center py-12">
      <div
        className="h-8 w-8 animate-spin rounded-full border-4"
        style={{
          borderColor: themeColors.green,
          borderTopColor: 'transparent',
        }}
      />
      <p className="mt-3 text-[13px]" style={{ color: themeColors.mid }}>
        {label}
      </p>
    </div>
  )

  return (
    <AppLayout>
      <div className="py-5" style={{ color: themeColors.charcoal }}>
        <div className="mb-4 flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate('/dashboard/wallets')}
            className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full transition-opacity hover:opacity-70"
            style={{ backgroundColor: themeColors.background }}
          >
            <ArrowLeft size={20} style={{ color: themeColors.charcoal }} />
          </button>
          <Icon size={20} strokeWidth={2} style={{ color: themeColors.green }} />
          <h1
            className="text-[20px] font-bold"
            style={{ color: themeColors.charcoal }}
          >
            {wallet.name}
          </h1>
          <span
            className="flex items-center gap-1 rounded-full px-2.5 py-1 text-[9px] font-bold uppercase tracking-wider"
            style={{
              backgroundColor: isDark
                ? 'rgba(15, 185, 110, 0.2)'
                : 'rgba(15, 185, 110, 0.1)',
              color: themeColors.green,
            }}
          >
            <Calendar size={10} strokeWidth={2.5} />
            Scheduled
          </span>
          {getStatusBadge(wallet.status)}
        </div>

        <div
          className="mb-3 overflow-hidden rounded-[18px] border p-5"
          style={{
            background: isDark
              ? 'linear-gradient(135deg, rgba(15, 185, 110, 0.22) 0%, rgba(15, 185, 110, 0.05) 100%)'
              : 'linear-gradient(135deg, rgba(15, 185, 110, 0.12) 0%, rgba(15, 185, 110, 0.02) 100%)',
            borderColor: isDark
              ? 'rgba(15, 185, 110, 0.35)'
              : 'rgba(15, 185, 110, 0.22)',
          }}
        >
          <div className="flex items-center gap-2">
            <Unlock
              size={14}
              strokeWidth={2.4}
              style={{ color: themeColors.green }}
            />
            <p
              className="text-[11px] font-bold uppercase tracking-wider"
              style={{ color: themeColors.green }}
            >
              {destinationMeta.heroLabel}
            </p>
          </div>

          <p
            className="mt-2 text-[38px] font-bold leading-none"
            style={{
              color: themeColors.charcoal,
              fontFamily:
                "'Inter', 'SF Pro Display', -apple-system, BlinkMacSystemFont, sans-serif",
              letterSpacing: '-0.03em',
            }}
          >
            {formatCurrency(heroDisplayAmount)}
          </p>

          <p
            className="mt-2 text-[12px] leading-[1.5]"
            style={{ color: themeColors.mid }}
          >
            {destinationMeta.heroNote}
          </p>

          {canWithdraw && payoutDestination === 'wallet' && (
            <button
              type="button"
              onClick={handleWithdraw}
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-[12px] px-4 py-3 text-[14px] font-semibold transition-all hover:opacity-90 active:scale-[0.98]"
              style={{
                backgroundColor: themeColors.green,
                color: '#FFFFFF',
              }}
            >
              <ArrowDownToLine size={16} strokeWidth={2.2} />
              Withdraws
            </button>
          )}
        </div>

        <div className="mb-4 grid grid-cols-2 gap-2">
          <div
            className="rounded-[14px] border p-3"
            style={{
              backgroundColor: themeColors.card,
              borderColor: themeColors.border,
            }}
          >
            <div className="flex items-center gap-1.5">
              <Lock
                size={11}
                strokeWidth={2.4}
                style={{ color: themeColors.mid }}
              />
              <p
                className="text-[9px] font-bold uppercase tracking-wider"
                style={{ color: themeColors.mid }}
              >
                Still locked
              </p>
            </div>
            <p
              className="mt-1.5 text-[15px] font-bold leading-tight"
              style={{
                color: themeColors.charcoal,
                fontFamily:
                  "'Inter', 'SF Pro Display', -apple-system, BlinkMacSystemFont, sans-serif",
              }}
            >
              {formatCurrency(stillLocked)}
            </p>
            <p
              className="mt-1 text-[10px] leading-tight"
              style={{ color: themeColors.mid }}
            >
              Not yet released
            </p>
          </div>

          <div
            className="rounded-[14px] border p-3"
            style={{
              backgroundColor: themeColors.card,
              borderColor: themeColors.border,
            }}
          >
            <div className="flex items-center gap-1.5">
              <CheckCircle
                size={11}
                strokeWidth={2.4}
                style={{ color: themeColors.green }}
              />
              <p
                className="text-[9px] font-bold uppercase tracking-wider"
                style={{ color: themeColors.green }}
              >
                Released
              </p>
            </div>
            <p
              className="mt-1.5 text-[15px] font-bold leading-tight"
              style={{
                color: themeColors.charcoal,
                fontFamily:
                  "'Inter', 'SF Pro Display', -apple-system, BlinkMacSystemFont, sans-serif",
              }}
            >
              {formatCurrency(releasedSoFar)}
            </p>
            <p
              className="mt-1 text-[10px] leading-tight"
              style={{ color: themeColors.mid }}
            >
              Total so far
            </p>
          </div>
        </div>

        <div
          className="mb-4 rounded-[14px] border p-4"
          style={{
            backgroundColor: themeColors.card,
            borderColor: themeColors.border,
          }}
        >
          {(() => {
            const status = (wallet.status ?? '').toLowerCase()

            if (status === 'completed') {
              return (
                <>
                  <div className="flex items-center gap-2">
                    <CheckCircle
                      size={14}
                      strokeWidth={2.4}
                      style={{ color: '#3B82F6' }}
                    />
                    <p
                      className="text-[10px] font-bold uppercase tracking-wider"
                      style={{ color: '#3B82F6' }}
                    >
                      Completed
                    </p>
                  </div>
                  <p
                    className="mt-2 text-[16px] font-bold"
                    style={{
                      color: themeColors.charcoal,
                      fontFamily:
                        "'Inter', 'SF Pro Display', -apple-system, BlinkMacSystemFont, sans-serif",
                    }}
                  >
                    {formatCurrency(releasedSoFar)}{' '}
                    <span
                      className="text-[13px] font-medium"
                      style={{ color: themeColors.mid }}
                    >
                      of {formatCurrency(targetAmount)}
                    </span>
                  </p>
                  <div
                    className="mt-3 h-1.5 w-full overflow-hidden rounded-full"
                    style={{ backgroundColor: themeColors.border }}
                  >
                    <div
                      className="h-full rounded-full"
                      style={{ backgroundColor: '#3B82F6', width: '100%' }}
                    />
                  </div>
                  <p
                    className="mt-3 text-[11px] leading-[1.5]"
                    style={{ color: themeColors.mid }}
                  >
                    This wallet finished its schedule. All{' '}
                    <strong style={{ color: themeColors.charcoal }}>
                      {formatCurrency(targetAmount)}
                    </strong>{' '}
                    were released.
                  </p>
                </>
              )
            }

            if (status === 'broken') {
              return (
                <>
                  <div className="flex items-center gap-2">
                    <AlertTriangle
                      size={14}
                      strokeWidth={2.4}
                      style={{ color: '#EF4444' }}
                    />
                    <p
                      className="text-[10px] font-bold uppercase tracking-wider"
                      style={{ color: '#EF4444' }}
                    >
                      Broken
                    </p>
                  </div>
                  <p
                    className="mt-2 text-[16px] font-bold"
                    style={{
                      color: themeColors.charcoal,
                      fontFamily:
                        "'Inter', 'SF Pro Display', -apple-system, BlinkMacSystemFont, sans-serif",
                    }}
                  >
                    {formatCurrency(releasedSoFar)}{' '}
                    <span
                      className="text-[13px] font-medium"
                      style={{ color: themeColors.mid }}
                    >
                      of {formatCurrency(targetAmount)}
                    </span>
                  </p>
                  <div
                    className="mt-3 h-1.5 w-full overflow-hidden rounded-full"
                    style={{ backgroundColor: themeColors.border }}
                  >
                    <div
                      className="h-full rounded-full"
                      style={{
                        backgroundColor: '#EF4444',
                        width: `${Math.min(wallet.progressPercentage, 100)}%`,
                      }}
                    />
                  </div>
                  <p
                    className="mt-3 text-[11px] leading-[1.5]"
                    style={{ color: themeColors.mid }}
                  >
                    You broke this wallet before it finished. The remaining
                    funds were returned to your main balance.
                  </p>
                </>
              )
            }

            if (status === 'closed') {
              return (
                <>
                  <div className="flex items-center gap-2">
                    <XCircle
                      size={14}
                      strokeWidth={2.4}
                      style={{ color: '#9CA3AF' }}
                    />
                    <p
                      className="text-[10px] font-bold uppercase tracking-wider"
                      style={{ color: '#9CA3AF' }}
                    >
                      Closed
                    </p>
                  </div>
                  <p
                    className="mt-2 text-[16px] font-bold"
                    style={{
                      color: themeColors.charcoal,
                      fontFamily:
                        "'Inter', 'SF Pro Display', -apple-system, BlinkMacSystemFont, sans-serif",
                    }}
                  >
                    {formatCurrency(releasedSoFar)}{' '}
                    <span
                      className="text-[13px] font-medium"
                      style={{ color: themeColors.mid }}
                    >
                      of {formatCurrency(targetAmount)}
                    </span>
                  </p>
                  <div
                    className="mt-3 h-1.5 w-full overflow-hidden rounded-full"
                    style={{ backgroundColor: themeColors.border }}
                  >
                    <div
                      className="h-full rounded-full"
                      style={{
                        backgroundColor: '#9CA3AF',
                        width: `${Math.min(wallet.progressPercentage, 100)}%`,
                      }}
                    />
                  </div>
                  <p
                    className="mt-3 text-[11px] leading-[1.5]"
                    style={{ color: themeColors.mid }}
                  >
                    This wallet was closed. No further releases will happen.
                  </p>
                </>
              )
            }

            if (status === 'paused') {
              return (
                <>
                  <div className="flex items-center gap-2">
                    <Pause
                      size={14}
                      strokeWidth={2.4}
                      style={{ color: '#F59E0B' }}
                    />
                    <p
                      className="text-[10px] font-bold uppercase tracking-wider"
                      style={{ color: '#F59E0B' }}
                    >
                      Paused
                    </p>
                  </div>
                  <div className="mt-2 flex items-center justify-between">
                    <p
                      className="text-[16px] font-bold"
                      style={{
                        color: themeColors.charcoal,
                        fontFamily:
                          "'Inter', 'SF Pro Display', -apple-system, BlinkMacSystemFont, sans-serif",
                      }}
                    >
                      {formatCurrency(resetAmount)}{' '}
                      <span
                        className="text-[13px] font-medium"
                        style={{ color: themeColors.mid }}
                      >
                        of {formatCurrency(targetAmount)}
                      </span>
                    </p>
                    <p
                      className="text-[20px] font-bold"
                      style={{
                        color: '#F59E0B',
                        fontFamily:
                          "'Inter', 'SF Pro Display', -apple-system, BlinkMacSystemFont, sans-serif",
                      }}
                    >
                      {Math.round(wallet.progressPercentage)}%
                    </p>
                  </div>
                  <div
                    className="mt-3 h-1.5 w-full overflow-hidden rounded-full"
                    style={{ backgroundColor: themeColors.border }}
                  >
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        backgroundColor: '#F59E0B',
                        width: `${Math.min(wallet.progressPercentage, 100)}%`,
                      }}
                    />
                  </div>
                  <p
                    className="mt-3 text-[11px] leading-[1.5]"
                    style={{ color: themeColors.mid }}
                  >
                    This wallet is paused. No new releases will happen until
                    it's resumed.
                  </p>
                </>
              )
            }

            return (
              <>
                <div className="flex items-center justify-between">
                  <div>
                    <p
                      className="text-[10px] font-bold uppercase tracking-wider"
                      style={{ color: themeColors.mid }}
                    >
                      Progress to target
                    </p>
                    <p
                      className="mt-0.5 text-[16px] font-bold"
                      style={{
                        color: themeColors.charcoal,
                        fontFamily:
                          "'Inter', 'SF Pro Display', -apple-system, BlinkMacSystemFont, sans-serif",
                      }}
                    >
                      {formatCurrency(resetAmount)}{' '}
                      <span
                        className="text-[13px] font-medium"
                        style={{ color: themeColors.mid }}
                      >
                        of {formatCurrency(targetAmount)}
                      </span>
                    </p>
                  </div>
                  <p
                    className="text-[20px] font-bold"
                    style={{
                      color: themeColors.green,
                      fontFamily:
                        "'Inter', 'SF Pro Display', -apple-system, BlinkMacSystemFont, sans-serif",
                    }}
                  >
                    {Math.round(wallet.progressPercentage)}%
                  </p>
                </div>

                <div
                  className="mt-3 h-1.5 w-full overflow-hidden rounded-full"
                  style={{ backgroundColor: themeColors.border }}
                >
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{
                      backgroundColor: themeColors.green,
                      width: `${Math.min(wallet.progressPercentage, 100)}%`,
                    }}
                  />
                </div>

                <div className="mt-3 flex items-center justify-between text-[11px]">
                  <span style={{ color: themeColors.mid }}>Release amount</span>
                  <span className="font-bold" style={{ color: '#F59E0B' }}>
                    {formatCurrency(wallet.releaseAmount)} per release
                  </span>
                </div>
              </>
            )
          })()}
        </div>

        <div
          className="mb-4 overflow-hidden rounded-[14px] border"
          style={{
            backgroundColor: isDark
              ? `${destinationMeta.color}14`
              : `${destinationMeta.color}0A`,
            borderColor: isDark
              ? `${destinationMeta.color}40`
              : `${destinationMeta.color}30`,
          }}
        >
          <div className="flex items-start gap-3 p-3">
            <div
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full"
              style={{
                backgroundColor: `${destinationMeta.color}22`,
                color: destinationMeta.color,
              }}
            >
              <DestinationIcon size={16} strokeWidth={2.2} />
            </div>
            <div className="flex-1">
              <p
                className="text-[10px] font-semibold uppercase tracking-wider"
                style={{ color: themeColors.mid }}
              >
                What this wallet does
              </p>
              <p
                className="mt-0.5 text-[13px] font-semibold"
                style={{ color: themeColors.charcoal }}
              >
                {destinationMeta.label}
              </p>
              <p
                className="mt-0.5 text-[11px] leading-[1.5]"
                style={{ color: themeColors.mid }}
              >
                {destinationMeta.description}
              </p>

              {payoutDestination === 'utilities' && wallet.utilitySummary && (
                <p
                  className="mt-1.5 text-[12px] font-semibold"
                  style={{ color: destinationMeta.color }}
                >
                  {wallet.utilitySummary}
                </p>
              )}
            </div>
          </div>

          <div
            className="flex items-start gap-2 px-3 py-2.5"
            style={{
              backgroundColor: balanceNoteStyle.bg,
              borderTop: `1px solid ${balanceNoteStyle.border}`,
            }}
          >
            <Info
              size={12}
              strokeWidth={2.4}
              style={{
                color: balanceNoteStyle.color,
                marginTop: 2,
                flexShrink: 0,
              }}
            />
            <p
              className="text-[11px] leading-[1.55]"
              style={{ color: balanceNoteStyle.color }}
            >
              {destinationMeta.balanceNote}
            </p>
          </div>
        </div>

        {!canRestart && (
          <div className="mb-4 grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={handleSettings}
              disabled={terminal}
              className="flex flex-col items-center justify-center gap-1 rounded-[14px] border px-3 py-3 text-[12px] font-semibold transition-all duration-200 hover:opacity-80 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40"
              style={{
                backgroundColor: themeColors.card,
                borderColor: themeColors.border,
                color: themeColors.charcoal,
              }}
            >
              <Settings size={18} strokeWidth={2} />
              Edit
            </button>

            <button
              type="button"
              onClick={handleBreakWallet}
              disabled={terminal}
              className="flex flex-col items-center justify-center gap-1 rounded-[14px] border px-3 py-3 text-[12px] font-semibold transition-all duration-200 hover:opacity-80 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40"
              style={{
                backgroundColor: themeColors.card,
                borderColor: themeColors.border,
                color: themeColors.warning,
              }}
            >
              <AlertTriangle size={18} strokeWidth={2} />
              Break Wallet
            </button>
          </div>
        )}

        {canRestart && (
          <div className="mb-4">
            <button
              type="button"
              onClick={handleRestartClick}
              disabled={isRestarting}
              className="flex w-full items-center justify-center gap-2 rounded-[14px] border px-3 py-3.5 text-[13px] font-semibold transition-all duration-200 hover:opacity-80 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
              style={{
                backgroundColor: themeColors.card,
                borderColor: themeColors.green,
                color: themeColors.green,
              }}
            >
              <RotateCcw size={18} strokeWidth={2} />
              {isRestarting ? 'Restarting…' : 'Restart Wallet'}
            </button>
          </div>
        )}

        {terminal && (
          <p
            className="mb-4 -mt-2 text-center text-[11px]"
            style={{ color: themeColors.mid }}
          >
            {wallet.status.toLowerCase() === 'broken'
              ? 'This wallet was broken. Its funds have been returned.'
              : wallet.status.toLowerCase() === 'closed'
              ? 'This wallet has been closed. Settings and schedule changes are disabled.'
              : 'This wallet has completed its schedule. All funds have been released.'}
          </p>
        )}

        {(() => {
          const automationStatus = (wallet.automationStatus ?? '').toLowerCase()
          const isActive = wallet.hasAutomation && automationStatus === 'active'
          const isPaused = wallet.hasAutomation && automationStatus === 'paused'
          const isOn = isActive || isPaused

          const accentColor = isActive
            ? themeColors.green
            : isPaused
            ? '#F59E0B'
            : themeColors.green

          return (
            <button
              type="button"
              onClick={handleAutomation}
              className="mb-4 flex w-full items-center gap-3 rounded-[14px] border p-3.5 text-left transition-all duration-200 hover:opacity-90 active:scale-[0.99]"
              style={{
                backgroundColor: isOn
                  ? isDark
                    ? `${accentColor}1A`
                    : `${accentColor}0D`
                  : themeColors.card,
                borderColor: isOn ? accentColor : themeColors.border,
              }}
            >
              <div
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full"
                style={{
                  backgroundColor: isOn
                    ? accentColor
                    : isDark
                    ? 'rgba(15, 185, 110, 0.15)'
                    : 'rgba(15, 185, 110, 0.08)',
                  color: isOn ? '#FFFFFF' : themeColors.green,
                }}
              >
                {isOn ? (
                  isActive ? (
                    <CheckCircle size={18} strokeWidth={2.2} />
                  ) : (
                    <Pause size={18} strokeWidth={2.2} />
                  )
                ) : (
                  <Zap size={18} strokeWidth={2.2} />
                )}
              </div>

              <div className="flex-1">
                <div className="flex items-center gap-2">
                  <p
                    className="text-[14px] font-semibold"
                    style={{ color: themeColors.charcoal }}
                  >
                    {isActive
                      ? 'Automation is on'
                      : isPaused
                      ? 'Automation is paused'
                      : 'Set up automation'}
                  </p>

                  {isOn && (
                    <span
                      className="rounded-full px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide"
                      style={{
                        backgroundColor: isDark
                          ? `${accentColor}33`
                          : `${accentColor}1A`,
                        color: accentColor,
                      }}
                    >
                      {isActive ? 'Active' : 'Paused'}
                    </span>
                  )}
                </div>

                <p
                  className="mt-0.5 text-[11px] leading-[1.5]"
                  style={{ color: themeColors.mid }}
                >
                  {isActive
                    ? 'Tap to manage, pause, or edit your refill settings'
                    : isPaused
                    ? 'Tap to resume or edit your refill settings'
                    : 'Review and set refill rules for this wallet'}
                </p>
              </div>

              <ArrowUpRight
                size={16}
                style={{ color: themeColors.mid, flexShrink: 0 }}
              />
            </button>
          )
        })()}

        <div
          className="mt-4 flex border-b"
          style={{ borderColor: themeColors.border }}
        >
          {visibleTabs.map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setActiveTab(tab)}
              className="relative flex-1 py-3 text-center text-[13px] font-semibold capitalize transition-all duration-200"
              style={{
                color: activeTab === tab ? themeColors.green : themeColors.mid,
                borderBottom:
                  activeTab === tab
                    ? `2px solid ${themeColors.green}`
                    : 'none',
              }}
            >
              <span className="inline-flex items-center justify-center">
                {tab === 'bank' ? 'Bank' : tab}
                {activeTab === tab && <TabTourButton />}
              </span>
            </button>
          ))}
        </div>

        <div className="mt-4">
          {activeTab === 'overview' && (
            <div className="space-y-4">
              {wallet.description && (
                <div
                  className="rounded-[12px] border p-3"
                  style={{
                    backgroundColor: themeColors.card,
                    borderColor: themeColors.border,
                  }}
                >
                  <div className="mb-1 flex items-center gap-2">
                    <FileText size={12} style={{ color: themeColors.mid }} />
                    <p
                      className="text-[10px] font-semibold uppercase tracking-wider"
                      style={{ color: themeColors.mid }}
                    >
                      Description
                    </p>
                  </div>
                  <p
                    className="text-[13px]"
                    style={{ color: themeColors.charcoal }}
                  >
                    {wallet.description}
                  </p>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div
                  className="rounded-[12px] border p-3"
                  style={{
                    backgroundColor: themeColors.card,
                    borderColor: themeColors.border,
                  }}
                >
                  <div className="mb-1 flex items-center gap-2">
                    <Tag size={12} style={{ color: themeColors.mid }} />
                    <p
                      className="text-[10px] font-semibold uppercase tracking-wider"
                      style={{ color: themeColors.mid }}
                    >
                      Category
                    </p>
                  </div>
                  <p
                    className="text-[14px] font-semibold"
                    style={{ color: themeColors.charcoal }}
                  >
                    {wallet.categoryName || '—'}
                  </p>
                </div>

                <div
                  className="rounded-[12px] border p-3"
                  style={{
                    backgroundColor: themeColors.card,
                    borderColor: themeColors.border,
                  }}
                >
                  <div className="mb-1 flex items-center gap-2">
                    <Repeat size={12} style={{ color: themeColors.mid }} />
                    <p
                      className="text-[10px] font-semibold uppercase tracking-wider"
                      style={{ color: themeColors.mid }}
                    >
                      Frequency
                    </p>
                  </div>
                  <p
                    className="text-[14px] font-semibold capitalize"
                    style={{ color: themeColors.charcoal }}
                  >
                    {wallet.frequency || '—'}
                  </p>
                </div>
              </div>

              <div
                className="rounded-[12px] border p-3"
                style={{
                  backgroundColor: themeColors.card,
                  borderColor: themeColors.border,
                }}
              >
                <div className="flex items-center justify-between">
                  <div>
                    <p
                      className="text-[11px]"
                      style={{ color: themeColors.mid }}
                    >
                      Schedule
                    </p>
                    <p
                      className="text-[14px] font-semibold"
                      style={{ color: themeColors.charcoal }}
                    >
                      {wallet.scheduleDescription || '—'}
                    </p>
                  </div>
                  <div className="text-right">
                    <p
                      className="text-[11px]"
                      style={{ color: themeColors.mid }}
                    >
                      Next release
                    </p>
                    <p
                      className="text-[14px] font-semibold"
                      style={{ color: themeColors.charcoal }}
                    >
                      {wallet.nextReleaseDisplay ||
                        formatDate(wallet.nextReleaseDate)}
                    </p>
                  </div>
                </div>
              </div>

              <div
                className="rounded-[12px] border p-3"
                style={{
                  backgroundColor: themeColors.card,
                  borderColor: themeColors.border,
                }}
              >
                <div className="flex items-center justify-between">
                  <div>
                    <p
                      className="text-[11px]"
                      style={{ color: themeColors.mid }}
                    >
                      Last release
                    </p>
                    <p
                      className="text-[14px] font-semibold"
                      style={{ color: themeColors.charcoal }}
                    >
                      {wallet.lastReleaseDisplay ||
                        formatDate(wallet.lastReleaseDate)}
                    </p>
                  </div>
                  <Timer size={20} style={{ color: themeColors.mid }} />
                </div>
              </div>

              <div
                className="rounded-[12px] border p-3"
                style={{
                  backgroundColor: themeColors.card,
                  borderColor: themeColors.border,
                }}
              >
                <p
                  className="mb-3 text-[13px] font-semibold"
                  style={{ color: themeColors.charcoal }}
                >
                  Release summary
                </p>

                <div className="grid grid-cols-4 gap-2">
                  <div className="text-center">
                    <p
                      className="text-[10px]"
                      style={{ color: themeColors.mid }}
                    >
                      Total
                    </p>
                    <p
                      className="text-[15px] font-bold"
                      style={{ color: themeColors.charcoal }}
                    >
                      {wallet.releaseSummary?.totalReleases ?? 0}
                    </p>
                  </div>
                  <div className="text-center">
                    <p
                      className="text-[10px]"
                      style={{ color: themeColors.mid }}
                    >
                      Released
                    </p>
                    <p
                      className="text-[15px] font-bold"
                      style={{ color: themeColors.green }}
                    >
                      {wallet.releaseSummary?.releasedCount ?? 0}
                    </p>
                  </div>
                  <div className="text-center">
                    <p
                      className="text-[10px]"
                      style={{ color: themeColors.mid }}
                    >
                      Scheduled
                    </p>
                    <p
                      className="text-[15px] font-bold"
                      style={{ color: '#60A5FA' }}
                    >
                      {wallet.releaseSummary?.scheduledCount ?? 0}
                    </p>
                  </div>
                  <div className="text-center">
                    <p
                      className="text-[10px]"
                      style={{ color: themeColors.mid }}
                    >
                      Failed
                    </p>
                    <p
                      className="text-[15px] font-bold"
                      style={{ color: '#EF4444' }}
                    >
                      {wallet.releaseSummary?.failedCount ?? 0}
                    </p>
                  </div>
                </div>

                <div
                  className="mt-4 space-y-2 border-t pt-3"
                  style={{ borderColor: themeColors.border }}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className="text-[12px]"
                      style={{ color: themeColors.mid }}
                    >
                      Total released so far
                    </span>
                    <span
                      className="text-[13px] font-semibold"
                      style={{ color: themeColors.green }}
                    >
                      {formatCurrency(
                        wallet.releaseSummary?.totalReleasedAmount ?? 0
                      )}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span
                      className="text-[12px]"
                      style={{ color: themeColors.mid }}
                    >
                      Average per release
                    </span>
                    <span
                      className="text-[13px] font-semibold"
                      style={{ color: themeColors.charcoal }}
                    >
                      {formatCurrency(
                        wallet.releaseSummary?.averageReleaseAmount ?? 0
                      )}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span
                      className="text-[12px]"
                      style={{ color: themeColors.mid }}
                    >
                      Remaining amount
                    </span>
                    <span
                      className="text-[13px] font-semibold"
                      style={{ color: themeColors.charcoal }}
                    >
                      {formatCurrency(
                        wallet.releaseSummary?.remainingAmount ?? 0
                      )}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span
                      className="text-[12px]"
                      style={{ color: themeColors.mid }}
                    >
                      Upcoming releases
                    </span>
                    <span
                      className="text-[13px] font-semibold"
                      style={{ color: themeColors.charcoal }}
                    >
                      {wallet.releaseSummary?.upcomingReleases ?? 0}
                    </span>
                  </div>
                </div>
              </div>

              <div
                className="rounded-[12px] border p-3"
                style={{
                  backgroundColor: themeColors.card,
                  borderColor: themeColors.border,
                }}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <ArrowDownToLine
                      size={12}
                      style={{ color: themeColors.mid }}
                    />
                    <p
                      className="text-[10px] font-semibold uppercase tracking-wider"
                      style={{ color: themeColors.mid }}
                    >
                      {payoutDestination === 'bank'
                        ? 'Total withdrawn to bank'
                        : payoutDestination === 'wallet'
                        ? 'Total withdrawn from wallet balance'
                        : payoutDestination === 'main'
                        ? 'Total withdrawn to PennieWait main balance'
                        : 'Total spent on utilities'}
                    </p>
                  </div>
                  <p
                    className="text-[14px] font-bold"
                    style={{
                      color: themeColors.charcoal,
                      fontFamily:
                        "'Inter', 'SF Pro Display', -apple-system, BlinkMacSystemFont, sans-serif",
                    }}
                  >
                    {formatCurrency(wallet.totalWithdrawnAmount)}
                  </p>
                </div>
              </div>

              <div
                className="rounded-[12px] border p-3"
                style={{
                  backgroundColor: themeColors.card,
                  borderColor: themeColors.border,
                }}
              >
                <p
                  className="mb-3 text-[13px] font-semibold"
                  style={{ color: themeColors.charcoal }}
                >
                  Timeline
                </p>
                <div className="space-y-3">
                  <div className="flex items-start gap-3">
                    <div
                      className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full"
                      style={{
                        backgroundColor: isDark
                          ? 'rgba(15, 185, 110, 0.15)'
                          : 'rgba(15, 185, 110, 0.08)',
                        color: themeColors.green,
                      }}
                    >
                      <Calendar size={12} />
                    </div>
                    <div className="flex-1">
                      <p
                        className="text-[11px]"
                        style={{ color: themeColors.mid }}
                      >
                        Start date
                      </p>
                      <p
                        className="text-[13px] font-semibold"
                        style={{ color: themeColors.charcoal }}
                      >
                        {formatDateTime(wallet.startDate)}
                      </p>
                    </div>
                  </div>

                  {wallet.endDate && (
                    <div className="flex items-start gap-3">
                      <div
                        className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full"
                        style={{
                          backgroundColor: isDark
                            ? 'rgba(96, 165, 250, 0.15)'
                            : 'rgba(96, 165, 250, 0.08)',
                          color: '#60A5FA',
                        }}
                      >
                        <CheckCircle size={12} />
                      </div>
                      <div className="flex-1">
                        <p
                          className="text-[11px]"
                          style={{ color: themeColors.mid }}
                        >
                          End date
                        </p>
                        <p
                          className="text-[13px] font-semibold"
                          style={{ color: themeColors.charcoal }}
                        >
                          {formatDateTime(wallet.endDate)}
                        </p>
                      </div>
                    </div>
                  )}

                  <div className="flex items-start gap-3">
                    <div
                      className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full"
                      style={{
                        backgroundColor: isDark
                          ? 'rgba(156, 163, 175, 0.15)'
                          : 'rgba(156, 163, 175, 0.08)',
                        color: '#9CA3AF',
                      }}
                    >
                      <Clock size={12} />
                    </div>
                    <div className="flex-1">
                      <p
                        className="text-[11px]"
                        style={{ color: themeColors.mid }}
                      >
                        Projected end date
                      </p>
                      <p
                        className="text-[13px] font-semibold"
                        style={{ color: themeColors.charcoal }}
                      >
                        {wallet.projectedEndDateDisplay ||
                          formatDateTime(wallet.projectedEndDate)}
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              <div
                className="rounded-[12px] border p-3"
                style={{
                  backgroundColor: themeColors.card,
                  borderColor: themeColors.border,
                }}
              >
                <div className="flex items-center justify-between">
                  <div>
                    <p
                      className="text-[10px] uppercase tracking-wider"
                      style={{ color: themeColors.mid }}
                    >
                      Created
                    </p>
                    <p
                      className="text-[12px] font-medium"
                      style={{ color: themeColors.charcoal }}
                    >
                      {formatDateTime(wallet.createdAt)}
                    </p>
                  </div>
                  <div className="text-right">
                    <p
                      className="text-[10px] uppercase tracking-wider"
                      style={{ color: themeColors.mid }}
                    >
                      Last updated
                    </p>
                    <p
                      className="text-[12px] font-medium"
                      style={{ color: themeColors.charcoal }}
                    >
                      {formatDateTime(wallet.updatedAt)}
                    </p>
                  </div>
                </div>
              </div>

              {wallet.restartCount > 0 && (
                <div
                  className="rounded-[12px] border p-3"
                  style={{
                    backgroundColor: themeColors.card,
                    borderColor: themeColors.border,
                  }}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <RotateCcw
                        size={12}
                        style={{ color: themeColors.mid }}
                      />
                      <p
                        className="text-[10px] uppercase tracking-wider"
                        style={{ color: themeColors.mid }}
                      >
                        Restarts
                      </p>
                    </div>
                    <p
                      className="text-[12px] font-semibold"
                      style={{ color: themeColors.charcoal }}
                    >
                      {wallet.restartCount}{' '}
                      {wallet.restartCount === 1 ? 'time' : 'times'}
                    </p>
                  </div>
                </div>
              )}

              <div
                className="rounded-[12px] border p-3"
                style={{
                  backgroundColor: themeColors.card,
                  borderColor: themeColors.border,
                }}
              >
                <p
                  className="mb-3 text-[13px] font-semibold"
                  style={{ color: themeColors.charcoal }}
                >
                  Upcoming releases
                </p>
                {wallet.schedulePreview && wallet.schedulePreview.length > 0 ? (
                  <div className="space-y-3">
                    {wallet.schedulePreview.slice(0, 5).map((release) => (
                      <div
                        key={release.scheduledReleaseId}
                        className="flex items-center justify-between"
                      >
                        <div>
                          <p
                            className="text-[13px] font-medium"
                            style={{ color: themeColors.charcoal }}
                          >
                            {formatCurrency(release.amount)}
                          </p>
                          <p
                            className="text-[11px]"
                            style={{ color: themeColors.mid }}
                          >
                            {release.scheduledForDisplay ||
                              formatDateTime(release.scheduledFor)}
                          </p>
                          {release.isReleased && release.releasedAt && (
                            <p
                              className="mt-0.5 text-[10px]"
                              style={{ color: themeColors.green }}
                            >
                              Released{' '}
                              {release.releasedAtDisplay ||
                                formatDateTime(release.releasedAt)}
                            </p>
                          )}
                        </div>
                        {getStatusBadge(release.status)}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-[12px]" style={{ color: themeColors.mid }}>
                    No upcoming releases
                  </p>
                )}
              </div>
            </div>
          )}

          {activeTab === 'activities' && (
            <div className="space-y-4">
              <div
                className="flex items-center gap-1 rounded-[12px] border p-1"
                style={{ borderColor: themeColors.border }}
              >
                <button
                  type="button"
                  onClick={() => setActivitiesView('transactions')}
                  className="flex flex-1 items-center justify-center gap-2 rounded-[10px] px-3 py-2 text-[13px] font-medium transition-all"
                  style={{
                    backgroundColor:
                      activitiesView === 'transactions'
                        ? themeColors.green
                        : 'transparent',
                    color:
                      activitiesView === 'transactions'
                        ? '#FFFFFF'
                        : themeColors.mid,
                  }}
                >
                  <List size={14} />
                  Transactions
                </button>
                <button
                  type="button"
                  onClick={() => setActivitiesView('payouts')}
                  className="flex flex-1 items-center justify-center gap-2 rounded-[10px] px-3 py-2 text-[13px] font-medium transition-all"
                  style={{
                    backgroundColor:
                      activitiesView === 'payouts'
                        ? themeColors.green
                        : 'transparent',
                    color:
                      activitiesView === 'payouts'
                        ? '#FFFFFF'
                        : themeColors.mid,
                  }}
                >
                  <Banknote size={14} />
                  Payouts
                </button>
              </div>

              {activitiesView === 'transactions' && (
                <>
                  {isLoadingActivities && !activitiesLoaded ? (
                    renderTabLoader('Loading transactions...')
                  ) : activities.length > 0 ? (
                    <>
                      {activities.map((group) => (
                        <div key={group.date}>
                          <p
                            className="mb-2 text-[13px] font-semibold"
                            style={{ color: themeColors.mid }}
                          >
                            {formatDate(group.date)}
                          </p>
                          <div className="space-y-2">
                            {group.activities.map((activity) => (
                              <div
                                key={activity.id}
                                className="flex items-center justify-between rounded-[12px] border p-3"
                                style={{
                                  backgroundColor: themeColors.card,
                                  borderColor: themeColors.border,
                                }}
                              >
                                <div className="flex items-center gap-3">
                                  <div
                                    className="flex h-9 w-9 items-center justify-center rounded-full"
                                    style={{
                                      backgroundColor: activity.isCredit
                                        ? 'rgba(15, 151, 61, 0.1)'
                                        : 'rgba(239, 68, 68, 0.1)',
                                      color: activity.isCredit
                                        ? themeColors.green
                                        : '#EF4444',
                                    }}
                                  >
                                    {activity.isCredit ? (
                                      <ArrowDownRight
                                        size={16}
                                        strokeWidth={2}
                                      />
                                    ) : (
                                      <ArrowUpRight
                                        size={16}
                                        strokeWidth={2}
                                      />
                                    )}
                                  </div>
                                  <div>
                                    <p
                                      className="text-[14px] font-medium"
                                      style={{ color: themeColors.charcoal }}
                                    >
                                      {activity.title}
                                    </p>
                                    <p
                                      className="text-[11px]"
                                      style={{ color: themeColors.mid }}
                                    >
                                      {activity.subtitle}
                                    </p>
                                  </div>
                                </div>
                                <p
                                  className="text-[15px] font-bold"
                                  style={{
                                    color: activity.isCredit
                                      ? themeColors.green
                                      : '#EF4444',
                                    fontFamily:
                                      "'Inter', 'SF Pro Display', -apple-system, BlinkMacSystemFont, sans-serif",
                                  }}
                                >
                                  {activity.isCredit ? '+' : '-'}
                                  {formatCurrency(activity.amount)}
                                </p>
                              </div>
                            ))}
                          </div>
                        </div>
                      ))}

                      {activitiesPage < activitiesTotalPages && (
                        <button
                          type="button"
                          onClick={handleLoadMoreActivities}
                          disabled={isLoadingMoreActivities}
                          className="flex w-full items-center justify-center gap-2 rounded-[10px] border py-2.5 text-[12px] font-semibold transition-all hover:opacity-80 disabled:opacity-60"
                          style={{
                            borderColor: themeColors.border,
                            color: themeColors.charcoal,
                          }}
                        >
                          {isLoadingMoreActivities ? (
                            <Loader2 size={14} className="animate-spin" />
                          ) : (
                            'Load more'
                          )}
                        </button>
                      )}
                    </>
                  ) : (
                    <div
                      className="flex flex-col items-center justify-center py-12 text-center"
                      style={{ color: themeColors.mid }}
                    >
                      <Wallet size={32} strokeWidth={1.5} />
                      <p className="mt-3 text-[14px] font-medium">
                        No transactions yet
                      </p>
                    </div>
                  )}
                </>
              )}

              {activitiesView === 'payouts' && (
                <>
                  {isLoadingPayouts && !payoutsLoaded ? (
                    renderTabLoader('Loading payouts...')
                  ) : payouts.length > 0 ? (
                    <>
                      {payouts.map((group) => (
                        <div key={group.date}>
                          <p
                            className="mb-2 text-[13px] font-semibold"
                            style={{ color: themeColors.mid }}
                          >
                            {formatDate(group.date)}
                          </p>
                          <div className="space-y-2">
                            {group.activities.map((activity) => (
                              <div
                                key={activity.id}
                                className="flex items-center justify-between rounded-[12px] border p-3"
                                style={{
                                  backgroundColor: themeColors.card,
                                  borderColor: themeColors.border,
                                }}
                              >
                                <div className="flex items-center gap-3">
                                  <div
                                    className="flex h-9 w-9 items-center justify-center rounded-full"
                                    style={{
                                      backgroundColor: activity.isCredit
                                        ? 'rgba(15, 151, 61, 0.1)'
                                        : 'rgba(239, 68, 68, 0.1)',
                                      color: activity.isCredit
                                        ? themeColors.green
                                        : '#EF4444',
                                    }}
                                  >
                                    {activity.isCredit ? (
                                      <ArrowDownRight
                                        size={16}
                                        strokeWidth={2}
                                      />
                                    ) : (
                                      <ArrowUpRight
                                        size={16}
                                        strokeWidth={2}
                                      />
                                    )}
                                  </div>
                                  <div>
                                    <div className="flex items-center gap-2">
                                      <p
                                        className="text-[14px] font-medium"
                                        style={{ color: themeColors.charcoal }}
                                      >
                                        {activity.title}
                                      </p>
                                      {activity.type && (
                                        <span
                                          className="rounded-full px-2 py-0.5 text-[9px] font-semibold uppercase tracking-wide"
                                          style={{
                                            backgroundColor:
                                              getStatusColor(activity.type) +
                                              '20',
                                            color: getStatusColor(activity.type),
                                          }}
                                        >
                                          {activity.type}
                                        </span>
                                      )}
                                    </div>
                                    <p
                                      className="text-[11px]"
                                      style={{ color: themeColors.mid }}
                                    >
                                      {activity.subtitle}
                                    </p>
                                  </div>
                                </div>
                                <p
                                  className="text-[15px] font-bold"
                                  style={{
                                    color: activity.isCredit
                                      ? themeColors.green
                                      : '#EF4444',
                                    fontFamily:
                                      "'Inter', 'SF Pro Display', -apple-system, BlinkMacSystemFont, sans-serif",
                                  }}
                                >
                                  {activity.isCredit ? '+' : '-'}
                                  {formatCurrency(activity.amount)}
                                </p>
                              </div>
                            ))}
                          </div>
                        </div>
                      ))}

                      {payoutsPage < payoutsTotalPages && (
                        <button
                          type="button"
                          onClick={handleLoadMorePayouts}
                          disabled={isLoadingMorePayouts}
                          className="flex w-full items-center justify-center gap-2 rounded-[10px] border py-2.5 text-[12px] font-semibold transition-all hover:opacity-80 disabled:opacity-60"
                          style={{
                            borderColor: themeColors.border,
                            color: themeColors.charcoal,
                          }}
                        >
                          {isLoadingMorePayouts ? (
                            <Loader2 size={14} className="animate-spin" />
                          ) : (
                            'Load more'
                          )}
                        </button>
                      )}
                    </>
                  ) : (
                    <div
                      className="flex flex-col items-center justify-center py-12 text-center"
                      style={{ color: themeColors.mid }}
                    >
                      <Banknote size={32} strokeWidth={1.5} />
                      <p className="mt-3 text-[14px] font-medium">
                        No payouts yet
                      </p>
                      <p className="mt-1 text-[12px]">
                        Payouts will appear here once your releases are sent to
                        your bank
                      </p>
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {activeTab === 'schedule' && (
            <>
              {isLoadingSchedule && !scheduleLoaded ? (
                renderTabLoader('Loading schedule...')
              ) : schedule ? (
                <div className="space-y-3">
                  <div
                    className="grid grid-cols-3 gap-3 rounded-[12px] border p-3"
                    style={{
                      backgroundColor: themeColors.card,
                      borderColor: themeColors.border,
                    }}
                  >
                    <div className="text-center">
                      <p
                        className="text-[10px]"
                        style={{ color: themeColors.mid }}
                      >
                        Target
                      </p>
                      <p
                        className="text-[15px] font-bold"
                        style={{
                          color: themeColors.charcoal,
                          fontFamily:
                            "'Inter', 'SF Pro Display', -apple-system, BlinkMacSystemFont, sans-serif",
                        }}
                      >
                        {formatCurrency(schedule.targetAmount)}
                      </p>
                    </div>
                    <div className="text-center">
                      <p
                        className="text-[10px]"
                        style={{ color: themeColors.mid }}
                      >
                        Released
                      </p>
                      <p
                        className="text-[15px] font-bold"
                        style={{
                          color: themeColors.green,
                          fontFamily:
                            "'Inter', 'SF Pro Display', -apple-system, BlinkMacSystemFont, sans-serif",
                        }}
                      >
                        {formatCurrency(schedule.totalReleasedAmount)}
                      </p>
                    </div>
                    <div className="text-center">
                      <p
                        className="text-[10px]"
                        style={{ color: themeColors.mid }}
                      >
                        Still locked
                      </p>
                      <p
                        className="text-[15px] font-bold"
                        style={{
                          color: themeColors.charcoal,
                          fontFamily:
                            "'Inter', 'SF Pro Display', -apple-system, BlinkMacSystemFont, sans-serif",
                        }}
                      >
                        {formatCurrency(schedule.remainingLockedAmount)}
                      </p>
                    </div>
                  </div>

                  <div
                    className="flex items-center gap-2 rounded-[12px] border p-1"
                    style={{ borderColor: themeColors.border }}
                  >
                    <button
                      type="button"
                      onClick={() => setScheduleView('list')}
                      className="flex flex-1 items-center justify-center gap-2 rounded-[10px] px-3 py-1.5 text-[13px] font-medium transition-all"
                      style={{
                        backgroundColor:
                          scheduleView === 'list'
                            ? themeColors.green
                            : 'transparent',
                        color:
                          scheduleView === 'list'
                            ? '#FFFFFF'
                            : themeColors.mid,
                      }}
                    >
                      <List size={16} />
                      List
                    </button>
                    <button
                      type="button"
                      onClick={() => setScheduleView('calendar')}
                      className="flex flex-1 items-center justify-center gap-2 rounded-[10px] px-3 py-1.5 text-[13px] font-medium transition-all"
                      style={{
                        backgroundColor:
                          scheduleView === 'calendar'
                            ? themeColors.green
                            : 'transparent',
                        color:
                          scheduleView === 'calendar'
                            ? '#FFFFFF'
                            : themeColors.mid,
                      }}
                    >
                      <CalendarDays size={16} />
                      Calendar
                    </button>
                  </div>

                  {scheduleView === 'list' ? (
                    <>
                      {allScheduleReleases.length > 0 ? (
                        <>
                          <div className="space-y-2">
                            {visibleScheduleReleases.map((release) => (
                              <div
                                key={release.scheduledReleaseId}
                                className="flex items-center justify-between rounded-[12px] border p-3"
                                style={{
                                  backgroundColor: themeColors.card,
                                  borderColor: themeColors.border,
                                  opacity: release.is_projected ? 0.6 : 1,
                                }}
                              >
                                <div>
                                  <p
                                    className="text-[14px] font-medium"
                                    style={{ color: themeColors.charcoal }}
                                  >
                                    {formatCurrency(release.amount)}
                                  </p>
                                  <p
                                    className="text-[11px]"
                                    style={{ color: themeColors.mid }}
                                  >
                                    {formatDate(release.scheduled_for)} at{' '}
                                    {formatTime(release.scheduled_for)}
                                  </p>
                                  {release.is_released &&
                                    release.released_at && (
                                      <p
                                        className="mt-0.5 text-[10px]"
                                        style={{ color: themeColors.green }}
                                      >
                                        Released{' '}
                                        {formatDateTime(release.released_at)}
                                      </p>
                                    )}
                                </div>
                                <div className="flex items-center gap-2">
                                  {release.is_released ? (
                                    <CheckCircle
                                      size={16}
                                      style={{ color: themeColors.green }}
                                    />
                                  ) : release.is_projected ? (
                                    <AlertCircle
                                      size={16}
                                      style={{ color: themeColors.mid }}
                                    />
                                  ) : (
                                    <Clock
                                      size={16}
                                      style={{ color: '#60A5FA' }}
                                    />
                                  )}
                                  {getStatusBadge(release.status)}
                                </div>
                              </div>
                            ))}
                          </div>

                          {scheduleHasMore && (
                            <button
                              type="button"
                              onClick={() =>
                                setShowAllReleases(!showAllReleases)
                              }
                              className="flex w-full items-center justify-center gap-2 rounded-[10px] border py-2.5 text-[12px] font-semibold transition-all hover:opacity-80"
                              style={{
                                borderColor: themeColors.border,
                                color: themeColors.charcoal,
                              }}
                            >
                              {showAllReleases ? (
                                <>
                                  Show less
                                  <ChevronUp size={14} />
                                </>
                              ) : (
                                <>
                                  Show {hiddenReleaseCount} more
                                  <ChevronDown size={14} />
                                </>
                              )}
                            </button>
                          )}
                        </>
                      ) : (
                        <div
                          className="flex flex-col items-center justify-center py-12 text-center"
                          style={{ color: themeColors.mid }}
                        >
                          <CalendarDays size={32} strokeWidth={1.5} />
                          <p className="mt-3 text-[14px] font-medium">
                            No releases scheduled
                          </p>
                        </div>
                      )}
                    </>
                  ) : (
                    <ReleaseCalendar
                      releases={schedule.releases}
                      onDateSelect={(date) => {
                        setSelectedDate(date)
                      }}
                      selectedDate={selectedDate}
                    />
                  )}
                </div>
              ) : (
                <div
                  className="flex flex-col items-center justify-center py-12 text-center"
                  style={{ color: themeColors.mid }}
                >
                  <CalendarDays size={32} strokeWidth={1.5} />
                  <p className="mt-3 text-[14px] font-medium">
                    No schedule data available
                  </p>
                </div>
              )}
            </>
          )}

          {activeTab === 'bank' && showBankTab && (
            <div className="space-y-4">
              {isLoadingBank && !bankLoaded ? (
                renderTabLoader('Loading bank account...')
              ) : bankAccount ? (
                <>
                  <div
                    className="rounded-[16px] border p-4"
                    style={{
                      backgroundColor: themeColors.card,
                      borderColor: themeColors.border,
                    }}
                  >
                    <div className="flex items-center gap-3">
                      {bankAccount.bankImageUrl ? (
                        <img
                          src={bankAccount.bankImageUrl}
                          alt={bankAccount.bankName}
                          className="h-12 w-12 rounded-full object-contain"
                          onError={(e) => {
                            e.currentTarget.style.display = 'none'
                          }}
                        />
                      ) : (
                        <div
                          className="flex h-12 w-12 items-center justify-center rounded-[12px]"
                          style={{
                            backgroundColor: isDark
                              ? 'rgba(15, 185, 110, 0.2)'
                              : 'rgba(15, 185, 110, 0.1)',
                            color: themeColors.green,
                          }}
                        >
                          <BankIcon size={22} strokeWidth={2} />
                        </div>
                      )}
                      <div>
                        <p
                          className="text-[13px] font-semibold"
                          style={{ color: themeColors.charcoal }}
                        >
                          {bankAccount.accountName}
                        </p>
                        <p
                          className="text-[11px]"
                          style={{ color: themeColors.mid }}
                        >
                          {maskAccountNumber(bankAccount.accountNumber)} ·{' '}
                          {bankAccount.bankName}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div
                    className="rounded-[12px] border p-4"
                    style={{
                      backgroundColor: themeColors.card,
                      borderColor: themeColors.border,
                    }}
                  >
                    <div className="space-y-3">
                      <div>
                        <p
                          className="text-[11px]"
                          style={{ color: themeColors.mid }}
                        >
                          Bank name
                        </p>
                        <p
                          className="text-[14px] font-semibold"
                          style={{ color: themeColors.charcoal }}
                        >
                          {bankAccount.bankName}
                        </p>
                      </div>
                      <div>
                        <p
                          className="text-[11px]"
                          style={{ color: themeColors.mid }}
                        >
                          Account number
                        </p>
                        <p
                          className="text-[14px] font-semibold"
                          style={{ color: themeColors.charcoal }}
                        >
                          {maskAccountNumber(bankAccount.accountNumber)}
                        </p>
                      </div>
                      <div>
                        <p
                          className="text-[11px]"
                          style={{ color: themeColors.mid }}
                        >
                          Account name
                        </p>
                        <p
                          className="text-[14px] font-semibold"
                          style={{ color: themeColors.charcoal }}
                        >
                          {bankAccount.accountName}
                        </p>
                      </div>
                    </div>
                  </div>
                </>
              ) : showBankList && availableBanks.length > 0 ? (
                <>
                  <p
                    className="text-[13px] font-semibold"
                    style={{ color: themeColors.charcoal }}
                  >
                    Select a bank account to link
                  </p>
                  <div className="space-y-3">
                    {availableBanks.map((bank) => (
                      <button
                        key={bank.id}
                        type="button"
                        onClick={() => handleSelectBank(bank.id)}
                        className="flex w-full items-center justify-between rounded-[14px] border p-4 transition-all duration-200 hover:opacity-80"
                        style={{
                          backgroundColor:
                            selectedBankId === bank.id
                              ? themeColors.greenLight
                              : themeColors.card,
                          borderColor:
                            selectedBankId === bank.id
                              ? themeColors.green
                              : themeColors.border,
                        }}
                      >
                        <div className="flex items-center gap-3">
                          {bank.bankImageUrl ? (
                            <img
                              src={bank.bankImageUrl}
                              alt={bank.bankName}
                              className="h-10 w-10 rounded-full object-contain"
                              onError={(e) => {
                                e.currentTarget.style.display = 'none'
                              }}
                            />
                          ) : (
                            <div
                              className="flex h-10 w-10 items-center justify-center rounded-full"
                              style={{
                                backgroundColor: isDark
                                  ? 'rgba(15, 185, 110, 0.2)'
                                  : 'rgba(15, 185, 110, 0.1)',
                                color: themeColors.green,
                              }}
                            >
                              <BankIcon size={18} strokeWidth={2} />
                            </div>
                          )}
                          <div className="text-left">
                            <p
                              className="text-[14px] font-semibold"
                              style={{ color: themeColors.charcoal }}
                            >
                              {bank.accountName}
                            </p>
                            <p
                              className="text-[12px]"
                              style={{ color: themeColors.mid }}
                            >
                              {bank.bankName} · {bank.accountNumber}
                            </p>
                          </div>
                        </div>
                        {selectedBankId === bank.id && (
                          <CheckCircle
                            size={20}
                            style={{ color: themeColors.green }}
                          />
                        )}
                      </button>
                    ))}
                  </div>

                  {selectedBankId !== null && (
                    <button
                      type="button"
                      onClick={handleLinkBankClick}
                      disabled={isLinking}
                      className="mt-4 w-full rounded-[14px] px-4 py-3 text-[14px] font-semibold transition-all hover:opacity-80 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
                      style={{
                        backgroundColor: themeColors.green,
                        color: '#FFFFFF',
                      }}
                    >
                      {isLinking ? (
                        <div className="flex items-center justify-center gap-2">
                          <div
                            className="h-4 w-4 animate-spin rounded-full border-2"
                            style={{
                              borderColor: '#FFFFFF',
                              borderTopColor: 'transparent',
                            }}
                          />
                          Linking...
                        </div>
                      ) : (
                        'Link Bank Account'
                      )}
                    </button>
                  )}
                </>
              ) : (
                <div
                  className="flex flex-col items-center justify-center py-8 text-center"
                  style={{ color: themeColors.mid }}
                >
                  <Banknote size={32} strokeWidth={1.5} />
                  <p className="mt-3 text-[14px] font-medium">
                    No bank account linked
                  </p>
                  <p className="mt-1 text-[12px]">
                    {payoutDestination === 'bank'
                      ? 'This wallet sends releases to a bank — link one so future releases have a destination.'
                      : 'Releases stay inside this wallet. Add a bank so you can withdraw when you want.'}
                  </p>
                  <button
                    type="button"
                    onClick={handleAddBank}
                    disabled={isLoadingBanks}
                    className="mt-6 flex items-center gap-2 rounded-full px-6 py-2.5 text-[14px] font-semibold transition-all duration-200 hover:scale-105 active:scale-95 disabled:cursor-not-allowed disabled:opacity-50"
                    style={{
                      backgroundColor: themeColors.green,
                      color: '#FFFFFF',
                    }}
                  >
                    {isLoadingBanks ? (
                      <>
                        <div
                          className="h-4 w-4 animate-spin rounded-full border-2"
                          style={{
                            borderColor: '#FFFFFF',
                            borderTopColor: 'transparent',
                          }}
                        />
                        Loading...
                      </>
                    ) : (
                      <>
                        <PlusCircle size={18} />
                        Add Bank Account
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>
          )}

          {activeTab === 'utility' && showUtilityTab && (
            <div className="space-y-4">
              <div
                className="rounded-[16px] border p-4"
                style={{
                  backgroundColor: themeColors.card,
                  borderColor: themeColors.border,
                }}
              >
                <div className="flex items-center gap-3">
                  <div
                    className="flex h-12 w-12 items-center justify-center rounded-[12px]"
                    style={{
                      backgroundColor: isDark
                        ? 'rgba(139, 92, 246, 0.18)'
                        : 'rgba(139, 92, 246, 0.1)',
                      color: '#8B5CF6',
                    }}
                  >
                    <Zap size={22} strokeWidth={2} />
                  </div>
                  <div className="flex-1">
                    <p
                      className="text-[10px] font-semibold uppercase tracking-wider"
                      style={{ color: themeColors.mid }}
                    >
                      On every release
                    </p>
                    <p
                      className="mt-0.5 text-[14px] font-semibold"
                      style={{ color: themeColors.charcoal }}
                    >
                      {wallet.utilitySummary ||
                        `${wallet.utilityType ?? 'utility'} top-up`}
                    </p>
                  </div>
                </div>

                <p
                  className="mt-3 text-[11px] leading-[1.55]"
                  style={{ color: themeColors.mid }}
                >
                  Each scheduled release is automatically spent on this utility.
                  Nothing is sent to a bank for this wallet.
                </p>
              </div>

              <div
                className="rounded-[12px] border p-4"
                style={{
                  backgroundColor: themeColors.card,
                  borderColor: themeColors.border,
                }}
              >
                <p
                  className="mb-3 text-[13px] font-semibold"
                  style={{ color: themeColors.charcoal }}
                >
                  Utility details
                </p>

                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span
                      className="text-[11px]"
                      style={{ color: themeColors.mid }}
                    >
                      Type
                    </span>
                    <span
                      className="text-[13px] font-semibold capitalize"
                      style={{ color: themeColors.charcoal }}
                    >
                      {wallet.utilityType || '—'}
                    </span>
                  </div>

                  {wallet.utilityConfig?.network && (
                    <div className="flex items-center justify-between">
                      <span
                        className="text-[11px]"
                        style={{ color: themeColors.mid }}
                      >
                        Network
                      </span>
                      <span
                        className="text-[13px] font-semibold uppercase"
                        style={{ color: themeColors.charcoal }}
                      >
                        {wallet.utilityConfig.network}
                      </span>
                    </div>
                  )}

                  {wallet.utilityConfig?.phoneNumber && (
                    <div className="flex items-center justify-between">
                      <span
                        className="text-[11px]"
                        style={{ color: themeColors.mid }}
                      >
                        Phone number
                      </span>
                      <span
                        className="text-[13px] font-semibold"
                        style={{ color: themeColors.charcoal }}
                      >
                        {wallet.utilityConfig.phoneNumber}
                      </span>
                    </div>
                  )}

                  {wallet.utilityConfig?.planCode && (
                    <div className="flex items-center justify-between">
                      <span
                        className="text-[11px]"
                        style={{ color: themeColors.mid }}
                      >
                        Plan
                      </span>
                      <span
                        className="text-[13px] font-semibold"
                        style={{ color: themeColors.charcoal }}
                      >
                        {wallet.utilityConfig.planCode}
                      </span>
                    </div>
                  )}

                  {wallet.utilityConfig?.cableProvider && (
                    <div className="flex items-center justify-between">
                      <span
                        className="text-[11px]"
                        style={{ color: themeColors.mid }}
                      >
                        Cable provider
                      </span>
                      <span
                        className="text-[13px] font-semibold"
                        style={{ color: themeColors.charcoal }}
                      >
                        {wallet.utilityConfig.cableProvider}
                      </span>
                    </div>
                  )}

                  {wallet.utilityConfig?.smartcardNumber && (
                    <div className="flex items-center justify-between">
                      <span
                        className="text-[11px]"
                        style={{ color: themeColors.mid }}
                      >
                        Smartcard
                      </span>
                      <span
                        className="text-[13px] font-semibold"
                        style={{ color: themeColors.charcoal }}
                      >
                        {wallet.utilityConfig.smartcardNumber}
                      </span>
                    </div>
                  )}

                  {wallet.utilityConfig?.packageCode && (
                    <div className="flex items-center justify-between">
                      <span
                        className="text-[11px]"
                        style={{ color: themeColors.mid }}
                      >
                        Package
                      </span>
                      <span
                        className="text-[13px] font-semibold"
                        style={{ color: themeColors.charcoal }}
                      >
                        {wallet.utilityConfig.packageCode}
                      </span>
                    </div>
                  )}

                  {wallet.utilityConfig?.disco && (
                    <div className="flex items-center justify-between">
                      <span
                        className="text-[11px]"
                        style={{ color: themeColors.mid }}
                      >
                        Disco
                      </span>
                      <span
                        className="text-[13px] font-semibold"
                        style={{ color: themeColors.charcoal }}
                      >
                        {wallet.utilityConfig.disco}
                      </span>
                    </div>
                  )}

                  {wallet.utilityConfig?.meterNumber && (
                    <div className="flex items-center justify-between">
                      <span
                        className="text-[11px]"
                        style={{ color: themeColors.mid }}
                      >
                        Meter number
                      </span>
                      <span
                        className="text-[13px] font-semibold"
                        style={{ color: themeColors.charcoal }}
                      >
                        {wallet.utilityConfig.meterNumber}
                      </span>
                    </div>
                  )}

                  {wallet.utilityConfig?.meterType && (
                    <div className="flex items-center justify-between">
                      <span
                        className="text-[11px]"
                        style={{ color: themeColors.mid }}
                      >
                        Meter type
                      </span>
                      <span
                        className="text-[13px] font-semibold capitalize"
                        style={{ color: themeColors.charcoal }}
                      >
                        {wallet.utilityConfig.meterType}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      <PinModal
        isOpen={isPinModalOpen}
        title="Verify PIN"
        description="Enter your PIN to confirm linking this bank account to your wallet."
        onClose={() => {
          setIsPinModalOpen(false)
          setPendingBankId(null)
        }}
        onVerify={handlePinVerification}
        isLoading={isLinking}
        maxLength={6}
      />

      {showRestartConfirm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-5"
          style={{ backgroundColor: 'rgba(0, 0, 0, 0.5)' }}
          onClick={handleRestartCancel}
        >
          <div
            className="max-h-[90vh] w-full max-w-[400px] overflow-y-auto rounded-[20px] p-6"
            style={{
              backgroundColor: themeColors.card,
              border: `1px solid ${themeColors.border}`,
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-center">
              <div
                className="flex h-14 w-14 items-center justify-center rounded-full"
                style={{
                  backgroundColor: isDark
                    ? 'rgba(15, 185, 110, 0.15)'
                    : 'rgba(15, 185, 110, 0.08)',
                  color: themeColors.green,
                }}
              >
                <RotateCcw size={26} strokeWidth={2} />
              </div>
            </div>

            <h2
              className="mt-4 text-center text-[18px] font-bold"
              style={{ color: themeColors.charcoal }}
            >
              Restart this wallet?
            </h2>

            <p
              className="mt-2 text-center text-[13px] leading-relaxed"
              style={{ color: themeColors.mid }}
            >
              {wallet.status.toLowerCase() === 'broken' ? (
                <>
                  This wallet was broken. Restarting will reset its schedule
                  and begin a new cycle. Review the details below before
                  confirming.
                </>
              ) : (
                <>
                  This wallet completed its schedule. Restarting will begin a
                  new cycle. Review the details below before confirming.
                </>
              )}
            </p>

            <div
              className="mt-4 rounded-[12px] p-3"
              style={{ backgroundColor: themeColors.background }}
            >
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span
                    className="text-[12px]"
                    style={{ color: themeColors.mid }}
                  >
                    Schedule type
                  </span>
                  <span
                    className="text-[13px] font-semibold capitalize"
                    style={{ color: themeColors.charcoal }}
                  >
                    {wallet.frequency || '—'}
                  </span>
                </div>

                <div className="flex items-center justify-between">
                  <span
                    className="text-[12px]"
                    style={{ color: themeColors.mid }}
                  >
                    Release amount
                  </span>
                  <span
                    className="text-[13px] font-semibold"
                    style={{ color: themeColors.charcoal }}
                  >
                    {formatCurrency(wallet.releaseAmount)}
                  </span>
                </div>

                {wallet.restartCount > 0 && (
                  <div className="flex items-center justify-between">
                    <span
                      className="text-[12px]"
                      style={{ color: themeColors.mid }}
                    >
                      Previous restarts
                    </span>
                    <span
                      className="text-[13px] font-semibold"
                      style={{ color: themeColors.charcoal }}
                    >
                      {wallet.restartCount}
                    </span>
                  </div>
                )}
              </div>
            </div>

            <div
              className="mt-3 space-y-1.5 rounded-[12px] p-3"
              style={{
                backgroundColor: restartExceedsBalance
                  ? isDark
                    ? 'rgba(239, 68, 68, 0.1)'
                    : 'rgba(239, 68, 68, 0.05)'
                  : isDark
                  ? 'rgba(15, 185, 110, 0.08)'
                  : 'rgba(15, 185, 110, 0.05)',
                borderWidth: 1,
                borderColor: restartExceedsBalance
                  ? 'rgba(239, 68, 68, 0.25)'
                  : isDark
                  ? 'rgba(15, 185, 110, 0.2)'
                  : 'rgba(15, 185, 110, 0.15)',
              }}
            >
              <p
                className="mb-1 text-[10px] font-semibold uppercase tracking-wider"
                style={{ color: themeColors.mid }}
              >
                Charge summary
              </p>

              <div className="flex items-center justify-between">
                <span className="text-[11px]" style={{ color: themeColors.mid }}>
                  Available balance
                </span>
                <span
                  className="text-[12px] font-semibold"
                  style={{ color: themeColors.charcoal }}
                >
                  {formatCurrency(availableBalance)}
                </span>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-[11px]" style={{ color: themeColors.mid }}>
                  Wallet target
                </span>
                <span
                  className="text-[12px] font-semibold"
                  style={{ color: themeColors.charcoal }}
                >
                  {formatCurrency(wallet.targetAmount)}
                </span>
              </div>

              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <span
                    className="text-[11px]"
                    style={{ color: themeColors.mid }}
                  >
                    PENNIEWAIT fee
                  </span>
                  <span
                    className="rounded-full px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide"
                    style={{
                      backgroundColor: isDark
                        ? 'rgba(245, 158, 11, 0.15)'
                        : 'rgba(245, 158, 11, 0.1)',
                      color: '#F59E0B',
                    }}
                  >
                    One-time
                  </span>
                </div>
                <span
                  className="text-[12px] font-semibold"
                  style={{ color: '#F59E0B' }}
                >
                  + {formatCurrency(restartFee)}
                </span>
              </div>

              <div
                className="h-px w-full"
                style={{ backgroundColor: themeColors.border }}
              />

              <div className="flex items-center justify-between">
                <span
                  className="text-[11px] font-semibold"
                  style={{ color: themeColors.charcoal }}
                >
                  Total deducted
                </span>
                <span
                  className="text-[13px] font-bold"
                  style={{
                    color: restartExceedsBalance ? '#EF4444' : themeColors.green,
                  }}
                >
                  {formatCurrency(restartTotalCost)}
                </span>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-[11px]" style={{ color: themeColors.mid }}>
                  Remaining after
                </span>
                <span
                  className="text-[12px] font-semibold"
                  style={{
                    color: restartExceedsBalance
                      ? '#EF4444'
                      : themeColors.charcoal,
                  }}
                >
                  {formatCurrency(Math.max(restartRemainingBalance, 0))}
                </span>
              </div>

              {restartExceedsBalance && (
                <p
                  className="mt-1 flex items-start gap-1.5 text-[11px]"
                  style={{ color: '#EF4444' }}
                >
                  <AlertCircle size={12} className="mt-0.5 shrink-0" />
                  <span>
                    Not enough balance. Add funds to your main wallet first.
                  </span>
                </p>
              )}
            </div>

            <div
              className="mt-3 flex items-start gap-3 rounded-[12px] p-3"
              style={{
                backgroundColor: isDark
                  ? 'rgba(96, 165, 250, 0.1)'
                  : 'rgba(96, 165, 250, 0.06)',
                borderColor: isDark
                  ? 'rgba(96, 165, 250, 0.2)'
                  : 'rgba(96, 165, 250, 0.15)',
                borderWidth: 1,
              }}
            >
              <Info
                size={16}
                style={{ color: '#60A5FA', marginTop: 2, flexShrink: 0 }}
              />
              <div className="flex-1">
                <p
                  className="text-[12px] font-semibold"
                  style={{ color: themeColors.charcoal }}
                >
                  Can't edit the template?
                </p>
                <p
                  className="mt-0.5 text-[11px] leading-[1.55]"
                  style={{ color: themeColors.mid }}
                >
                  Template wallets can't be edited once created. If you want a
                  different setup, create a new one from another template.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setShowRestartConfirm(false)
                    navigate('/dashboard/templates')
                  }}
                  className="mt-2 flex items-center gap-1 text-[11px] font-semibold transition-all hover:opacity-80"
                  style={{ color: themeColors.green }}
                >
                  Browse templates
                  <ArrowUpRight size={12} />
                </button>
              </div>
            </div>

            <div className="mt-5 flex flex-col gap-2">
              <button
                type="button"
                onClick={handleRestartConfirm}
                disabled={restartExceedsBalance}
                className="w-full cursor-pointer rounded-[14px] border-none px-4 py-3.5 text-[15px] font-semibold transition-all duration-200 hover:opacity-90 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
                style={{
                  backgroundColor: restartExceedsBalance
                    ? themeColors.mid
                    : themeColors.green,
                  color: '#FFFFFF',
                }}
              >
                Yes, Restart Wallet
              </button>

              {restartExceedsBalance && (
                <button
                  type="button"
                  onClick={() => {
                    setShowRestartConfirm(false)
                    navigate('/dashboard/add-funds')
                  }}
                  className="w-full cursor-pointer rounded-[14px] border-none px-4 py-3.5 text-[15px] font-semibold transition-all duration-200 hover:opacity-90 active:scale-[0.99]"
                  style={{
                    backgroundColor: themeColors.green,
                    color: '#FFFFFF',
                  }}
                >
                  Add funds
                </button>
              )}

              <button
                type="button"
                onClick={handleRestartCancel}
                className="w-full cursor-pointer rounded-[14px] border px-4 py-3.5 text-[15px] font-semibold transition-all duration-200 hover:opacity-80 active:scale-[0.99]"
                style={{
                  backgroundColor: 'transparent',
                  borderColor: themeColors.border,
                  color: themeColors.charcoal,
                }}
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      <PinModal
        isOpen={isRestartPinOpen}
        title="Verify PIN"
        description="Enter your PIN to confirm restarting this wallet."
        onClose={handleRestartPinClose}
        onVerify={handleRestartPinVerification}
        isLoading={isRestarting}
        maxLength={6}
      />

      <BottomSheet
        isOpen={tourSheet.activeSheet !== null}
        onClose={tourSheet.close}
        title={currentTour.title}
        icon={<StepIcon size={16} strokeWidth={2.4} />}
        footer={
          <button
            type="button"
            onClick={tourSheet.close}
            className="w-full cursor-pointer rounded-[12px] px-4 py-3 text-[14px] font-semibold transition-all hover:opacity-90 active:scale-[0.98]"
            style={{
              backgroundColor: themeColors.green,
              color: '#FFFFFF',
            }}
          >
            Got it
          </button>
        }
      >
        <div style={{ color: themeColors.mid }}>
          <div className="mb-3 flex items-center justify-center">
            <div
              className="rounded-full px-3 py-1 text-[11px] font-semibold capitalize"
              style={{
                backgroundColor: isDark
                  ? 'rgba(15, 185, 110, 0.15)'
                  : 'rgba(15, 185, 110, 0.08)',
                color: themeColors.green,
              }}
            >
              {activeTab === 'bank' ? 'Bank' : activeTab} tab
            </div>
          </div>

          <p className="text-[13px] leading-[1.65]">{currentTour.body}</p>
        </div>
      </BottomSheet>
    </AppLayout>
  )
}
import {
  ArrowLeft,
  Mail,
  Phone,
  Calendar,
  Shield,
  Frown,
  CheckCircle,
  HelpCircle,
  LockKeyhole,
  Bell,
  LogIn,
  Banknote,
  Sparkles,
  Megaphone,
  Loader2,
  AlertTriangle,
  XCircle,
  Info,
  Trash2,
  ChevronRight,
} from 'lucide-react'
import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import AppLayout from '../../components/layout/AppLayout'
import { useTheme } from '../../hooks/useTheme'
import { colors, darkColors } from '../../styles/tokens'
import {
  getProfile,
  updateNotificationPreference,
  submitProfileChangeRequest,
  type NotificationKey,
} from '../../services/app/profile'
import type { ProfileData } from '../../services/app/profile'
import { formatLongDate } from '../../utils/formatting'

interface NotificationPreference {
  key: NotificationKey
  label: string
  description: string
  icon: typeof Bell
  accent: string
}

const NOTIFICATION_PREFERENCES: NotificationPreference[] = [
  {
    key: 'login',
    label: 'Login alerts',
    description: 'Get notified when your account is accessed from a new device.',
    icon: LogIn,
    accent: '#60A5FA',
  },
  {
    key: 'release',
    label: 'Release notifications',
    description: 'Know the moment money leaves a wallet — or lands in your bank.',
    icon: Banknote,
    accent: '#4ADE80',
  },
  {
    key: 'updates',
    label: 'Product updates',
    description: 'New features, improvements, and things we think you\u2019ll like.',
    icon: Sparkles,
    accent: '#A78BFA',
  },
  {
    key: 'promotions',
    label: 'Tips & promotions',
    description: 'Occasional tips to save smarter and offers from PennieWait.',
    icon: Megaphone,
    accent: '#F59E0B',
  },
]

type NotificationPrefsState = Record<NotificationKey, boolean>

const DEFAULT_PREFS: NotificationPrefsState = {
  login: true,
  release: true,
  updates: true,
  promotions: false,
}

type StatusTone = {
  accent: string
  icon: typeof CheckCircle
  tint: (isDark: boolean) => string
  border: (isDark: boolean) => string
}

function getStatusTone(status: string, isHealthy: boolean): StatusTone {
  const s = (status || '').toLowerCase()

  if (isHealthy && (s === 'active' || s === 'unknown')) {
    return {
      accent: '#15B96E',
      icon: CheckCircle,
      tint: (d) => (d ? 'rgba(21, 185, 110, 0.10)' : 'rgba(21, 185, 110, 0.06)'),
      border: (d) => (d ? 'rgba(21, 185, 110, 0.28)' : 'rgba(21, 185, 110, 0.20)'),
    }
  }

  if (s === 'suspended' || s === 'banned' || s === 'blocked' || s === 'closed') {
    return {
      accent: '#EF4444',
      icon: XCircle,
      tint: (d) => (d ? 'rgba(239, 68, 68, 0.12)' : 'rgba(239, 68, 68, 0.06)'),
      border: (d) => (d ? 'rgba(239, 68, 68, 0.30)' : 'rgba(239, 68, 68, 0.22)'),
    }
  }

  if (s === 'restricted' || s === 'pending' || s === 'underreview' || s === 'under_review') {
    return {
      accent: '#F59E0B',
      icon: AlertTriangle,
      tint: (d) => (d ? 'rgba(245, 158, 11, 0.12)' : 'rgba(245, 158, 11, 0.06)'),
      border: (d) => (d ? 'rgba(245, 158, 11, 0.30)' : 'rgba(245, 158, 11, 0.22)'),
    }
  }

  return {
    accent: '#9CA3AF',
    icon: Info,
    tint: (d) => (d ? 'rgba(156, 163, 175, 0.14)' : 'rgba(156, 163, 175, 0.08)'),
    border: (d) => (d ? 'rgba(156, 163, 175, 0.30)' : 'rgba(156, 163, 175, 0.22)'),
  }
}

export default function ProfilePage() {
  const navigate = useNavigate()
  const { isDark } = useTheme()
  const themeColors = isDark ? darkColors : colors

  const [profile, setProfile] = useState<ProfileData | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isRequesting, setIsRequesting] = useState(false)
  const [showRequestForm, setShowRequestForm] = useState(false)
  const [requestMessage, setRequestMessage] = useState('')
  const [imageFailed, setImageFailed] = useState(false)

  const [prefs, setPrefs] = useState<NotificationPrefsState>(DEFAULT_PREFS)
  const [pendingKeys, setPendingKeys] = useState<Set<NotificationKey>>(new Set())

  useEffect(() => {
    const fetchProfile = async () => {
      setIsLoading(true)
      try {
        const response = await getProfile()
        if (response.is_success && response.data) {
          setProfile(response.data)

          if (response.data.notifications) {
            setPrefs({
              login: response.data.notifications.login,
              release: response.data.notifications.release,
              updates: response.data.notifications.updates,
              promotions: response.data.notifications.promotions,
            })
          }

          sessionStorage.setItem(
            'userData',
            JSON.stringify({
              fullName: response.data.fullName,
              email: response.data.email,
              phone: response.data.phone,
              profilePicture: response.data.profilePicture,
              balance: response.data.balance,
              hasPinSet: response.data.hasPinSet,
            })
          )
        }
      } catch (error) {
        console.error('Error fetching profile:', error)
      } finally {
        setIsLoading(false)
      }
    }
    fetchProfile()
  }, [])

  const handleToggleNotification = async (key: NotificationKey) => {
    const previous = prefs[key]
    const next = !previous

    setPrefs((p) => ({ ...p, [key]: next }))
    setPendingKeys((s) => new Set(s).add(key))

    try {
      const result = await updateNotificationPreference(key, next)

      if (!result.is_success) {
        setPrefs((p) => ({ ...p, [key]: previous }))
      }
    } catch {
      setPrefs((p) => ({ ...p, [key]: previous }))
      window.dispatchEvent(
        new CustomEvent('showToast', {
          detail: {
            type: 'error',
            message: 'Something went wrong. Please try again.',
          },
        })
      )
    } finally {
      setPendingKeys((s) => {
        const n = new Set(s)
        n.delete(key)
        return n
      })
    }
  }

  const handleRequestChange = async () => {
    if (!requestMessage.trim()) {
      window.dispatchEvent(
        new CustomEvent('showToast', {
          detail: {
            type: 'error',
            message: 'Please describe what you want to change.',
          },
        })
      )
      return
    }

    setIsRequesting(true)
    try {
      const result = await submitProfileChangeRequest(requestMessage.trim())

      if (result.is_success) {
        setShowRequestForm(false)
        setRequestMessage('')
        const refreshed = await getProfile()
        if (refreshed.is_success && refreshed.data) {
          setProfile(refreshed.data)
        }
      }
    } finally {
      setIsRequesting(false)
    }
  }

  const memberSince = profile?.createdAt
  const initial = profile?.fullName
    ? profile.fullName.charAt(0).toUpperCase()
    : 'U'

  const profilePicture = profile?.profilePicture || null
  const showProfilePicture = Boolean(profilePicture) && !imageFailed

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

  if (!profile) {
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
            Failed to load profile
          </p>
          <p className="mt-1 text-[13px]" style={{ color: themeColors.mid }}>
            We couldn't fetch your profile. Please try again later.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-5 cursor-pointer rounded-full px-6 py-2.5 text-[14px] font-semibold transition-all duration-200 hover:scale-105 active:scale-95"
            style={{
              backgroundColor: themeColors.green,
              color: '#FFFFFF',
            }}
          >
            Try again
          </button>
        </div>
      </AppLayout>
    )
  }

  const accountStatus = profile.accountStatus
  const statusTone = getStatusTone(
    accountStatus?.status ?? '',
    accountStatus?.isHealthy ?? true
  )
  const StatusIcon = statusTone.icon
  const showStatusBanner = Boolean(accountStatus) && !accountStatus.isHealthy

  return (
    <AppLayout>
      <div className="py-5" style={{ color: themeColors.charcoal }}>
        {/* Header */}
        <div className="mb-4 flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate('/dashboard/settings')}
            className="flex h-10 w-10 items-center justify-center rounded-full transition-opacity hover:opacity-70"
            style={{ backgroundColor: themeColors.background }}
          >
            <ArrowLeft size={20} style={{ color: themeColors.charcoal }} />
          </button>
          <h1
            className="text-[20px] font-bold"
            style={{ color: themeColors.charcoal }}
          >
            Profile
          </h1>
        </div>

        {/* ─── Account status banner (only when not healthy) ─── */}
        {showStatusBanner && (
          <div
            className="mb-4 rounded-[16px] border p-4"
            style={{
              backgroundColor: statusTone.tint(isDark),
              borderColor: statusTone.border(isDark),
            }}
          >
            <div className="flex items-start gap-3">
              <div
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full"
                style={{
                  backgroundColor: isDark
                    ? `${statusTone.accent}26`
                    : `${statusTone.accent}1A`,
                  color: statusTone.accent,
                }}
              >
                <StatusIcon size={17} strokeWidth={2.2} />
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p
                    className="text-[14px] font-semibold"
                    style={{ color: themeColors.charcoal }}
                  >
                    {accountStatus.statusLabel || 'Account notice'}
                  </p>
                  {accountStatus.restrictionExpiresAt && (
                    <span
                      className="rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide"
                      style={{
                        backgroundColor: isDark
                          ? `${statusTone.accent}26`
                          : `${statusTone.accent}1A`,
                        color: statusTone.accent,
                      }}
                    >
                      Until{' '}
                      {formatLongDate(accountStatus.restrictionExpiresAt)}
                    </span>
                  )}
                </div>

                <p
                  className="mt-1 text-[12px] leading-[1.55]"
                  style={{ color: themeColors.mid }}
                >
                  {accountStatus.statusDescription ||
                    'Your account has a restriction in place.'}
                </p>

                {accountStatus.restrictionReasonDetails && (
                  <p
                    className="mt-2 text-[12px] leading-[1.55]"
                    style={{ color: themeColors.charcoal }}
                  >
                    {accountStatus.restrictionReasonDetails}
                  </p>
                )}

                {accountStatus.restrictionReason && (
                  <p
                    className="mt-2 text-[11px]"
                    style={{ color: themeColors.mid }}
                  >
                    Reason:{' '}
                    <span style={{ color: themeColors.charcoal }}>
                      {accountStatus.restrictionReason}
                    </span>
                  </p>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Profile Card */}
        <div
          className="rounded-[20px] border p-6 text-center"
          style={{
            backgroundColor: themeColors.card,
            borderColor: themeColors.border,
          }}
        >
          <div
            className="mx-auto flex h-24 w-24 items-center justify-center overflow-hidden rounded-full text-[40px] font-extrabold"
            style={{ backgroundColor: themeColors.green, color: '#FFFFFF' }}
          >
            {showProfilePicture ? (
              <img
                src={profilePicture!}
                alt={profile.fullName}
                className="h-full w-full object-cover"
                draggable={false}
                onError={() => setImageFailed(true)}
              />
            ) : (
              initial
            )}
          </div>

          <h2
            className="mt-4 text-[22px] font-bold"
            style={{ color: themeColors.charcoal }}
          >
            {profile.fullName}
          </h2>

          <div
            className="mt-4 flex items-center justify-center gap-2 text-[14px]"
            style={{ color: themeColors.mid }}
          >
            <Mail size={16} />
            {profile.email}
          </div>

          <div
            className="mt-1 flex items-center justify-center gap-2 text-[14px]"
            style={{ color: themeColors.mid }}
          >
            <Phone size={16} />
            {profile.phone}
          </div>

          <div
            className="mt-4 flex items-center justify-center gap-2 text-[12px]"
            style={{ color: themeColors.light }}
          >
            <Calendar size={14} />
            Member since {memberSince ? formatLongDate(memberSince) : '—'}
          </div>

          {/* Single source of truth for: pending/rejected banner, request CTA, or request form */}
          {profile.pendingProfileChange ? (
            <div className="mt-6 text-left">
              {(() => {
                const change = profile.pendingProfileChange!
                const isRejected = Boolean(change.rejectedAt)

                return (
                  <div
                    className="rounded-[14px] border p-4"
                    style={{
                      backgroundColor: isRejected
                        ? isDark
                          ? 'rgba(239, 68, 68, 0.08)'
                          : 'rgba(239, 68, 68, 0.04)'
                        : isDark
                        ? 'rgba(245, 158, 11, 0.08)'
                        : 'rgba(245, 158, 11, 0.04)',
                      borderColor: isRejected
                        ? isDark
                          ? 'rgba(239, 68, 68, 0.30)'
                          : 'rgba(239, 68, 68, 0.22)'
                        : isDark
                        ? 'rgba(245, 158, 11, 0.30)'
                        : 'rgba(245, 158, 11, 0.22)',
                    }}
                  >
                    <div className="flex items-start gap-3">
                      <div
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full"
                        style={{
                          backgroundColor: isRejected
                            ? isDark
                              ? 'rgba(239, 68, 68, 0.15)'
                              : 'rgba(239, 68, 68, 0.10)'
                            : isDark
                            ? 'rgba(245, 158, 11, 0.15)'
                            : 'rgba(245, 158, 11, 0.10)',
                          color: isRejected ? themeColors.red : '#F59E0B',
                        }}
                      >
                        {isRejected ? (
                          <XCircle size={17} strokeWidth={2.2} />
                        ) : (
                          <Info size={17} strokeWidth={2.2} />
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <p
                          className="text-[13px] font-semibold"
                          style={{ color: themeColors.charcoal }}
                        >
                          {isRejected
                            ? 'Your change request was rejected'
                            : 'Change request pending review'}
                        </p>

                        <p
                          className="mt-1 text-[12px] leading-[1.55]"
                          style={{ color: themeColors.mid }}
                        >
                          {change.requestReason}
                        </p>

                        {change.requestComment && (
                          <p
                            className="mt-2 rounded-[10px] px-3 py-2 text-[12px] leading-[1.55]"
                            style={{
                              backgroundColor: themeColors.background,
                              color: themeColors.charcoal,
                            }}
                          >
                            <span style={{ color: themeColors.mid }}>Admin:</span>{' '}
                            {change.requestComment}
                          </p>
                        )}

                        {change.rejectionReason && (
                          <p
                            className="mt-2 rounded-[10px] px-3 py-2 text-[12px] leading-[1.55]"
                            style={{
                              backgroundColor: isDark
                                ? 'rgba(239, 68, 68, 0.12)'
                                : 'rgba(239, 68, 68, 0.06)',
                              color: themeColors.red,
                            }}
                          >
                            <strong>Rejection reason:</strong> {change.rejectionReason}
                          </p>
                        )}

                        <p
                          className="mt-2 text-[11px]"
                          style={{ color: themeColors.light }}
                        >
                          Submitted {formatLongDate(change.submittedAt)}
                        </p>
                      </div>
                    </div>
                  </div>
                )
              })()}
            </div>
          ) : !showRequestForm ? (
            <button
              type="button"
              onClick={() => setShowRequestForm(true)}
              className="mt-6 flex w-full items-center justify-center gap-2 rounded-[14px] border px-4 py-3 text-[14px] font-semibold transition-all hover:opacity-80"
              style={{
                backgroundColor: themeColors.background,
                borderColor: themeColors.border,
                color: themeColors.charcoal,
              }}
            >
              <HelpCircle size={18} />
              Request Profile Change
            </button>
          ) : (
            <div className="mt-6 text-left">
              <label
                className="mb-2 block text-[13px] font-semibold"
                style={{ color: themeColors.charcoal }}
              >
                Describe what you'd like to change
              </label>
              <textarea
                value={requestMessage}
                onChange={(e) => setRequestMessage(e.target.value)}
                placeholder="e.g., Update my phone number to +234 800 000 0001"
                className="min-h-[80px] w-full resize-none rounded-[14px] border bg-transparent px-4 py-3 text-[14px] outline-none transition-all focus:ring-2"
                style={{
                  backgroundColor: themeColors.background,
                  borderColor: themeColors.border,
                  color: themeColors.charcoal,
                  boxShadow: `0 0 0 2px ${themeColors.green}`,
                }}
              />
              <div className="mt-3 flex gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setShowRequestForm(false)
                    setRequestMessage('')
                  }}
                  className="flex-1 rounded-[14px] border px-4 py-2.5 text-[14px] font-semibold transition-all hover:opacity-80"
                  style={{
                    backgroundColor: 'transparent',
                    borderColor: themeColors.border,
                    color: themeColors.mid,
                  }}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleRequestChange}
                  disabled={isRequesting}
                  className="flex-1 rounded-[14px] px-4 py-2.5 text-[14px] font-semibold transition-all hover:opacity-80 disabled:cursor-not-allowed disabled:opacity-50"
                  style={{
                    backgroundColor: themeColors.green,
                    color: '#FFFFFF',
                  }}
                >
                  {isRequesting ? (
                    <div className="flex items-center justify-center gap-2">
                      <div
                        className="h-4 w-4 animate-spin rounded-full border-2"
                        style={{
                          borderColor: '#FFFFFF',
                          borderTopColor: 'transparent',
                        }}
                      />
                      Submitting...
                    </div>
                  ) : (
                    'Submit Request'
                  )}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* ─── Notification Settings ─── */}
        <div
          className="mt-4 rounded-[16px] border"
          style={{
            backgroundColor: themeColors.card,
            borderColor: themeColors.border,
          }}
        >
          <div
            className="flex items-center gap-3 border-b px-4 py-4"
            style={{ borderColor: themeColors.border }}
          >
            <div
              className="flex h-9 w-9 items-center justify-center rounded-full"
              style={{
                backgroundColor: isDark
                  ? 'rgba(15, 185, 110, 0.15)'
                  : 'rgba(15, 185, 110, 0.08)',
                color: themeColors.green,
              }}
            >
              <Bell size={17} strokeWidth={2.2} />
            </div>
            <div>
              <p
                className="text-[15px] font-bold"
                style={{ color: themeColors.charcoal }}
              >
                Notifications
              </p>
              <p className="text-[11px]" style={{ color: themeColors.mid }}>
                Choose what you want to hear about
              </p>
            </div>
          </div>

          <div className="p-2">
            {NOTIFICATION_PREFERENCES.map((pref, index) => {
              const Icon = pref.icon
              const isOn = prefs[pref.key]
              const isPending = pendingKeys.has(pref.key)
              const isLast = index === NOTIFICATION_PREFERENCES.length - 1

              return (
                <div
                  key={pref.key}
                  className="flex items-center gap-3 rounded-[12px] px-2 py-3"
                  style={{
                    borderBottom: isLast
                      ? 'none'
                      : `1px solid ${themeColors.border}`,
                  }}
                >
                  <div
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full"
                    style={{
                      backgroundColor: isDark
                        ? `${pref.accent}26`
                        : `${pref.accent}1A`,
                      color: pref.accent,
                    }}
                  >
                    <Icon size={16} strokeWidth={2.2} />
                  </div>

                  <div className="min-w-0 flex-1">
                    <p
                      className="text-[13px] font-semibold"
                      style={{ color: themeColors.charcoal }}
                    >
                      {pref.label}
                    </p>
                    <p
                      className="mt-0.5 text-[11px] leading-[1.45]"
                      style={{ color: themeColors.mid }}
                    >
                      {pref.description}
                    </p>
                  </div>

                  <button
                    type="button"
                    role="switch"
                    aria-checked={isOn}
                    aria-label={pref.label}
                    disabled={isPending}
                    onClick={() => handleToggleNotification(pref.key)}
                    className="relative flex h-[28px] w-[48px] shrink-0 cursor-pointer items-center rounded-full transition-all duration-200 disabled:cursor-wait disabled:opacity-60"
                    style={{
                      backgroundColor: isOn
                        ? themeColors.green
                        : isDark
                        ? 'rgba(255,255,255,0.15)'
                        : 'rgba(0,0,0,0.15)',
                    }}
                  >
                    <span
                      className="absolute flex items-center justify-center rounded-full bg-white shadow-sm transition-all duration-200"
                      style={{
                        width: 22,
                        height: 22,
                        left: isOn ? 24 : 2,
                      }}
                    >
                      {isPending && (
                        <Loader2
                          size={12}
                          className="animate-spin"
                          style={{ color: themeColors.green }}
                        />
                      )}
                    </span>
                  </button>
                </div>
              )
            })}
          </div>
        </div>

        {/* Info Message */}
        <div
          className="mt-4 rounded-[16px] border p-4"
          style={{
            backgroundColor: themeColors.background,
            borderColor: themeColors.border,
          }}
        >
          <div className="flex items-start gap-3">
            <Shield
              size={18}
              style={{ color: themeColors.green }}
              className="mt-0.5 shrink-0"
            />
            <div>
              <p
                className="text-[13px] font-semibold"
                style={{ color: themeColors.charcoal }}
              >
                Need to update your details?
              </p>
              <p
                className="mt-0.5 text-[12px]"
                style={{ color: themeColors.mid }}
              >
                To protect your account, profile changes require verification.
                Submit a request and we'll help you update your information.
              </p>
            </div>
          </div>
        </div>

        {/* Account Status */}
        <div className="mt-4 grid grid-cols-2 gap-3">
          <div
            className="rounded-[16px] border p-4"
            style={{
              backgroundColor: themeColors.card,
              borderColor: themeColors.border,
            }}
          >
            <div className="flex items-center gap-2">
              <CheckCircle size={16} style={{ color: themeColors.green }} />
              <p className="text-[12px]" style={{ color: themeColors.mid }}>
                Email Verified
              </p>
            </div>
          </div>
          <div
            className="rounded-[16px] border p-4"
            style={{
              backgroundColor: themeColors.card,
              borderColor: themeColors.border,
            }}
          >
            <div className="flex items-center gap-2">
              {profile.hasPinSet ? (
                <>
                  <CheckCircle size={16} style={{ color: themeColors.green }} />
                  <p className="text-[12px]" style={{ color: themeColors.mid }}>
                    PIN Set
                  </p>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => navigate('/dashboard/pin-gate')}
                  className="flex w-full items-center justify-center gap-2 rounded-[10px] px-3 py-2 text-[12px] font-semibold transition-all hover:opacity-80"
                  style={{
                    backgroundColor: themeColors.green,
                    color: '#FFFFFF',
                  }}
                >
                  <LockKeyhole size={14} />
                  Set PIN
                </button>
              )}
            </div>
          </div>
        </div>

        {/* ─── Account & Privacy (danger zone) ─── */}
        <div className="mt-6">
          <p
            className="mb-2 px-1 text-[12px] font-semibold uppercase tracking-wider"
            style={{ color: themeColors.mid }}
          >
            Account & Privacy
          </p>

          <div
            className="overflow-hidden rounded-[16px] border"
            style={{
              backgroundColor: themeColors.card,
              borderColor: isDark
                ? 'rgba(239, 68, 68, 0.30)'
                : 'rgba(239, 68, 68, 0.22)',
            }}
          >
            <button
              type="button"
              onClick={() => navigate('/dashboard/delete-account')}
              className="flex w-full items-center gap-3 px-4 py-4 text-left transition-all hover:opacity-90 active:scale-[0.99]"
            >
              <div
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full"
                style={{
                  backgroundColor: isDark ? '#3A1818' : '#FFF0F0',
                  color: themeColors.red,
                }}
              >
                <Trash2 size={18} strokeWidth={2.2} />
              </div>

              <div className="min-w-0 flex-1">
                <p
                  className="text-[14px] font-semibold"
                  style={{ color: themeColors.red }}
                >
                  Delete account
                </p>
                <p
                  className="mt-0.5 text-[11px] leading-[1.5]"
                  style={{ color: themeColors.mid }}
                >
                  Permanently close your PENNIEWAIT account and remove your data.
                </p>
              </div>

              <ChevronRight
                size={18}
                style={{ color: themeColors.mid, flexShrink: 0 }}
              />
            </button>
          </div>

          <p
            className="mt-2 px-1 text-[11px] leading-[1.5]"
            style={{ color: themeColors.light }}
          >
            Deleting your account will close your wallets and remove access
            to your PENNIEWAIT services. Some financial records may be retained
            where required by law.
          </p>
        </div>
      </div>
    </AppLayout>
  )
}
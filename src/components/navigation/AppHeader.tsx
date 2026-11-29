import {
  Bell,
} from 'lucide-react'

import {
  useLocation,
  useNavigate,
} from 'react-router-dom'

import { useEffect, useState } from 'react'

import { useTheme } from '../../hooks/useTheme'

import {
  colors,
  darkColors,
} from '../../styles/tokens'

const LOGO_URL =
  'https://res.cloudinary.com/et0r3out/image/upload/v1789426234/9.png'

export default function AppHeader() {
  const navigate = useNavigate()
  const location = useLocation()

  const { isDark } = useTheme()

  const themeColors = isDark
    ? darkColors
    : colors

  const pageTitles: Record<string, string> = {
    '/dashboard': 'Dashboard',
    '/dashboard/wallets': 'Your Wallet',
    '/dashboard/analytics': 'Monthly Analytics',
    '/dashboard/profile': 'Profile',
    '/dashboard/settings': 'Settings',
    '/wallet': 'Wallet',
    '/dashboard/notifications': 'Notifications',
  }

  // Get user initial from session
  const userData = JSON.parse(sessionStorage.getItem('userData') || '{}')
  const fullName = userData.fullName || 'User'
  const initial = fullName.charAt(0).toUpperCase()

  const title =
    pageTitles[location.pathname] ?? 'PENNIEWAIT'

  // Read the initial badge state from sessionStorage so it survives navigation
  const [hasUnreadNotifications, setHasUnreadNotifications] = useState<boolean>(
    () => sessionStorage.getItem('hasUnreadNotifications') === 'true'
  )

  // Listen for the global event fired by the API interceptor
  useEffect(() => {
    const handleNotification = () => {
      setHasUnreadNotifications(true)
      sessionStorage.setItem('hasUnreadNotifications', 'true')
    }

    window.addEventListener('notificationReceived', handleNotification)

    return () => {
      window.removeEventListener('notificationReceived', handleNotification)
    }
  }, [])

  // Badge display: hidden while the user is already on the notifications page.
  // (Handles the deep-link / back-button case without a setState-in-effect.)
  const showUnreadBadge =
    hasUnreadNotifications && location.pathname !== '/dashboard/notifications'

  const handleNotificationsClick = () => {
    // Clear the badge the moment the user asks to see notifications.
    // No cascading render — state changes in the click handler, not in an effect.
    setHasUnreadNotifications(false)
    sessionStorage.removeItem('hasUnreadNotifications')
    navigate('/dashboard/notifications')
  }

  return (
    <header
      className="sticky top-0 z-40 shrink-0 border-b"
      style={{
        backgroundColor:
          themeColors.card,
        borderColor:
          themeColors.border,
      }}
    >
      <div className="mx-auto flex h-[52px] w-full max-w-[480px] items-center justify-between px-3 sm:px-4 lg:px-0">
        <div className="flex min-w-0 items-center gap-2">
          {/* Logo */}
          <button
            type="button"
            onClick={() => navigate('/dashboard')}
            className="flex cursor-pointer items-center transition-opacity duration-200 hover:opacity-80 active:scale-[0.98]"
            aria-label="Go to Home"
          >
            <img
              src={LOGO_URL}
              alt="PennieWait"
              className="h-8 w-auto rounded-full object-contain"
              draggable={false}
            />
          </button>

          {/* Page Title */}
          <h1
            className="truncate text-[16px] font-semibold tracking-[-0.01em]"
            style={{
              color:
                themeColors.charcoal,
            }}
          >
            {title}
          </h1>
        </div>

        {/* Right Actions */}
        <div className="flex shrink-0 items-center gap-1.5">
          {/* Notification Bell */}
          <button
            type="button"
            onClick={handleNotificationsClick}
            className="relative flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border transition-all duration-200 hover:opacity-80 active:scale-95"
            style={{
              backgroundColor: themeColors.background,
              borderColor: themeColors.border,
              color: themeColors.charcoal,
            }}
            aria-label="Notifications"
          >
            <Bell size={16} strokeWidth={2} />

            {/* Red dot badge */}
            {showUnreadBadge && (
              <span
                className="absolute right-1 top-1 h-2 w-2 rounded-full"
                style={{
                  backgroundColor: '#EF4444',
                  boxShadow: `0 0 0 2px ${themeColors.background}`,
                }}
              />
            )}
          </button>

          <button
            type="button"
            onClick={() => navigate('/dashboard/settings')}
            className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full transition-all duration-200 hover:opacity-80 active:scale-95"
            style={{
              backgroundColor: themeColors.green,
              color: '#FFFFFF',
            }}
            aria-label="Settings"
          >
            <span className="text-[13px] font-bold">
              {initial}
            </span>
          </button>
        </div>
      </div>
    </header>
  )
}
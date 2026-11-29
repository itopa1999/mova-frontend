import type { ReactNode } from 'react'
import { useEffect } from 'react'
import { matchPath, useLocation, useNavigate } from 'react-router-dom'
import { Moon, Sun } from 'lucide-react'
import { useTheme } from '../../hooks/useTheme'
import { colors, darkColors } from '../../styles/tokens'

interface AuthLayoutProps {
  children: ReactNode
}

const LOGO_URL =
  'https://res.cloudinary.com/et0r3out/image/upload/v1789426234/9.png'

const PUBLIC_PAGES = [
  '/',
  '/welcome',
  '/auth/login',
  '/auth/register',
  '/auth/forgot-password',
  '/auth/verify-email',
  '/auth/pin-setup',
  '/auth/verify-bvn',
  '/legal/terms',
  '/legal/privacy',
  '/how-it-works',
  '/about',
  '/support',
  '/dashboard/delete-account',
  // Onboarding steps
  '/onboarding/agreement',
  '/onboarding/privacy',
  '/onboarding/terms',
]

const TRUSTEE_ANON_PATTERNS = [
  '/trustee/wallet/consent/:token',
  '/trustee/wallet/release/:token',
]

const isTrusteeAnonPath = (pathname: string): boolean =>
  TRUSTEE_ANON_PATTERNS.some(
    (pattern) => matchPath(pattern, pathname) !== null
  )

const EXCLUDED_REDIRECT_PAGES = [
  '/legal/terms',
  '/legal/privacy',
  '/about',
  '/how-it-works',
  '/support',
  '/auth/pin-setup',
  '/auth/verify-email',
  // Onboarding steps
  '/onboarding/agreement',
  '/onboarding/privacy',
  '/onboarding/terms',
]

// Pages where clicking the logo should do nothing (to protect onboarding flow)
const LOCKED_LOGO_PAGES = [
  '/auth/pin-setup',
  '/onboarding/agreement',
  '/onboarding/privacy',
  '/onboarding/terms',
]

export default function AuthLayout({ children }: AuthLayoutProps) {
  const navigate = useNavigate()
  const location = useLocation()

  const currentYear = new Date().getFullYear()

  const { isDark, toggleTheme } = useTheme()

  const themeColors = isDark ? darkColors : colors

  const isLogoLocked = LOCKED_LOGO_PAGES.includes(location.pathname)

  useEffect(() => {
    const currentPath = location.pathname
    const userData =
      sessionStorage.getItem('userData') ?? localStorage.getItem('userData')

    const isPublicPage =
      PUBLIC_PAGES.includes(currentPath) || isTrusteeAnonPath(currentPath)

    const isExcludedRedirect =
      EXCLUDED_REDIRECT_PAGES.includes(currentPath) ||
      isTrusteeAnonPath(currentPath)

    if (!userData && !isPublicPage) {
      navigate('/welcome')
      return
    }

    if (userData && isPublicPage && currentPath !== '/' && !isExcludedRedirect) {
      navigate('/dashboard')
      return
    }

    if (userData && currentPath === '/') {
      navigate('/dashboard')
    }
  }, [location.pathname, navigate])

  return (
    <main
      className="min-h-screen"
      style={{
        backgroundColor: themeColors.card,
        color: themeColors.charcoal,
      }}
    >
      <header
        className="sticky top-0 z-40 border-b"
        style={{
          backgroundColor: themeColors.card,
          borderColor: themeColors.border,
        }}
      >
        <div className="mx-auto flex w-full max-w-[480px] items-center justify-between px-3 py-4 sm:px-4 lg:px-0">
          <button
            type="button"
            onClick={() => {
              if (isLogoLocked) return
              navigate('/welcome')
            }}
            className={`flex items-center gap-2.5 transition-opacity duration-200 ${
              isLogoLocked
                ? 'cursor-default'
                : 'hover:opacity-80 active:scale-[0.98]'
            }`}
            aria-label={isLogoLocked ? undefined : 'Go to Home'}
            title={isLogoLocked ? undefined : 'Go to Home'}
            style={{ pointerEvents: isLogoLocked ? 'none' : 'auto' }}
          >
            <img
              src={LOGO_URL}
              alt="PennieWait"
              className="h-9 w-auto rounded-full object-contain"
              draggable={false}
            />

            <span
              className="font-mono text-[20px] font-bold tracking-[-0.07em]"
              style={{ color: themeColors.green }}
            >
              PENNIEWAIT
            </span>
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            className="relative flex h-9 w-9 items-center justify-center rounded-full transition-all duration-300 ease-in-out hover:opacity-80 active:scale-95"
            style={{
              backgroundColor: themeColors.background,
              color: themeColors.charcoal,
            }}
            aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
          >
            <span
              className="absolute flex items-center justify-center transition-all duration-300 ease-in-out"
              style={{
                transform: isDark
                  ? 'rotate(0deg) scale(1)'
                  : 'rotate(-90deg) scale(0)',
                opacity: isDark ? 1 : 0,
              }}
            >
              <Sun size={18} strokeWidth={2} />
            </span>

            <span
              className="absolute flex items-center justify-center transition-all duration-300 ease-in-out"
              style={{
                transform: isDark
                  ? 'rotate(90deg) scale(0)'
                  : 'rotate(0deg) scale(1)',
                opacity: isDark ? 0 : 1,
              }}
            >
              <Moon size={18} strokeWidth={2} />
            </span>
          </button>
        </div>
      </header>

      <section style={{ backgroundColor: themeColors.card }}>
        <div className="mx-auto w-full max-w-[480px] overflow-y-auto px-3 sm:px-4 lg:px-0">
          {children}
        </div>
      </section>

      <footer style={{ backgroundColor: themeColors.card }}>
        <div className="mx-auto w-full max-w-[480px] px-6 py-5">
          <p
            className="text-center text-[11px]"
            style={{ color: themeColors.light }}
          >
            PENNIEWAIT v1 @ {currentYear}
          </p>
        </div>
      </footer>
    </main>
  )
}
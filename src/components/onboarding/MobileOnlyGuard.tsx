
import { useEffect, useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'

const DEVICE_RESTRICTION_ENABLED =
  import.meta.env.VITE_DEVICE_RESTRICTION === 'true'

const MobileOnlyGuard = () => {
  const location = useLocation()
  const [isDesktop, setIsDesktop] = useState<boolean | null>(null)

  useEffect(() => {
    if (!DEVICE_RESTRICTION_ENABLED) {
      setIsDesktop(false)
      return
    }

    const userAgent = navigator.userAgent || ''

    const isIPad =
      /iPad/i.test(userAgent) ||
      (/Macintosh/i.test(userAgent) && navigator.maxTouchPoints > 1)

    const isAndroid = /Android/i.test(userAgent)
    const isIOS = /iPhone|iPod/i.test(userAgent)

    const isMobileOrTablet = isIPad || isAndroid || isIOS

    const isWindows = /Windows NT/i.test(userAgent)
    const isMac = /Macintosh|MacIntel|MacPPC|Mac68K/i.test(userAgent)

    const isLinuxDesktop =
      /Linux/i.test(userAgent) && !/Android/i.test(userAgent)

    const desktopDetected =
      !isMobileOrTablet &&
      (isWindows || isMac || isLinuxDesktop)

    setIsDesktop(desktopDetected)
  }, [])

  if (location.pathname === '/' || !DEVICE_RESTRICTION_ENABLED) {
    return <Outlet />
  }

  if (isDesktop === null) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white">
        <div className="text-center">
          <div className="w-8 h-8 border-4 border-green-700 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-sm text-gray-500">
            Loading PennieWait...
          </p>
        </div>
      </div>
    )
  }

  if (isDesktop) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 px-6">
        <div className="max-w-md w-full text-center">
          <div className="w-20 h-20 rounded-full bg-green-100 flex items-center justify-center mx-auto mb-6">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="36"
              height="36"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="text-green-700"
            >
              <rect x="2" y="3" width="20" height="14" rx="2" />
              <path d="M8 21h8" />
              <path d="M12 17v4" />
            </svg>
          </div>

          <h1 className="text-2xl font-bold text-gray-900 mb-3">
            PennieWait is designed for mobile
          </h1>

          <p className="text-gray-600 leading-relaxed mb-6">
            Please access your PennieWait account using a mobile
            phone or tablet. Laptops and desktop computers are
            currently not supported.
          </p>

          <a
            href="/"
            className="inline-flex items-center justify-center px-6 py-3 rounded-xl bg-green-700 text-white font-semibold hover:bg-green-800 transition-colors"
          >
            Back to Homepage
          </a>
        </div>
      </div>
    )
  }

  return <Outlet />
}

export default MobileOnlyGuard

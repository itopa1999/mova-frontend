
import {
  ArrowLeft,
  CalendarCheck,
  HelpCircle,
  Home,
  Info,
  Lock,
  RefreshCw,
  Wallet,
  Wand2,
  UserCheck,
  UsersRound,
} from 'lucide-react'
import { useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import Button from '../../components/ui/Button'
import AuthLayout from '../../components/layout/AuthLayout'
import { colors, darkColors } from '../../styles/tokens'
import RotatingTagline from '../../components/ui/RotatingTagline'
import { useTheme } from '../../hooks/useTheme'
import { welcome } from '../../services/auth/welcome'

export default function WelcomePage() {
  const navigate = useNavigate()
  const { isDark } = useTheme()
  const themeColors = isDark ? darkColors : colors

  const actionsRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    welcome()
  }, [])

  // Smoothly scroll to the Get Started / Login actions on entry
  useEffect(() => {
    const timer = window.setTimeout(() => {
      const el = actionsRef.current
      if (!el) return

      const prefersReducedMotion = window.matchMedia(
        '(prefers-reduced-motion: reduce)'
      ).matches

      el.scrollIntoView({
        behavior: prefersReducedMotion ? 'auto' : 'smooth',
        block: 'end',
      })
    }, 400)

    return () => window.clearTimeout(timer)
  }, [])

  return (
    <AuthLayout>
      <section className="flex flex-col py-10">
        <div>
          {/* Back to home link */}
          <button
            type="button"
            onClick={() => navigate('/')}
            className="group mb-5 inline-flex cursor-pointer items-center gap-2 text-[13px] font-medium transition-all hover:gap-3"
            style={{ color: themeColors.mid }}
          >
            <ArrowLeft size={15} />
            <span>Back to home</span>
          </button>

          <RotatingTagline />

          {/* Heading */}
          <h1
            className="mb-5 text-[36px] font-extrabold leading-[1.08] tracking-[-0.035em]"
            style={{ color: themeColors.charcoal }}
          >
            Too easy to spend
            <br />
            money meant for later?
          </h1>

          {/* Description */}
          <p
            className="max-w-[430px] text-[16px] leading-[1.65]"
            style={{ color: themeColors.mid }}
          >
            When all your money is available at once, it can be easy
            to spend more than you planned. Put money aside in a
            PENNIEWAIT wallet, set your release rules and schedule, and
            PENNIEWAIT makes it available when it is due.
          </p>

          {/* Links */}
          <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2">
            <button
              type="button"
              onClick={() => navigate('/how-it-works')}
              className="group flex cursor-pointer items-center gap-2 text-[14px] font-medium transition-all hover:gap-3"
              style={{ color: themeColors.green }}
            >
              <HelpCircle size={16} />
              <span>How it works</span>
              <span className="transition-transform group-hover:translate-x-1">
                →
              </span>
            </button>

            <button
              type="button"
              onClick={() => navigate('/about')}
              className="group flex cursor-pointer items-center gap-2 text-[14px] font-medium transition-all hover:gap-3"
              style={{ color: themeColors.green }}
            >
              <Info size={16} />
              <span>About PennieWait</span>
              <span className="transition-transform group-hover:translate-x-1">
                →
              </span>
            </button>
          </div>

          {/* Core features */}
          <div className="mt-8 space-y-5">
            {/* Feature 1 */}
            <div className="flex items-start gap-3">
              <div
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full"
                style={{ backgroundColor: themeColors.greenLight }}
              >
                <Lock size={17} strokeWidth={2} color={themeColors.green} />
              </div>

              <div>
                <p
                  className="text-[14px] font-semibold"
                  style={{ color: themeColors.charcoal }}
                >
                  Set money aside
                </p>

                <p
                  className="mt-0.5 text-[12px] leading-[1.5]"
                  style={{ color: themeColors.mid }}
                >
                  Move money into a wallet so it is not all
                  available to spend at once.
                </p>
              </div>
            </div>

            {/* Feature 2 */}
            <div className="flex items-start gap-3">
              <div
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full"
                style={{ backgroundColor: themeColors.greenLight }}
              >
                <Wallet size={17} strokeWidth={2} color={themeColors.green} />
              </div>

              <div>
                <p
                  className="text-[14px] font-semibold"
                  style={{ color: themeColors.charcoal }}
                >
                  Choose when money is released
                </p>

                <p
                  className="mt-0.5 text-[12px] leading-[1.5]"
                  style={{ color: themeColors.mid }}
                >
                  Choose the amount and timing. PENNIEWAIT follows the
                  release schedule you set.
                </p>
              </div>
            </div>

            {/* Feature 3 */}
            <div className="flex items-start gap-3">
              <div
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full"
                style={{ backgroundColor: themeColors.greenLight }}
              >
                <CalendarCheck
                  size={17}
                  strokeWidth={2}
                  color={themeColors.green}
                />
              </div>

              <div>
                <p
                  className="text-[14px] font-semibold"
                  style={{ color: themeColors.charcoal }}
                >
                  Money released on your terms
                </p>

                <p
                  className="mt-0.5 text-[12px] leading-[1.5]"
                  style={{ color: themeColors.mid }}
                >
                  When a release is due, PENNIEWAIT sends the money to
                  the destination you selected.
                </p>
              </div>
            </div>

            {/* Feature 4 — Templates */}
            <div className="flex items-start gap-3">
              <div
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full"
                style={{ backgroundColor: themeColors.greenLight }}
              >
                <Wand2 size={17} strokeWidth={2} color={themeColors.green} />
              </div>

              <div>
                <p
                  className="text-[14px] font-semibold"
                  style={{ color: themeColors.charcoal }}
                >
                  Start with a template
                </p>

                <p
                  className="mt-0.5 text-[12px] leading-[1.5]"
                  style={{ color: themeColors.mid }}
                >
                  Start with a preset wallet setup, then adjust
                  the amount and release schedule to suit you.
                </p>
              </div>
            </div>

            {/* Feature 5 — Automation */}
            <div className="flex items-start gap-3">
              <div
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full"
                style={{ backgroundColor: themeColors.greenLight }}
              >
                <RefreshCw
                  size={17}
                  strokeWidth={2}
                  color={themeColors.green}
                />
              </div>

              <div>
                <p
                  className="text-[14px] font-semibold"
                  style={{ color: themeColors.charcoal }}
                >
                  Keep your release rules running
                </p>

                <p
                  className="mt-0.5 text-[12px] leading-[1.5]"
                  style={{ color: themeColors.mid }}
                >
                  Where available, automation can refill a wallet
                  from your main balance based on the rules you set.
                </p>
              </div>
            </div>
          </div>

          {/* Additional PENNIEWAIT features */}
          <div className="mt-8">
            <p
              className="mb-4 text-[12px] font-semibold uppercase tracking-wider"
              style={{ color: themeColors.mid }}
            >
              More ways to manage money
            </p>

            <div className="space-y-4">
              {/* Trustee Wallet */}
              <div className="flex items-start gap-3">
                <div
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full"
                  style={{ backgroundColor: themeColors.greenLight }}
                >
                  <UserCheck
                    size={17}
                    strokeWidth={2}
                    color={themeColors.green}
                  />
                </div>

                <div>
                  <p
                    className="text-[14px] font-semibold"
                    style={{ color: themeColors.charcoal }}
                  >
                    Trustee Wallet
                  </p>

                  <p
                    className="mt-0.5 text-[12px] leading-[1.5]"
                    style={{ color: themeColors.mid }}
                  >
                    Set money aside for someone else, with a
                    designated trustee and agreed release rules
                    for the beneficiary.
                  </p>
                </div>
              </div>

              {/* Circle / AJo */}
              <div className="flex items-start gap-3">
                <div
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full"
                  style={{ backgroundColor: themeColors.greenLight }}
                >
                  <UsersRound
                    size={17}
                    strokeWidth={2}
                    color={themeColors.green}
                  />
                </div>

                <div>
                  <p
                    className="text-[14px] font-semibold"
                    style={{ color: themeColors.charcoal }}
                  >
                    Circle (AJo)
                  </p>

                  <p
                    className="mt-0.5 text-[12px] leading-[1.5]"
                    style={{ color: themeColors.mid }}
                  >
                    Contribute with a group, follow an agreed
                    contribution schedule, and receive payouts
                    according to the group's rotation.
                  </p>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => navigate('/about')}
              className="group mt-4 inline-flex cursor-pointer items-center gap-2 text-[13px] font-semibold transition-all hover:gap-3"
              style={{ color: themeColors.green }}
            >
              <span>Explore what PENNIEWAIT offers</span>
              <span className="transition-transform group-hover:translate-x-1">
                →
              </span>
            </button>
          </div>

          {/* Example */}
          <div
            className="mt-8 rounded-[18px] px-5 py-5"
            style={{ backgroundColor: themeColors.background }}
          >
            <div className="mb-4 flex items-center justify-between">
              <div>
                <p
                  className="text-[12px] font-medium"
                  style={{ color: themeColors.mid }}
                >
                  Your transportation
                </p>

                <p
                  className="mt-1 text-[14px] font-semibold"
                  style={{ color: themeColors.charcoal }}
                >
                  ₦30,000 in this wallet
                </p>
              </div>

              <div
                className="rounded-full px-3 py-1"
                style={{ backgroundColor: themeColors.greenLight }}
              >
                <span
                  className="text-[11px] font-semibold"
                  style={{ color: themeColors.green }}
                >
                  Active
                </span>
              </div>
            </div>

            <div
              className="flex items-center justify-between border-t pt-4"
              style={{ borderColor: themeColors.border }}
            >
              <div>
                <p className="text-[11px]" style={{ color: themeColors.mid }}>
                  Releases daily
                </p>

                <p
                  className="amount mt-1 text-[17px] font-medium"
                  style={{ color: themeColors.green }}
                >
                  ₦1,000
                </p>
              </div>

              <div className="text-right">
                <p className="text-[11px]" style={{ color: themeColors.mid }}>
                  Next release
                </p>

                <p
                  className="mt-1 text-[13px] font-semibold"
                  style={{ color: themeColors.charcoal }}
                >
                  Tomorrow
                </p>
              </div>
            </div>

            {/* Automation footer strip */}
            <div
              className="mt-4 flex items-center gap-2 rounded-[10px] px-3 py-2"
              style={{ backgroundColor: themeColors.greenLight }}
            >
              <RefreshCw
                size={13}
                strokeWidth={2.4}
                color={themeColors.green}
              />

              <span
                className="text-[11px] font-medium"
                style={{ color: themeColors.green }}
              >
                Automation on — follows your refill rule
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Actions — smooth-scrolled into view on mount */}
      <div
        ref={actionsRef}
        className="flex flex-col gap-3 pb-8"
      >
        <Button onClick={() => navigate('/auth/register')}>
          Get Started
        </Button>

        <Button
          variant="secondary"
          onClick={() => navigate('/auth/login')}
        >
          I already have an account
        </Button>

        {/* Go to home page */}
        <button
          type="button"
          onClick={() => navigate('/')}
          className="group mt-1 flex cursor-pointer items-center justify-center gap-2 text-[13px] font-medium transition-all hover:gap-3"
          style={{ color: themeColors.mid }}
        >
          <Home size={15} />
          <span>Go to home page</span>
          <span className="transition-transform group-hover:translate-x-1">
            →
          </span>
        </button>
      </div>
    </AuthLayout>
  )
}

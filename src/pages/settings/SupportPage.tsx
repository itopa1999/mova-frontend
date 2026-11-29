import {
  ArrowLeft,
  Mail,
  Phone,
  HelpCircle,
  Clock,
  CheckCircle,
  ChevronRight,
  Sparkles,
  MessageCircle,
} from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import AuthLayout from '../../components/layout/AuthLayout'
import { useTheme } from '../../hooks/useTheme'
import { useTawkTo } from '../../hooks/useTawkTo'
import { colors, darkColors } from '../../styles/tokens'

interface FAQItem {
  id: number
  question: string
  answer: string
}

const faqs: FAQItem[] = [
  {
    id: 1,
    question: 'How do I create a wallet?',
    answer: 'Go to the Wallets page and tap the "Create Wallet" button. Enter a name, target amount, and choose your release schedule.',
  },
  {
    id: 2,
    question: 'How does the controlled wallet work?',
    answer: 'A wallet keeps money you set aside separate from your main balance. Choose the amount and release schedule, and PENNIEWAIT makes the money available when it is due.',
  },
  {
    id: 3,
    question: 'What happens to unused money?',
    answer: 'When a release happens and you don\'t spend it, the amount stays inside the wallet as available balance. It does not roll over or stack — each new release simply adds to what\'s already available. You can spend it or withdraw it whenever you want.',
  },
  {
    id: 4,
    question: 'How do I add funds?',
    answer: 'Tap the "Add Funds" button on your Dashboard. Choose a payment gateway (Monnify, Paystack, or Flutterwave) and enter the amount.',
  },
  {
    id: 5,
    question: 'How do I confirm account actions?',
    answer: 'When an action requires confirmation, enter your transaction PIN in the app.',
  },
]

export default function SupportPage() {
  const navigate = useNavigate()
  const { isDark } = useTheme()
  const themeColors = isDark ? darkColors : colors

  // Load Tawk.to live chat on this page only
  useTawkTo()

  const [expandedFAQ, setExpandedFAQ] = useState<number | null>(null)

  const toggleFAQ = (id: number) => {
    setExpandedFAQ(expandedFAQ === id ? null : id)
  }

  const handleOpenChat = () => {
    // Open the Tawk.to widget programmatically
    if (window.Tawk_API && typeof (window.Tawk_API as { maximize?: () => void }).maximize === 'function') {
      ;(window.Tawk_API as { maximize: () => void }).maximize()
    }
  }

  const supportOptions = [
    {
      icon: MessageCircle,
      label: 'Live Chat',
      value: 'Chat with us now',
      action: handleOpenChat,
    },
    {
      icon: Mail,
      label: 'Email',
      value: 'support@penniewait.com',
      action: () => window.open('mailto:support@penniewait.com'),
    },
    {
      icon: Phone,
      label: 'Phone',
      value: '+234 800 000 0000',
      action: () => window.open('tel:+2348000000000'),
    },
  ]

  return (
    <AuthLayout>
      <div className="py-5" style={{ color: themeColors.charcoal }}>
        {/* Header */}
        <div className="mb-4 flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate('/dashboard/settings')}
            className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full transition-opacity hover:opacity-70"
            style={{ backgroundColor: themeColors.background }}
          >
            <ArrowLeft size={20} style={{ color: themeColors.charcoal }} />
          </button>
          <h1 className="text-[20px] font-bold" style={{ color: themeColors.charcoal }}>
            Help & Support
          </h1>
        </div>

        {/* Contact Options */}
        <div className="mb-6 grid grid-cols-3 gap-3">
          {supportOptions.map((option, index) => {
            const Icon = option.icon
            return (
              <button
                key={index}
                type="button"
                onClick={option.action}
                className="flex cursor-pointer flex-col items-center rounded-[16px] border p-3 text-center transition-all hover:opacity-80 active:scale-[0.98]"
                style={{
                  backgroundColor: themeColors.card,
                  borderColor: themeColors.border,
                }}
              >
                <div
                  className="mb-2 flex h-10 w-10 items-center justify-center rounded-full"
                  style={{
                    backgroundColor: isDark ? 'rgba(15, 185, 110, 0.2)' : 'rgba(15, 185, 110, 0.1)',
                    color: themeColors.green,
                  }}
                >
                  <Icon size={18} strokeWidth={2} />
                </div>
                <p
                  className="text-[11px] font-semibold"
                  style={{ color: themeColors.charcoal }}
                >
                  {option.label}
                </p>
                <p
                  className="mt-0.5 text-[10px]"
                  style={{ color: themeColors.mid }}
                >
                  {option.value}
                </p>
              </button>
            )
          })}
        </div>

        {/* FAQ Section */}
        <div className="mb-6">
          <div className="mb-3 flex items-center gap-2">
            <HelpCircle size={18} style={{ color: themeColors.green }} />
            <p className="text-[15px] font-bold" style={{ color: themeColors.charcoal }}>
              Frequently Asked Questions
            </p>
          </div>

          <div
            className="overflow-hidden rounded-[16px] border"
            style={{
              backgroundColor: themeColors.card,
              borderColor: themeColors.border,
            }}
          >
            {faqs.map((faq, index) => {
              const isExpanded = expandedFAQ === faq.id
              return (
                <div
                  key={faq.id}
                  style={{
                    borderBottom:
                      index < faqs.length - 1
                        ? `1px solid ${themeColors.border}`
                        : 'none',
                  }}
                >
                  <button
                    type="button"
                    onClick={() => toggleFAQ(faq.id)}
                    className="flex w-full cursor-pointer items-center justify-between px-4 py-3.5 text-left transition-all hover:opacity-80"
                  >
                    <span
                      className="text-[14px] font-medium"
                      style={{ color: themeColors.charcoal }}
                    >
                      {faq.question}
                    </span>
                    <ChevronRight
                      size={18}
                      style={{
                        color: themeColors.mid,
                        transform: isExpanded ? 'rotate(90deg)' : 'rotate(0deg)',
                        transition: 'transform 0.2s ease',
                      }}
                    />
                  </button>
                  {isExpanded && (
                    <div className="px-4 pb-4">
                      <p
                        className="text-[13px] leading-relaxed"
                        style={{ color: themeColors.mid }}
                      >
                        {faq.answer}
                      </p>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </div>

        {/* Quick Tips */}
        <div className="rounded-[16px] border p-4" style={{ borderColor: themeColors.border }}>
          <div className="flex items-start gap-3">
            <div
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full"
              style={{ backgroundColor: themeColors.greenLight }}
            >
              <Sparkles size={16} style={{ color: themeColors.green }} />
            </div>
            <div>
              <p className="text-[13px] font-semibold" style={{ color: themeColors.charcoal }}>
                Quick Tip
              </p>
              <p className="text-[12px]" style={{ color: themeColors.mid }}>
                Most issues can be resolved by checking our FAQ section above.
                For urgent matters, tap Live Chat or call our support line.
              </p>
            </div>
          </div>
        </div>

        {/* Response Time */}
        <div className="mt-4 flex items-center justify-center gap-2">
          <Clock size={14} style={{ color: themeColors.mid }} />
          <p className="text-[11px]" style={{ color: themeColors.mid }}>
            Response time: Usually within 2-4 hours
          </p>
          <CheckCircle size={14} style={{ color: themeColors.green }} />
        </div>
      </div>
    </AuthLayout>
  )
}
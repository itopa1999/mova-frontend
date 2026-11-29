import {
  Search,
  X,
  Check,
  ChevronDown,
  Banknote,
  AlertCircle,
  CheckCircle,
  Building2,
  Plus,
  Trash2,
  Info,
  Shield,
  Zap,
} from 'lucide-react'
import { useEffect, useState, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import AppLayout from '../../components/layout/AppLayout'
import BottomSheet from '../../components/ui/BottomSheet'
import Button from '../../components/ui/Button'
import BackButton from '../../components/ui/BackButton'
import PinModal from '../../components/ui/PinModal'
import { useTheme } from '../../hooks/useTheme'
import { useBottomSheet } from '../../hooks/useBottomSheet'
import { colors, darkColors } from '../../styles/tokens'
import {
  searchBanks,
  verifyBankAccount,
  saveBankAccount,
  getBankAccounts,
  deleteBankAccount,
  type Bank,
  type SavedBank,
} from '../../services/app/bank'
import { verifyPin } from '../../services/app/pin'
import { PinChallengeType } from '../../types/enums/pinChallengeType'
import { validateAccountNumber } from '../../utils/validation'

const WHY_BANKS_SEEN_KEY = 'penniewait_bank_intro_seen'

type SheetKey = 'whyBanks' | 'delete'

export default function BankPage() {
  const navigate = useNavigate()
  const { isDark } = useTheme()
  const themeColors = isDark ? darkColors : colors

  const sheet = useBottomSheet<SheetKey>()

  const [savedBanks, setSavedBanks] = useState<SavedBank[]>([])
  const [isLoadingBanks, setIsLoadingBanks] = useState(true)
  const [showAddBank, setShowAddBank] = useState(false)

  const [bankSearch, setBankSearch] = useState('')
  const [banks, setBanks] = useState<Bank[]>([])
  const [selectedBank, setSelectedBank] = useState<Bank | null>(null)
  const [accountNumber, setAccountNumber] = useState('')
  const [verifiedAccount, setVerifiedAccount] = useState<{
    accountNumber: string
    accountName: string
    bankInstitution: string
    bankCode: string
  } | null>(null)
  const [consent, setConsent] = useState(false)
  const [isVerifying, setIsVerifying] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [showDropdown, setShowDropdown] = useState(false)
  const [isSearching, setIsSearching] = useState(false)
  const [deletingId, setDeletingId] = useState<number | null>(null)

  const [isPinModalOpen, setIsPinModalOpen] = useState(false)
  const [isVerifyingPin, setIsVerifyingPin] = useState(false)

  const [bankToDelete, setBankToDelete] = useState<SavedBank | null>(null)
  const [isDeletePinModalOpen, setIsDeletePinModalOpen] = useState(false)
  const [isVerifyingDeletePin, setIsVerifyingDeletePin] = useState(false)

  const searchRef = useRef<HTMLDivElement>(null)
  const justSelectedRef = useRef(false)
  const knownAccountNamesRef = useRef<Record<string, string>>({})

  useEffect(() => {
    loadSavedBanks()
  }, [])

  useEffect(() => {
    const seen = localStorage.getItem(WHY_BANKS_SEEN_KEY)
    if (!seen) {
      const t = setTimeout(() => {
        sheet.open('whyBanks')
        localStorage.setItem(WHY_BANKS_SEEN_KEY, '1')
      }, 600)
      return () => clearTimeout(t)
    }
  }, [])

  const loadSavedBanks = async () => {
    setIsLoadingBanks(true)
    try {
      const response = await getBankAccounts()
      if (response.is_success && response.data) {
        const data = response.data.map((bank) => {
          if (bank.accountName?.trim()) {
            knownAccountNamesRef.current[bank.accountNumber] =
              bank.accountName.trim()
            return bank
          }
          const cached = knownAccountNamesRef.current[bank.accountNumber]
          if (cached) {
            return { ...bank, accountName: cached }
          }
          return bank
        })
        setSavedBanks(data)
      }
    } catch (error) {
      console.error('Error loading banks:', error)
    } finally {
      setIsLoadingBanks(false)
    }
  }

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        searchRef.current &&
        !searchRef.current.contains(event.target as Node)
      ) {
        setShowDropdown(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  useEffect(() => {
    if (justSelectedRef.current) {
      justSelectedRef.current = false
      return
    }

    if (!bankSearch.trim() || bankSearch.length < 2) {
      setBanks([])
      setShowDropdown(false)
      return
    }

    const timer = setTimeout(async () => {
      setIsSearching(true)
      try {
        const response = await searchBanks(bankSearch)
        if (response.is_success && response.data) {
          setBanks(response.data.banks || [])
          setShowDropdown(true)
        }
      } catch (error) {
        console.error('Error searching banks:', error)
      } finally {
        setIsSearching(false)
      }
    }, 1000)

    return () => clearTimeout(timer)
  }, [bankSearch])

  const handleSelectBank = (bank: Bank) => {
    justSelectedRef.current = true
    setSelectedBank(bank)
    setBankSearch(bank.name)
    setShowDropdown(false)
    setVerifiedAccount(null)
    setError(null)
  }

  const handleAccountNumberChange = (value: string) => {
    const numericValue = value.replace(/\D/g, '')
    if (numericValue.length <= 10) {
      setAccountNumber(numericValue)
      setVerifiedAccount(null)
      setError(null)
    }
  }

  const handleVerifyAccount = async () => {
    if (!selectedBank) {
      setError('Please select a bank first')
      return
    }

    const accountNumberError = validateAccountNumber(accountNumber)
    if (accountNumberError) {
      setError(accountNumberError)
      return
    }

    setIsVerifying(true)
    setError(null)

    try {
      const response = await verifyBankAccount({
        accountNumber: accountNumber,
        bankCode: selectedBank.code,
      })

      if (!response.is_success || !response.data) {
        setError(response.message || 'Account verification failed')
        return
      }

      const {
        accountNumber: verifiedNumber,
        accountName,
        bankInstitution,
        bankCode,
      } = response.data

      if (!verifiedNumber?.trim() || !accountName?.trim()) {
        setError(
          'Cannot verify bank account: Please check the details and try again.'
        )
        return
      }

      setVerifiedAccount({
        accountNumber: verifiedNumber,
        accountName,
        bankInstitution,
        bankCode,
      })

      knownAccountNamesRef.current[verifiedNumber] = accountName.trim()
    } catch (error) {
      console.error('Error verifying account:', error)
      setError('Failed to verify account. Please try again.')
    } finally {
      setIsVerifying(false)
    }
  }

  const handleSaveClick = () => {
    if (!verifiedAccount) {
      setError('Please verify your account first')
      return
    }

    if (!consent) {
      setError('You must give consent to save this account')
      return
    }

    setError(null)
    setIsPinModalOpen(true)
  }

  const handlePinVerification = async (pin: string) => {
    if (!verifiedAccount) {
      throw new Error('Please verify your account first')
    }

    const verifiedAccountNumber = verifiedAccount.accountNumber
    const verifiedBankCode = verifiedAccount.bankCode
    const verifiedAccountName = verifiedAccount.accountName
    const verifiedBankInstitution = verifiedAccount.bankInstitution

    setIsVerifyingPin(true)
    setIsSaving(true)
    setError(null)

    try {
      const pinResponse = await verifyPin({
        pin,
        platform: 'web',
        pinChallengeType: PinChallengeType.AddBankAccount,
      })

      if (!pinResponse.is_success) {
        throw new Error(
          pinResponse.message || 'Invalid PIN. Please try again.'
        )
      }

      const response = await saveBankAccount({
        accountNumber: verifiedAccountNumber,
        bankCode: verifiedBankCode,
        consent: true,
      })

      if (!response.is_success) {
        throw new Error(
          response.message || 'Failed to save bank account'
        )
      }

      if (response.data) {
        const savedId = response.data.id
        const savedAccountNumber =
          response.data.accountNumber || verifiedAccountNumber
        const savedAccountName =
          response.data.accountName?.trim() || verifiedAccountName
        const savedBankName =
          response.data.bankInstitution || verifiedBankInstitution

        knownAccountNamesRef.current[savedAccountNumber] = savedAccountName

        const newSaved: SavedBank = {
          id: savedId,
          accountNumber: savedAccountNumber,
          accountName: savedAccountName,
          bankName: savedBankName,
          bankImageUrl: selectedBank?.logo ?? '',
        }

        setSavedBanks((prev) => [
          newSaved,
          ...prev.filter((b) => b.id !== savedId),
        ])

        await loadSavedBanks()
      }

      const successEvent = new CustomEvent('showToast', {
        detail: {
          type: 'success',
          message: 'Bank account added successfully!',
        },
      })
      window.dispatchEvent(successEvent)

      setIsPinModalOpen(false)

      setShowAddBank(false)
      setBankSearch('')
      setSelectedBank(null)
      setAccountNumber('')
      setVerifiedAccount(null)
      setConsent(false)
      setError(null)
    } catch (err) {
      const errorEvent = new CustomEvent('showToast', {
        detail: {
          type: 'error',
          message:
            err instanceof Error
              ? err.message
              : 'Failed to save bank account. Please try again.',
        },
      })
      window.dispatchEvent(errorEvent)

      throw err
    } finally {
      setIsVerifyingPin(false)
      setIsSaving(false)
    }
  }

  const handleDeleteClick = (bank: SavedBank) => {
    setBankToDelete(bank)
    sheet.open('delete')
  }

  const handleDeleteConfirm = () => {
    sheet.close()
    setIsDeletePinModalOpen(true)
  }

  const handleDeletePinVerification = async (pin: string) => {
    if (!bankToDelete) {
      throw new Error('No bank account selected for deletion')
    }

    setIsVerifyingDeletePin(true)
    setDeletingId(bankToDelete.id)

    try {
      const pinResponse = await verifyPin({
        pin,
        platform: 'web',
        pinChallengeType: PinChallengeType.BankAccountDeletion,
      })

      if (!pinResponse.is_success) {
        throw new Error(
          pinResponse.message || 'Invalid PIN. Please try again.'
        )
      }

      const response = await deleteBankAccount(bankToDelete.id)

      if (!response.is_success) {
        throw new Error(
          response.message || 'Failed to delete bank account'
        )
      }

      const successEvent = new CustomEvent('showToast', {
        detail: {
          type: 'success',
          message: 'Bank account removed successfully!',
        },
      })
      window.dispatchEvent(successEvent)

      setIsDeletePinModalOpen(false)
      setBankToDelete(null)

      await loadSavedBanks()
    } catch (err) {
      const errorEvent = new CustomEvent('showToast', {
        detail: {
          type: 'error',
          message:
            err instanceof Error
              ? err.message
              : 'Failed to delete bank account. Please try again.',
        },
      })
      window.dispatchEvent(errorEvent)

      throw err
    } finally {
      setIsVerifyingDeletePin(false)
      setDeletingId(null)
    }
  }

  const maskAccountNumber = (value: string) => {
    if (!value) return ''
    const trimmed = value.trim()
    if (trimmed.length <= 4) return trimmed
    return '*'.repeat(trimmed.length - 4) + ' ' + trimmed.slice(-4)
  }

  if (isLoadingBanks) {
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

  return (
    <AppLayout>
      <div className="py-5" style={{ color: themeColors.charcoal }}>
        <div className="mb-6 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <BackButton onClick={() => navigate(-1)} variant="subtle" />
            <h1
              className="text-[20px] font-bold"
              style={{ color: themeColors.charcoal }}
            >
              Bank Accounts
            </h1>

            <button
              type="button"
              onClick={() => sheet.open('whyBanks')}
              className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full transition-all hover:opacity-70 active:scale-90"
              style={{
                backgroundColor: isDark
                  ? 'rgba(255,255,255,0.06)'
                  : 'rgba(0,0,0,0.04)',
                color: themeColors.mid,
              }}
              aria-label="Why we ask for your bank"
            >
              <Info size={14} strokeWidth={2.4} />
            </button>
          </div>
          {!showAddBank && (
            <button
              type="button"
              onClick={() => setShowAddBank(true)}
              className="flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1.5 text-[12px] sm:gap-2 sm:px-4 sm:py-2 sm:text-[13px] font-semibold transition-all hover:scale-105 active:scale-95"
              style={{
                backgroundColor: themeColors.green,
                color: '#FFFFFF',
              }}
            >
              <Plus className="h-4 w-4 sm:h-[18px] sm:w-[18px]" />
              Add Bank
            </button>
          )}
        </div>

        {showAddBank && (
          <div
            className="mb-6 rounded-[16px] border p-4"
            style={{
              backgroundColor: themeColors.card,
              borderColor: themeColors.border,
            }}
          >
            <div className="mb-4 flex items-center justify-between">
              <h2
                className="text-[16px] font-bold"
                style={{ color: themeColors.charcoal }}
              >
                Add New Bank Account
              </h2>
              <button
                type="button"
                onClick={() => {
                  setShowAddBank(false)
                  setBankSearch('')
                  setSelectedBank(null)
                  setAccountNumber('')
                  setVerifiedAccount(null)
                  setConsent(false)
                  setError(null)
                }}
                className="cursor-pointer rounded-full p-1 transition-all hover:opacity-70"
                style={{ color: themeColors.mid }}
              >
                <X size={20} />
              </button>
            </div>

            <div className="mb-4" ref={searchRef}>
              <label
                className="mb-2 block text-[13px] font-semibold"
                style={{ color: themeColors.charcoal }}
              >
                Select Bank
              </label>
              <div className="relative">
                <div
                  className="flex items-center rounded-[14px] border px-4 py-3 transition-all duration-200"
                  style={{
                    backgroundColor: themeColors.background,
                    borderColor: selectedBank
                      ? themeColors.green
                      : themeColors.border,
                  }}
                >
                  <Search size={18} style={{ color: themeColors.mid }} />
                  <input
                    type="text"
                    placeholder="Search for your bank..."
                    value={bankSearch}
                    onChange={(e) => {
                      setBankSearch(e.target.value)
                      if (selectedBank && e.target.value !== selectedBank.name) {
                        setSelectedBank(null)
                        setVerifiedAccount(null)
                      }
                    }}
                    onFocus={() =>
                      bankSearch.length >= 2 && setShowDropdown(true)
                    }
                    className="ml-2 w-full bg-transparent text-[14px] outline-none"
                    style={{ color: themeColors.charcoal }}
                  />
                  {isSearching && (
                    <div
                      className="h-4 w-4 animate-spin rounded-full border-2"
                      style={{
                        borderColor: themeColors.green,
                        borderTopColor: 'transparent',
                      }}
                    />
                  )}
                  {bankSearch && !isSearching && (
                    <button
                      type="button"
                      onClick={() => {
                        setBankSearch('')
                        setSelectedBank(null)
                        setBanks([])
                        setShowDropdown(false)
                      }}
                      className="cursor-pointer rounded-full p-0.5 transition-all hover:opacity-70"
                      style={{ color: themeColors.mid }}
                    >
                      <X size={16} />
                    </button>
                  )}
                  <ChevronDown size={18} style={{ color: themeColors.mid }} />
                </div>

                {showDropdown && banks.length > 0 && (
                  <div
                    className="absolute left-0 right-0 top-full z-10 mt-1 max-h-60 overflow-y-auto rounded-[14px] border shadow-lg"
                    style={{
                      backgroundColor: themeColors.card,
                      borderColor: themeColors.border,
                    }}
                  >
                    {banks.map((bank) => (
                      <button
                        key={bank.code}
                        type="button"
                        onClick={() => handleSelectBank(bank)}
                        className="flex w-full cursor-pointer items-center gap-3 px-4 py-3 text-left transition-all hover:opacity-80"
                        style={{
                          borderBottom: `1px solid ${themeColors.border}`,
                        }}
                      >
                        {bank.logo &&
                        bank.logo !==
                          'https://nigerianbanks.xyz/logo/default-image.png' ? (
                          <img
                            src={bank.logo}
                            alt={bank.name}
                            className="h-8 w-8 rounded-full object-contain"
                            onError={(e) => {
                              e.currentTarget.style.display = 'none'
                            }}
                          />
                        ) : (
                          <div
                            className="flex h-8 w-8 items-center justify-center rounded-full"
                            style={{
                              backgroundColor: isDark
                                ? 'rgba(15, 185, 110, 0.2)'
                                : 'rgba(15, 185, 110, 0.1)',
                              color: themeColors.green,
                            }}
                          >
                            <Building2 size={16} />
                          </div>
                        )}
                        <span
                          className="text-[14px]"
                          style={{ color: themeColors.charcoal }}
                        >
                          {bank.name}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {selectedBank && (
                <div
                  className="mt-2 flex items-center gap-2 rounded-[8px] px-3 py-1.5"
                  style={{
                    backgroundColor: themeColors.greenLight,
                    color: themeColors.green,
                  }}
                >
                  <Check size={14} />
                  <span className="text-[12px] font-medium">
                    Selected: {selectedBank.name}
                  </span>
                </div>
              )}
            </div>

            <div className="mb-4">
              <label
                className="mb-2 block text-[13px] font-semibold"
                style={{ color: themeColors.charcoal }}
              >
                Account Number
              </label>
              <div className="flex gap-3">
                <div
                  className="flex-1 rounded-[14px] border px-4 py-3"
                  style={{
                    backgroundColor: themeColors.background,
                    borderColor: verifiedAccount
                      ? themeColors.green
                      : themeColors.border,
                  }}
                >
                  <input
                    type="text"
                    inputMode="numeric"
                    value={accountNumber}
                    onChange={(e) =>
                      handleAccountNumberChange(e.target.value)
                    }
                    placeholder="Enter 10-digit account number"
                    className="w-full bg-transparent text-[14px] outline-none"
                    style={{ color: themeColors.charcoal }}
                    disabled={!!verifiedAccount}
                  />
                </div>
                <button
                  type="button"
                  onClick={handleVerifyAccount}
                  disabled={
                    !selectedBank ||
                    accountNumber.length < 10 ||
                    isVerifying ||
                    !!verifiedAccount
                  }
                  className="cursor-pointer rounded-[14px] px-4 py-3 text-[14px] font-semibold transition-all hover:opacity-80 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
                  style={{
                    backgroundColor: themeColors.green,
                    color: '#FFFFFF',
                  }}
                >
                  {isVerifying ? (
                    <div
                      className="h-5 w-5 animate-spin rounded-full border-2"
                      style={{
                        borderColor: '#FFFFFF',
                        borderTopColor: 'transparent',
                      }}
                    />
                  ) : (
                    'Verify'
                  )}
                </button>
              </div>

              {accountNumber.length === 10 &&
                !verifiedAccount &&
                !isVerifying && (
                  <p
                    className="mt-2 text-[11px] leading-relaxed"
                    style={{ color: themeColors.mid }}
                  >
                    Tap <strong>Verify</strong> to reveal the account name and
                    confirm it belongs to you.
                  </p>
                )}
            </div>

            {verifiedAccount && (
              <div
                className="mb-4 rounded-[14px] border-2 p-4"
                style={{
                  backgroundColor: themeColors.greenLight,
                  borderColor: themeColors.green,
                }}
              >
                <div className="flex items-start gap-3">
                  <div
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full"
                    style={{ backgroundColor: themeColors.green }}
                  >
                    <CheckCircle
                      size={22}
                      strokeWidth={2.4}
                      style={{ color: '#FFFFFF' }}
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p
                      className="text-[10px] font-bold uppercase tracking-wider"
                      style={{ color: themeColors.green }}
                    >
                      Verified Account
                    </p>
                    <p
                      className="mt-1 break-words text-[16px] font-bold leading-snug"
                      style={{ color: themeColors.charcoal }}
                    >
                      {verifiedAccount.accountName}
                    </p>
                    <p
                      className="mt-1 text-[12px]"
                      style={{ color: themeColors.mid }}
                    >
                      {maskAccountNumber(verifiedAccount.accountNumber)} ·{' '}
                      {verifiedAccount.bankInstitution}
                    </p>
                    <p
                      className="mt-2 text-[11px] italic leading-relaxed"
                      style={{ color: themeColors.mid }}
                    >
                      Confirm this is your name before saving.
                    </p>
                  </div>
                </div>
              </div>
            )}

            {error && (
              <div
                className="mb-4 rounded-[14px] border px-4 py-3"
                style={{
                  backgroundColor: themeColors.redBackground,
                  borderColor: themeColors.red,
                }}
              >
                <div className="flex items-start gap-2">
                  <AlertCircle
                    size={18}
                    style={{ color: themeColors.red }}
                    className="mt-0.5 shrink-0"
                  />
                  <p
                    className="text-[13px]"
                    style={{ color: themeColors.red }}
                  >
                    {error}
                  </p>
                </div>
              </div>
            )}

            {verifiedAccount && (
              <div className="mb-4">
                <label className="flex cursor-pointer items-start gap-3">
                  <input
                    type="checkbox"
                    checked={consent}
                    onChange={(e) => setConsent(e.target.checked)}
                    className="mt-0.5 h-5 w-5 shrink-0 cursor-pointer rounded-[4px] transition-all"
                    style={{
                      accentColor: themeColors.green,
                    }}
                  />
                  <span
                    className="text-[13px] leading-relaxed"
                    style={{ color: themeColors.mid }}
                  >
                    I confirm that this is my bank account and I consent to
                    PENNIEWAIT using it for receiving funds and processing
                    transactions.
                  </span>
                </label>
              </div>
            )}

            {verifiedAccount && (
              <Button
                type="button"
                onClick={handleSaveClick}
                loading={isSaving}
                loadingText="Saving..."
                disabled={!consent}
              >
                Save Bank Account
              </Button>
            )}
          </div>
        )}

        {savedBanks.length > 0 ? (
          <div className="space-y-3">
            {savedBanks.map((bank) => (
              <div
                key={bank.id || bank.accountNumber}
                className="flex items-center justify-between rounded-[16px] border p-4"
                style={{
                  backgroundColor: themeColors.card,
                  borderColor: themeColors.border,
                }}
              >
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  {bank.bankImageUrl ? (
                    <img
                      src={bank.bankImageUrl}
                      alt={bank.bankName}
                      className="h-10 w-10 shrink-0 rounded-full object-contain"
                      onError={(e) => {
                        e.currentTarget.style.display = 'none'
                      }}
                    />
                  ) : (
                    <div
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full"
                      style={{
                        backgroundColor: isDark
                          ? 'rgba(15, 185, 110, 0.2)'
                          : 'rgba(15, 185, 110, 0.1)',
                        color: themeColors.green,
                      }}
                    >
                      <Banknote size={18} strokeWidth={2} />
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <p
                      className="truncate text-[13px] font-semibold"
                      style={{ color: themeColors.charcoal }}
                    >
                      {bank.accountName?.trim() || 'Bank Account'}
                    </p>
                    <p
                      className="truncate text-[11px]"
                      style={{ color: themeColors.mid }}
                    >
                      {maskAccountNumber(bank.accountNumber)} ·{' '}
                      {bank.bankName}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleDeleteClick(bank)}
                  disabled={deletingId === bank.id}
                  className="ml-2 shrink-0 cursor-pointer rounded-full p-2 transition-all hover:opacity-70 disabled:cursor-not-allowed disabled:opacity-50"
                  style={{ color: themeColors.red }}
                  aria-label={`Delete ${bank.bankName} account`}
                >
                  {deletingId === bank.id ? (
                    <div
                      className="h-4 w-4 animate-spin rounded-full border-2"
                      style={{
                        borderColor: themeColors.red,
                        borderTopColor: 'transparent',
                      }}
                    />
                  ) : (
                    <Trash2 size={18} />
                  )}
                </button>
              </div>
            ))}
          </div>
        ) : (
          <div
            className="flex flex-col items-center justify-center rounded-[16px] border-2 border-dashed p-12 text-center"
            style={{
              backgroundColor: themeColors.card,
              borderColor: themeColors.border,
            }}
          >
            <Banknote
              size={48}
              strokeWidth={1.5}
              style={{ color: themeColors.mid }}
            />
            <p
              className="mt-4 text-[16px] font-semibold"
              style={{ color: themeColors.charcoal }}
            >
              No bank accounts added
            </p>
            <p
              className="mt-1 text-[13px]"
              style={{ color: themeColors.mid }}
            >
              Add a bank account to receive funds from your wallets
            </p>
            {!showAddBank && (
              <button
                type="button"
                onClick={() => setShowAddBank(true)}
                className="mt-6 flex cursor-pointer items-center gap-2 rounded-full px-6 py-2.5 text-[14px] font-semibold transition-all hover:scale-105 active:scale-95"
                style={{
                  backgroundColor: themeColors.green,
                  color: '#FFFFFF',
                }}
              >
                <Plus size={18} />
                Add Bank Account
              </button>
            )}
          </div>
        )}
      </div>

      <BottomSheet
        isOpen={sheet.activeSheet === 'whyBanks'}
        onClose={sheet.close}
        title="Why we need your bank account"
        icon={<Shield size={16} strokeWidth={2.4} />}
        footer={
          <button
            type="button"
            onClick={sheet.close}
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
          <p className="text-[13px] leading-[1.65]">
            PENNIEWAIT lets you set rules for when money in a wallet becomes
            available. Link a bank account to use it as a release destination
            or to withdraw wallet funds.
          </p>

          <div className="mt-4 space-y-3">
            <div className="flex items-start gap-3">
              <div
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full"
                style={{
                  backgroundColor: isDark
                    ? 'rgba(15, 185, 110, 0.15)'
                    : 'rgba(15, 185, 110, 0.08)',
                  color: themeColors.green,
                }}
              >
                <Zap size={15} strokeWidth={2.2} />
              </div>
              <div>
                <p
                  className="text-[13px] font-semibold"
                  style={{ color: themeColors.charcoal }}
                >
                  Releases go straight to your bank
                </p>
                <p className="mt-0.5 text-[12px] leading-[1.55]">
                  When a wallet hits its scheduled release, the money is
                  sent directly to the bank account you add here. That's the
                  whole point of PENNIEWAIT — you decide <em>when</em> money becomes
                  available, and it lands in your bank.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <div
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full"
                style={{
                  backgroundColor: isDark
                    ? 'rgba(15, 185, 110, 0.15)'
                    : 'rgba(15, 185, 110, 0.08)',
                  color: themeColors.green,
                }}
              >
                <Shield size={15} strokeWidth={2.2} />
              </div>
              <div>
                <p
                  className="text-[13px] font-semibold"
                  style={{ color: themeColors.charcoal }}
                >
                  You choose where money goes
                </p>
                <p className="mt-0.5 text-[12px] leading-[1.55]">
                  Every account is verified through your bank's official
                  service before it can be used. Add your own, or someone
                  else's — whoever you want your releases to land with.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <div
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full"
                style={{
                  backgroundColor: isDark
                    ? 'rgba(15, 185, 110, 0.15)'
                    : 'rgba(15, 185, 110, 0.08)',
                  color: themeColors.green,
                }}
              >
                <CheckCircle size={15} strokeWidth={2.2} />
              </div>
              <div>
                <p
                  className="text-[13px] font-semibold"
                  style={{ color: themeColors.charcoal }}
                >
                  No one else sees your details
                </p>
                <p className="mt-0.5 text-[12px] leading-[1.55]">
                  Your bank account is stored securely and never shown to
                  anyone else. We only use it to send you the money you've
                  scheduled.
                </p>
              </div>
            </div>
          </div>

          <p className="mt-4 text-[12px] leading-[1.55] italic">
            You can add, remove, or change your bank account anytime from
            this page.
          </p>
        </div>
      </BottomSheet>

      <PinModal
        isOpen={isPinModalOpen}
        title="Verify PIN"
        description="Enter your PIN to confirm saving this bank account."
        onClose={() => setIsPinModalOpen(false)}
        onVerify={handlePinVerification}
        isLoading={isVerifyingPin}
        maxLength={6}
      />

      <BottomSheet
        isOpen={sheet.activeSheet === 'delete'}
        onClose={() => {
          sheet.close()
          setBankToDelete(null)
        }}
        title="Remove bank account"
        icon={<Trash2 size={16} strokeWidth={2.4} />}
        footer={
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => {
                sheet.close()
                setBankToDelete(null)
              }}
              className="flex-1 rounded-[12px] border px-4 py-3 text-[14px] font-semibold transition-all hover:opacity-70"
              style={{
                borderColor: themeColors.border,
                backgroundColor: themeColors.card,
                color: themeColors.charcoal,
              }}
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleDeleteConfirm}
              className="flex flex-1 items-center justify-center gap-2 rounded-[12px] px-4 py-3 text-[14px] font-semibold transition-all hover:opacity-90 active:scale-[0.98]"
              style={{ backgroundColor: '#DC2626', color: '#FFFFFF' }}
            >
              <Trash2 size={15} strokeWidth={2.4} />
              Remove account
            </button>
          </div>
        }
      >
        <div style={{ color: themeColors.charcoal }}>
          <div
            className="rounded-[12px] border p-3"
            style={{
              backgroundColor: isDark ? 'rgba(239, 68, 68, 0.1)' : 'rgba(239, 68, 68, 0.05)',
              borderColor: isDark ? 'rgba(239, 68, 68, 0.3)' : 'rgba(239, 68, 68, 0.2)',
            }}
          >
            <p className="text-[13px] font-semibold" style={{ color: '#EF4444' }}>
              Remove {bankToDelete?.accountName}?
            </p>
            <p className="mt-1 text-[12px] leading-[1.5]" style={{ color: themeColors.mid }}>
              This action cannot be undone.
            </p>
          </div>

          {bankToDelete && (
            <div
              className="mt-3 rounded-[12px] border p-3"
              style={{
                backgroundColor: isDark ? 'rgba(255, 255, 255, 0.03)' : '#F9FAFB',
                borderColor: themeColors.border,
              }}
            >
              <p
                className="text-[11px] font-semibold uppercase tracking-wider"
                style={{ color: themeColors.mid }}
              >
                Account
              </p>
              <p
                className="mt-1 text-[13px] font-semibold"
                style={{ color: themeColors.charcoal }}
              >
                {bankToDelete.accountName}
              </p>
              <p
                className="text-[12px]"
                style={{ color: themeColors.mid }}
              >
                {maskAccountNumber(bankToDelete.accountNumber)} ·{' '}
                {bankToDelete.bankName}
              </p>
            </div>
          )}

          <div
            className="mt-3 flex items-start gap-2.5 rounded-[12px] border p-3"
            style={{
              backgroundColor: isDark ? 'rgba(245, 158, 11, 0.1)' : 'rgba(245, 158, 11, 0.05)',
              borderColor: isDark ? 'rgba(245, 158, 11, 0.3)' : 'rgba(245, 158, 11, 0.2)',
            }}
          >
            <AlertCircle
              size={16}
              className="mt-0.5 shrink-0"
              style={{ color: '#F59E0B' }}
            />
            <p className="text-[12px] leading-[1.55]" style={{ color: themeColors.charcoal }}>
              You'll be asked to enter your transaction PIN next to confirm this remov.
            </p>
          </div>
        </div>
      </BottomSheet>

      <PinModal
        isOpen={isDeletePinModalOpen}
        title="Confirm removal"
        description="Enter your transaction PIN to remove this bank account."
        onClose={() => {
          setIsDeletePinModalOpen(false)
          setBankToDelete(null)
        }}
        onVerify={handleDeletePinVerification}
        isLoading={isVerifyingDeletePin}
        maxLength={6}
      />
    </AppLayout>
  )
}
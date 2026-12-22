import { useState, type FormEvent } from 'react'
import { useToastActions } from '~/context/ToastContext'
import {
  disableMfa,
  enrollMfa,
  regenerateMfaRecoveryCodes,
  verifyMfaEnrollment,
  type MfaEnrollResponse,
} from '~/services/adminApi'

export type TwoFactorActionMode = 'none' | 'regenerate' | 'disable'

export function useTwoFactorState(onStatusChange: () => Promise<void>) {
  const { showToast } = useToastActions()

  const [enrollData, setEnrollData] = useState<MfaEnrollResponse | null>(null)
  const [verifyCode, setVerifyCode] = useState('')
  const [copiedSecret, setCopiedSecret] = useState(false)

  const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null)
  const [copiedCodes, setCopiedCodes] = useState(false)

  const [actionMode, setActionMode] = useState<TwoFactorActionMode>('none')
  const [actionPassword, setActionPassword] = useState('')
  const [actionCode, setActionCode] = useState('')

  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleStartEnroll = async () => {
    if (busy) return
    setError(null)
    setBusy(true)
    try {
      const data = await enrollMfa()
      setEnrollData(data)
      setVerifyCode('')
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Չհաջողվեց սկսել 2FA կարգավորումը',
      )
    } finally {
      setBusy(false)
    }
  }

  const handleVerifyEnroll = async (e: FormEvent) => {
    e.preventDefault()
    if (busy) return
    const cleanCode = verifyCode.replace(/\s+/g, '')
    if (!/^\d{6}$/.test(cleanCode)) {
      setError('Մուտքագրեք Google Authenticator-ի 6-նիշանոց կոդը')
      return
    }
    setError(null)
    setBusy(true)
    try {
      const res = await verifyMfaEnrollment(cleanCode)
      setEnrollData(null)
      setVerifyCode('')
      setRecoveryCodes(res.recoveryCodes)
      await onStatusChange()
      showToast('Google Authenticator երկփուլային պաշտպանությունը միացվեց')
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Հաստատման կոդը սխալ է կամ ժամկետանց',
      )
    } finally {
      setBusy(false)
    }
  }

  const handleCopySecret = async () => {
    if (!enrollData?.secret) return
    await navigator.clipboard.writeText(enrollData.secret)
    setCopiedSecret(true)
    setTimeout(() => setCopiedSecret(false), 2000)
  }

  const handleCopyRecoveryCodes = async () => {
    if (!recoveryCodes?.length) return
    await navigator.clipboard.writeText(recoveryCodes.join('\n'))
    setCopiedCodes(true)
    showToast('Վերականգնման կոդերը պատճենվեցին')
    setTimeout(() => setCopiedCodes(false), 2000)
  }

  const handleDownloadRecoveryCodes = () => {
    if (!recoveryCodes?.length) return
    const content = [
      'Plus-Minus Admin Panel — 2FA Վերականգնման Կոդեր',
      `Ստեղծվել է՝ ${new Date().toLocaleString('hy-AM')}`,
      'Յուրաքանչյուր կոդ օգտագործվում է միայն մեկ անգամ։ Պահեք ապահով վայրում։',
      '',
      ...recoveryCodes,
    ].join('\n')
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = 'plusminus-2fa-recovery-codes.txt'
    link.click()
    URL.revokeObjectURL(url)
  }

  const handleProtectedAction = async (e: FormEvent) => {
    e.preventDefault()
    if (busy || actionMode === 'none') return
    const cleanCode = actionCode.replace(/\s+/g, '')
    if (!actionPassword) {
      setError('Մուտքագրեք ընթացիկ գաղտնաբառը')
      return
    }
    if (!/^\d{6}$/.test(cleanCode)) {
      setError('Մուտքագրեք Google Authenticator-ի 6-նիշանոց կոդը')
      return
    }
    setError(null)
    setBusy(true)
    try {
      if (actionMode === 'disable') {
        await disableMfa({ password: actionPassword, code: cleanCode })
        setRecoveryCodes(null)
        showToast('Երկփուլային անվտանգությունն անջատվեց')
      } else {
        const res = await regenerateMfaRecoveryCodes({
          password: actionPassword,
          code: cleanCode,
        })
        setRecoveryCodes(res.recoveryCodes)
        showToast('Նոր վերականգնման կոդերը ստեղծվեցին')
      }
      setActionMode('none')
      setActionPassword('')
      setActionCode('')
      await onStatusChange()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Գործողությունը ձախողվեց')
    } finally {
      setBusy(false)
    }
  }

  const cancelEnroll = () => {
    setEnrollData(null)
    setVerifyCode('')
    setError(null)
  }

  const toggleActionMode = (mode: 'regenerate' | 'disable') => {
    setError(null)
    setActionPassword('')
    setActionCode('')
    setActionMode((prev) => (prev === mode ? 'none' : mode))
  }

  const cancelProtectedAction = () => {
    setActionMode('none')
    setError(null)
  }

  const dismissRecoveryCodes = () => setRecoveryCodes(null)

  return {
    enrollData,
    verifyCode,
    setVerifyCode,
    copiedSecret,
    recoveryCodes,
    copiedCodes,
    actionMode,
    actionPassword,
    setActionPassword,
    actionCode,
    setActionCode,
    busy,
    error,
    handleStartEnroll,
    handleVerifyEnroll,
    handleCopySecret,
    handleCopyRecoveryCodes,
    handleDownloadRecoveryCodes,
    handleProtectedAction,
    cancelEnroll,
    toggleActionMode,
    cancelProtectedAction,
    dismissRecoveryCodes,
  }
}

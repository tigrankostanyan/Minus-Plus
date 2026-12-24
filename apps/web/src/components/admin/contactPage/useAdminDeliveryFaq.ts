import { useCallback, useEffect, useState } from 'react'
import { useRouter } from '@tanstack/react-router'
import { useToastActions } from '~/context/ToastContext'
import { createFaq, deleteFaq, getAdminFaqs, updateFaq } from '~/services/adminApi'
import type { FaqItem } from '~/types/shop'

export function useAdminDeliveryFaq() {
  const router = useRouter()
  const { showToast } = useToastActions()

  const [faqs, setFaqs] = useState<FaqItem[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  const [adding, setAdding] = useState(false)
  const [newQuestion, setNewQuestion] = useState('')
  const [newAnswer, setNewAnswer] = useState('')

  const [editingId, setEditingId] = useState<number | null>(null)
  const [editQuestion, setEditQuestion] = useState('')
  const [editAnswer, setEditAnswer] = useState('')

  const [deleteTarget, setDeleteTarget] = useState<FaqItem | null>(null)
  const [deleting, setDeleting] = useState(false)

  const loadFaqs = useCallback(async () => {
    setLoading(true)
    try {
      const list = await getAdminFaqs()
      setFaqs(list)
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'ՀՏՀ բեռնման սխալ', 'Սխալ')
    } finally {
      setLoading(false)
    }
  }, [showToast])

  useEffect(() => {
    void loadFaqs()
  }, [loadFaqs])

  const startAdding = () => {
    setEditingId(null)
    setNewQuestion('')
    setNewAnswer('')
    setAdding(true)
  }

  const cancelAdding = () => {
    setAdding(false)
    setNewQuestion('')
    setNewAnswer('')
  }

  const handleCreate = async () => {
    const question = newQuestion.trim()
    const answer = newAnswer.trim()
    if (!question || !answer) {
      showToast('Լրացրեք թե՛ հարցը, թե՛ պատասխանը', 'Սխալ')
      return
    }
    if (saving) return
    setSaving(true)
    try {
      const created = await createFaq({ question, answer, category: 'Առաքում' })
      setFaqs((prev) => [...prev, created])
      cancelAdding()
      void router.invalidate()
      showToast('Նոր հարցը հաջողությամբ ավելացվեց')
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Ավելացման սխալ', 'Սխալ')
    } finally {
      setSaving(false)
    }
  }

  const startEditing = (faq: FaqItem) => {
    setAdding(false)
    setEditingId(faq.id)
    setEditQuestion(faq.question)
    setEditAnswer(faq.answer)
  }

  const cancelEditing = () => {
    setEditingId(null)
    setEditQuestion('')
    setEditAnswer('')
  }

  const handleUpdate = async () => {
    if (editingId === null) return
    const question = editQuestion.trim()
    const answer = editAnswer.trim()
    if (!question || !answer) {
      showToast('Լրացրեք թե՛ հարցը, թե՛ պատասխանը', 'Սխալ')
      return
    }
    if (saving) return
    setSaving(true)
    try {
      const updated = await updateFaq(editingId, { question, answer })
      setFaqs((prev) => prev.map((item) => (item.id === editingId ? updated : item)))
      cancelEditing()
      void router.invalidate()
      showToast('Հարցը հաջողությամբ թարմացվեց')
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Թարմացման սխալ', 'Սխալ')
    } finally {
      setSaving(false)
    }
  }

  const handleConfirmDelete = async () => {
    if (!deleteTarget || deleting) return
    setDeleting(true)
    try {
      await deleteFaq(deleteTarget.id)
      setFaqs((prev) => prev.filter((item) => item.id !== deleteTarget.id))
      if (editingId === deleteTarget.id) cancelEditing()
      setDeleteTarget(null)
      void router.invalidate()
      showToast('Հարցը ջնջվեց')
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Ջնջման սխալ', 'Սխալ')
    } finally {
      setDeleting(false)
    }
  }

  return {
    faqs,
    loading,
    saving,
    adding,
    newQuestion,
    setNewQuestion,
    newAnswer,
    setNewAnswer,
    startAdding,
    cancelAdding,
    handleCreate,
    editingId,
    editQuestion,
    setEditQuestion,
    editAnswer,
    setEditAnswer,
    startEditing,
    cancelEditing,
    handleUpdate,
    deleteTarget,
    setDeleteTarget,
    deleting,
    handleConfirmDelete,
  }
}

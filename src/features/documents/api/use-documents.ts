import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import type { AppDocument, DocumentStatus } from '../types'

const DOCUMENTS_QUERY_KEY = 'documents'
const LOCAL_STORAGE_KEY = 'apmee_fallback_documents'

function getLocalFallback(): AppDocument[] {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY)
    return raw ? JSON.parse(raw) : []
  } catch {
    return []
  }
}

function saveLocalFallback(docs: AppDocument[]) {
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(docs))
  } catch {
    // ignore
  }
}

export function useDocuments() {
  return useQuery({
    queryKey: [DOCUMENTS_QUERY_KEY],
    queryFn: async () => {
      const localDocs = getLocalFallback().filter((d) => !d.deleted_at)
      try {
        const { data, error } = await (supabase as any)
          .from('documents')
          .select('*')
          .is('deleted_at', null)
          .order('created_at', { ascending: false })

        if (error) {
          // If table doesn't exist in Supabase yet, use local fallback
          if (isMissingTableError(error)) {
            console.warn('Tabela documents ainda não existe no Supabase. A usar armazenamento local.')
            return localDocs
          }
          throw error
        }

        const supabaseDocs = (data || []) as AppDocument[]
        if (supabaseDocs.length === 0) {
          return localDocs
        }

        const supabaseIds = new Set(supabaseDocs.map((d) => d.id))
        const remainingLocal = localDocs.filter((d) => !supabaseIds.has(d.id))
        return [...supabaseDocs, ...remainingLocal]
      } catch (err: any) {
        console.warn('Falha ao carregar documentos do Supabase, a recorrer ao fallback local:', err)
        return localDocs
      }
    },
  })
}

export async function uploadDocumentFile(file: File): Promise<{
  fileUrl: string
  fileName: string
  fileSize: number
  fileType: string
}> {
  const safeName = file.name.replace(/[^a-zA-Z0-9.-]/g, '_')
  const storagePath = `${Date.now()}-${Math.random().toString(36).substring(2, 7)}-${safeName}`

  let uploadSuccess = false
  let publicUrl = ''

  // 1. Try 'documents' bucket
  try {
    const { error: docBucketError } = await (supabase as any).storage
      .from('documents')
      .upload(storagePath, file)

    if (!docBucketError) {
      const { data } = (supabase as any).storage
        .from('documents')
        .getPublicUrl(storagePath)
      publicUrl = data?.publicUrl || ''
      uploadSuccess = true
    }
  } catch {
    // Continue to fallback
  }

  // 2. If 'documents' bucket failed, try 'receipts' bucket which exists
  if (!uploadSuccess) {
    try {
      const { error: receiptsError } = await (supabase as any).storage
        .from('receipts')
        .upload(storagePath, file)

      if (!receiptsError) {
        const { data } = (supabase as any).storage
          .from('receipts')
          .getPublicUrl(storagePath)
        publicUrl = data?.publicUrl || ''
        uploadSuccess = true
      }
    } catch {
      // Continue to fallback
    }
  }

  // 3. If storage upload failed completely, convert to Data URL for resilience
  if (!uploadSuccess || !publicUrl) {
    publicUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => resolve(reader.result as string)
      reader.onerror = reject
      reader.readAsDataURL(file)
    })
  }

  return {
    fileUrl: publicUrl,
    fileName: file.name,
    fileSize: file.size,
    fileType: file.type || 'application/octet-stream',
  }
}

/**
 * True only when the `documents` table does not exist in Supabase yet.
 * That is the one case where saving to localStorage is legitimate; any other
 * error (RLS, validation, network) must reach the user instead of being hidden.
 */
export function isMissingTableError(error: { code?: string; message?: string } | null | undefined): boolean {
  if (!error) return false
  // PGRST205 = table not in PostgREST's schema cache. PGRST204 (missing *column*,
  // same "schema cache" wording) must NOT count, or the data would be hidden locally.
  if (error.code === '42P01' || error.code === 'PGRST205') return true
  if (error.code) return false
  const msg = error.message ?? ''
  return (
    msg.includes('relation "documents" does not exist') ||
    (msg.includes('schema cache') && msg.includes('table'))
  )
}

export type CreateDocumentPayload = {
  title: string
  file_name: string
  file_url: string
  file_size?: number
  file_type?: string
  category: string
  status: DocumentStatus
  notes?: string | null
}

/**
 * Removes a file previously uploaded to the `documents` or `receipts` bucket.
 * Data URLs (upload fallback) and foreign URLs are ignored. Best effort: never throws.
 */
export async function removeStoredFile(fileUrl?: string | null): Promise<void> {
  if (!fileUrl) return
  const match = fileUrl.match(/\/storage\/v1\/object\/(?:public|sign)\/(documents|receipts)\/([^?#]+)/)
  if (!match) return
  try {
    const { error } = await (supabase as any).storage.from(match[1]).remove([decodeURIComponent(match[2])])
    if (error) console.warn('Não foi possível remover ficheiro do storage:', error)
  } catch (err) {
    console.warn('Não foi possível remover ficheiro do storage:', err)
  }
}

export async function createDocument(payload: CreateDocumentPayload): Promise<AppDocument> {
  const { data: { session } } = await supabase.auth.getSession()
  const user = session?.user

  const docData = {
    ...payload,
    uploaded_by: user?.id || null,
    uploaded_by_name: user?.user_metadata?.full_name || user?.email?.split('@')[0] || 'Utilizador',
  }

  const { data, error } = await (supabase as any)
    .from('documents')
    .insert(docData)
    .select()
    .single()

  if (error) {
    if (!isMissingTableError(error)) {
      // The file was already uploaded; without a row pointing to it, it would be orphaned.
      // Only clean up when the database clearly rejected the row (error has a Postgres/PostgREST
      // code). A code-less error is a network/timeout failure: the row may have been committed,
      // and deleting the file would leave it pointing to nothing.
      if (error.code) await removeStoredFile(payload.file_url)
      throw error
    }
    const now = new Date().toISOString()
    const localDoc: AppDocument = {
      id: crypto.randomUUID(),
      ...docData,
      created_at: now,
      updated_at: now,
    }
    saveLocalFallback([localDoc, ...getLocalFallback()])
    return localDoc
  }

  return data as AppDocument
}

export async function updateDocument({
  id,
  ...updates
}: Partial<AppDocument> & { id: string }): Promise<AppDocument> {
  // Documents that only exist locally (created while the table was missing) are updated locally.
  const local = getLocalFallback()
  if (local.some((d) => d.id === id)) {
    const updated = local.map((d) =>
      d.id === id ? { ...d, ...updates, updated_at: new Date().toISOString() } : d
    )
    saveLocalFallback(updated)
    return updated.find((d) => d.id === id)!
  }

  const { data, error } = await (supabase as any)
    .from('documents')
    .update({
      ...updates,
      updated_at: new Date().toISOString(),
    })
    .eq('id', id)
    .select()
    .single()

  if (error) throw error
  return data as AppDocument
}

export function useCreateDocument() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: createDocument,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [DOCUMENTS_QUERY_KEY] })
    },
  })
}

export function useUpdateDocument() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: updateDocument,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [DOCUMENTS_QUERY_KEY] })
    },
  })
}

/**
 * Deletes a document row (hard delete, falling back to soft delete when RLS forbids DELETE).
 * The file is removed from Storage only after a confirmed hard delete: a soft-deleted row
 * still points to it, and a failed delete must never leave a dead link.
 */
export async function deleteDocument(id: string): Promise<string> {
  // Local-only documents (created while the table was missing)
  const local = getLocalFallback()
  const localDoc = local.find((d) => d.id === id)
  saveLocalFallback(local.filter((d) => d.id !== id))

  // Read the file URL from the database: the React Query cache has already been emptied
  // by the optimistic update in onMutate, so it cannot be used here.
  let fileUrl: string | null | undefined = localDoc?.file_url
  if (!fileUrl) {
    const { data } = await (supabase as any)
      .from('documents')
      .select('file_url')
      .eq('id', id)
      .maybeSingle()
    fileUrl = data?.file_url
  }

  // count: RLS can filter the row out of a DELETE without any error (0 rows affected).
  const { error: hardErr, count: hardCount } = await (supabase as any)
    .from('documents')
    .delete({ count: 'exact' })
    .eq('id', id)

  const hardDeleted = !hardErr && hardCount !== 0
  if (!hardDeleted) {
    console.warn('Hard delete falhou no Supabase, a tentar soft-delete (deleted_at):', hardErr)
    // Soft-delete WITHOUT .select(): RETURNING would run the SELECT RLS policy on the row,
    // which fails since deleted_at IS NOT NULL.
    const { error: softErr, count: softCount } = await (supabase as any)
      .from('documents')
      .update({ deleted_at: new Date().toISOString() }, { count: 'exact' })
      .eq('id', id)

    if (softErr || softCount === 0) {
      // A local-only document has no row in Supabase: it is gone once removed locally,
      // so its uploaded file (if any) would otherwise be orphaned.
      if (localDoc && !softErr) {
        await removeStoredFile(fileUrl)
        return id
      }
      console.error('Ambos os métodos de remoção falharam no Supabase:', { hardErr, softErr })
      throw new Error(
        hardErr?.message || softErr?.message || 'Sem permissão para eliminar este documento.'
      )
    }
    return id
  }

  await removeStoredFile(fileUrl)
  return id
}

export function useDeleteDocument() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: deleteDocument,
    onMutate: async (id: string) => {
      // Optimistic update: cancel ongoing refetches and immediately remove doc from cache
      await queryClient.cancelQueries({ queryKey: [DOCUMENTS_QUERY_KEY] })
      const previousDocs = queryClient.getQueryData<AppDocument[]>([DOCUMENTS_QUERY_KEY])

      queryClient.setQueryData<AppDocument[]>([DOCUMENTS_QUERY_KEY], (old = []) =>
        old.filter((d) => d.id !== id)
      )

      return { previousDocs }
    },
    onError: (_err, _id, context) => {
      // Rollback to previous docs on failure
      if (context?.previousDocs) {
        queryClient.setQueryData([DOCUMENTS_QUERY_KEY], context.previousDocs)
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: [DOCUMENTS_QUERY_KEY] })
    },
  })
}

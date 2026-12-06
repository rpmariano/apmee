import { beforeEach, describe, expect, it, vi } from 'vitest'

// Resultado devolvido pelo `.single()` da próxima chamada ao Supabase.
let nextResult: { data: unknown; error: { code?: string; message?: string } | null }

vi.mock('@/lib/supabase', () => {
  const chain = {
    insert: () => chain,
    update: () => chain,
    eq: () => chain,
    select: () => chain,
    single: async () => nextResult,
  }
  return {
    supabase: {
      auth: {
        getSession: async () => ({
          data: { session: { user: { id: 'u1', email: 'rui@apmee.pt', user_metadata: {} } } },
        }),
      },
      from: () => chain,
    },
  }
})

import { createDocument, isMissingTableError, updateDocument } from './use-documents'

const LOCAL_KEY = 'apmee_fallback_documents'
const store = new Map<string, string>()

beforeEach(() => {
  store.clear()
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  })
})

const payload = {
  title: 'Ata',
  file_name: 'ata.pdf',
  file_url: 'https://example/ata.pdf',
  category: 'Atas',
  status: 'em_uso' as const,
}

const rlsError = { code: '42501', message: 'new row violates row-level security policy' }

describe('isMissingTableError', () => {
  it('só reconhece a tabela em falta', () => {
    expect(isMissingTableError({ code: '42P01' })).toBe(true)
    expect(
      isMissingTableError({ code: 'PGRST205', message: "Could not find the table 'public.documents' in the schema cache" })
    ).toBe(true)
    expect(isMissingTableError({ message: "Could not find the table 'public.documents' in the schema cache" })).toBe(true)
    // Coluna em falta usa a mesma frase "schema cache", mas não é tabela em falta
    expect(
      isMissingTableError({ code: 'PGRST204', message: "Could not find the 'notes' column of 'documents' in the schema cache" })
    ).toBe(false)
    expect(isMissingTableError(rlsError)).toBe(false)
    expect(isMissingTableError(null)).toBe(false)
  })
})

describe('createDocument', () => {
  it('propaga um erro de RLS em vez de guardar só no browser', async () => {
    nextResult = { data: null, error: rlsError }
    await expect(createDocument(payload)).rejects.toMatchObject({ code: '42501' })
    expect(store.get(LOCAL_KEY)).toBeUndefined()
  })

  it('guarda localmente quando a tabela não existe', async () => {
    nextResult = { data: null, error: { code: '42P01', message: 'relation "documents" does not exist' } }
    const doc = await createDocument(payload)
    expect(doc.title).toBe('Ata')
    expect(JSON.parse(store.get(LOCAL_KEY)!)).toHaveLength(1)
  })

  it('devolve o documento do Supabase quando corre bem', async () => {
    nextResult = { data: { id: 'd1', ...payload }, error: null }
    await expect(createDocument(payload)).resolves.toMatchObject({ id: 'd1' })
  })
})

describe('updateDocument', () => {
  it('propaga erros do Supabase (ex.: RLS, 0 linhas)', async () => {
    nextResult = { data: null, error: { code: 'PGRST116', message: 'JSON object requested, multiple (or no) rows returned' } }
    await expect(updateDocument({ id: 'd1', title: 'Novo' })).rejects.toMatchObject({ code: 'PGRST116' })
    expect(store.get(LOCAL_KEY)).toBeUndefined()
  })

  it('atualiza localmente um documento que só existe no browser', async () => {
    store.set(LOCAL_KEY, JSON.stringify([{ id: 'local1', title: 'Antigo' }]))
    const doc = await updateDocument({ id: 'local1', title: 'Novo' })
    expect(doc.title).toBe('Novo')
    expect(JSON.parse(store.get(LOCAL_KEY)!)[0].title).toBe('Novo')
  })
})

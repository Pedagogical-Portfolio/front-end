import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { HiOutlineBuildingLibrary } from 'react-icons/hi2'
import { Button, EmptyState, Input, PencilLoader } from '@/components/ui'
import { PageContainer, PageTransition } from '@/components/layout'
import { useToast } from '@/hooks/useToast'
import { confirmDiscard, useUnsavedChangesGuard } from '@/hooks/useUnsavedChangesGuard'
import { ApiError } from '@/services/apiClient'
import {
  fetchEducationNetwork,
  fetchEducationNetworkLogo,
  updateEducationNetwork,
  uploadEducationNetworkLogo,
} from '@/services/educationNetworkService'

const schema = z.object({
  name: z.string().min(1, 'Informe o nome da rede'),
  brandLine: z.string(),
  headerLine1: z.string(),
  headerLine2: z.string(),
  headerLine3: z.string(),
  footerLine: z.string(),
})

type FormValues = z.infer<typeof schema>

// Identidade institucional usada no cabeçalho e rodapé do relatório
// oficial. É configuração de DADOS, não código: outra prefeitura passa a
// usar o sistema preenchendo esta tela, sem nenhuma alteração de código.
// Deixar tudo em branco devolve o documento ao cabeçalho genérico.
export function InstitutionalIdentityPage() {
  const { showToast } = useToast()
  const queryClient = useQueryClient()
  const [logoFile, setLogoFile] = useState<File | null>(null)

  const networkQuery = useQuery({
    queryKey: ['education-network'],
    queryFn: fetchEducationNetwork,
  })

  const hasLogo = Boolean(networkQuery.data?.logoPath)
  const logoQuery = useQuery({
    queryKey: ['education-network-logo', networkQuery.data?.logoPath],
    queryFn: fetchEducationNetworkLogo,
    enabled: hasLogo,
  })

  useEffect(() => {
    const url = logoQuery.data
    return () => {
      if (url) URL.revokeObjectURL(url)
    }
  }, [logoQuery.data])

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isDirty },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: '',
      brandLine: '',
      headerLine1: '',
      headerLine2: '',
      headerLine3: '',
      footerLine: '',
    },
  })
  useUnsavedChangesGuard(isDirty)

  useEffect(() => {
    const network = networkQuery.data
    if (!network) return
    reset({
      name: network.name,
      brandLine: network.brandLine ?? '',
      headerLine1: network.headerLine1 ?? '',
      headerLine2: network.headerLine2 ?? '',
      headerLine3: network.headerLine3 ?? '',
      footerLine: network.footerLine ?? '',
    })
  }, [networkQuery.data, reset])

  const saveMutation = useMutation({
    mutationFn: async (values: FormValues) => {
      await updateEducationNetwork(values)
      if (logoFile) await uploadEducationNetworkLogo(logoFile)
    },
    onSuccess: async () => {
      showToast({ message: 'Identidade institucional salva.', variant: 'success' })
      setLogoFile(null)
      await queryClient.invalidateQueries({ queryKey: ['education-network'] })
      await queryClient.invalidateQueries({ queryKey: ['education-network-logo'] })
    },
    onError: (error) =>
      showToast({
        message: error instanceof ApiError ? error.message : 'Não foi possível salvar.',
        variant: 'error',
      }),
  })

  const submit = handleSubmit((values) => saveMutation.mutate(values))

  if (networkQuery.isLoading) {
    return (
      <PageContainer width="narrow">
        <div className="flex justify-center py-10">
          <PencilLoader label="Carregando a identidade" />
        </div>
      </PageContainer>
    )
  }

  if (networkQuery.isError) {
    return (
      <PageContainer width="narrow">
        <EmptyState
          icon={<HiOutlineBuildingLibrary />}
          title="Não foi possível carregar a identidade institucional"
          description={
            networkQuery.error instanceof ApiError
              ? networkQuery.error.message
              : undefined
          }
          action={
            <Button size="sm" onClick={() => networkQuery.refetch()}>
              Tentar de novo
            </Button>
          }
        />
      </PageContainer>
    )
  }

  return (
    <PageTransition>
      <PageContainer width="narrow">
        <header className="mb-6">
          <h1 className="text-title font-medium text-slate-dark">
            Identidade institucional
          </h1>
          <p className="text-sm text-slate-mid">
            Aparece no cabeçalho e no rodapé do relatório oficial. Deixe em
            branco para usar um cabeçalho genérico.
          </p>
        </header>

        <form onSubmit={submit} noValidate className="flex flex-col gap-1">
          <Input
            label="Nome da rede"
            placeholder="Ex.: Rede Municipal de Ensino"
            error={errors.name?.message}
            {...register('name')}
          />

          <div className="mt-3 flex flex-col gap-1 border-t border-chalk-dust pt-4">
            <p className="mb-1 text-label font-medium tracking-wide text-slate-soft uppercase">
              Cabeçalho do documento
            </p>
            <Input
              label="Marca (ao lado do logo)"
              placeholder="Ex.: PREFEITURA DE OURO BRANCO"
              {...register('brandLine')}
            />
            <Input
              label="Linha 1"
              placeholder="Ex.: Prefeitura Municipal de Ouro Branco"
              {...register('headerLine1')}
            />
            <Input
              label="Linha 2"
              placeholder="Ex.: Estado de Minas Gerais"
              {...register('headerLine2')}
            />
            <Input
              label="Linha 3"
              placeholder="Ex.: Secretaria Municipal de Educação"
              {...register('headerLine3')}
            />

            <div className="mt-2 flex flex-col gap-1.5">
              <label
                htmlFor="network-logo"
                className="text-label font-medium text-slate-soft"
              >
                Logo / brasão
              </label>
              {hasLogo && logoQuery.data && (
                <img
                  src={logoQuery.data}
                  alt="Logo institucional atual"
                  className="h-16 w-16 object-contain"
                />
              )}
              <input
                id="network-logo"
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={(event) => setLogoFile(event.target.files?.[0] ?? null)}
                className="cursor-pointer rounded-lg border-soft border-slate-mid bg-white px-3 py-2 text-sm text-slate-dark"
              />
              <p className="text-xs text-slate-muted">
                PNG, JPEG ou WEBP, até 2 MB.
              </p>
            </div>
          </div>

          <div className="mt-3 flex flex-col gap-1 border-t border-chalk-dust pt-4">
            <p className="mb-1 text-label font-medium tracking-wide text-slate-soft uppercase">
              Rodapé do documento
            </p>
            <Input
              label="Endereço"
              placeholder="Ex.: Praça Sagrados Corações, 200 - Centro - Ouro Branco-MG"
              {...register('footerLine')}
            />
          </div>

          <div className="mt-4 flex justify-end gap-2">
            <Button
              type="button"
              variant="ghost"
              onClick={() => confirmDiscard(isDirty) && networkQuery.refetch()}
            >
              Descartar
            </Button>
            <Button type="submit" isLoading={saveMutation.isPending}>
              Salvar
            </Button>
          </div>
        </form>
      </PageContainer>
    </PageTransition>
  )
}

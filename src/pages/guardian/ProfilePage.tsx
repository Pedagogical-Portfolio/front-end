import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { HiOutlinePlus, HiOutlineUserGroup } from 'react-icons/hi2'
import { Avatar, Button, Card, PencilLoader } from '@/components/ui'
import { PageContainer, PageTransition } from '@/components/layout'
import { CardGrid } from '@/components/data/CardGrid'
import { listMyChildren } from '@/services/myChildrenService'
import { RedeemInviteModal } from './RedeemInviteModal'

// Perfil do Responsável: quem sou eu e a quais alunos estou vinculado. O
// vínculo em si nasce sempre na secretaria — por isso "Adicionar aluno" fica
// aqui, como ação secundária, e não na navegação principal: o responsável
// não se autovincula, apenas resgata um código já emitido pela escola.
export function ProfilePage() {
  const [redeemOpen, setRedeemOpen] = useState(false)

  const childrenQuery = useQuery({
    queryKey: ['my-children'],
    queryFn: listMyChildren,
  })

  const children = childrenQuery.data ?? []

  return (
    <PageTransition>
      <PageContainer>
        <header className="mb-5 hidden lg:block">
          <h1 className="text-title font-medium text-slate-dark">Meu perfil</h1>
          <p className="text-sm text-slate-mid">Seus dados e os alunos vinculados.</p>
        </header>

        {/* No desktop os dois blocos ficam lado a lado: são curtos, e
            empilhados deixavam a metade direita da tela vazia. */}
        <CardGrid className="items-start">
        <Card>
          <p className="mb-3 text-label font-medium text-slate-dark">Alunos vinculados</p>

          {childrenQuery.isLoading ? (
            <div className="flex justify-center py-6">
              <PencilLoader label="Carregando alunos" />
            </div>
          ) : children.length === 0 ? (
            <div className="flex items-center gap-2.5 rounded-lg bg-chalk px-3 py-3 text-sm text-slate-mid">
              <HiOutlineUserGroup className="h-5 w-5 shrink-0 text-slate-soft" />
              <span>Nenhum aluno vinculado à sua conta ainda.</span>
            </div>
          ) : (
            <ul className="flex flex-col gap-2">
              {children.map((child) => (
                <li
                  key={child.id}
                  className="flex items-center gap-2.5 rounded-lg bg-chalk px-3 py-2.5"
                >
                  <Avatar name={child.name} size="sm" />
                  <span className="min-w-0 flex-1 truncate text-sm text-slate-dark">
                    {child.name}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <p className="mb-1 text-label font-medium text-slate-dark">
            Recebeu um código da escola?
          </p>
          <p className="mb-3 text-sm text-slate-mid">
            A secretaria entrega um código de uso único quando um novo aluno passa a
            ser acompanhado por você. Use-o aqui para vincular esse aluno à sua conta.
          </p>
          <Button
            variant="secondary"
            size="sm"
            leftIcon={<HiOutlinePlus className="h-4 w-4" />}
            onClick={() => setRedeemOpen(true)}
          >
            Adicionar aluno com código
          </Button>
        </Card>
        </CardGrid>

        <RedeemInviteModal isOpen={redeemOpen} onClose={() => setRedeemOpen(false)} />
      </PageContainer>
    </PageTransition>
  )
}

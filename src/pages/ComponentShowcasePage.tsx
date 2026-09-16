import { useState } from 'react'
import {
  HiAcademicCap,
  HiOutlineAcademicCap,
  HiOutlineBell,
  HiOutlineChatBubbleLeftRight,
  HiOutlineHome,
  HiOutlinePaperAirplane,
  HiOutlinePencilSquare,
  HiOutlinePlus,
  HiOutlineSparkles,
  HiOutlineSquares2X2,
  HiOutlineSwatch,
  HiOutlineTag,
  HiOutlineUserGroup,
} from 'react-icons/hi2'
import {
  Button,
  Card,
  CardHeader,
  CardTitle,
  Badge,
  Avatar,
  EmptyState,
  Input,
  Textarea,
  Select,
  Modal,
  Tabs,
  PencilLoader,
  FloatingActionButton,
} from '@/components/ui'
import { BottomNavigation, Sidebar, PageTransition } from '@/components/layout'
import { useToast } from '@/hooks/useToast'

const NAV_ITEMS = [
  { key: 'home', label: 'Início', icon: <HiOutlineHome /> },
  { key: 'classrooms', label: 'Turmas', icon: <HiOutlineUserGroup /> },
  { key: 'records', label: 'Registros', icon: <HiOutlineAcademicCap /> },
  { key: 'announcements', label: 'Avisos', icon: <HiOutlineBell /> },
]

export function ComponentShowcasePage() {
  const { showToast } = useToast()
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [activeNav, setActiveNav] = useState('home')
  const [activeTab, setActiveTab] = useState('overview')
  const [hasInputError, setHasInputError] = useState(false)

  return (
    <PageTransition>
      <div className="flex">
        <Sidebar
          className="hidden lg:flex"
          items={NAV_ITEMS}
          activeKey={activeNav}
          onChange={setActiveNav}
          header={
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-pencil text-slate-dark">
                <HiAcademicCap className="h-5 w-5" />
              </span>
              <span className="text-base font-medium text-white">Portfólio</span>
            </div>
          }
        />

        <main className="flex-1 space-y-6 px-4 py-3 pb-24 lg:px-6 lg:py-5 lg:pb-6">
          <header>
            <h1 className="text-title font-medium text-slate-dark">Design System</h1>
            <p className="text-sm text-slate-mid">
              Vitrine dos componentes reutilizáveis da Fase 3.
            </p>
          </header>

          <Card>
            <CardHeader>
              <CardTitle icon={<HiOutlineSwatch />} tone="chalkboard">
                Buttons
              </CardTitle>
            </CardHeader>
            <div className="flex flex-wrap gap-3">
              <Button variant="primary">Primário</Button>
              <Button variant="secondary">Secundário</Button>
              <Button variant="highlight" leftIcon={<HiOutlineSparkles />}>
                Destaque
              </Button>
              <Button variant="wood" leftIcon={<HiOutlinePaperAirplane />}>
                Enviar comunicado
              </Button>
              <Button variant="ghost">Fantasma</Button>
              <Button variant="danger">Perigo</Button>
              <Button variant="primary" isLoading>
                Carregando
              </Button>
              <Button variant="primary" size="sm">
                Pequeno
              </Button>
              <Button variant="primary" size="lg">
                Grande
              </Button>
            </div>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle icon={<HiOutlineTag />} tone="pencil">
                Badges &amp; Avatars
              </CardTitle>
            </CardHeader>
            <div className="flex flex-wrap items-center gap-3">
              <Badge variant="neutral">Encerrado</Badge>
              <Badge variant="success">Ativo</Badge>
              <Badge variant="highlight">Pendente</Badge>
              <Badge variant="danger">Erro</Badge>
              <Badge variant="tag">Escola toda</Badge>
              <Avatar name="Maria Silva" size="sm" />
              <Avatar name="João Pedro" size="md" />
              <Avatar name="Ana Souza" size="lg" />
            </div>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle icon={<HiOutlinePencilSquare />} tone="blue">
                Formulário
              </CardTitle>
            </CardHeader>
            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Nome do aluno"
                placeholder="Digite o nome completo"
                error={hasInputError ? 'Este campo é obrigatório' : undefined}
                onChange={(event) => setHasInputError(event.target.value.length === 0)}
              />
              <Select
                label="Turma"
                placeholder="Selecione uma turma"
                options={[
                  { value: 'turma-a', label: 'Turma A' },
                  { value: 'turma-b', label: 'Turma B' },
                ]}
              />
              <Textarea
                label="Descrição do registro"
                placeholder="Descreva a observação pedagógica"
                helperText="Máximo de 500 caracteres"
                className="sm:col-span-2"
              />
            </div>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle icon={<HiOutlineSquares2X2 />} tone="chalkboard">
                Tabs
              </CardTitle>
            </CardHeader>
            <Tabs
              tabs={[
                { key: 'overview', label: 'Visão geral' },
                { key: 'history', label: 'Histórico' },
                { key: 'media', label: 'Mídia' },
              ]}
              activeKey={activeTab}
              onChange={setActiveTab}
            />
          </Card>

          <Card>
            <CardHeader>
              <CardTitle icon={<HiOutlinePencilSquare />} tone="pencil">
                Carregamento
              </CardTitle>
            </CardHeader>
            <div className="flex justify-center py-4">
              <PencilLoader label="Sincronizando registros" />
            </div>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle icon={<HiOutlineChatBubbleLeftRight />} tone="wood">
                Modal &amp; Toast
              </CardTitle>
            </CardHeader>
            <div className="flex gap-3">
              <Button onClick={() => setIsModalOpen(true)}>Abrir modal</Button>
              <Button
                variant="secondary"
                onClick={() =>
                  showToast({ message: 'Comunicado enviado com sucesso!', variant: 'success' })
                }
              >
                Disparar toast
              </Button>
            </div>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle icon={<HiOutlineUserGroup />} tone="blue">
                Empty state
              </CardTitle>
            </CardHeader>
            <EmptyState
              icon={<HiOutlineUserGroup />}
              title="Nenhuma turma cadastrada"
              description="Crie a primeira turma para começar a registrar observações."
              action={<Button size="sm">Criar turma</Button>}
            />
          </Card>
        </main>
      </div>

      <BottomNavigation
        className="lg:hidden"
        items={NAV_ITEMS}
        activeKey={activeNav}
        onChange={setActiveNav}
      />

      <FloatingActionButton
        className="lg:hidden"
        icon={<HiOutlinePlus />}
        label="Novo registro"
        onClick={() => showToast({ message: 'Novo registro (exemplo)', variant: 'info' })}
      />

      <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title="Confirmar ação">
        <p className="text-sm text-slate-mid">
          Este é um exemplo de modal animado, usado para confirmações e formulários curtos.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setIsModalOpen(false)}>
            Cancelar
          </Button>
          <Button onClick={() => setIsModalOpen(false)}>Confirmar</Button>
        </div>
      </Modal>
    </PageTransition>
  )
}

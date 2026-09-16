import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import {
  HiAcademicCap,
  HiOutlineArrowLeft,
  HiOutlineCircleStack,
  HiOutlineCloudArrowUp,
  HiOutlineCodeBracket,
  HiOutlineDevicePhoneMobile,
  HiOutlineLockClosed,
  HiOutlineRectangleGroup,
  HiOutlineShieldCheck,
  HiOutlineSparkles,
  HiOutlineWifi,
} from 'react-icons/hi2'
import { Badge, Card, CardHeader, CardTitle, FontSizeControl } from '@/components/ui'
import { PageTransition } from '@/components/layout'

interface RoleRow {
  role: string
  read: string
  write: string
}

const ROLE_ROWS: RoleRow[] = [
  {
    role: 'Professor',
    read: 'Alunos das turmas vigentes vinculadas a ele',
    write: 'Cria registros pedagógicos; edita/exclui só os próprios',
  },
  {
    role: 'Responsável',
    read: 'Linha do tempo dos filhos vinculados (vínculo aprovado)',
    write: 'Não cria registros; confirma leitura de comunicados',
  },
  {
    role: 'Coordenador',
    read: 'Irrestrito na própria escola (nunca entre escolas)',
    write: 'Gerencia vínculos, cria ciclos letivos, aprova transições',
  },
  {
    role: 'Diretor',
    read: 'Visão institucional consolidada (nunca conteúdo pedagógico individual)',
    write: 'Cria ciclos de relatório e acompanha entregas',
  },
  {
    role: 'Suporte',
    read: 'Logs de auditoria/erro globais (nunca conteúdo pedagógico)',
    write: 'Consulta/filtra logs; abre e fecha tickets',
  },
]

interface HighlightItem {
  icon: ReactNode
  title: string
  description: string
}

const ARCHITECTURE_HIGHLIGHTS: HighlightItem[] = [
  {
    icon: <HiOutlineShieldCheck />,
    title: 'Isolamento entre escolas garantido em nível de tipo',
    description:
      'Um repositório base (TenantScopedRepository) exige o schoolId como argumento obrigatório em todo método de leitura/escrita — o compilador não deixa um caso de uso "esquecer" o filtro, em vez de depender de disciplina manual em cada consulta.',
  },
  {
    icon: <HiOutlineCircleStack />,
    title: 'Auditoria e log de erro como camada transversal',
    description:
      'Um interceptor global grava o histórico de toda ação de escrita relevante e um exception filter grava toda exceção não tratada — nenhum caso de uso chama "salvar log" manualmente, então a cobertura não depende de lembrar de adicionar isso em cada endpoint novo.',
  },
  {
    icon: <HiOutlineWifi />,
    title: 'Offline-first de verdade',
    description:
      'Registros pedagógicos criados sem conexão ficam na fila do dispositivo e sincronizam sozinhos quando a rede volta, com um identificador gerado no cliente que evita duplicação — pensado para o dia a dia real de uma sala de aula, nem sempre com internet estável.',
  },
  {
    icon: <HiOutlineSparkles />,
    title: 'Mapa de crescimento por competência BNCC',
    description:
      'O nível de desenvolvimento mostrado é sempre o mais avançado já demonstrado, nunca o mais recente — uma única observação de rotina não deveria parecer uma "regressão" no portfólio da criança. O histórico completo continua disponível na timeline.',
  },
  {
    icon: <HiOutlineLockClosed />,
    title: 'Consentimento de imagem como validação bloqueante',
    description:
      'Sem o registro de consentimento do responsável legal, o backend recusa o upload de mídia para aquele aluno — a regra vive na validação do servidor, não só como aviso de interface.',
  },
  {
    icon: <HiOutlineRectangleGroup />,
    title: 'Hierarquia de superfícies consistente',
    description:
      'Todo fundo de página, cartão e item aninhado segue uma regra de três níveis com borda obrigatória entre vizinhos da mesma cor — pensado para quem tem baixa acuidade visual, um público real do contexto escolar.',
  },
]

const STACK_ITEMS = [
  { label: 'Frontend', value: 'React + TypeScript + Tailwind CSS (mobile-first, PWA)' },
  { label: 'Estado de servidor', value: 'TanStack Query' },
  { label: 'Formulários', value: 'react-hook-form + Zod' },
  { label: 'Animação', value: 'Framer Motion' },
  { label: 'Gráficos', value: 'Recharts' },
  { label: 'Backend', value: 'NestJS (Node.js + TypeScript)' },
  { label: 'Banco de dados', value: 'PostgreSQL, via Drizzle ORM' },
  { label: 'Autenticação', value: 'JWT (access curto + refresh), senha com bcrypt' },
  { label: 'Hospedagem', value: 'Camadas gratuitas — validado com uma escola-piloto' },
]

export function AboutPage() {
  return (
    <PageTransition>
      <div className="min-h-screen bg-chalk">
        <header className="border-b-2 border-chalk-dust bg-white">
          <div className="mx-auto flex max-w-4xl items-center justify-between gap-3 px-6 py-4">
            <Link to="/login" className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-chalkboard text-white">
                <HiAcademicCap className="h-5 w-5" />
              </span>
              <span className="text-base font-medium text-slate-dark">Portfólio Pedagógico</span>
            </Link>
            <div className="flex items-center gap-3">
              <FontSizeControl variant="light" />
              <Link
                to="/login"
                className="flex items-center gap-1.5 text-sm font-medium text-chalkboard hover:text-chalkboard-light"
              >
                <HiOutlineArrowLeft className="h-4 w-4" />
                Entrar
              </Link>
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-4xl px-6 py-10">
          <section className="mb-10">
            <Badge variant="highlight">Trabalho de Conclusão de Curso</Badge>
            <h1 className="mt-3 text-title font-medium text-slate-dark">
              Portfólio Pedagógico — um caderno de conquistas digital
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-slate-mid">
              Sistema PWA offline-first de portfólio pedagógico para Educação Infantil e séries
              iniciais do Ensino Fundamental, com cinco perfis de acesso (Professor, Responsável,
              Coordenador, Diretor e Suporte) desenhado como multi-tenant desde a concepção — a
              escola é a raiz de isolamento de dados — e validado na prática com uma
              escola-piloto. Todos os dados exibidos numa demonstração são fictícios.
            </p>
          </section>

          <Card className="mb-6">
            <CardHeader>
              <CardTitle icon={<HiOutlineCodeBracket />} tone="chalkboard">
                Stack técnica
              </CardTitle>
            </CardHeader>
            <dl className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">
              {STACK_ITEMS.map((item) => (
                <div key={item.label} className="flex flex-col gap-0.5 border-b border-chalk-dust pb-2">
                  <dt className="text-xs font-medium tracking-wide text-slate-soft uppercase">
                    {item.label}
                  </dt>
                  <dd className="text-sm text-slate-dark">{item.value}</dd>
                </div>
              ))}
            </dl>
          </Card>

          <Card className="mb-6" padding="none">
            <div className="p-4 pb-0">
              <CardHeader>
                <CardTitle icon={<HiOutlineDevicePhoneMobile />} tone="pencil">
                  Perfis de acesso (RBAC)
                </CardTitle>
              </CardHeader>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b-2 border-chalk-dust">
                    <th className="px-4 py-3 font-medium text-slate-soft uppercase text-xs tracking-wide">
                      Perfil
                    </th>
                    <th className="px-4 py-3 font-medium text-slate-soft uppercase text-xs tracking-wide">
                      Leitura
                    </th>
                    <th className="px-4 py-3 font-medium text-slate-soft uppercase text-xs tracking-wide">
                      Escrita
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {ROLE_ROWS.map((row) => (
                    <tr key={row.role} className="border-b border-chalk-dust last:border-0">
                      <td className="px-4 py-3 font-medium text-slate-dark">{row.role}</td>
                      <td className="px-4 py-3 text-slate-mid">{row.read}</td>
                      <td className="px-4 py-3 text-slate-mid">{row.write}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          <section className="mb-6">
            <h2 className="mb-4 text-base font-medium text-slate-dark">
              Destaques de arquitetura
            </h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {ARCHITECTURE_HIGHLIGHTS.map((item) => (
                <Card key={item.title} className="flex flex-col gap-2">
                  <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-chalkboard-bg text-lg text-chalkboard">
                    {item.icon}
                  </span>
                  <h3 className="text-sm font-medium text-slate-dark">{item.title}</h3>
                  <p className="text-sm leading-relaxed text-slate-mid">{item.description}</p>
                </Card>
              ))}
            </div>
          </section>

          <p className="mb-2 flex items-center gap-1.5 text-xs text-slate-muted">
            <HiOutlineCloudArrowUp className="h-4 w-4 shrink-0" />
            Este projeto documenta cada decisão técnica não trivial ao longo do desenvolvimento
            como parte do relatório metodológico do TCC.
          </p>
        </main>
      </div>
    </PageTransition>
  )
}

import '@testing-library/jest-dom/vitest'
import { configure } from '@testing-library/react'

// findBy*/waitFor têm timeout próprio de 1s, independente do testTimeout do
// Vitest. Na suíte completa (jsdom + Framer Motion + várias queries do
// TanStack por tela) 1s é apertado em máquina carregada, o que tornava
// alguns testes intermitentes mesmo passando isoladamente.
configure({ asyncUtilTimeout: 5000 })

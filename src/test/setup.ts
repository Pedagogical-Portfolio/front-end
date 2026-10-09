import '@testing-library/jest-dom/vitest'
import { configure } from '@testing-library/react'

// Timeout de 5s nos findBy/waitFor: 1s deixava testes intermitentes na suíte completa.
configure({ asyncUtilTimeout: 5000 })

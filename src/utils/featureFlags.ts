// Responsáveis (vínculos, contatos, convites) fora da interface por enquanto; o backend continua pronto para religar.
export const GUARDIAN_FEATURE_ENABLED = false

// Registros pedagógicos (lista, novo e edição) fora da interface por enquanto; o backend continua pronto para religar.
export const RECORDS_FEATURE_ENABLED = false

// As Métricas do Coordenador só têm indicadores de Registros e de confirmação dos Responsáveis.
export const COORDINATOR_METRICS_ENABLED = RECORDS_FEATURE_ENABLED || GUARDIAN_FEATURE_ENABLED

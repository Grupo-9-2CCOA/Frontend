// IDs fixos definidos no data.sql do backend. A ordem abaixo é a ordem exibida nos selects.
// "Cancelado" não aparece nas opções: o cancelamento é feito pelo botão "Cancelar pedido".
export const STATUS_PAGAMENTO = [
  { id: 1, estado: 'A pagar' },
  { id: 4, estado: 'Adiantado' },
  { id: 2, estado: 'Pago' },
]

export const STATUS_PRODUCAO = [
  { id: 1, estado: 'A fazer' },
  { id: 2, estado: 'Fazendo' },
  { id: 3, estado: 'Feito' },
]

export const STATUS_ENTREGA = [
  { id: 1, estado: 'Aguardando' },
  { id: 2, estado: 'Em entrega' },
  { id: 3, estado: 'Entregue' },
  { id: 5, estado: 'Retirado' },
]

export const ENTREGA_INICIAL = STATUS_ENTREGA[0]
export const PRODUCAO_INICIAL = STATUS_PRODUCAO[0]

export const ESTADOS_ENTREGA_FINAIS = ['Entregue', 'Retirado']

export const SITUACOES_PEDIDO = [
  { valor: 'EM_ABERTO', rotulo: 'Em aberto' },
  { valor: 'FINALIZADOS', rotulo: 'Finalizados' },
  { valor: 'TODOS', rotulo: 'Todos' },
]

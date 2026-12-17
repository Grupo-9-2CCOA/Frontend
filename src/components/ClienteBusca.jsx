import { useEffect, useId, useRef, useState } from 'react'
import { listClientes } from '../services/clienteService'
import { formatarTelefone } from '../utils/formatadores'

const QUANTIDADE_SUGESTOES = 8

function termoDeBusca(texto) {
  const termo = texto.trim()
  if (/[a-zA-ZÀ-ÿ]/.test(termo)) return termo
  return termo.replace(/\D/g, '')
}

export default function ClienteBusca({ clienteSelecionado, onSelecionar, disabled = false }) {
  const [texto, setTexto] = useState(clienteSelecionado?.nome || '')
  const [sugestoes, setSugestoes] = useState([])
  const [aberto, setAberto] = useState(false)
  const [carregando, setCarregando] = useState(false)
  const [erro, setErro] = useState('')
  const [destaque, setDestaque] = useState(-1)
  const listaId = useId()
  const requisicao = useRef(0)

  const termo = termoDeBusca(texto)
  const buscando = aberto && !clienteSelecionado && termo.length > 0

  useEffect(() => {
    if (!buscando) return undefined

    const atual = requisicao.current + 1
    requisicao.current = atual
    const temporizador = setTimeout(async () => {
      setCarregando(true)
      setErro('')
      try {
        const pagina = await listClientes(0, QUANTIDADE_SUGESTOES, termo)
        if (atual !== requisicao.current) return
        setSugestoes(pagina.clientes || [])
        setDestaque(-1)
      } catch {
        if (atual !== requisicao.current) return
        setSugestoes([])
        setErro('Não foi possível buscar os clientes.')
      } finally {
        if (atual === requisicao.current) setCarregando(false)
      }
    }, 300)

    return () => clearTimeout(temporizador)
  }, [buscando, termo])

  const escolher = (cliente) => {
    setTexto(cliente.nome)
    setAberto(false)
    setSugestoes([])
    setDestaque(-1)
    onSelecionar(cliente)
  }

  const handleChange = (event) => {
    setTexto(event.target.value)
    setAberto(true)
    if (clienteSelecionado) onSelecionar(null)
  }

  const handleKeyDown = (event) => {
    if (!aberto || !buscando) {
      if (event.key === 'ArrowDown' && termo) setAberto(true)
      return
    }

    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setDestaque((indice) => Math.min(indice + 1, sugestoes.length - 1))
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setDestaque((indice) => Math.max(indice - 1, 0))
    } else if (event.key === 'Enter') {
      event.preventDefault()
      const cliente = sugestoes[destaque] || (sugestoes.length === 1 ? sugestoes[0] : null)
      if (cliente) escolher(cliente)
    } else if (event.key === 'Escape') {
      event.preventDefault()
      event.nativeEvent.stopPropagation()
      setAberto(false)
    }
  }

  const mostrarLista = buscando && (carregando || erro || sugestoes.length > 0 || termo.length > 0)

  return (
    <div className='cliente-busca'>
      <input
        type='text'
        role='combobox'
        aria-autocomplete='list'
        aria-expanded={Boolean(mostrarLista)}
        aria-controls={listaId}
        aria-activedescendant={destaque >= 0 ? `${listaId}-${destaque}` : undefined}
        aria-required='true'
        autoComplete='off'
        placeholder='Digite o nome ou o celular'
        value={texto}
        onChange={handleChange}
        onFocus={() => setAberto(true)}
        onBlur={() => setAberto(false)}
        onKeyDown={handleKeyDown}
        disabled={disabled}
      />

      {mostrarLista && (
        <ul id={listaId} className='cliente-busca-lista' role='listbox'>
          {carregando && sugestoes.length === 0 && <li className='cliente-busca-aviso'>Buscando...</li>}
          {!carregando && erro && <li className='cliente-busca-aviso'>{erro}</li>}
          {!carregando && !erro && sugestoes.length === 0 && (
            <li className='cliente-busca-aviso'>Nenhum cliente encontrado. Cadastre em Clientes.</li>
          )}
          {sugestoes.map((cliente, indice) => (
            <li
              key={cliente.id}
              id={`${listaId}-${indice}`}
              role='option'
              aria-selected={indice === destaque}
              className={indice === destaque ? 'cliente-busca-opcao ativa' : 'cliente-busca-opcao'}
              onMouseDown={(event) => {
                event.preventDefault()
                escolher(cliente)
              }}
              onMouseEnter={() => setDestaque(indice)}
            >
              <strong>{cliente.nome}</strong>
              <span>{formatarTelefone(cliente.telefone)}</span>
            </li>
          ))}
        </ul>
      )}

      {!aberto && !clienteSelecionado && texto.trim() && <small>Escolha um cliente da lista de sugestões.</small>}
    </div>
  )
}

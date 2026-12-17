const VIACEP_URL = 'https://viacep.com.br/ws'

export async function buscarEnderecoPorCep(cep) {
  const digitos = String(cep || '').replace(/\D/g, '')
  if (digitos.length !== 8) return null

  try {
    const res = await fetch(`${VIACEP_URL}/${digitos}/json/`)
    if (!res.ok) return null
    const dados = await res.json()
    if (!dados || dados.erro) return null

    const logradouro = [dados.logradouro, dados.bairro].filter((parte) => parte && parte.trim()).join(' - ')
    return logradouro || [dados.localidade, dados.uf].filter(Boolean).join('/') || null
  } catch {
    return null
  }
}

import { useEffect, useRef, useState } from 'react';
import { buscarEnderecoPorCep } from '../services/cepService';
import { mascararCep } from '../utils/formatadores';
import { createEndereco } from '../services/clienteService';

export default function NovoEnderecoModal({ open, clienteId, onClose, onCreated }) {
  const ref = useRef(null);
  const [logradouro, setLogradouro] = useState('');
  const [numero, setNumero] = useState('');
  const [cep, setCep] = useState('');
  const [complemento, setComplemento] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [avisoCep, setAvisoCep] = useState(null);
  const cepBuscado = useRef('');

  useEffect(() => {
    if (open) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setLogradouro('');
      setNumero('');
      setCep('');
      setComplemento('');
      setError(null);
      setAvisoCep(null);
      cepBuscado.current = '';
      setTimeout(() => ref.current?.querySelector('input[name=cep]')?.focus(), 10);
    }
  }, [open]);

  if (!open) return null;

  const handleCepChange = async (valor) => {
    const mascarado = mascararCep(valor);
    setCep(mascarado);
    const digitos = mascarado.replace(/\D/g, '');
    if (digitos.length !== 8) {
      setAvisoCep(null);
      return;
    }
    if (digitos === cepBuscado.current) return;
    cepBuscado.current = digitos;
    setAvisoCep('Buscando endereço...');
    const encontrado = await buscarEnderecoPorCep(digitos);
    if (cepBuscado.current !== digitos) return;
    if (!encontrado) {
      setAvisoCep('CEP não encontrado. Preencha o logradouro manualmente.');
      return;
    }
    setLogradouro(encontrado);
    setAvisoCep(null);
    ref.current?.querySelector('input[name=numero]')?.focus();
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);

    const fieldErrors = [];

    if (!logradouro.trim()) fieldErrors.push({ field: 'logradouro', messages: ['O campo Logradouro é obrigatório.'] });
    if (!numero.trim()) fieldErrors.push({ field: 'numero', messages: ['O campo Número é obrigatório.'] });
    if (!cep.trim()) fieldErrors.push({ field: 'cep', messages: ['O campo CEP é obrigatório.'] });

    const numeroTrim = numero.trim();
    if (numeroTrim && !/^[0-9]+$/.test(numeroTrim)) {
      fieldErrors.push({ field: 'numero', messages: ['Número deve conter apenas dígitos.'] });
    }

    const cepDigits = cep.trim().replace(/[^0-9]/g, '');
    if (cep.trim() && cepDigits.length !== 8) {
      fieldErrors.push({ field: 'cep', messages: ['CEP deve conter exatamente 8 dígitos.'] });
    }

    if (fieldErrors.length > 0) {
      setError({ fieldErrors });
      return;
    }

    setLoading(true);
    try {
      const payload = {
        logradouro: logradouro.trim(),
        numero: numeroTrim,
        cep: cepDigits,
        complemento: complemento.trim(),
      };

      const created = await createEndereco(clienteId, payload);
      onCreated?.(created);
      onClose?.();
    } catch (e) {
      setError(e || new Error('Erro ao criar endereço'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className='modal-overlay'>
      <div className='modal-container endereco-modal-container' ref={ref} role='dialog' aria-modal='true' aria-label='Novo endereço'>
        <button type='button' className='modal-close' aria-label='Fechar modal de endereço' onClick={onClose}>×</button>
        <h2 className='modal-title'>Novo endereço</h2>

        <form className='modal-form' onSubmit={handleSubmit}>
          <p className='legenda-obrigatorio'><span className='campo-obrigatorio' aria-hidden='true'>*</span> Campos obrigatórios</p>
          <label>
            CEP<span className='campo-obrigatorio' aria-hidden='true'>*</span>
            <input name='cep' aria-required='true' inputMode='numeric' placeholder='00000-000' value={cep} onChange={(e) => handleCepChange(e.target.value)} />
          </label>
          {avisoCep && <p className='aviso-cep' role='status' style={{ margin: '-4px 0 4px', fontSize: '0.85rem' }}>{avisoCep}</p>}

          <label>
            Logradouro<span className='campo-obrigatorio' aria-hidden='true'>*</span>
            <input name='logradouro' aria-required='true' value={logradouro} onChange={(e) => setLogradouro(e.target.value)} />
          </label>

          <label>
            Número<span className='campo-obrigatorio' aria-hidden='true'>*</span>
            <input name='numero' aria-required='true' value={numero} onChange={(e) => setNumero(e.target.value)} />
          </label>

          <label>
            Complemento (opcional)
            <input name='complemento' value={complemento} onChange={(e) => setComplemento(e.target.value)} />
          </label>

          <div style={{ textAlign: 'center', marginTop: 12 }}>
            <button type='submit' className='btn-primary' disabled={loading}>{loading ? 'Salvando...' : 'Salvar'}</button>
          </div>

          {error && (
            <div className='modal-error' role='alert' style={{ marginTop: 12 }}>
              {error.fieldErrors ? (
                <ul style={{ listStyle: 'none', paddingLeft: 0, margin: 0 }}>
                  {(() => {
                    const labels = { logradouro: 'Logradouro', numero: 'Número', cep: 'CEP', complemento: 'Complemento' };
                    return error.fieldErrors.map((f) => (
                      <li key={f.field}><strong>{labels[f.field] || f.field}:</strong> {f.messages.join(' ')}</li>
                    ));
                  })()}
                </ul>
              ) : (
                <p style={{ margin: 0 }}>{error.message}</p>
              )}
            </div>
          )}
        </form>
      </div>
    </div>
  );
}

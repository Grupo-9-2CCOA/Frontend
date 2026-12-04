export default function SearchToggle({ value = '', onSearch }) {
  return (
    <div className='search-toggle' role='search'>
      <span className='material-symbols-outlined' aria-hidden='true'>search</span>
      <input
        type='search'
        className='search-toggle-input'
        aria-label='Buscar clientes por nome ou celular'
        placeholder='Buscar por nome ou celular'
        value={value}
        onChange={(e) => onSearch(e.target.value)}
      />
    </div>
  );
}

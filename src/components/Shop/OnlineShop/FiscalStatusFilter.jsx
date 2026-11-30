export default function FiscalStatusFilter({ value, onChange }) {
  return (
    <label>
      Фіскалізація
      <select value={value} onChange={(event) => onChange(event.target.value)}>
        <option value="">Усі</option>
        <option value="1">Фіскалізовано</option>
        <option value="0">Не фіскалізовано</option>
      </select>
    </label>
  );
}

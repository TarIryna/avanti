import { fops, fopLabel } from "@/data/fops";

export default function FopSelect({ value, onChange, disabled }) {
  return (
    <label style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
      ФОП
      <select
        style={{ padding: 6, maxWidth: "100%", fontSize: 16 }}
        value={value ?? ""}
        disabled={disabled}
        onChange={event => onChange(event.target.value ? Number(event.target.value) : null)}
      >
        <option value="">Не вказано</option>
        {fops.map(({ id }) => <option key={id} value={id}>{fopLabel(id)}</option>)}
      </select>
    </label>
  );
}

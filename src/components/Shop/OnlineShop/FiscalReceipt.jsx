export default function FiscalReceipt({ receipt }) {
  if (!receipt) return <p>Фіскальний чек · немає даних від Rozetka</p>;
  if (!receipt.fiscalized) return <p>Фіскальний чек · не фіскалізовано в Rozetka</p>;

  return (
    <p>
      Фіскальний чек{receipt.number ? ` № ${receipt.number}` : " · фіскалізовано"}
      {receipt.service && ` · ${receipt.service}`}
    </p>
  );
}

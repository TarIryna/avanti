import { useRef, useState } from "react";
import styled from "@emotion/styled";
import { Button } from "@/components/ui";
import * as S from "./styles";

const Dialog = styled.dialog`
  margin: auto;
  width: min(620px, 94vw);
  max-height: 85vh;
  padding: 20px;
  border: none;
  border-radius: 12px;
  &::backdrop { background: #0007; }
  header { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
  p { margin: 12px 0; }
  section { overflow: auto; max-height: 50vh; }
  th { position: sticky; top: 0; background: white; }
`;

export default function SizeCheck() {
  const dialog = useRef(null);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);

  async function check() {
    dialog.current.showModal();
    setLoading(true);
    setResult(null);
    try {
      const response = await fetch("/api/base/size-check", { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      setResult(data);
    } catch {
      setResult({ error: "Не вдалося перевірити розміри. Спробуйте ще раз." });
    } finally {
      setLoading(false);
    }
  }

  const issues = result?.issues ?? [];
  const unknown = issues.filter(item => item.unknown).length;
  return (
    <>
      <Button type="button" onClick={check} disabled={loading}>
        {loading ? "Перевіряємо…" : "Перевірити розміри всіх товарів"}
      </Button>
      <Dialog ref={dialog} aria-labelledby="size-check-title">
        <header>
          <h2 id="size-check-title">Перевірка розмірів</h2>
          <Button type="button" onClick={() => dialog.current.close()}>Закрити</Button>
        </header>
        <p>Враховано розміри з додатним залишком хоча б в одному магазині.</p>
        {loading && <p role="status">Перевіряємо всі товари…</p>}
        {result?.error && <S.Error role="alert">{result.error}</S.Error>}
        {result?.issues && (
          <p role="status">Перевірено товарів — {result.checked}. З розмірами поза групою — {issues.length - unknown}. З невідомою групою — {unknown}.</p>
        )}
        {issues.length > 0 && (
          <section>
            <S.Table>
              <thead><tr><th>Код</th><th>Група</th><th>Розміри поза групою</th></tr></thead>
              <tbody>
                {issues.map(({ code, group, unknown, sizes }) => (
                  <tr key={code}>
                    <td>{code}</td>
                    <td>{unknown ? `Невідома (${group ?? "—"})` : group}</td>
                    <td>{unknown ? "Не перевірено" : sizes.join(", ")}</td>
                  </tr>
                ))}
              </tbody>
            </S.Table>
          </section>
        )}
      </Dialog>
    </>
  );
}

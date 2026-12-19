import Link from "next/link";

export default function SectionAccessNotice({ access, section }) {
  return (
    <section className="container page">
      <h1>{section}</h1>
      <p role="status">
        {access === "unauthenticated"
          ? "Увійдіть в обліковий запис, щоб відкрити цей розділ."
          : "У вас немає доступу до цього розділу."}
      </p>
      <Link href="/">На головну</Link>
    </section>
  );
}

import Link from "next/link";

export default function NotFound() {
  return (
    <div className="prose">
      <h1>That page doesn&apos;t exist</h1>
      <p>
        The link may be mistyped. <Link href="/">Go back to the groove</Link>.
      </p>
    </div>
  );
}

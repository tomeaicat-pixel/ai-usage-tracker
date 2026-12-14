export default function PlaceholderPage({ title }: { title: string }) {
  return (
    <>
      <h1 className="text-2xl font-semibold">{title}</h1>
      <p className="mt-2 text-slate-600">The content of this page is coming later.</p>
    </>
  )
}

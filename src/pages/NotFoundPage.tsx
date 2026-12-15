import { Link } from 'react-router'

export default function NotFoundPage() {
  return (
    <>
      <h1 className="text-2xl font-semibold">Page not found</h1>
      <p className="mt-2 text-zinc-400">There is no page at this address.</p>
      <Link
        to="/"
        className="mt-4 inline-block rounded text-lime-300 underline underline-offset-2 hover:text-lime-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lime-300"
      >
        Go to the home page
      </Link>
    </>
  )
}

import { useDocumentTitle } from '../layout/useDocumentTitle'

export function NotFoundPage() {
  useDocumentTitle('Page introuvable')
  return (
    <main className="page">
      <h1>Page introuvable</h1>
    </main>
  )
}

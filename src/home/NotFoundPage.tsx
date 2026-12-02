import { Link } from 'react-router';

export function NotFoundPage() {
  return (
    <main className="home">
      <h1>Page not found</h1>
      <Link to="/">Back to games</Link>
    </main>
  );
}

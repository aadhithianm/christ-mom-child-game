import { Link } from 'react-router-dom';

export function NotFoundPage() {
  return (
    <section aria-labelledby="not-found-heading" className="story-card">
      <p className="eyebrow">Page Not Found</p>
      <h1 className="page-title" id="not-found-heading">
        This Winter Trail Has No Destination
      </h1>
      <p className="lead-copy">
        The route you visited does not exist in this application. Return to the main page to
        continue.
      </p>
      <Link className="button-link" to="/">
        Back to Home
      </Link>
    </section>
  );
}

import { Link } from 'react-router-dom';
import { PageContainer, StudentShell } from '../components/layout';
import { Card, buttonClassName } from '../components/ui';
import './pages.css';

export function NotFoundPage() {
  return (
    <StudentShell>
      <PageContainer size="narrow">
        <Card
          ariaLabelledBy="not-found-heading"
          eyebrow="Page Not Found"
          padding="lg"
          tone="forest"
        >
          <div className="page-stack">
            <h1 className="page-heading" id="not-found-heading">
              This Winter Trail Has No Destination
            </h1>
            <p className="page-lead">
              The route you visited does not exist in this application. Return to the main page to
              continue.
            </p>
            <div className="form-actions">
              <Link className={buttonClassName({ variant: 'primary' })} to="/">
                Back to Home
              </Link>
            </div>
          </div>
        </Card>
      </PageContainer>
    </StudentShell>
  );
}

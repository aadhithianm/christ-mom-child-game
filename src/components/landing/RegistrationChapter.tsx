import { Card } from '../ui';

/**
 * Chapter 2 (25–55%): Join the Magic.
 * Floats opposite the illuminated cottage glide without blocking the center village.
 */
export function RegistrationChapter() {
  return (
    <section
      aria-labelledby="how-it-works-heading"
      className="cc-landing-chapter-band cc-landing-chapter-band--right"
      data-chapter="1"
    >
      <div className="cc-landing-interactive-card cc-landing-chapter-card cc-landing-chapter-card--wide cc-chapter-panel">
        <p className="step-number">Chapter 02 · Join the Magic</p>
        <h2 className="page-eyebrow" id="how-it-works-heading">
          Join the Magic · How the Exchange Works
        </h2>
        <div className="steps-grid" style={{ marginTop: '0.875rem' }}>
          <Card as="article" padding="sm" tone="elevated">
            <p className="step-number">01 · REGISTER</p>
            <h3 className="step-title">Claim with Two Details</h3>
            <p className="step-copy">
              Verify your place with your student registration number and email address. Your record
              locks immediately once confirmed.
            </p>
          </Card>

          <Card as="article" padding="sm" tone="elevated">
            <p className="step-number">02 · WAIT</p>
            <h3 className="step-title">One Secret Circular Draw</h3>
            <p className="step-copy">
              When registration closes, every verified participant is paired in a private one-to-one
              cycle with zero self-assignments.
            </p>
          </Card>

          <Card as="article" padding="sm" tone="elevated">
            <p className="step-number">03 · UNWRAP</p>
            <h3 className="step-title">Meet Your Christmas Child</h3>
            <p className="step-copy">
              On reveal day, sign in from your reveal email to view only your assigned child. Your
              Christmas Mom remains a secret until the exchange.
            </p>
          </Card>
        </div>
      </div>
    </section>
  );
}

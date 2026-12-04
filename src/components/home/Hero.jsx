import { Send, ArrowRight, MapPin } from "lucide-react";
import Button from "../ui/Button";

export default function Hero() {
  return (
    <section className="hero" aria-labelledby="hero-title">
      <div className="container">
        <div className="hero__panel">
          <div className="hero__photo" aria-hidden="true" />

          <div className="hero__copy">
            <p className="hero__tag">
              <span className="hero__flag" aria-hidden="true" />
              Civic Platform for a Better Bangladesh
            </p>
            <h1 className="hero__title" id="hero-title">
              <span className="hero__line">Report Civic Issues.</span>{" "}
              <span className="hero__line">
                Build a <span className="hero__accent">Better</span> Bangladesh.
              </span>
            </h1>
            <p className="hero__lead">Together, let&rsquo;s create a cleaner, safer and more livable city for everyone.</p>
            <div className="hero__actions">
              <Button href="/report" icon={Send} iconAfter={ArrowRight}>
                Report an Issue
              </Button>
              <Button href="/map" variant="secondary" icon={MapPin}>
                View on Map
              </Button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

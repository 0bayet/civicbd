import { Link } from "react-router-dom";
import { MapPin, ArrowRight } from "lucide-react";
import LiveMap from "./LiveMap";

export default function LiveMapCard() {
  return (
    <section className="panel map-card" aria-labelledby="map-title">
      <div className="panel__head">
        <h2 className="panel__title" id="map-title">
          <MapPin size={22} fill="currentColor" aria-hidden="true" />
          Live Issue Map
        </h2>
        <Link to="/map" className="link-arrow">
          View Full Map
          <ArrowRight size={16} aria-hidden="true" />
        </Link>
      </div>
      <LiveMap fit="dhaka" locate />
    </section>
  );
}

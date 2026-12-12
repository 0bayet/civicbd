import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { LocateFixed, MapPin, TriangleAlert, CircleCheck } from "lucide-react";
import { BD_CENTER, parseLatLng, warningFor, areaLabel } from "@/lib/geo";
import Button from "../ui/Button";

const TILES = "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png";
const ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors | Boundaries &copy; <a href="https://www.geoboundaries.org">geoBoundaries</a> CC BY 4.0';

const pin = L.divIcon({
  className: "map-pin-wrap",
  html: '<span class="map-pin map-pin--pending"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M12 6.5v7"/><path d="M12 17.5h.01"/></svg></span>',
  iconSize: [38, 46],
  iconAnchor: [19, 44],
});

const round = (value) => Number(value.toFixed(5)).toString();

export default function LocationPicker({ latitude, longitude, place, onChange }) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const markerRef = useRef(null);
  const changeRef = useRef(onChange);
  const [gps, setGps] = useState({ busy: false, error: "" });
  changeRef.current = onChange;

  useEffect(() => {
    const map = L.map(containerRef.current, { scrollWheelZoom: false, dragging: !L.Browser.mobile, zoomSnap: 0.5 });
    L.tileLayer(TILES, { attribution: ATTRIBUTION, subdomains: "abc", maxZoom: 19 }).addTo(map);
    map.setView(BD_CENTER, 7);
    map.on("click", (event) => changeRef.current({ latitude: round(event.latlng.lat), longitude: round(event.latlng.lng) }));
    mapRef.current = map;
    const observer = new ResizeObserver(() => map.invalidateSize());
    observer.observe(containerRef.current);
    return () => {
      observer.disconnect();
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const point = parseLatLng(latitude, longitude);
    const valid = point && point.lat >= -90 && point.lat <= 90 && point.lng >= -180 && point.lng <= 180;
    if (!valid) {
      markerRef.current?.remove();
      markerRef.current = null;
      return;
    }
    const at = [point.lat, point.lng];
    if (!markerRef.current) {
      const marker = L.marker(at, { icon: pin, draggable: true, keyboard: true, title: "Drag to move the pin", alt: "Selected location" }).addTo(map);
      marker.on("dragend", () => {
        const { lat, lng } = marker.getLatLng();
        changeRef.current({ latitude: round(lat), longitude: round(lng) });
      });
      markerRef.current = marker;
      map.setView(at, Math.max(map.getZoom(), 15));
    } else {
      markerRef.current.setLatLng(at);
      if (!map.getBounds().contains(at)) map.panTo(at);
    }
  }, [latitude, longitude]);

  function useMyLocation() {
    if (!navigator.geolocation) {
      setGps({ busy: false, error: "Your browser cannot share its location. Click the map instead." });
      return;
    }
    setGps({ busy: true, error: "" });
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setGps({ busy: false, error: "" });
        onChange({ latitude: round(position.coords.latitude), longitude: round(position.coords.longitude) });
        mapRef.current?.setView([position.coords.latitude, position.coords.longitude], 16);
      },
      (failure) =>
        setGps({
          busy: false,
          error:
            failure.code === 1
              ? "Location access was blocked. Allow it in your browser, or click the map instead."
              : "We could not find your location. Click the map instead.",
        }),
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 30000 }
    );
  }

  const warning = warningFor(place);
  const area = place && place.district ? areaLabel(place) : "";

  return (
    <div className="location-picker">
      <div className="location-picker__bar">
        <Button variant="secondary" icon={LocateFixed} onClick={useMyLocation} disabled={gps.busy} aria-busy={gps.busy}>
          {gps.busy ? "Finding you…" : "Use my location"}
        </Button>
        <p className="field__hint">Or click the map, drag the pin, or type the coordinates below.</p>
      </div>
      <div ref={containerRef} className="location-picker__map" role="region" aria-label="Map for choosing the location of the issue" />
      <div className="location-picker__status" aria-live="polite">
        {gps.error && <p className="location-picker__msg is-warn"><TriangleAlert size={16} aria-hidden="true" /> {gps.error}</p>}
        {warning && (
          <p className={place.status === "outside" ? "location-picker__msg is-error" : "location-picker__msg is-warn"} role={place.status === "outside" ? "alert" : undefined}>
            <TriangleAlert size={16} aria-hidden="true" /> {warning}
          </p>
        )}
        {area && place.status !== "outside" && (
          <p className="location-picker__msg is-ok">
            <CircleCheck size={16} aria-hidden="true" /> Detected: {area}
          </p>
        )}
        {!area && !warning && !gps.error && (
          <p className="location-picker__msg">
            <MapPin size={16} aria-hidden="true" /> No pin yet. Coordinates are optional.
          </p>
        )}
      </div>
    </div>
  );
}

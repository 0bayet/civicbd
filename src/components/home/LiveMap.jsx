import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import L from "@/lib/leafletGlobal";
import "leaflet/dist/leaflet.css";
import "leaflet.markercluster";
import "leaflet.markercluster/dist/MarkerCluster.css";
import "leaflet.markercluster/dist/MarkerCluster.Default.css";
import { LocateFixed } from "lucide-react";
import usePublicIssues from "@/hooks/usePublicIssues";
import { districtOf, divisionOf } from "@/lib/places";
import { STATUSES, getStatus } from "@/data/statuses";

const TILES = "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png";
const ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

const GLYPHS = {
  pending: '<path d="M12 6.5v7"/><path d="M12 17.5h.01"/>',
  verified:
    '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/>',
  in_progress:
    '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>',
  resolved: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
};

function pinIcon(status) {
  return L.divIcon({
    className: "map-pin-wrap",
    html: `<span class="map-pin map-pin--${status}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${GLYPHS[status] ?? GLYPHS.pending}</svg></span>`,
    iconSize: [38, 46],
    iconAnchor: [19, 44],
  });
}

const BANGLADESH_CENTER = [23.685, 90.356];
const BANGLADESH_VIEW = L.latLngBounds([[20.6, 88.0], [26.65, 92.7]]);

const hasPosition = (issue) => Number.isFinite(issue.lat) && Number.isFinite(issue.lng);

export const isMappable = (issue) => hasPosition(issue) && !issue.duplicateOf;

export function filterMapIssues(issues, { category = "all", status = "all", division = "all" } = {}) {
  return issues.filter(
    (issue) =>
      isMappable(issue) &&
      (category === "all" || issue.category === category) &&
      (status === "all" || issue.status === status) &&
      (division === "all" || String(issue.division ?? divisionOf(issue) ?? "").toLowerCase() === division)
  );
}

export default function LiveMap({ fit = "dhaka", className = "", category = "all", status = "all", division = "all", heat = false, locate = false }) {
  const containerRef = useRef(null);
  const layerRef = useRef(null);
  const mapRef = useRef(null);
  const [mapReady, setMapReady] = useState(false);
  const youRef = useRef(null);
  const [where, setWhere] = useState({ busy: false, message: "" });
  const navigate = useNavigate();
  const { issues, loading } = usePublicIssues();

  const withPosition = filterMapIssues(issues, { category, status, division });
  const missing = issues.filter((issue) => !hasPosition(issue) && !issue.duplicateOf).length;

  useEffect(() => {
    const container = containerRef.current;
    const map = L.map(container, {
      scrollWheelZoom: false,
      dragging: !L.Browser.mobile,
      zoomSnap: 0.25,
    });
    L.tileLayer(TILES, { attribution: ATTRIBUTION, subdomains: "abc", maxZoom: 19 }).addTo(map);
    map.fitBounds(BANGLADESH_VIEW);
    layerRef.current = L.markerClusterGroup({ showCoverageOnHover: false, maxClusterRadius: 48, spiderfyOnMaxZoom: true, chunkedLoading: true }).addTo(map);
    mapRef.current = map;
    setMapReady(true);

    const observer = new ResizeObserver(() => map.invalidateSize());
    observer.observe(container);

    return () => {
      observer.disconnect();
      map.remove();
      mapRef.current = null;
      layerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const layer = layerRef.current;
    if (!mapReady || !map || !layer) return;
    layer.clearLayers();

    const dhaka = withPosition.filter((issue) => districtOf(issue)?.id === "dhaka");
    const shown = fit === "all" || dhaka.length === 0 ? withPosition : dhaka;
    const points = [];

    shown.forEach((issue) => {
      const marker = L.marker([issue.lat, issue.lng], {
        icon: pinIcon(issue.status),
        title: `${issue.title} (${getStatus(issue.status).label})`,
        alt: `${issue.title}, ${getStatus(issue.status).label}`,
        keyboard: true,
      }).addTo(layer);
      const tip = document.createElement("div");
      tip.className = "map-tip";
      tip.textContent = issue.title;
      marker.bindTooltip(tip, { direction: "top", offset: [0, -40] });
      const open = () => navigate(`/issues/${issue.id}`);
      marker.on("click", open);
      marker.on("add", () => {
        marker.getElement()?.addEventListener("keydown", (event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            open();
          }
        });
      });
      points.push([issue.lat, issue.lng]);
    });

    if (points.length === 0) {
      map.fitBounds(BANGLADESH_VIEW);
      return;
    }

    if (fit === "dhaka" && shown === dhaka) {
      const label = [23.8345, 90.298];
      points.push(label);
      L.marker(label, {
        icon: L.divIcon({ className: "map-city-wrap", html: '<span class="map-city">Dhaka</span>', iconSize: [70, 32], iconAnchor: [35, 16] }),
        interactive: false,
        keyboard: false,
        zIndexOffset: -1000,
      }).addTo(map);
    }

    const container = containerRef.current;
    const roomForLegend = container.clientWidth < 640 ? 44 : 0;
    const pad = fit === "all" ? 48 : 30;
    map.invalidateSize();
    map.fitBounds(L.latLngBounds(points), { paddingTopLeft: [pad, pad], paddingBottomRight: [pad, pad + roomForLegend], maxZoom: 13 });
  }, [mapReady, issues, fit, category, status, division, navigate]);

  useEffect(() => {
    const map = mapRef.current;
    const cluster = layerRef.current;
    if (!mapReady || !map || !cluster) return undefined;
    if (!heat) {
      if (!map.hasLayer(cluster)) cluster.addTo(map);
      return undefined;
    }
    if (!map.getPane("heat")) {
      const pane = map.createPane("heat");
      pane.style.zIndex = 450;
      pane.style.filter = "blur(9px)";
      pane.style.pointerEvents = "none";
    }
    const group = L.layerGroup();
    withPosition.forEach((issue) => {
      L.circleMarker([issue.lat, issue.lng], {
        pane: "heat",
        radius: 24,
        stroke: false,
        fillColor: "#e5392f",
        fillOpacity: 0.2,
        interactive: false,
      }).addTo(group);
    });
    if (map.hasLayer(cluster)) map.removeLayer(cluster);
    group.addTo(map);
    return () => {
      group.remove();
      if (!map.hasLayer(cluster)) cluster.addTo(map);
    };
  }, [mapReady, issues, category, status, division, heat]);

  function locateMe() {
    const map = mapRef.current;
    if (!map || where.busy) return;
    if (!navigator.geolocation) {
      setWhere({ busy: false, message: "Your browser cannot share its location." });
      return;
    }
    setWhere({ busy: true, message: "" });
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const { latitude, longitude } = position.coords;
        const { locate: check } = await import("@/lib/geo");
        if (check(latitude, longitude).status === "outside") {
          setWhere({ busy: false, message: "You appear to be outside Bangladesh, so the map stays as it is." });
          return;
        }
        youRef.current?.remove();
        youRef.current = L.circleMarker([latitude, longitude], { radius: 8, color: "#fff", weight: 3, fillColor: "#2358d6", fillOpacity: 1 })
          .bindTooltip("You are here")
          .addTo(map);
        map.setView([latitude, longitude], 14);
        setWhere({ busy: false, message: "" });
      },
      (failure) =>
        setWhere({
          busy: false,
          message: failure.code === 1 ? "Location access was blocked in your browser." : "We could not find your location.",
        }),
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 30000 }
    );
  }

  return (
    <div className={`live-map ${className}`}>
      <div ref={containerRef} className="live-map__canvas" role="region" aria-label="Map of reported issues" />
      {locate && (
        <div className="live-map__locate">
          <button type="button" className="btn btn--secondary btn--sm" onClick={locateMe} disabled={where.busy} aria-busy={where.busy}>
            <LocateFixed size={16} aria-hidden="true" /> <span>{where.busy ? "Finding you…" : "Locate me"}</span>
          </button>
          {where.message && <p role="status">{where.message}</p>}
        </div>
      )}
      {!loading && withPosition.length === 0 && issues.length > 0 && (
        <p className="live-map__note" role="status">No reports match these filters</p>
      )}
      {!loading && missing > 0 && withPosition.length > 0 && (
        <p className="live-map__note">
          {missing} {missing === 1 ? "report has" : "reports have"} no exact location, so no pin
        </p>
      )}
      {heat && <p className="live-map__note live-map__note--heat">Heatmap: darker red means more reports in that area</p>}
      <ul className="live-map__legend" aria-label="Pin colours">
        {STATUSES.map((status) => (
          <li key={status.id}>
            <span className={`status-dot status-dot--${status.id}`} aria-hidden="true" />
            {status.label}
          </li>
        ))}
      </ul>
    </div>
  );
}

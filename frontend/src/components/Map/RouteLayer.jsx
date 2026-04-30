import { Polyline, CircleMarker, Popup, useMap } from "react-leaflet";
import { useEffect } from "react";
import { useRouteContext } from "../../context/RouteContext";
import { Icon } from "leaflet";

const MODE_COLORS = {
  walk: "#6B7280",     // Gray - Walking
  bus: "#F97316",      // Orange - Bus
  metro: "#1E3A8A",    // Dark Blue - Metro
  train: "#1E3A8A",   // Dark Blue - Metro Train
  tram: "#1E3A8A",    // Dark Blue - Tram
  Walk: "#6B7280",
  Bus: "#F97316",
  Metro: "#1E3A8A",
  Train: "#1E3A8A",
  Tram: "#1E3A8A",
};

const getModeColor = (mode) => {
  if (!mode) return "#6B7280";
  return MODE_COLORS[mode] || MODE_COLORS[mode.toLowerCase()] || "#6B7280";
};

const startIcon = new Icon({
  iconUrl: "data:image/svg+xml;base64," + btoa(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="#22C55E" width="32" height="32"><circle cx="12" cy="12" r="10" fill="#22C55E"/><circle cx="12" cy="12" r="5" fill="#fff"/></svg>`),
  iconSize: [32, 32],
  iconAnchor: [16, 16],
});

const endIcon = new Icon({
  iconUrl: "data:image/svg+xml;base64," + btoa(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="#EF4444" width="32" height="32"><circle cx="12" cy="12" r="10" fill="#EF4444"/><circle cx="12" cy="12" r="5" fill="#fff"/></svg>`),
  iconSize: [32, 32],
  iconAnchor: [16, 16],
});

const FitBounds = ({ positions }) => {
  const map = useMap();
  useEffect(() => {
    if (positions && positions.length > 1) {
      try {
        map.fitBounds(positions, { padding: [50, 50] });
      } catch (e) {
        console.warn("FitBounds error:", e);
      }
    }
  }, [positions, map]);
  return null;
};

const RoutePolylines = ({ route, showMarkers = true }) => {
  if (!route || route.length < 2) return null;

  const allPositions = [];
  const segments = [];

  for (let i = 0; i < route.length - 1; i++) {
    const currentStep = route[i];
    const nextStep = route[i + 1];
    const mode = nextStep.mode || currentStep.mode || "Walk";
    const modeColor = getModeColor(mode);

    let segmentPositions = [];
    
    if (currentStep.geometry && Array.isArray(currentStep.geometry) && currentStep.geometry.length > 0) {
      segmentPositions = currentStep.geometry.map(coord => {
        if (Array.isArray(coord)) {
          return [coord[0], coord[1]];
        }
        return [coord.lat, coord.lon];
      });
      
      if (nextStep.lat && nextStep.lon) {
        segmentPositions.push([nextStep.lat, nextStep.lon]);
      }
    } else if (currentStep.lat && currentStep.lon && nextStep.lat && nextStep.lon) {
      segmentPositions = [
        [currentStep.lat, currentStep.lon],
        [nextStep.lat, nextStep.lon]
      ];
    }

    if (segmentPositions.length >= 2) {
      allPositions.push(...segmentPositions);
      segments.push({
        positions: segmentPositions,
        mode: mode,
        color: modeColor
      });
    } else if (currentStep.lat && currentStep.lon && nextStep.lat && nextStep.lon) {
      const directPositions = [
        [currentStep.lat, currentStep.lon],
        [nextStep.lat, nextStep.lon]
      ];
      allPositions.push(...directPositions);
      segments.push({
        positions: directPositions,
        mode: mode,
        color: modeColor
      });
    }
  }

  if (allPositions.length === 0) {
    const simplePositions = route.map(step => [step.lat, step.lon]).filter(p => p[0] && p[1]);
    if (simplePositions.length >= 2) {
      return (
        <>
          <FitBounds positions={simplePositions} />
          {showMarkers && route[0] && (
            <CircleMarker center={[route[0].lat, route[0].lon]} radius={8} pathOptions={{ color: "#22C55E", fillColor: "#22C55E", fillOpacity: 1 }}>
              <Popup><div className="text-sm font-medium text-green-600">Start: {route[0].name}</div></Popup>
            </CircleMarker>
          )}
          {showMarkers && route[route.length - 1] && (
            <CircleMarker center={[route[route.length - 1].lat, route[route.length - 1].lon]} radius={8} pathOptions={{ color: "#EF4444", fillColor: "#EF4444", fillOpacity: 1 }}>
              <Popup><div className="text-sm font-medium text-red-600">End: {route[route.length - 1].name}</div></Popup>
            </CircleMarker>
          )}
          <Polyline positions={simplePositions} pathOptions={{ color: "#3B82F6", weight: 5, opacity: 0.8 }} />
        </>
      );
    }
    return null;
  }

  return (
    <>
      <FitBounds positions={allPositions} />
      {showMarkers && route[0] && (
        <CircleMarker center={[route[0].lat, route[0].lon]} radius={8} pathOptions={{ color: "#22C55E", fillColor: "#22C55E", fillOpacity: 1 }}>
          <Popup><div className="text-sm font-medium text-green-600">Start: {route[0].name}</div></Popup>
        </CircleMarker>
      )}
      {showMarkers && route[route.length - 1] && (
        <CircleMarker center={[route[route.length - 1].lat, route[route.length - 1].lon]} radius={8} pathOptions={{ color: "#EF4444", fillColor: "#EF4444", fillOpacity: 1 }}>
          <Popup><div className="text-sm font-medium text-red-600">End: {route[route.length - 1].name}</div></Popup>
        </CircleMarker>
      )}
      {segments.map((segment, idx) => (
        <Polyline
          key={idx}
          positions={segment.positions}
          pathOptions={{
            color: segment.color,
            weight: 6,
            opacity: 0.9,
            lineCap: "round",
            lineJoin: "round",
          }}
        />
      ))}
    </>
  );
};

export default RoutePolylines;
export { MODE_COLORS, getModeColor };
import { Marker, Popup } from "react-leaflet";
import { Icon } from "leaflet";
import { useRouteContext } from "../../context/RouteContext";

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

export const MarkerLayer = () => {
  const { route } = useRouteContext();

  if (!route || route.length < 2) return null;

  const startNode = route[0];
  const endNode = route[route.length - 1];

  return (
    <>
      {startNode && (
        <Marker position={[startNode.lat, startNode.lon]} icon={startIcon}>
          <Popup>
            <div className="text-sm font-medium text-green-400">Start</div>
            <div className="text-xs text-slate-300">{startNode.name}</div>
          </Popup>
        </Marker>
      )}
      {endNode && (
        <Marker position={[endNode.lat, endNode.lon]} icon={endIcon}>
          <Popup>
            <div className="text-sm font-medium text-red-400">Destination</div>
            <div className="text-xs text-slate-300">{endNode.name}</div>
          </Popup>
        </Marker>
      )}
    </>
  );
};
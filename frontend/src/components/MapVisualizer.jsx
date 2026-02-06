import React, { useEffect } from 'react';
import { MapContainer, TileLayer, GeoJSON, CircleMarker, useMap } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';

// Fix for default marker icon issues in React-Leaflet
import icon from 'leaflet/dist/images/marker-icon.png';
import iconShadow from 'leaflet/dist/images/marker-shadow.png';

let DefaultIcon = L.icon({
    iconUrl: icon,
    shadowUrl: iconShadow,
    iconSize: [25, 41],
    iconAnchor: [12, 41]
});

L.Marker.prototype.options.icon = DefaultIcon;

function MapUpdater({ center }) {
    const map = useMap();
    useEffect(() => {
        if (center) {
            map.flyTo(center, 18, {
                animate: true,
                duration: 1.5
            });
        }
    }, [center, map]);
    return null;
}

export default function MapVisualizer({ originalGeoJson, errorPoints, fixedGeoJson, center, darkMode, showTiles = true }) {
    if (!originalGeoJson && !errorPoints) return <div className="h-full flex items-center justify-center dark:bg-slate-900 bg-slate-50 dark:text-slate-500 text-slate-400 font-mono text-sm">No Map Data</div>;

    const mapCenter = center ? [center[1], center[0]] : [0, 0];

    // Dynamic Styling
    const baseStyle = {
        color: darkMode ? '#94a3b8' : '#475569',
        weight: 1.5,
        opacity: 0.8
    };

    const fixedStyle = {
        color: '#22c55e',
        weight: 3,
        opacity: 1
    };

    // Auto-Fit Bounds Component
    function BoundsUpdater({ data }) {
        const map = useMap();
        useEffect(() => {
            if (data) {
                try {
                    const layer = L.geoJSON(data);
                    if (layer.getLayers().length > 0) {
                        map.fitBounds(layer.getBounds(), { padding: [50, 50], maxZoom: 16 });
                    }
                } catch (e) {
                    console.warn("Bounds update failed", e);
                }
            }
        }, [data, map]);
        return null;
    }

    return (
        <div className="h-full w-full dark:bg-slate-950 bg-slate-100 relative z-0 transition-colors duration-300">
            <MapContainer
                center={[0, 0]}
                zoom={2}
                scrollWheelZoom={true}
                style={{ height: '100%', width: '100%', background: 'transparent' }}
                zoomControl={false}
            >
                {showTiles && (
                    <TileLayer
                        attribution='&copy; <a href="https://carto.com/attributions">CARTO</a>'
                        url={darkMode
                            ? "https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
                            : "https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png"
                        }
                    />
                )}

                {/* Layer 1: Raw Data */}
                {originalGeoJson && <GeoJSON data={originalGeoJson} style={baseStyle} key={`base-layer-${darkMode}`} />}

                {/* Layer 2: Fixed Data */}
                {fixedGeoJson && <GeoJSON data={fixedGeoJson} style={fixedStyle} key={`fixed-layer-${darkMode}`} />}

                {/* Layer 3: Error Points */}
                {errorPoints && errorPoints.map((pt, idx) => (
                    <CircleMarker
                        key={`err-${idx}`}
                        center={[pt[0], pt[1]]}
                        pathOptions={{ color: '#ef4444', fillColor: '#ef4444', fillOpacity: 0.9 }}
                        radius={5}
                    />
                ))}

                <MapUpdater center={center ? mapCenter : null} />
                <BoundsUpdater data={originalGeoJson} />
            </MapContainer>
        </div>
    );
}

const toRadians = (deg) => (deg * Math.PI) / 180;

const haversineDistanceKm = (lat1, lon1, lat2, lon2) => {
  if (
    lat1 === null ||
    lat1 === undefined ||
    lon1 === null ||
    lon1 === undefined ||
    lat2 === null ||
    lat2 === undefined ||
    lon2 === null ||
    lon2 === undefined
  ) {
    return null;
  }

  const a1 = Number(lat1);
  const o1 = Number(lon1);
  const a2 = Number(lat2);
  const o2 = Number(lon2);

  if (![a1, o1, a2, o2].every(Number.isFinite)) return null;

  const R = 6371; // Earth radius in km
  const dLat = toRadians(a2 - a1);
  const dLon = toRadians(o2 - o1);
  const sinLat = Math.sin(dLat / 2);
  const sinLon = Math.sin(dLon / 2);

  const a =
    sinLat * sinLat +
    Math.cos(toRadians(a1)) * Math.cos(toRadians(a2)) * sinLon * sinLon;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
};

const buildGoogleMapsDirectionsUrl = (latitude, longitude, fallbackAddress = '') => {
  if (Number.isFinite(Number(latitude)) && Number.isFinite(Number(longitude))) {
    return `https://www.google.com/maps/dir/?api=1&destination=${Number(latitude)},${Number(longitude)}`;
  }
  if (fallbackAddress) {
    return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(fallbackAddress)}`;
  }
  return null;
};

module.exports = {
  haversineDistanceKm,
  buildGoogleMapsDirectionsUrl,
};

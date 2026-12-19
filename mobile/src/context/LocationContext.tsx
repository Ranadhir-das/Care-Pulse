import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import * as Location from 'expo-location';

export interface UserCoords {
  latitude: number;
  longitude: number;
}

interface LocationContextValue {
  coords: UserCoords | null;
  label: string | null;
  loading: boolean;
  error: string | null;
  requestLocation: () => Promise<UserCoords | null>;
  clearLocation: () => void;
}

const LocationContext = createContext<LocationContextValue | null>(null);

export function LocationProvider({ children }: { children: React.ReactNode }) {
  const [coords, setCoords] = useState<UserCoords | null>(null);
  const [label, setLabel] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const requestLocation = useCallback(async (): Promise<UserCoords | null> => {
    setLoading(true);
    setError(null);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setError('Location permission denied. Enable GPS to sort by nearest clinic.');
        return null;
      }

      const pos = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });

      const nextCoords = {
        latitude: pos.coords.latitude,
        longitude: pos.coords.longitude,
      };
      setCoords(nextCoords);

      try {
        const rev = await Location.reverseGeocodeAsync(nextCoords);
        if (rev[0]) {
          const area = [rev[0].district || rev[0].subregion, rev[0].city].filter(Boolean).join(', ');
          setLabel(area || 'Current GPS Location');
        } else {
          setLabel('Current GPS Location');
        }
      } catch {
        setLabel('Current GPS Location');
      }

      return nextCoords;
    } catch {
      setError('Unable to read GPS location right now.');
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  const clearLocation = useCallback(() => {
    setCoords(null);
    setLabel(null);
    setError(null);
  }, []);

  const value = useMemo(
    () => ({ coords, label, loading, error, requestLocation, clearLocation }),
    [coords, label, loading, error, requestLocation, clearLocation]
  );

  return <LocationContext.Provider value={value}>{children}</LocationContext.Provider>;
}

export function useUserLocation(): LocationContextValue {
  const ctx = useContext(LocationContext);
  if (!ctx) throw new Error('useUserLocation must be used inside LocationProvider');
  return ctx;
}

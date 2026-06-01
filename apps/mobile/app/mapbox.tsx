import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import Mapbox from '@rnmapbox/maps';
import * as Location from 'expo-location';
import { mapboxEnvironment, mapboxToken } from '../config/mapbox';

type Coordinates = {
  latitude: number;
  longitude: number;
};

type SavedLocation = Coordinates & {
  area: string;
};

type SearchSuggestion = {
  id: string;
  placeName: string;
  area: string;
  longitude: number;
  latitude: number;
};

const DEFAULT_COORDINATES: Coordinates = { latitude: 26.9124, longitude: 75.7873 };

Mapbox.setAccessToken(mapboxToken);

export default function MapboxChecklistScreen() {
  const [permissionStatus, setPermissionStatus] = useState<'idle' | 'granted' | 'denied'>('idle');
  const [pin, setPin] = useState<Coordinates>(DEFAULT_COORDINATES);
  const [area, setArea] = useState('Jaipur');
  const [search, setSearch] = useState('');
  const [loadingSearch, setLoadingSearch] = useState(false);
  const [suggestions, setSuggestions] = useState<SearchSuggestion[]>([]);
  const [seekerLocation, setSeekerLocation] = useState<SavedLocation | null>(null);
  const [employerLocation, setEmployerLocation] = useState<SavedLocation | null>(null);

  const canUseMap = mapboxToken.length > 0;
  const jobLocation = useMemo(() => employerLocation, [employerLocation]);

  useEffect(() => {
    void requestLocationPermission();
  }, []);

  const requestLocationPermission = async () => {
    const permission = await Location.requestForegroundPermissionsAsync();
    if (permission.status === 'granted') {
      setPermissionStatus('granted');
      const current = await Location.getCurrentPositionAsync({});
      const coords = {
        latitude: current.coords.latitude,
        longitude: current.coords.longitude,
      };
      setPin(coords);
      await reverseGeocode(coords);
      return;
    }

    setPermissionStatus('denied');
    setPin(DEFAULT_COORDINATES);
    await reverseGeocode(DEFAULT_COORDINATES);
  };

  const reverseGeocode = async (coords: Coordinates) => {
    if (!canUseMap) return;

    const url = `https://api.mapbox.com/geocoding/v5/mapbox.places/${coords.longitude},${coords.latitude}.json?limit=1&access_token=${mapboxToken}`;
    const response = await fetch(url);
    if (!response.ok) return;
    const payload = await response.json();
    const feature = payload?.features?.[0];
    const areaName =
      feature?.context?.find((ctx: { id: string; text: string }) => ctx.id.startsWith('place'))?.text ??
      feature?.text ??
      'Unknown area';
    setArea(areaName);
  };

  const searchPlaces = async (query: string) => {
    setSearch(query);
    if (!canUseMap || query.trim().length < 2) {
      setSuggestions([]);
      return;
    }

    setLoadingSearch(true);
    try {
      const encoded = encodeURIComponent(query.trim());
      const url = `https://api.mapbox.com/geocoding/v5/mapbox.places/${encoded}.json?autocomplete=true&limit=5&access_token=${mapboxToken}`;
      const response = await fetch(url);
      if (!response.ok) return;
      const payload = await response.json();
      const mapped: SearchSuggestion[] = (payload?.features ?? []).map((feature: any) => ({
        id: feature.id,
        placeName: feature.place_name,
        area: feature.text,
        longitude: feature.center[0],
        latitude: feature.center[1],
      }));
      setSuggestions(mapped);
    } finally {
      setLoadingSearch(false);
    }
  };

  const selectSuggestion = async (suggestion: SearchSuggestion) => {
    const coords = { latitude: suggestion.latitude, longitude: suggestion.longitude };
    setPin(coords);
    setArea(suggestion.area);
    setSearch(suggestion.placeName);
    setSuggestions([]);
    await reverseGeocode(coords);
  };

  const handlePinDragEnd = async (coords: Coordinates) => {
    setPin(coords);
    await reverseGeocode(coords);
  };

  const saveSeeker = () => {
    setSeekerLocation({ ...pin, area });
  };

  const saveEmployer = () => {
    setEmployerLocation({ ...pin, area });
  };

  const fmt = (location: SavedLocation | null) => {
    if (!location) return 'Not saved';
    return `${location.latitude.toFixed(5)}, ${location.longitude.toFixed(5)} - ${location.area}`;
  };

  if (!canUseMap) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.errorBox}>
          <Text style={styles.errorTitle}>Mapbox token is missing</Text>
          <Text style={styles.errorText}>
            Set `EXPO_PUBLIC_MAPBOX_TOKEN_DEV` or environment-specific token in `.env`.
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>Mapbox QA Checklist</Text>
        <Text style={styles.subtitle}>Environment: {mapboxEnvironment}</Text>

        <View style={styles.row}>
          <TouchableOpacity style={styles.button} onPress={requestLocationPermission}>
            <Text style={styles.buttonText}>Request GPS Permission</Text>
          </TouchableOpacity>
          <Text style={styles.status}>Permission: {permissionStatus}</Text>
        </View>

        <TextInput
          value={search}
          onChangeText={searchPlaces}
          placeholder="Search place (autocomplete)"
          style={styles.input}
        />
        {loadingSearch ? <ActivityIndicator /> : null}
        {suggestions.map((suggestion) => (
          <TouchableOpacity
            key={suggestion.id}
            style={styles.suggestion}
            onPress={() => void selectSuggestion(suggestion)}
          >
            <Text style={styles.suggestionText}>{suggestion.placeName}</Text>
          </TouchableOpacity>
        ))}

        <View style={styles.mapContainer}>
          <Mapbox.MapView style={styles.map} styleURL={Mapbox.StyleURL.Street}>
            <Mapbox.Camera zoomLevel={13} centerCoordinate={[pin.longitude, pin.latitude]} />
            <Mapbox.PointAnnotation
              id="draggable-pin"
              coordinate={[pin.longitude, pin.latitude]}
              draggable
              onDragEnd={(event) =>
                void handlePinDragEnd({
                  latitude: event.geometry.coordinates[1],
                  longitude: event.geometry.coordinates[0],
                })
              }
            >
              <View style={styles.pin} />
            </Mapbox.PointAnnotation>
          </Mapbox.MapView>
        </View>

        <Text style={styles.details}>
          Pin: {pin.latitude.toFixed(5)}, {pin.longitude.toFixed(5)}
        </Text>
        <Text style={styles.details}>Reverse geocode area: {area}</Text>

        <View style={styles.row}>
          <TouchableOpacity style={styles.button} onPress={saveSeeker}>
            <Text style={styles.buttonText}>Save Seeker Location</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.button} onPress={saveEmployer}>
            <Text style={styles.buttonText}>Save Employer Location</Text>
          </TouchableOpacity>
        </View>

        <Text style={styles.saved}>Seeker: {fmt(seekerLocation)}</Text>
        <Text style={styles.saved}>Employer: {fmt(employerLocation)}</Text>
        <Text style={styles.saved}>Job (copied from employer): {fmt(jobLocation)}</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  content: {
    padding: 16,
    gap: 10,
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
  },
  subtitle: {
    fontSize: 13,
    color: '#6B7280',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  button: {
    backgroundColor: '#4F46E5',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 8,
  },
  buttonText: {
    color: '#FFFFFF',
    fontWeight: '600',
  },
  status: {
    fontSize: 13,
    color: '#374151',
  },
  input: {
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  suggestion: {
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    backgroundColor: '#F9FAFB',
  },
  suggestionText: {
    fontSize: 13,
  },
  pin: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#EF4444',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  mapContainer: {
    height: 320,
    borderRadius: 12,
    overflow: 'hidden',
    marginTop: 8,
  },
  map: {
    flex: 1,
  },
  details: {
    fontSize: 13,
    color: '#111827',
  },
  saved: {
    fontSize: 12,
    color: '#1F2937',
  },
  errorBox: {
    margin: 16,
    padding: 16,
    borderRadius: 10,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  errorTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#B91C1C',
    marginBottom: 6,
  },
  errorText: {
    fontSize: 13,
    color: '#7F1D1D',
  },
});

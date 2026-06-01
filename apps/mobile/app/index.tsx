import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  StatusBar,
} from 'react-native';
import { Colors, Spacing, Typography, BorderRadius } from '../constants';
import MapboxChecklistScreen from './mapbox';

// Landing Screen - Account Type Selection
// URL: http://localhost:8080/ (mapped to /index in Expo Router)
export default function LandingScreen() {
  const [showMapbox, setShowMapbox] = React.useState(false);

  const handleJobseekerSelect = () => {
    // Navigate to jobseeker signup/login flow
    console.log('Selected Jobseeker account type');
  };

  const handleEmployerSelect = () => {
    // Navigate to employer signup/login flow
    console.log('Selected Employer account type');
  };

  const handleMapboxChecklist = () => {
    setShowMapbox(true);
  };

  if (showMapbox) {
    return <MapboxChecklistScreen />;
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor={Colors.background} />
      
      {/* Logo/Header */}
      <View style={styles.header}>
        <Text style={styles.logo}>Worknrby</Text>
        <Text style={styles.tagline}>Hyperlocal Jobs in Jaipur</Text>
      </View>

      {/* Account Type Selection */}
      <View style={styles.content}>
        <Text style={styles.title}>Continue as</Text>

        {/* Jobseeker Option */}
        <TouchableOpacity
          style={styles.card}
          onPress={handleJobseekerSelect}
          activeOpacity={0.7}
        >
          <View style={styles.cardIcon}>
            <Text style={styles.cardIconText}>👤</Text>
          </View>
          <View style={styles.cardContent}>
            <Text style={styles.cardTitle}>Jobseeker</Text>
            <Text style={styles.cardSubtitle}>
              Find nearby verified jobs within 10 minutes of your home.
            </Text>
          </View>
        </TouchableOpacity>

        {/* Employer Option */}
        <TouchableOpacity
          style={styles.card}
          onPress={handleEmployerSelect}
          activeOpacity={0.7}
        >
          <View style={styles.cardIcon}>
            <Text style={styles.cardIconText}>🏢</Text>
          </View>
          <View style={styles.cardContent}>
            <Text style={styles.cardTitle}>Employer</Text>
            <Text style={styles.cardSubtitle}>
              Post jobs and contact nearby verified candidates.
            </Text>
          </View>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.card, styles.mapboxCard]}
          onPress={handleMapboxChecklist}
          activeOpacity={0.7}
        >
          <View style={styles.cardIcon}>
            <Text style={styles.cardIconText}>🗺️</Text>
          </View>
          <View style={styles.cardContent}>
            <Text style={styles.cardTitle}>Mapbox QA Screen</Text>
            <Text style={styles.cardSubtitle}>
              Validate map, permission, search, reverse geocode, and pin drag flows.
            </Text>
          </View>
        </TouchableOpacity>
      </View>

      {/* Footer */}
      <View style={styles.footer}>
        <Text style={styles.footerText}>
          By continuing, you agree to our Terms and Privacy Policy.
        </Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  mapboxCard: {
    borderColor: '#93C5FD',
    backgroundColor: '#F8FAFF',
  },
  header: {
    paddingHorizontal: Spacing.md,
    paddingTop: Spacing.xl,
    paddingBottom: Spacing.lg,
  },
  logo: {
    fontSize: 28,
    fontWeight: '700',
    color: Colors.black,
  },
  tagline: {
    fontSize: 14,
    color: Colors.mediumGrey,
    marginTop: Spacing.xs,
  },
  content: {
    flex: 1,
    paddingHorizontal: Spacing.md,
    paddingTop: Spacing.lg,
  },
  title: {
    ...Typography.pageTitle,
    color: Colors.black,
    marginBottom: Spacing.lg,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.background,
    borderWidth: 1,
    borderColor: Colors.lightGrey,
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    marginBottom: Spacing.sm,
    shadowColor: Colors.black,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 2,
    elevation: 1,
  },
  cardIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: Colors.hoverGrey,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.md,
  },
  cardIconText: {
    fontSize: 24,
  },
  cardContent: {
    flex: 1,
  },
  cardTitle: {
    ...Typography.cardTitle,
    color: Colors.black,
    marginBottom: Spacing.xs / 2,
  },
  cardSubtitle: {
    ...Typography.secondaryText,
    color: Colors.mediumGrey,
  },
  footer: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.lg,
  },
  footerText: {
    ...Typography.caption,
    color: Colors.mediumGrey,
    textAlign: 'center',
  },
});
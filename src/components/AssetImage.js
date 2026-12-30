import React, { useState } from 'react';
import { View, Text, Image, ActivityIndicator, StyleSheet } from 'react-native';
import { colors, fontSizes, fontWeights } from '../theme/theme';

/**
 * Keyed wrapper resets load/error state automatically whenever `uri` changes,
 * without calling setState inside effects or render.
 *
 * Pass an explicit width/height (or flex) in `style` so both the image and the
 * placeholder fill the exact same box.
 */
export default function AssetImage(props) {
  const key = props.uri || '__no-photo__';
  return <AssetImageInner key={key} {...props} />;
}

function AssetImageInner({
  uri,
  style,
  imageStyle,
  resizeMode = 'cover',
  accessibilityLabel = 'Asset photo',
  placeholderIcon = '🏠',
  placeholderText = 'No photo',
  brokenText = 'Photo unavailable',
  showLoadingIndicator = true,
  compact = false,
}) {
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);

  const hasValidUri = Boolean(uri) && typeof uri === 'string' && uri.trim().length > 0;
  const showImage = hasValidUri && !failed;

  return (
    <View style={[styles.container, style]}>
      {showImage ? (
        <>
          <Image
            source={{ uri }}
            style={[styles.fill, imageStyle]}
            resizeMode={resizeMode}
            onLoad={() => setLoaded(true)}
            onError={() => setFailed(true)}
            accessibilityLabel={accessibilityLabel}
          />
          {showLoadingIndicator && !loaded ? (
            <View style={styles.loadingOverlay} pointerEvents="none">
              <ActivityIndicator size="small" color={colors.primary} />
            </View>
          ) : null}
        </>
      ) : (
        <View
          style={[styles.placeholder, compact && styles.compactPlaceholder, imageStyle]}
          accessibilityLabel={hasValidUri ? brokenText : placeholderText}
          accessibilityRole="image"
        >
          <Text style={[styles.placeholderIcon, compact && styles.compactIcon]}>
            {hasValidUri ? '⚠️' : placeholderIcon}
          </Text>
          {!compact ? (
            <Text style={styles.placeholderText} numberOfLines={2}>
              {hasValidUri ? brokenText : placeholderText}
            </Text>
          ) : null}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'relative',
    overflow: 'hidden',
    backgroundColor: colors.primaryLight,
  },
  fill: {
    width: '100%',
    height: '100%',
  },
  loadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(246, 248, 247, 0.65)',
  },
  placeholder: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primaryLight,
    padding: 4,
  },
  compactPlaceholder: {
    padding: 2,
  },
  placeholderIcon: {
    fontSize: 26,
    marginBottom: 4,
  },
  compactIcon: {
    fontSize: 22,
    marginBottom: 0,
  },
  placeholderText: {
    fontSize: fontSizes.xs,
    color: colors.mutedText,
    fontWeight: fontWeights.medium,
    textAlign: 'center',
  },
});

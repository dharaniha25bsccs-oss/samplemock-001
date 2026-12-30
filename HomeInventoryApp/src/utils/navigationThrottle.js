/**
 * Prevents rapid repeated navigation pushes (e.g. double taps on cards, FABs,
 * or inline links) within `cooldownMs` using a mutable ref timestamp.
 *
 * Kept as a plain utility (not a component/hook body) so impure time reads stay
 * strictly inside event handlers.
 */
export function navigateWithCooldown(
  lastTapRef,
  navigation,
  routeName,
  params,
  cooldownMs = 800,
) {
  const now = Date.now();
  if (now - lastTapRef.current < cooldownMs) return false;
  lastTapRef.current = now;
  if (params !== undefined) {
    navigation.navigate(routeName, params);
  } else {
    navigation.navigate(routeName);
  }
  return true;
}

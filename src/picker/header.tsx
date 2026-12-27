import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  Animated,
  Easing,
  Image,
  type ImageSourcePropType,
  type LayoutChangeEvent,
  Pressable,
  type StyleProp,
  StyleSheet,
  Text,
  View,
  type ViewStyle,
} from "react-native";

import { seatLayerPickerHeaderGround } from "./headerGround";
import { seatLayerHeaderInitial } from "./headerIdentity";
import {
  seatLayerHoldAnnouncementFor,
  seatLayerHoldClockText,
  seatLayerHoldExpiring,
  seatLayerHoldPillDrawn,
} from "./holdCountdownAnnounce";
import {
  seatLayerPickerColorAlpha,
} from "./mapChromeTheme";
import { resolveSeatLayerPickerMotion } from "./motion";
import { useSeatLayerPickerReducedMotion } from "./reducedMotion";
import { useSeatLayerPickerScope } from "./SeatLayerPickerScope";
import { useSeatLayerPickerLineDown } from "./connectionHooks";
import { SeatLayerPickerHoldCountdown } from "./SeatLayerPickerHoldCountdown";
import { supportsSeatLayerPickerNativeChrome } from "./surfaces";
import { useSeatLayerPickerHeaderClock, useSeatLayerWaitingLineSpeaks } from "./waitingLineHooks";
import {
  resolveSeatLayerPickerStyles,
  sanitizeSeatLayerPickerStyle,
  type SeatLayerPickerStyles,
  type SeatLayerPickerThemeStyles,
} from "./styles";
import type { SeatLayerPickerThemeData } from "./theme";
import { seatLayerPickerTokens } from "./tokens.g";
import { seatLayerPickerBold, seatLayerPickerBoldStyles } from './boldText';
import { seatLayerPickerLineWidth } from './lineWidth';
import { seatLayerPickerLineStart } from './drawnShape';
import { SeatLayerPickerUiGlyph } from './uiGlyph';
import { seatLayerSalesClosedWords } from './salesClosed';

type HeaderSlots = Pick<
  SeatLayerPickerStyles,
  | "headerContainer"
  | "headerTitle"
  | "headerLogo"
  | "headerFallbackMark"
  | "holdPillContainer"
  | "holdPillText"
  | "headerAction"
>;

export interface SeatLayerPickerHeaderProps {
  /**
   * `false` draws the wide layout's header: a larger mark and name, with the
   * event's date and venue under the name. Everything else is the phone's one line.
   */
  readonly compact?: boolean;
  readonly onClose?: () => void | Promise<void>;
  readonly topInset?: number;
  /** Standalone headers do not reserve map space unless their layout owns it. */
  readonly reserveInset?: boolean;
  readonly showEventDetails?: boolean;
  readonly showHoldPill?: boolean;
  readonly options?: Readonly<
    {
      hideEventDetails?: boolean;
      showHoldPill?: boolean;
      /**
       * §4.7: a host may name the event before the runtime does, so the header
       * does not swap its title a second after opening. It is a placeholder
       * only — the runtime's own `event.name` wins the moment it lands.
       */
      eventName?: string;
    }
  >;
  readonly style?: StyleProp<ViewStyle>;
  readonly slots?: HeaderSlots;
  readonly clock?: () => number;
  readonly holdRemainingLabel?: (remainingSeconds: number) => string;
  /** Undefined uses the built-in pill; null hides it; a node replaces it. */
  readonly holdCountdown?: ReactNode;
}

export interface SeatLayerPickerHeaderViewProps
  extends SeatLayerPickerHeaderProps {
  readonly title: string;
  /** When it starts, as the page writes it in the event's own time zone. */
  readonly startsAtLabel?: string;
  readonly venue?: string;
  readonly brandName?: string;
  readonly logoSource?: ImageSourcePropType | string;
  readonly theme: SeatLayerPickerThemeData;
  readonly themeStyles?: SeatLayerPickerThemeStyles;
  readonly hold?: Readonly<{ active: boolean; expiresAt?: number; owner?: string }>;
  readonly holdLapsed?: boolean;
  /** The page says its line is down: a clock at 0:00 waits in grey. */
  readonly lineDown?: boolean;
  readonly salesClosed?: boolean;
  readonly closeLabel: string;
  readonly salesClosedLabel?: string;
  readonly heldFor: (clock: string) => string;
  /** The throttled sentence a screen reader hears; §4.10. */
  readonly announceHold?: (
    key: "holdMinutesLeft" | "holdSecondsLeft",
    count: number,
  ) => string;
  readonly reportInset: (height: number) => void;
  readonly removeInset: () => void;
  readonly reportError: (error: unknown) => void;
  readonly sessionId?: number;
}

function boundedInset(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value)
    ? Math.max(0, value)
    : 0;
}

function safelyReport(
  callback: (error: unknown) => void,
  error: unknown,
): void {
  try {
    callback(error);
  } catch { /* Error reporting cannot create another host failure. */ }
}

function readClock(clock: () => number): number {
  const value = clock();
  if (!Number.isFinite(value)) throw new RangeError("Invalid picker clock");
  return value;
}

function LetterMark({ background, foreground, fontFamily, letter, size, style }: {
  readonly background: string;
  readonly foreground: string;
  readonly fontFamily?: string;
  readonly letter: string;
  readonly size: number;
  readonly style?: StyleProp<ViewStyle>;
}): React.ReactElement {
  return (
    <View
      accessible={false}
      style={[styles.mark, {
        width: size,
        height: size,
        borderRadius: seatLayerPickerTokens.radius.headerLogo,
        backgroundColor: background,
      }, style]}
    >
      <Text
        allowFontScaling={false}
        style={{
          color: foreground,
          fontFamily,
          fontSize: Math.round(size * .55),
          fontWeight: seatLayerPickerBold(800),
        }}
      >
        {letter}
      </Text>
    </View>
  );
}

/** Context-free header data view; the scoped wrapper only adapts picker scope. */
export function SeatLayerPickerHeaderView(
  props: SeatLayerPickerHeaderViewProps,
): React.ReactElement {
  const {
    clock = Date.now,
    hold,
    holdLapsed = false,
    logoSource,
    onClose,
    options,
    reportError,
    reportInset,
    removeInset,
    showEventDetails = true,
    showHoldPill = true,
    style,
    theme,
    themeStyles,
    topInset,
  } = props;
  const wide = props.compact === false;
  const rowHeight = wide ? wideRowHeight : seatLayerPickerTokens.size.headerHeight;
  const reducedMotion = useSeatLayerPickerReducedMotion();
  const asyncFailure = useRef<unknown>(undefined);
  const failureReported = useRef(false);
  const latestReportError = useRef(reportError);
  let renderFailure: unknown;
  const [, setFailureVersion] = useState(0);
  useLayoutEffect(() => { latestReportError.current = reportError; }, [reportError]);
  const [now, setNow] = useState(() => {
    try {
      return readClock(clock);
    } catch {
      return Date.now();
    }
  });
  const [failedLogo, setFailedLogo] = useState(false);
  const [closing, setClosing] = useState(false);
  const mounted = useRef(true);
  const closeFlight = useRef<number | undefined>(undefined);
  const insetLease = useRef(0);
  const currentSession = useRef(props.sessionId ?? 0);
  const sessionId = props.sessionId ?? 0;
  const logoSourceRef = useRef(logoSource);
  useLayoutEffect(() => {
    currentSession.current = sessionId;
    closeFlight.current = undefined;
    asyncFailure.current = undefined;
    failureReported.current = false;
    setClosing(false);
  }, [sessionId]);
  useLayoutEffect(() => {
    logoSourceRef.current = logoSource;
    setFailedLogo(false);
  }, [logoSource]);
  const captureAsyncFailure = useCallback((error: unknown, generation: number) => {
    if (!mounted.current || currentSession.current !== generation) return;
    if (asyncFailure.current !== undefined || failureReported.current) return;
    asyncFailure.current = error;
    setFailureVersion((value) => value + 1);
  }, []);
  // The pill is the picker's one clock and is drawn for as long as the hold
  // lives; a hold handed to the host is the host's to
  // display (§4.8).
  const pillOwned = seatLayerHoldPillDrawn(hold, holdLapsed);
  const expiry = pillOwned ? hold!.expiresAt! : undefined;
  const showHold = props.holdCountdown === undefined && pillOwned && showHoldPill &&
    options?.showHoldPill !== false;
  const slots = resolveSeatLayerPickerStyles(themeStyles, props.slots);
  const safeStyle = sanitizeSeatLayerPickerStyle(style);
  useEffect(() => {
    try {
      setNow(readClock(clock));
    } catch (error) {
      captureAsyncFailure(error, sessionId);
    }
    if (!showHold) return undefined;
    // Twice a second so a second never appears to skip (§3.13.6).
    const timer = setInterval(() => {
      try {
        setNow(readClock(clock));
      } catch (error) {
        captureAsyncFailure(error, sessionId);
      }
    }, 500);
    return () => clearInterval(timer);
  }, [captureAsyncFailure, clock, expiry, sessionId, showHold]);
  useEffect(() => {
    const error = asyncFailure.current ?? renderFailure;
    if (error !== undefined && !failureReported.current) {
      failureReported.current = true;
      safelyReport(reportError, error);
    }
  }, [renderFailure, reportError, sessionId]);
  const remaining = expiry === undefined
    ? 0
    : Math.max(0, Math.floor((expiry - now) / 1_000));
  const clockText = seatLayerHoldClockText(remaining);
  // While the line is down a clock at 0:00 waits in grey: the server has not
  // yet said what became of the hold.
  const waiting = showHold && props.lineDown === true && remaining === 0;
  const expiring = showHold && !waiting && seatLayerHoldExpiring(remaining);
  const holdInk = waiting ? theme.colors.mutedText : expiring ? theme.colors.onAccent : theme.colors.accent;
  const captureRenderFailure = (error: unknown): void => {
    renderFailure ??= error;
  };
  let heldFor = clockText;
  if (showHold) {
    try {
      const value = props.heldFor(clockText);
      if (typeof value === "string" && value.trim()) heldFor = value;
      else captureRenderFailure(new TypeError("Invalid hold formatter result"));
    } catch (error) {
      captureRenderFailure(error);
    }
  }
  // The countdown is throttled: on the minute, then every second of the last
  // minute. Unchanged text is not re-announced, so the throttle IS the policy.
  const spoken = useMemo(() => {
    if (!showHold) return undefined;
    const announcement = seatLayerHoldAnnouncementFor(remaining);
    if (announcement === null) return undefined;
    if (props.announceHold) {
      try {
        const value = props.announceHold(announcement.key, announcement.count);
        if (typeof value === "string" && value.trim()) return value;
      } catch { /* the pill still draws its clock */ }
    }
    if (props.holdRemainingLabel) {
      try {
        const value = props.holdRemainingLabel(remaining);
        if (typeof value === "string" && value.trim()) return value;
      } catch { /* the pill still draws its clock */ }
    }
    return undefined;
  }, [props.announceHold, props.holdRemainingLabel, remaining, showHold]);
  const spokenRef = useRef<string | undefined>(undefined);
  if (spoken !== undefined) spokenRef.current = spoken;
  const close = useCallback(() => {
    const session = sessionId;
    if (!onClose || currentSession.current !== session || closeFlight.current !== undefined) return;
    closeFlight.current = session;
    setClosing(true);
    try {
      void Promise.resolve(onClose()).catch((error) => {
        if (mounted.current && currentSession.current === session) safelyReport(reportError, error);
      }).finally(() => {
        if (
          closeFlight.current === session && currentSession.current === session
        ) {
          closeFlight.current = undefined;
          if (mounted.current) setClosing(false);
        }
      });
    } catch (error) {
      if (
        closeFlight.current === session && currentSession.current === session
      ) {
        closeFlight.current = undefined;
        if (mounted.current) setClosing(false);
      }
      if (mounted.current && currentSession.current === session) safelyReport(reportError, error);
    }
  }, [onClose, reportError, sessionId]);
  useLayoutEffect(() => {
    mounted.current = true;
    const lease = insetLease.current + 1;
    insetLease.current = lease;
    try { reportInset(rowHeight + boundedInset(topInset)); } catch (error) { safelyReport(reportError, error); }
    return () => {
      mounted.current = false;
    };
  }, [reportError, reportInset, rowHeight, sessionId, topInset]);
  useEffect(() => () => {
    const lease = insetLease.current;
    if (lease <= 0) return;
    try { removeInset(); } catch (error) { safelyReport(latestReportError.current, error); }
  }, [removeInset]);
  const showDetails = showEventDetails && options?.hideEventDetails !== true;
  const secondLine = wide
    ? [props.startsAtLabel, props.venue].map((part) => part?.trim()).filter(Boolean).join(" \u00b7 ")
    : "";
  const logoSize = wide ? wideLogoSize : seatLayerPickerTokens.size.headerLogoSize;
  const logo = failedLogo || !logoSource
    ? (
      <LetterMark
        background={theme.colors.accent}
        foreground={theme.colors.onAccent}
        fontFamily={theme.fontFamily}
        letter={seatLayerHeaderInitial(props.brandName, props.title)}
        size={logoSize}
        style={slots.headerFallbackMark}
      />
    )
    : (
      <Image
        source={typeof logoSource === "string"
          ? { uri: logoSource }
          : logoSource}
        onError={() => {
          if (mounted.current && logoSourceRef.current === logoSource) {
            setFailedLogo(true);
          }
        }}
        // The mark is a filled square carrying the organizer's logo.
        resizeMode="cover"
        style={[{
          width: logoSize,
          height: logoSize,
          borderRadius: seatLayerPickerTokens.radius.headerLogo,
          backgroundColor: theme.colors.accent,
        }, slots.headerLogo, { width: logoSize, height: logoSize }]}
      />
    );
  // With no close control after it, a pill stands clear of the bar's edge.
  const endsOnPill = !onClose && ((props.holdCountdown === undefined ? showHold : props.holdCountdown !== null && pillOwned) ||
    (props.salesClosed === true && Boolean(props.salesClosedLabel)));
  const headerHeight = rowHeight + boundedInset(topInset);
  // The picker's own ground, through the header's own style slot: a ground and
  // the ink on it must be resolved as a PAIR, or a host that darkened
  // `color.*.background` for the map leaves the event name unreadable.
  const ground = {
    background: seatLayerPickerHeaderGround(theme),
    foreground: theme.roles?.header?.foreground ?? theme.colors.text,
    border: theme.roles?.header?.border ?? theme.colors.divider,
  };
  return (
    <View
      accessibilityRole="header"
      onLayout={(event: LayoutChangeEvent) => {
        if (!mounted.current || currentSession.current !== sessionId) return;
        try {
          reportInset(event.nativeEvent.layout.height);
        } catch (error) {
          safelyReport(reportError, error);
        }
      }}
      style={[
        styles.root,
        {
          backgroundColor: ground.background,
          paddingTop: boundedInset(topInset),
        },
        slots.headerContainer,
        safeStyle,
        // Two lines grow with the text size; the phone's one line has its height.
        wide ? { minHeight: headerHeight } : { height: headerHeight, minHeight: headerHeight },
      ]}
    >
      <View style={[styles.row, wide ? styles.wideRow : null, endsOnPill ? wide ? styles.wideRowEnd : styles.rowEnd : null]}>
        {logo}
        {showDetails
          ? (
            <View style={styles.titleWrap}>
              <Text
                accessibilityRole="header"
                numberOfLines={1}
                ellipsizeMode="tail"
                style={[styles.title, wide ? styles.wideTitle : null, {
                  color: ground.foreground,
                  fontFamily: theme.fontFamily,
                }, slots.headerTitle]}
              >
                {props.title}
              </Text>
              {secondLine ? (
                <Text
                  ellipsizeMode="tail"
                  numberOfLines={1}
                  style={[styles.secondLine, {
                    color: theme.colors.mutedText,
                    fontFamily: theme.fontFamily,
                  }]}
                  testID="seatlayer-header-details"
                >
                  {secondLine}
                </Text>
              ) : null}
            </View>
          )
          : <View style={styles.titleWrap} />}
        {props.holdCountdown !== undefined
          ? props.holdCountdown
          : showHold ? (
            <View
              accessible
              accessibilityLiveRegion="polite"
              accessibilityLabel={spokenRef.current ?? heldFor}
              testID="seatlayer-header-hold-pill"
              style={[styles.pill, {
                backgroundColor: waiting
                  ? seatLayerPickerColorAlpha(theme.colors.mutedText, .12)
                  : expiring ? theme.colors.accent : seatLayerPickerColorAlpha(theme.colors.accent, .12),
              }, slots.holdPillContainer]}
            >
              <HoldDot
                color={holdInk}
                pulsing={expiring && !reducedMotion}
              />
              <Text
                allowFontScaling={false}
                style={[styles.pillText, {
                  color: holdInk,
                  fontFamily: theme.fontFamily,
                }, slots.holdPillText]}
              >
                {heldFor}
              </Text>
            </View>
          ) : null}
        {props.salesClosed === true && props.salesClosedLabel
          ? (
            <View
              accessible
              testID="seatlayer-header-sales-closed-pill"
              style={[styles.pill, styles.closedPill, {
                backgroundColor: seatLayerPickerColorAlpha(ground.foreground, .08),
              }]}
              accessibilityLabel={props.salesClosedLabel}
            >
              <SeatLayerPickerUiGlyph color={ground.foreground} name="padlock" size={13} style={styles.padlock} />
              <Text
                accessible={false}
                allowFontScaling={false}
                numberOfLines={1}
                style={[styles.pillText, styles.closedText, {
                  color: ground.foreground,
                  fontFamily: theme.fontFamily,
                }]}
              >
                {props.salesClosedLabel}
              </Text>
            </View>
          )
          : null}
        {onClose
          ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={props.closeLabel}
              accessibilityState={{
                busy: closing && closeFlight.current === sessionId,
                disabled: closing && closeFlight.current === sessionId,
              }}
              disabled={closing && closeFlight.current === sessionId}
              onPress={close}
              testID="seatlayer-header-close"
              style={(
                { pressed },
              ) => [styles.closeHit, pressed ? styles.closePressed : undefined]}
            >
              <View
                style={[
                  styles.closePaint,
                  {
                    borderColor: ground.border,
                    // The wide header's cross has no ring round it.
                    borderWidth: wide ? 0 : seatLayerPickerLineWidth,
                    backgroundColor: "transparent",
                  },
                  slots.headerAction,
                  {
                    width: seatLayerPickerTokens.size.headerCloseSize,
                    height: seatLayerPickerTokens.size.headerCloseSize,
                    borderRadius: seatLayerPickerTokens.radius.pill,
                  },
                ]}
              >
                <SeatLayerPickerUiGlyph color={wide ? ground.foreground : theme.colors.mutedText} name="close" size={wide ? wideCloseGlyphSize : closeGlyphSize} />
              </View>
            </Pressable>
          )
          : null}
      </View>
    </View>
  );
}

/** One slow breath of the expiring dot, out and in. */
const holdDotBreathMs = 2_400;

/** The expiring dot's slow infinite breath; skipped under reduced motion. */
function HoldDot({ color, pulsing }: {
  readonly color: string;
  readonly pulsing: boolean;
}): React.ReactElement {
  const breath = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    breath.stopAnimation();
    if (!pulsing) {
      breath.setValue(1);
      return undefined;
    }
    const duration = holdDotBreathMs;
    const [x1, y1, x2, y2] = resolveSeatLayerPickerMotion("enter", false).curve.cubicBezier;
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(breath, { duration: duration / 2, easing: Easing.bezier(x1, y1, x2, y2), toValue: .35, useNativeDriver: true }),
      Animated.timing(breath, { duration: duration / 2, easing: Easing.bezier(x1, y1, x2, y2), toValue: 1, useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [breath, pulsing]);
  return (
    <Animated.View
      accessible={false}
      style={[styles.dot, { backgroundColor: color, ...(pulsing ? { opacity: breath } : {}) }]}
    />
  );
}

export function SeatLayerPickerHeader(
  props: SeatLayerPickerHeaderProps,
): React.ReactElement | null {
  const scope = useSeatLayerPickerScope();
  const lineDown = useSeatLayerPickerLineDown(scope.controller);
  const lineSpeaks = useSeatLayerWaitingLineSpeaks(scope.controller);
  const { turn, ...counted } = useSeatLayerPickerHeaderClock(scope);
  const showsTurn = turn && props.holdCountdown === undefined &&
    props.showHoldPill !== false && props.options?.showHoldPill !== false;
  const theme = scope.resolvedTheme;
  const headerLease = useMemo(
    () => props.reserveInset ? scope.claimViewportInsetBand("header") : undefined,
    [props.reserveInset, scope.claimViewportInsetBand, scope.sessionId],
  );
  const reportInset = useCallback((height: number) => headerLease?.set({ top: height }), [headerLease]);
  const removeInset = useCallback(() => headerLease?.remove(), [headerLease]);
  // It stands from the start, with the way out: a page that is still loading, or
  // failed to, has not said what it supports.
  if (scope.isReady && !supportsSeatLayerPickerNativeChrome(scope.controller)) return null;
  return (
    <SeatLayerPickerHeaderView
      {...props}
      {...counted}
      {...(showsTurn
        ? { holdCountdown: <SeatLayerPickerHoldCountdown clock={props.clock} slots={props.slots} /> }
        : {})}
      brandName={scope.snapshot?.branding.brandName}
      closeLabel={scope.strings.translate("close")}
      lineDown={lineDown}
      logoSource={theme.logoSource}
      removeInset={removeInset}
      reportError={scope.reportError}
      reportInset={reportInset}
      salesClosed={scope.snapshot?.event.salesClosed === true && !lineSpeaks}
      salesClosedLabel={seatLayerSalesClosedWords(scope.snapshot, scope.strings).pill}
      sessionId={scope.sessionId}
      theme={theme}
      themeStyles={scope.styles}
      title={scope.snapshot?.event.name ?? props.options?.eventName?.trim() ??
        scope.strings.translate("chooseSeats")}
      startsAtLabel={scope.snapshot?.event.startsAtLabel}
      venue={scope.snapshot?.event.venue}
    />
  );
}

/** The cross fills a little under half of its box: about seven points across. */
const closeGlyphSize = 14;
const wideCloseGlyphSize = 24;
/** The wide header's mark, and the room over and under it. */
const wideLogoSize = 36;
const wideRowPad = 12;
const wideRowHeight = wideLogoSize + wideRowPad * 2;

const styles = seatLayerPickerBoldStyles(StyleSheet.create({
  root: {
    minHeight: seatLayerPickerTokens.size.headerHeight,
    justifyContent: "flex-end",
  },
  row: {
    height: seatLayerPickerTokens.size.headerHeight,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingLeft: 12,
    // No trailing pad on a phone: the close control carries its own reach, so
    // its ring ends ten points from the edge while the target it answers to
    // runs out to the corner.
    paddingRight: 0,
  },
  rowEnd: { paddingRight: 8 },
  wideRow: {
    gap: 12,
    height: undefined,
    minHeight: wideRowHeight,
    paddingLeft: 16,
    paddingRight: 4,
    paddingVertical: wideRowPad,
  },
  wideRowEnd: { paddingRight: 16 },
  mark: { alignItems: "center", justifyContent: "center" },
  titleWrap: { flex: 1, minWidth: 0 },
  title: {
    fontSize: seatLayerPickerTokens.size.headerNameFontSize,
    // Seven hundred, as the reference's compact header sets it
    // (`picker_header.dart` › `_EventTitle`); eight hundred printed the name
    // two points wide of the reference frame.
    fontWeight: "700",
    ...seatLayerPickerLineStart,
  },
  wideTitle: { fontSize: 16, fontWeight: "800" },
  secondLine: { fontSize: 12, marginTop: 2, ...seatLayerPickerLineStart },
  pill: {
    height: seatLayerPickerTokens.size.headerCloseSize,
    minHeight: seatLayerPickerTokens.size.headerCloseSize,
    flexDirection: "row",
    alignItems: "center",
    borderRadius: seatLayerPickerTokens.radius.pill,
    justifyContent: "center",
    paddingHorizontal: 9,
  },
  // The event's name keeps the other half; the cart says the words in full.
  closedPill: { maxWidth: "50%" },
  closedText: { flexShrink: 1 },
  padlock: { marginEnd: 4 },
  dot: { width: 6, height: 6, borderRadius: 3, marginEnd: 5 },
  pillText: {
    fontSize: seatLayerPickerTokens.type.pill.size,
    fontWeight: "800",
    fontVariant: ["tabular-nums"],
  },
  closeHit: {
    width: seatLayerPickerTokens.size.headerCloseSize + 20,
    height: seatLayerPickerTokens.size.minimumHitTarget,
    alignItems: "center",
    justifyContent: "center",
  },
  closePressed: { opacity: .72 },
  closePaint: {
    alignItems: "center",
    justifyContent: "center",
  },
}));
